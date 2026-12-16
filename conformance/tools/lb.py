import http.client
import http.server
import itertools
import socketserver
import sys
import threading
import time

HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers", "transfer-encoding", "upgrade"}
BLOCK = 1 << 20
METHODS = ("GET", "HEAD", "POST", "PUT", "DELETE", "OPTIONS", "PROPFIND", "PROPPATCH", "MKCOL", "MOVE", "COPY", "REPORT", "SEARCH", "LOCK", "UNLOCK", "PATCH")


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    upstreams = []
    cycle = None
    lock = threading.Lock()
    event_log = "/dev/null"

    def log_message(self, *args):
        return

    def log_event(self, method, path, status, detail):
        with open(self.event_log, "a") as handle:
            handle.write(f"{time.time():.0f} {status} {method} {path[:200]} {detail}\n")

    def relay(self):
        length = int(self.headers.get("Content-Length") or 0)
        upstream = None
        with self.lock:
            start = next(self.cycle)
        order = self.upstreams[start:] + self.upstreams[:start]
        for host, port in order:
            candidate = http.client.HTTPConnection(host, port, timeout=900)
            try:
                candidate.connect()
                upstream = candidate
                break
            except OSError:
                candidate.close()
        if upstream is None:
            self.log_event(self.command, self.path, 503, "no replica reachable")
            self.send_error(503)
            return
        try:
            upstream.putrequest(self.command, self.path, skip_host=True, skip_accept_encoding=True)
            for key, value in self.headers.items():
                if key.lower() not in HOP and key.lower() != "content-length":
                    upstream.putheader(key, value)
            if length or self.command in ("PUT", "POST", "PROPFIND", "PROPPATCH", "REPORT", "SEARCH", "MKCOL", "LOCK"):
                upstream.putheader("Content-Length", str(length))
            upstream.endheaders()
            remaining = length
            try:
                while remaining > 0:
                    block = self.rfile.read(min(BLOCK, remaining))
                    if not block:
                        break
                    upstream.send(block)
                    remaining -= len(block)
            except (BrokenPipeError, ConnectionResetError):
                self.close_connection = True
            response = upstream.getresponse()
            if response.status >= 500:
                self.log_event(self.command, self.path, response.status, f"replica {port}")
            self.send_response_only(response.status, response.reason)
            for key, value in response.getheaders():
                if key.lower() not in HOP and key.lower() != "content-length":
                    self.send_header(key, value)
            no_body = self.command == "HEAD" or response.status in (204, 304)
            declared = response.getheader("Content-Length")
            if no_body:
                if declared is not None:
                    self.send_header("Content-Length", declared)
                self.end_headers()
            elif declared is not None:
                self.send_header("Content-Length", declared)
                self.end_headers()
                while True:
                    block = response.read(BLOCK)
                    if not block:
                        break
                    self.wfile.write(block)
            else:
                self.send_header("Connection", "close")
                self.end_headers()
                self.close_connection = True
                while True:
                    block = response.read(BLOCK)
                    if not block:
                        break
                    self.wfile.write(block)
        except Exception as error:
            self.log_event(self.command, self.path, 502, f"replica {port} {error!r}")
            self.close_connection = True
            try:
                self.send_error(502)
            except Exception:
                pass
        finally:
            upstream.close()


for method in METHODS:
    setattr(Handler, "do_" + method, Handler.relay)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 256


def main():
    port = int(sys.argv[1])
    Handler.event_log = sys.argv[2]
    Handler.upstreams = [("127.0.0.1", int(p)) for p in sys.argv[3:]]
    Handler.cycle = itertools.cycle(range(len(Handler.upstreams)))
    Server(("0.0.0.0", port), Handler).serve_forever()


main()
