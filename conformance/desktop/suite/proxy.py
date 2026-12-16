import http.client
import http.server
import json
import os
import socketserver
import ssl
import threading
import time
from urllib.parse import urlsplit

HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "proxy-connection",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
}
KEPT_REQUEST_HEADERS = (
    "depth",
    "destination",
    "if",
    "if-match",
    "if-none-match",
    "overwrite",
    "range",
    "oc-total-length",
    "oc-chunk-offset",
    "oc-checksum",
    "oc-conflict",
    "oc-lazyops",
    "x-oc-mtime",
    "content-type",
    "content-length",
    "ocs-apirequest",
    "accept",
    "user-agent",
)
KEPT_RESPONSE_HEADERS = (
    "etag",
    "oc-etag",
    "oc-fileid",
    "x-oc-mtime",
    "content-type",
    "content-length",
    "oc-checksum",
    "www-authenticate",
    "location",
    "oc-jobstatus-location",
    "content-range",
)
BODY_CAPTURE_LIMIT = 0 if os.environ.get("SUITE_NO_BODIES") == "1" else 256 * 1024
BLOCK = 1024 * 1024
METHODS = ("GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS", "PROPFIND", "PROPPATCH", "MKCOL", "MOVE", "COPY", "REPORT", "SEARCH", "LOCK", "UNLOCK", "PATCH")


class Recorder:
    def __init__(self):
        self.lock = threading.Lock()
        self.entries = []
        self.bytes_in_flight = {}

    def add(self, entry):
        with self.lock:
            entry["seq"] = len(self.entries)
            self.entries.append(entry)

    def mark(self):
        with self.lock:
            return len(self.entries)

    def since(self, mark):
        with self.lock:
            return list(self.entries[mark:])

    def dump(self, path, mark=0):
        with open(path, "w", encoding="utf-8") as handle:
            for entry in self.since(mark):
                handle.write(json.dumps(entry, ensure_ascii=False) + "\n")


