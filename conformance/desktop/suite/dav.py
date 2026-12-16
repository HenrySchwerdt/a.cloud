import hashlib
import re
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from urllib.parse import quote, unquote, urlsplit
from xml.etree import ElementTree

import requests
import urllib3

urllib3.disable_warnings()

NS = {"d": "DAV:", "oc": "http://owncloud.org/ns", "nc": "http://nextcloud.org/ns"}
PROPFIND_BODY = (
    '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">'
    "<d:prop><d:resourcetype/><d:getlastmodified/><d:getcontentlength/><d:getetag/><d:quota-available-bytes/>"
    "<d:quota-used-bytes/><oc:size/><oc:id/><oc:fileid/><oc:permissions/><oc:checksums/></d:prop></d:propfind>"
)
BLOCK = 4 * 1024 * 1024


def normalize_etag(value):
    if value is None:
        return None
    value = value.strip()
    if value.startswith("W/"):
        value = value[2:]
    value = value.strip('"')
    return re.sub(r"-gzip$", "", value)


@dataclass
class Entry:
    path: str
    is_dir: bool
    etag: str
    fileid: str
    oc_id: str
    size: int
    mtime: int
    permissions: str
    checksums: str
    quota_available: str
    quota_used: str


class Failure(AssertionError):
    pass


class Dav:
    def __init__(self, base_url, user, password, timeout=900):
        self.base = base_url.rstrip("/")
        self.user = user
        self.password = password
        self.timeout = timeout
        self.session = requests.Session()
        self.session.auth = (user, password)
        self.session.verify = False
        self.session.headers["User-Agent"] = "acloud-conformance-direct"

    def root(self):
        return f"{self.base}/remote.php/dav/files/{quote(self.user)}"

    def url(self, path):
        path = "/" + path.strip("/") if path.strip("/") else ""
        return self.root() + quote(path, safe="/")

    def request(self, method, path, **kwargs):
        kwargs.setdefault("timeout", self.timeout)
        return self.session.request(method, self.url(path), **kwargs)

    def put(self, path, data, mtime=None, headers=None):
        merged = dict(headers or {})
        if mtime is not None:
            merged["X-OC-Mtime"] = str(int(mtime))
        response = self.request("PUT", path, data=data, headers=merged)
        if response.status_code not in (201, 204):
            raise Failure(f"PUT {path} -> {response.status_code} {response.text[:200]}")
        return response

    def get(self, path):
        response = self.request("GET", path)
        if response.status_code != 200:
            raise Failure(f"GET {path} -> {response.status_code}")
        return response.content

    def sha256(self, path):
        digest = hashlib.sha256()
        with self.request("GET", path, stream=True) as response:
            if response.status_code != 200:
                raise Failure(f"GET {path} -> {response.status_code}")
            for block in response.iter_content(BLOCK):
                digest.update(block)
        return digest.hexdigest()

    def mkcol(self, path):
        response = self.request("MKCOL", path)
        if response.status_code not in (201, 405):
            raise Failure(f"MKCOL {path} -> {response.status_code}")

    def makedirs(self, path):
        parts = [p for p in path.strip("/").split("/") if p]
        for index in range(1, len(parts) + 1):
            self.mkcol("/".join(parts[:index]))

    def delete(self, path):
        response = self.request("DELETE", path)
        if response.status_code not in (200, 204, 404):
            raise Failure(f"DELETE {path} -> {response.status_code}")

    def move(self, source, destination):
        response = self.request("MOVE", source, headers={"Destination": self.url(destination), "Overwrite": "F"})
        if response.status_code not in (201, 204):
            raise Failure(f"MOVE {source} -> {destination}: {response.status_code} {response.text[:200]}")

    def exists(self, path):
        return self.request("HEAD", path).status_code == 200

    def propfind(self, path, depth=1):
        response = self.request("PROPFIND", path, headers={"Depth": str(depth), "Content-Type": "application/xml"}, data=PROPFIND_BODY)
        if response.status_code != 207:
            raise Failure(f"PROPFIND {path} -> {response.status_code} {response.text[:200]}")
        return self.parse(response.content, path)

    def parse(self, xml, requested):
        root_prefix = urlsplit(self.root()).path
        entries = []
        tree = ElementTree.fromstring(xml)
        for node in tree.findall("d:response", NS):
            href = unquote(node.findtext("d:href", namespaces=NS) or "")
            relative = href[len(root_prefix):] if href.startswith(root_prefix) else href
            props = {}
            for propstat in node.findall("d:propstat", NS):
                if "200" not in (propstat.findtext("d:status", namespaces=NS) or ""):
                    continue
                prop = propstat.find("d:prop", NS)
                if prop is not None:
                    for child in prop:
                        props[child.tag] = child
            def text(name):
                element = props.get(name)
                return None if element is None else (element.text or "")
            resource = props.get("{DAV:}resourcetype")
            is_dir = resource is not None and resource.find("d:collection", NS) is not None
            modified = text("{DAV:}getlastmodified")
            entries.append(
                Entry(
                    path=relative.rstrip("/") or "/",
                    is_dir=is_dir,
                    etag=normalize_etag(text("{DAV:}getetag")) or "",
                    fileid=text("{http://owncloud.org/ns}fileid") or "",
                    oc_id=text("{http://owncloud.org/ns}id") or "",
                    size=int(text("{http://owncloud.org/ns}size") or text("{DAV:}getcontentlength") or 0),
                    mtime=int(parsedate_to_datetime(modified).timestamp()) if modified else 0,
                    permissions=text("{http://owncloud.org/ns}permissions") or "",
                    checksums="".join(props["{http://owncloud.org/ns}checksums"].itertext()) if "{http://owncloud.org/ns}checksums" in props else "",
                    quota_available=text("{DAV:}quota-available-bytes") or "",
                    quota_used=text("{DAV:}quota-used-bytes") or "",
                )
            )
        return entries

    def stat(self, path):
        entries = self.propfind(path, 0)
        return entries[0] if entries else None

    def tree(self, path="/"):
        result = {}
        pending = [path.rstrip("/") or "/"]
        while pending:
            current = pending.pop()
            for entry in self.propfind(current, 1):
                if entry.path.rstrip("/") == current.rstrip("/") or (current == "/" and entry.path == "/"):
                    continue
                result[entry.path] = entry
                if entry.is_dir:
                    pending.append(entry.path)
        return result

    def ocs(self, method, path, **kwargs):
        headers = {"OCS-APIRequest": "true", "Accept": "application/json"}
        response = self.session.request(method, f"{self.base}{path}", headers=headers, timeout=self.timeout, **kwargs)
        try:
            return response.status_code, response.json()
        except ValueError:
            return response.status_code, response.text
