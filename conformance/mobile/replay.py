import argparse
import json
import os
import re
import sys
import time
from email.utils import parsedate_to_datetime
from urllib.parse import quote, urlsplit

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import parsers
from wire import Wire, basic

ANDROID_UA = "Mozilla/5.0 (Android) Nextcloud-android/33.0.0"
IOS_UA = "Mozilla/5.0 (iOS) Nextcloud-iOS/7.0.0"
DAV_NS = 'xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns"'

ANDROID_PROPS = [
    "d:displayname", "d:getcontenttype", "d:resourcetype", "d:getcontentlength", "d:getlastmodified", "d:creationdate", "d:getetag",
    "oc:permissions", "oc:fileid", "oc:id", "oc:size", "oc:favorite", "nc:is-encrypted", "nc:mount-type", "oc:owner-id",
    "oc:owner-display-name", "oc:comments-unread", "nc:has-preview", "nc:note", "nc:sharees", "nc:rich-workspace", "nc:creation_time",
    "nc:upload_time", "nc:lock", "nc:lock-owner-type", "nc:lock-owner", "nc:lock-owner-displayname", "nc:lock-owner-editor",
    "nc:lock-time", "nc:lock-timeout", "nc:lock-token", "nc:system-tags", "nc:color", "nc:file-metadata-size", "nc:file-metadata-gps",
    "nc:metadata-photos-size", "nc:metadata-photos-gps", "nc:metadata-files-live-photo", "nc:hidden", "nc:share-download-limits",
]
IOS_PROPS = [
    "d:displayname", "nc:share-download-limits", "d:getlastmodified", "d:getetag", "d:getcontenttype", "d:resourcetype",
    "d:quota-available-bytes", "d:quota-used-bytes", "d:getcontentlength", "oc:permissions", "oc:id", "oc:fileid", "oc:size",
    "oc:favorite", "oc:share-types", "oc:owner-id", "oc:owner-display-name", "oc:comments-unread", "oc:checksums", "oc:downloadURL",
    "oc:data-fingerprint", "nc:creation_time", "nc:upload_time", "nc:is-encrypted", "nc:has-preview", "nc:mount-type",
    "nc:rich-workspace", "nc:note", "nc:lock", "nc:lock-owner", "nc:lock-owner-editor", "nc:lock-owner-displayname",
    "nc:lock-owner-type", "nc:lock-time", "nc:lock-timeout", "nc:system-tags", "nc:file-metadata-size", "nc:file-metadata-gps",
    "nc:metadata-photos-exif", "nc:metadata-photos-gps", "nc:metadata-photos-original_date_time", "nc:metadata-photos-place",
    "nc:metadata-photos-size", "nc:metadata-files-live-photo", "nc:hidden",
]
DESKTOP_PROPS = [
    "d:resourcetype", "d:getlastmodified", "d:getcontentlength", "d:getetag", "d:quota-available-bytes", "d:quota-used-bytes",
    "oc:size", "oc:id", "oc:fileid", "oc:downloadURL", "oc:dDC", "oc:permissions", "oc:checksums", "nc:is-encrypted",
    "nc:metadata-files-live-photo", "nc:share-attributes", "oc:data-fingerprint", "oc:share-types", "nc:is-mount-root",
]


def propfind_body(props, style):
    prop_xml = "".join(f"<{p}/>" for p in props)
    if style == "ios":
        return f'<?xml version="1.0" encoding="UTF-8"?>\n<d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">\n    <d:prop>{prop_xml}</d:prop>\n</d:propfind>'.encode()
    return f'<?xml version="1.0" encoding="UTF-8"?><d:propfind {DAV_NS}><d:prop>{prop_xml}</d:prop></d:propfind>'.encode()