class Gate:
    def __init__(self):
        self.predicate = None
        self.fired = threading.Event()

    def arm(self, predicate):
        self.fired.clear()
        self.predicate = predicate

    def disarm(self):
        self.predicate = None
        self.fired.clear()

    def progress(self, method, path, request_bytes):
        predicate = self.predicate
        if predicate is not None and predicate(method, path, request_bytes):
            self.fired.set()
            return True
        return False


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    recorder = None
    gate = None

    def log_message(self, format, *args):
        return

    def read_request_body(self):
        length = self.headers.get("Content-Length")
        if length is not None:
            return int(length), None
        if (self.headers.get("Transfer-Encoding") or "").lower() == "chunked":
            parts = []
            while True:
                size = int(self.rfile.readline().strip().split(b";")[0], 16)
                if size == 0:
                    self.rfile.readline()
                    break
                parts.append(self.rfile.read(size))
                self.rfile.readline()
            data = b"".join(parts)
            return len(data), data
        return 0, b""

    def handle_any(self):
        started = time.time()
        target = urlsplit(self.path)
        if not target.hostname:
            self.send_error(400, "absolute URI expected")
            return
        host = target.hostname
        port = target.port or 80
        path = target.path + (("?" + target.query) if target.query else "")
        length, buffered = self.read_request_body()
        if os.environ.get("SUITE_UPSTREAM_TLS") == "1":
            context = ssl.create_default_context()
            context.check_hostname = False
            context.verify_mode = ssl.CERT_NONE
            upstream = http.client.HTTPSConnection(host, port, timeout=900, context=context)
        else:
            upstream = http.client.HTTPConnection(host, port, timeout=900)
        entry = {
            "t": started,
            "method": self.command,
            "path": target.path,
            "query": target.query,
            "req_headers": {k.lower(): v for k, v in self.headers.items() if k.lower() in KEPT_REQUEST_HEADERS},
            "req_len": length,
        }
        auth = self.headers.get("Authorization")
        entry["authorization"] = auth.split(" ")[0] if auth else None
        sent = 0
        aborted = False
        try:
            upstream.putrequest(self.command, path, skip_host=True, skip_accept_encoding=True)
            for key, value in self.headers.items():
                if key.lower() in HOP_BY_HOP or key.lower() == "content-length":
                    continue
                if key.lower() == "destination" and os.environ.get("SUITE_UPSTREAM_TLS") == "1" and value.startswith("http://"):
                    value = "https://" + value[len("http://"):]
                upstream.putheader(key, value)
            if length or self.command in ("PUT", "POST", "PROPFIND", "PROPPATCH", "REPORT", "SEARCH", "MKCOL", "LOCK"):
                upstream.putheader("Content-Length", str(length))
            upstream.endheaders()
            captured = bytearray()
            if buffered is not None:
                upstream.send(buffered)
                sent = len(buffered)
                captured.extend(buffered[:BODY_CAPTURE_LIMIT])
            else:
                remaining = length
                while remaining > 0:
                    block = self.rfile.read(min(BLOCK, remaining))
                    if not block:
                        break
                    if len(captured) < BODY_CAPTURE_LIMIT:
                        captured.extend(block[: BODY_CAPTURE_LIMIT - len(captured)])
                    upstream.send(block)
                    remaining -= len(block)
                    sent += len(block)
                    if self.gate.progress(self.command, target.path, sent):
                        aborted = True
                        break
            if aborted:
                upstream.close()
                entry["status"] = "aborted"
                entry["req_sent"] = sent
                entry["ms"] = int((time.time() - started) * 1000)
                self.recorder.add(entry)
                self.close_connection = True
                self.connection.close()
                return
            entry["req_body"] = captured.decode("utf-8", "replace") if captured and length <= BODY_CAPTURE_LIMIT else None
            response = upstream.getresponse()
            entry["status"] = response.status
            entry["resp_headers"] = {k.lower(): v for k, v in response.getheaders() if k.lower() in KEPT_RESPONSE_HEADERS}
            no_body = self.command == "HEAD" or response.status in (204, 304) or 100 <= response.status < 200
            declared = response.getheader("Content-Length")
            small = declared is not None and int(declared) <= 256 * 1024
            self.send_response_only(response.status, response.reason)
            for key, value in response.getheaders():
                if key.lower() in HOP_BY_HOP or key.lower() == "content-length":
                    continue
                self.send_header(key, value)
            resp_len = 0
            if no_body:
                if declared is not None and self.command == "HEAD":
                    self.send_header("Content-Length", declared)
                self.send_header("Connection", "keep-alive")
                self.end_headers()
            elif small:
                body = response.read()
                resp_len = len(body)
                self.send_header("Content-Length", str(resp_len))
                self.send_header("Connection", "keep-alive")
                self.end_headers()
                self.wfile.write(body)
                if BODY_CAPTURE_LIMIT:
                    entry["resp_body"] = body.decode("utf-8", "replace")
            else:
                self.send_header("Connection", "close")
                self.end_headers()
                self.close_connection = True
                while True:
                    block = response.read(BLOCK)
                    if not block:
                        break
                    resp_len += len(block)
                    self.wfile.write(block)
            entry["resp_len"] = resp_len
        except (BrokenPipeError, ConnectionResetError) as error:
            entry["status"] = "client-closed"
            entry["error"] = repr(error)
            self.close_connection = True
        except Exception as error:
            entry["status"] = "proxy-error"
            entry["error"] = repr(error)
            try:
                self.send_error(502, str(error))
            except Exception:
                pass
            self.close_connection = True
        finally:
            upstream.close()
            entry["ms"] = int((time.time() - started) * 1000)
            if "status" not in entry:
                entry["status"] = "unknown"
            self.recorder.add(entry)


for _method in METHODS:
    setattr(Handler, "do_" + _method, Handler.handle_any)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 256


def start():
    recorder = Recorder()
    gate = Gate()
    handler = type("BoundHandler", (Handler,), {"recorder": recorder, "gate": gate})
    server = Server(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, recorder, gate
