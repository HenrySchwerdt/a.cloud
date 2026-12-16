import base64
import gzip
import http.client
import ssl
import json
from dataclasses import dataclass
from urllib.parse import urlsplit


@dataclass
class Response:
    status: int
    headers: dict
    body: bytes

    def header(self, name, default=None):
        return self.headers.get(name.lower(), default)

    def text(self):
        return self.body.decode("utf-8", "replace")

    def json(self):
        return json.loads(self.body.decode("utf-8"))


class Wire:
    def __init__(self, base_url):
        parts = urlsplit(base_url)
        self.host = parts.hostname
        self.port = parts.port or (443 if parts.scheme == "https" else 80)
        self.base = base_url.rstrip("/")
        self.tls = parts.scheme == "https"
        self.log = []

    def send(self, method, path, headers=None, body=None):
        if self.tls:
            context = ssl.create_default_context()
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE
            connection = http.client.HTTPSConnection(self.host, self.port, timeout=120, context=context)
        else:
            connection = http.client.HTTPConnection(self.host, self.port, timeout=120)
        merged = {"Host": f"{self.host}:{self.port}" if self.port not in (80, 443) else self.host}
        merged.update(headers or {})
        if body is not None and "Content-Length" not in merged:
            merged["Content-Length"] = str(len(body))
        elif body is None and method in ("POST", "PUT", "PROPFIND", "PROPPATCH", "MKCOL", "REPORT", "SEARCH") and "Content-Length" not in merged:
            merged["Content-Length"] = "0"
        connection.putrequest(method, path, skip_host=True, skip_accept_encoding=True)
        for key, value in merged.items():
            connection.putheader(key, value)
        connection.endheaders(body)
        raw = connection.getresponse()
        data = raw.read()
        if raw.getheader("Content-Encoding", "").lower() == "gzip":
            data = gzip.decompress(data)
        response = Response(raw.status, {k.lower(): v for k, v in raw.getheaders()}, data)
        connection.close()
        self.log.append({"method": method, "path": path, "request_headers": merged, "status": response.status, "response_headers": response.headers})
        return response


def basic(user, password):
    return "Basic " + base64.b64encode(f"{user}:{password}".encode()).decode()