class Report:
    def __init__(self):
        self.rows = []

    def add(self, client, step, source, problems, detail=""):
        failures = problems.failures()
        status = "FAIL" if failures else ("WARN" if problems.warnings() else "PASS")
        self.rows.append({"client": client, "step": step, "status": status, "failures": failures, "warnings": problems.warnings(), "source": source, "detail": detail})
        marker = {"PASS": "PASS", "WARN": "WARN", "FAIL": "FAIL"}[status]
        print(f"[{marker}] {client:7} {step}")
        for message in failures:
            print(f"         - {message}")
        for message in problems.warnings():
            print(f"         ~ {message}")


def simple(status_ok, message, accept=None):
    problems = parsers.Problems()
    if not status_ok:
        problems.fail(message)
    return problems


def run(base_url, login, password, report, artifacts):
    wire = Wire(base_url)
    auth = basic(login, password)
    root = f"/remote.php/dav/files/{quote(login)}"
    token = str(int(time.time()))
    tag = f"replay-{token}"

    def android_headers(extra=None, ocs=False, with_auth=True):
        headers = {"User-Agent": ANDROID_UA, "Accept-Encoding": "gzip", "Connection": "keep-alive"}
        if with_auth:
            headers["Authorization"] = auth
        if ocs:
            headers["OCS-APIREQUEST"] = "true"
        headers.update(extra or {})
        return headers

    def ios_headers(extra=None, accept="application/json", content_type=None):
        headers = {"User-Agent": IOS_UA, "Authorization": auth, "Accept": accept, "OCS-APIRequest": "true", "Accept-Language": "en"}
        if content_type:
            headers["Content-Type"] = content_type
        headers.update(extra or {})
        return headers

    r = wire.send("GET", "/status.php", {"User-Agent": ANDROID_UA})
    report.add("android", "GET /status.php", "GetStatusRemoteOperation.java:60-145", parsers.android_status(r))
    r = wire.send("GET", "/status.php", {"User-Agent": IOS_UA, "Accept": "*/*"})
    problems = parsers.Problems()
    data = parsers.load_json(r, problems, "status.php")
    if r.status != 200:
        problems.fail(f"NextcloudKit validate(200..<300) rejects {r.status}")
    elif isinstance(data, dict) and data.get("installed") is not True:
        problems.fail("installed must be true (ServerInfo.installed)")
    report.add("ios", "GET /status.php", "NextcloudKit+API.swift:262-300", problems)

    r = wire.send("HEAD", "/remote.php/dav", {"User-Agent": ANDROID_UA})
    report.add("android", "HEAD /remote.php/dav anonymous (auth method probe)", "DetectAuthenticationMethodOperation.java:54-125", parsers.android_auth_probe(r))

    for client, ua in (("android", ANDROID_UA), ("ios", IOS_UA), ("desktop", "Mozilla/5.0 (Linux) mirall/35.0.6")):
        headers = {"User-Agent": ua, "Content-Length": "0"} if client == "desktop" else {"User-Agent": ua, "Content-Type": "application/x-www-form-urlencoded"}
        r = wire.send("POST", "/index.php/login/v2", headers)
        problems, flow = parsers.login_init(r, client)
        report.add(client, "POST /index.php/login/v2", "flow2auth.cpp:65-160 / LoginFlowV2.kt:75-130 / NextcloudKit+Login.swift:322-360", problems)
        if flow:
            endpoint = urlsplit(flow["poll"]["endpoint"])
            target = endpoint.path + (("?" + endpoint.query) if endpoint.query else "")
            if client == "ios":
                separator = "&" if "?" in target else "?"
                r = wire.send("POST", f"{target}{separator}token={flow['poll']['token']}", {"User-Agent": ua, "Content-Type": "application/x-www-form-urlencoded"})
                report.add(client, "POST poll (token in query string), before approval", "NextcloudKit+Login.swift:393-425", parsers.poll_pending(r))
            else:
                r = wire.send("POST", target, {"User-Agent": ua, "Content-Type": "application/x-www-form-urlencoded"}, f"token={flow['poll']['token']}".encode())
                report.add(client, "POST poll (token in form body), before approval", "flow2auth.cpp:164-230 / LoginFlowV2.kt:135-190", parsers.poll_pending(r))

    r = wire.send("GET", "/ocs/v2.php/cloud/capabilities?format=json", android_headers(ocs=True))
    report.add("android", "GET /ocs/v2.php/cloud/capabilities", "GetCapabilitiesRemoteOperation.java:240-560", parsers.android_capabilities(r))
    capabilities_v2 = r
    r = wire.send("GET", "/ocs/v1.php/cloud/capabilities", ios_headers())
    report.add("ios", "GET /ocs/v1.php/cloud/capabilities (Accept: application/json, no format param)", "NextcloudKit+Capabilities.swift:27-95", parsers.ios_capabilities(r))
    r = wire.send("GET", "/ocs/v1.php/cloud/capabilities?format=json", {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth, "OCS-APIREQUEST": "true"})
    problems = parsers.Problems()
    data = parsers.load_json(r, problems, "capabilities")
    meta, body = parsers.ocs_envelope(data, problems, (100,))
    if r.status != 200:
        problems.fail(f"desktop JsonApiJob treats status {r.status} as network error => capabilities empty (nextcloudcmd exits)")
    if isinstance(body, dict):
        caps = body.get("capabilities", {})
        chunking = caps.get("dav", {}).get("chunking")
        if not (isinstance(chunking, str) and chunking >= "1.0"):
            problems.warn(f"dav.chunking={chunking!r}: desktop will not use chunked upload (string compare >= \"1.0\")")
        if not caps.get("checksums", {}).get("supportedTypes"):
            problems.warn("checksums.supportedTypes missing: desktop skips checksum verification")
        status = caps.get("core", {}).get("status", {}).get("version")
        if not status:
            problems.warn("core.status.version missing: desktop falls back to status.php version")
    report.add("desktop", "GET /ocs/v1.php/cloud/capabilities?format=json", "connectionvalidator.cpp:302-345, capabilities.cpp", problems)

    for client, path, headers in (
        ("android", "/ocs/v2.php/cloud/user?format=json", android_headers(ocs=True)),
        ("ios", "/ocs/v2.php/cloud/user", ios_headers()),
        ("desktop", "/ocs/v1.php/cloud/user?format=json", {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth, "OCS-APIREQUEST": "true"}),
    ):
        r = wire.send("GET", path, headers)
        report.add(client, f"GET {path}", "GetUserInfoRemoteOperation.java / NextcloudKit+API.swift:930 / userinfo.cpp:80", parsers.user_info(r, login, client))

    r = wire.send("GET", "/ocs/v2.php/apps/terms_of_service/terms?format=json", {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth, "OCS-APIREQUEST": "true"})
    problems = parsers.Problems()
    if r.status == 200 and b'"ocs"' in r.body:
        problems.fail("terms_of_service answered with an OCS body: desktop reads data.hasSigned and blocks login when it is not true")
    report.add("desktop", "GET terms_of_service (expect 404 or no ocs body)", "connectionvalidator.cpp:395-440", problems)

    r = wire.send("PROPFIND", root + "/", {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth, "Depth": "0", "Content-Type": "application/xml"}, b'<?xml version="1.0" ?>\n<d:propfind xmlns:d="DAV:">\n  <d:prop>\n    <d:getlastmodified />\n  </d:prop>\n</d:propfind>')
    problems = parsers.Problems()
    parsers.parse_multistatus(r, problems, "desktop")
    report.add("desktop", "PROPFIND Depth 0 root (auth check)", "connectionvalidator.cpp:232-250", problems)

    sample_dir = f"{root}/{tag}"
    r = wire.send("MKCOL", sample_dir, android_headers())
    report.add("android", "MKCOL folder", "CreateFolderRemoteOperation.java", simple(r.status == 201, f"MKCOL must answer 201, got {r.status}"))
    r = wire.send("MKCOL", f"{sample_dir}/inner", ios_headers(accept="application/xml", content_type="application/xml"))
    report.add("ios", "MKCOL nested folder", "NextcloudKit+WebDAV.swift:33", simple(r.status == 201, f"MKCOL must answer 201, got {r.status}"))

    content = os.urandom(50_000)
    mtime = 1_700_000_123
    r = wire.send("PUT", f"{sample_dir}/android.bin", android_headers({"Content-Type": "application/octet-stream", "OC-Total-Length": str(len(content)), "X-OC-Mtime": str(mtime)}), content)
    problems = simple(r.status in (201, 204), f"PUT must answer 2xx, got {r.status}")
    if not r.header("etag"):
        problems.warn("PUT response has no `etag` header: android stores no etag until the next PROPFIND")
    report.add("android", "PUT with OC-Total-Length and X-OC-Mtime", "UploadFileRemoteOperation.java:255-290", problems)
    r = wire.send("PUT", f"{sample_dir}/auto/deep/auto.bin", android_headers({"Content-Type": "application/octet-stream", "OC-Total-Length": str(len(content)), "X-OC-Mtime": str(mtime), "X-NC-WebDAV-Auto-Mkcol": "1"}), content)
    report.add("android", "PUT with X-NC-WebDAV-Auto-Mkcol: 1 into missing parents", "UploadFileRemoteOperation.java:273", simple(r.status in (201, 204), f"auto-mkcol PUT must create parents and answer 2xx, got {r.status}"))
    r = wire.send("PUT", f"{sample_dir}/ios-float.bin", ios_headers({"X-OC-MTime": "1700000123.456", "X-OC-CTime": "1700000001.5", "Overwrite": "true", "Content-Type": "application/octet-stream"}), content)
    report.add("ios", "PUT with fractional X-OC-MTime and Overwrite: true", "NextcloudKit+Upload.swift:56-75", simple(r.status in (201, 204), f"PUT with float mtime must answer 2xx, got {r.status}"))
    r = wire.send("PROPFIND", f"{sample_dir}/ios-float.bin", ios_headers(accept="application/xml", content_type="application/xml", extra={"Depth": "0"}), propfind_body(IOS_PROPS, "ios"))
    problems, entries = parsers.browse_entries(r, "ios")
    if entries and abs(int(parsedate_to_datetime(parsers.text_of(entries[0], parsers.DAV + "getlastmodified")).timestamp()) - 1700000123) > 1:
        problems.fail("fractional X-OC-MTime 1700000123.456 was not applied as mtime 1700000123")
    report.add("ios", "PROPFIND Depth 0 after float-mtime upload", "NextcloudKit+WebDAV.swift:371", problems)

    r = wire.send("PROPFIND", sample_dir + "/", android_headers({"Depth": "1", "Content-Type": "text/xml"}), propfind_body(ANDROID_PROPS, "android"))
    problems, entries = parsers.browse_entries(r, "android")
    report.add("android", "PROPFIND Depth 1 folder with the full property set", "WebdavUtils.java:82-130, ReadFolderRemoteOperation.kt", problems)
    r = wire.send("PROPFIND", sample_dir + "/", ios_headers(accept="application/xml", content_type="application/xml", extra={"Depth": "1"}), propfind_body(IOS_PROPS, "ios"))
    problems, entries = parsers.browse_entries(r, "ios")
    report.add("ios", "PROPFIND Depth 1 folder with all NKProperties", "NKDataFileXML.swift:71, NKProperties.swift", problems)
    r = wire.send("PROPFIND", sample_dir + "/", {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth, "Depth": "1", "Content-Type": "application/xml"}, propfind_body(DESKTOP_PROPS, "desktop"))
    problems, entries = parsers.browse_entries(r, "desktop")
    report.add("desktop", "PROPFIND Depth 1 with LsColJob::defaultProperties", "networkjobs.cpp:335-377", problems)

    r = wire.send("PROPFIND", f"{sample_dir}/does-not-exist", android_headers({"Depth": "0"}), propfind_body(ANDROID_PROPS, "android"))
    report.add("android", "PROPFIND missing path answers 404", "ReadFileRemoteOperation.java", simple(r.status == 404, f"expected 404, got {r.status}"))

    r = wire.send("GET", f"{sample_dir}/android.bin", android_headers())
    report.add("android", "GET file returns the uploaded bytes with ETag", "DownloadFileRemoteOperation.kt", simple(r.status == 200 and r.body == content and bool(r.header("etag")), f"status {r.status}, bytes equal {r.body == content}, etag {r.header('etag')!r}"))
    r = wire.send("GET", f"{sample_dir}/android.bin", android_headers({"Range": "bytes=100-199"}))
    report.add("ios", "GET with Range returns 206 and the right slice", "NextcloudKit+Download.swift", simple(r.status == 206 and r.body == content[100:200], f"status {r.status}, slice equal {r.body == content[100:200]}"))

    upload_root = f"/remote.php/dav/uploads/{quote(login)}"
    folder = f"{upload_root}/replayfolder{token}"
    destination = f"{base_url}{root}/{tag}/chunked.bin"
    big = os.urandom(3_000_000)
    r = wire.send("MKCOL", folder, android_headers({"Destination": destination}))
    problems = simple(r.status == 201, f"upload MKCOL must answer 201, got {r.status}")
    report.add("android", "MKCOL /remote.php/dav/uploads/<user>/<id>", "ChunkedFileUploadRemoteOperation.kt:130-141", problems)
    for number, start in ((1, 0), (2, 1_000_000), (3, 2_000_000)):
        r = wire.send("PUT", f"{folder}/{number:06d}", android_headers({"Destination": destination, "OC-Total-Length": str(len(big)), "Content-Type": "application/octet-stream"}), big[start:start + 1_000_000])
        report.add("android", f"PUT chunk {number:06d}", "ChunkedFileUploadRemoteOperation.kt:236-250", simple(r.status in (201, 204), f"chunk PUT must be 2xx, got {r.status}"))
    r = wire.send("PROPFIND", folder, android_headers({"Depth": "1"}), propfind_body(["d:getcontenttype", "d:resourcetype", "d:getcontentlength"], "android"))
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "android")
    sizes = {e["href"].rstrip("/").rsplit("/", 1)[-1]: parsers.text_of(e, parsers.DAV + "getcontentlength") for e in entries}
    for chunk in ("000001", "000002", "000003"):
        if sizes.get(chunk) != "1000000":
            problems.fail(f"chunk {chunk} must be listed with getcontentlength 1000000, got {sizes.get(chunk)!r}")
    report.add("android", "PROPFIND upload folder lists 6-digit chunks", "ChunkedFileUploadRemoteOperation.kt:150-175", problems)
    r = wire.send("MOVE", f"{folder}/.file", android_headers({"Destination": destination, "X-OC-Mtime": str(mtime), "Overwrite": "T"}))
    problems = simple(r.status in (201, 204), f"assemble MOVE must be 2xx, got {r.status}")
    report.add("android", "MOVE .file assembles the chunks", "ChunkedFileUploadRemoteOperation.kt:200-222", problems)
    r = wire.send("GET", f"{sample_dir}/chunked.bin", android_headers())
    report.add("android", "assembled chunked file has the original bytes", "(server integrity)", simple(r.status == 200 and r.body == big, f"status {r.status}, equal {r.body == big}"))

    desktop_folder = f"{upload_root}/replaydesktop{token}"
    desktop_destination = f"{base_url}{root}/{tag}/desktop-chunked.bin"
    desk = {"User-Agent": "Mozilla/5.0 (Linux) mirall/35.0.6", "Authorization": auth}
    r = wire.send("MKCOL", desktop_folder, {**desk, "OC-Total-Length": str(len(big)), "Destination": desktop_destination})
    problems = simple(r.status == 201, f"MKCOL must be exactly 201, got {r.status}")
    for number, start in ((1, 0), (2, 1_500_000)):
        r = wire.send("PUT", f"{desktop_folder}/{number:05d}", {**desk, "OC-Chunk-Offset": str(start), "Destination": desktop_destination, "OC-Total-Length": str(len(big)), "Content-Type": "application/octet-stream"}, big[start:start + 1_500_000])
        if r.status not in (201, 204):
            problems.fail(f"chunk {number:05d} PUT answered {r.status}")
    r = wire.send("PROPFIND", desktop_folder, {**desk, "Depth": "1", "Content-Type": "application/xml"}, propfind_body(["d:resourcetype", "d:getcontentlength"], "desktop"))
    entries = parsers.parse_multistatus(r, problems, "desktop")
    names = sorted(e["href"].rstrip("/").rsplit("/", 1)[-1] for e in entries)
    if not {"00001", "00002"} <= set(names):
        problems.fail(f"desktop resume listing must contain chunks 00001 and 00002, got {names}")
    r = wire.send("MOVE", f"{desktop_folder}/.file", {**desk, "Destination": desktop_destination, "OC-Total-Length": str(len(big)), "X-OC-Mtime": str(mtime), "OC-Checksum": "SHA1:da39a3ee5e6b4b0d3255bfef95601890afd80709"})
    if r.status not in (201, 204):
        problems.fail(f"desktop NG MOVE answered {r.status}")
    if not r.header("oc-fileid"):
        problems.fail("MOVE response lacks OC-FileId (desktop: 'Missing File ID from server')")
    if not (r.header("etag") or r.header("oc-etag")):
        problems.fail("MOVE response lacks ETag/OC-ETag (desktop: 'File is not accessible on the server')")
    report.add("desktop", "NG chunked upload: MKCOL, 5-digit PUTs, PROPFIND, MOVE .file with OC-Checksum", "propagateuploadng.cpp:34-390, 296-345, 520-560", problems)

    r = wire.send("PROPPATCH", f"{sample_dir}/android.bin", ios_headers(accept="application/xml", content_type="application/xml"), b'<?xml version="1.0"?>\n<d:propertyupdate xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns">\n    <d:set>\n        <d:prop>\n            <oc:favorite>1</oc:favorite>\n        </d:prop>\n    </d:set>\n</d:propertyupdate>')
    report.add("ios", "PROPPATCH favorite=1", "NKDataFileXML.swift:97", simple(r.status in (200, 207), f"expected 207, got {r.status}"))
    r = wire.send("PROPFIND", f"{sample_dir}/android.bin", ios_headers(accept="application/xml", content_type="application/xml", extra={"Depth": "0"}), propfind_body(["oc:favorite"], "ios"))
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "ios")
    if not entries or parsers.text_of(entries[0], parsers.OC + "favorite") != "1":
        problems.fail("oc:favorite did not read back as 1")
    report.add("ios", "favorite persists", "NextcloudKit+WebDAV.swift:882", problems)
    favorites_body = f'<?xml version="1.0"?>\n<oc:filter-files xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">\n    <d:prop><d:getetag /><oc:fileid /><oc:id /><oc:favorite /><d:getlastmodified /><d:getcontentlength /><oc:permissions /></d:prop>\n    <oc:filter-rules>\n        <oc:favorite>1</oc:favorite>\n    </oc:filter-rules>\n</oc:filter-files>'.encode()
    r = wire.send("REPORT", root, ios_headers(accept="application/xml", content_type="application/xml", extra={"Depth": "infinity"}), favorites_body)
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "ios")
    if not any((e["href"] or "").endswith("/android.bin") for e in entries):
        problems.fail("REPORT oc:filter-files favorite=1 does not list the favourite")
    report.add("ios", "REPORT filter-files favourites", "NKDataFileXML.swift:147, NextcloudKit+WebDAV.swift:966", problems)

    r = wire.send("OPTIONS", "/remote.php/dav", android_headers())
    allow = (r.header("allow", "") + "," + r.header("dav", "")).upper()
    problems = simple("SEARCH" in allow, f"OPTIONS /remote.php/dav must list SEARCH in Allow (android search precondition); Allow={r.header('allow')!r}")
    report.add("android", "OPTIONS /remote.php/dav advertises SEARCH", "SearchRemoteOperation.kt:55-60", problems)
    search = f'<?xml version="1.0"?>\n<d:searchrequest xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns">\n<d:basicsearch>\n<d:select><d:prop><d:displayname/><d:getcontenttype/><d:resourcetype/><d:getcontentlength/><d:getlastmodified/><d:getetag/><oc:id/><oc:fileid/><oc:permissions/></d:prop></d:select>\n<d:from><d:scope><d:href>/files/{login}</d:href><d:depth>infinity</d:depth></d:scope></d:from>\n<d:where><d:like><d:prop><d:displayname/></d:prop><d:literal>%android%</d:literal></d:like></d:where>\n<d:orderby/>\n<d:limit><d:nresults>30</d:nresults></d:limit>\n</d:basicsearch>\n</d:searchrequest>'.encode()
    r = wire.send("SEARCH", "/remote.php/dav", android_headers({"Content-Type": "text/xml"}), search)
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "android")
    if not any("android.bin" in (e["href"] or "") for e in entries):
        problems.fail("SEARCH by displayname like %android% did not return android.bin")
    report.add("android", "SEARCH displayname like", "NcSearchMethod.java:90-260", problems)
    r = wire.send("SEARCH", "/remote.php/dav", ios_headers(accept="application/xml", content_type="application/xml"), search)
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "ios")
    if not any("android.bin" in (e["href"] or "") for e in entries):
        problems.fail("SEARCH did not return android.bin")
    report.add("ios", "SEARCH displayname like", "NextcloudKit+WebDAV.swift:740-800", problems)

    r = wire.send("MOVE", f"{sample_dir}/android.bin", ios_headers(accept="application/xml", content_type="application/xml", extra={"Destination": f"{base_url}{root}/{tag}/renamed%20%C3%BCber.bin", "Overwrite": "F"}))
    report.add("ios", "MOVE rename to a percent-encoded unicode name", "NextcloudKit+WebDAV.swift:185-200", simple(r.status in (201, 204), f"MOVE must answer 2xx, got {r.status}"))
    r = wire.send("DELETE", f"{sample_dir}/renamed%20%C3%BCber.bin", android_headers())
    report.add("android", "DELETE file", "RemoveFileRemoteOperation.java", simple(r.status in (200, 204), f"DELETE must be 2xx, got {r.status}"))

    trash_props = ["d:getcontentlength", "d:getcontenttype", "d:resourcetype", "d:getlastmodified", "oc:fileid", "nc:has-preview", "nc:trashbin-filename", "nc:trashbin-original-location", "nc:trashbin-deletion-time"]
    r = wire.send("PROPFIND", f"/remote.php/dav/trashbin/{quote(login)}/trash/", android_headers({"Depth": "1"}), propfind_body(trash_props, "android"))
    problems = parsers.Problems()
    entries = parsers.parse_multistatus(r, problems, "android")
    trashed = []
    for entry in entries:
        name = parsers.text_of(entry, parsers.NC + "trashbin-filename") or ""
        if "renamed" in name:
            trashed.append(entry)
    if not trashed:
        problems.fail("deleted file is not in /remote.php/dav/trashbin/<user>/trash/ with nc:trashbin-filename")
    report.add("android", "PROPFIND trashbin lists the deleted file", "ReadTrashbinFolderRemoteOperation.java:58", problems)
    if trashed:
        href = trashed[0]["href"]
        r = wire.send("MOVE", href, android_headers({"Destination": f"{base_url}/remote.php/dav/trashbin/{quote(login)}/restore/{quote(os.path.basename(href.rstrip('/')))}", "Overwrite": "T"}))
        report.add("android", "MOVE out of trash to /restore/", "RestoreTrashbinFileRemoteOperation.java:64-70", simple(r.status in (201, 204), f"restore must be 2xx, got {r.status}"))

    r = wire.send("GET", f"/ocs/v2.php/apps/notifications/api/v2/notifications?format=json", android_headers(ocs=True))
    problems = parsers.Problems()
    if r.status in (200, 204, 304):
        if r.status == 200:
            data = parsers.load_json(r, problems, "notifications")
            meta, body = parsers.ocs_envelope(data, problems, (200,))
            if body is not None and not isinstance(body, list):
                problems.fail("notifications data must be an array")
    else:
        advertised = isinstance(capabilities_v2.body and json.loads(capabilities_v2.body).get("ocs", {}).get("data", {}).get("capabilities", {}).get("notifications"), dict)
        if advertised:
            problems.fail(f"notifications advertised in capabilities but endpoint answers {r.status}")
        else:
            problems.warn(f"notifications endpoint answers {r.status} and is not advertised: clients skip it")
    report.add("android", "GET notifications", "GetNotificationsRemoteOperation.java:35", problems)

    body = "path=/" + tag + "&shareType=3&permissions=1"
    r = wire.send("POST", "/ocs/v2.php/apps/files_sharing/api/v1/shares?format=json", android_headers({"Content-Type": "application/x-www-form-urlencoded"}, ocs=True), body.encode())
    problems = parsers.Problems()
    if r.status != 200:
        problems.fail(f"create public link must answer 200, got {r.status}: {r.text()[:160]}")
    else:
        data = parsers.load_json(r, problems, "shares")
        meta, share = parsers.ocs_envelope(data, problems, (200,))
        if isinstance(share, dict):
            for key in ("id", "token", "url", "share_type", "permissions", "path"):
                if key not in share:
                    problems.fail(f"share response lacks `{key}`")
        else:
            problems.fail("share data is not an object")
    report.add("android", "POST create public link share", "CreateShareRemoteOperation.java, ShareXMLParser.java", problems)

    r = wire.send("DELETE", sample_dir, android_headers())
    report.add("android", "DELETE test folder", "RemoveFileRemoteOperation.java", simple(r.status in (200, 204), f"got {r.status}"))
    r = wire.send("GET", "/ocs/v2.php/core/getapppassword?format=json", android_headers(ocs=True))
    problems = parsers.Problems()
    if r.status != 200:
        problems.fail(f"getapppassword answered {r.status}")
    report.add("ios", "GET /ocs/v2.php/core/getapppassword", "NextcloudKit+Login.swift:29", problems)
    with open(os.path.join(artifacts, "wire-log.json"), "w") as handle:
        json.dump(wire.log, handle, indent=1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", required=True)
    parser.add_argument("--user", required=True)
    parser.add_argument("--password", required=True)
    parser.add_argument("--out", required=True)
    arguments = parser.parse_args()
    os.makedirs(arguments.out, exist_ok=True)
    report = Report()
    run(arguments.base_url, arguments.user, arguments.password, report, arguments.out)
    with open(os.path.join(arguments.out, "replay-results.json"), "w") as handle:
        json.dump(report.rows, handle, indent=1)
    failed = [row for row in report.rows if row["status"] == "FAIL"]
    print(f"\nreplay: {len(report.rows)} steps, {len(failed)} failed, {len([r for r in report.rows if r['status'] == 'WARN'])} with warnings")
    sys.exit(1 if failed else 0)


main()
