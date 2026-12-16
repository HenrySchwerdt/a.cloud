import os
import random
import re
import shutil
import time
from urllib.parse import quote

from . import ncmd
from .dav import normalize_etag
from .core import Blocked, CONFLICT_PATTERN, clean_run, compare, sha_file, write_file

NO_DYNAMIC_CHUNKS = {"OWNCLOUD_TARGET_CHUNK_UPLOAD_DURATION": "0"}
CHUNK = re.compile(r"/remote\.php/dav/uploads/[^/]+/[^/]+/(\d{5})$")


def put_text(path, text, mtime=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(text if isinstance(text, bytes) else text.encode("utf-8"))
    if mtime is not None:
        os.utime(path, (mtime, mtime))


def no_server_errors(ctx, run, label, allow=()):
    bad = [e for e in run.entries if isinstance(e["status"], int) and e["status"] >= 500 and e["status"] not in allow]
    if ctx.target == "control":
        if bad:
            ctx.note(f"{label}: official Nextcloud itself answered 5xx (tolerated in the control, the client retries): {[(e['method'], e['path'], e['status']) for e in bad[:3]]}")
        return
    ctx.check(not bad, f"{label}: no 5xx responses: {[(e['method'], e['path'], e['status']) for e in bad[:3]]}")


def settle(ctx, local, remote, who="alice"):
    dav = ctx.dav(who)
    prefix = "" if remote in ("", "/") else remote.rstrip("/")
    run = None
    for attempt in range(3):
        run = ctx.sync(local, who=who, remote=remote, label=f"settle{attempt}")
        clean_run(ctx, run, "settle sync")
        rows = ncmd.read_journal(local).rows
        tree = dav.tree(remote or "/")
        stale = [
            p for p, e in tree.items()
            if (rows.get(p[len(prefix):].lstrip("/")) or {}).get("etag") is not None
            and normalize_etag(rows[p[len(prefix):].lstrip("/")]["etag"]) != e.etag
        ]
        if not stale and not run.transfers():
            break
    return run


def uploads_listing(ctx, who="alice"):
    dav = ctx.dav(who)
    response = dav.session.request("PROPFIND", f"{dav.base}/remote.php/dav/uploads/{dav.user}/", headers={"Depth": "1"})
    return response.status_code, response.text


def s01_first_sync_down_and_up(ctx):
    dav = ctx.dav()
    dav.makedirs("/s01/from-server/inner")
    server_files = {
        "/s01/from-server/readme.txt": b"hello from server\n",
        "/s01/from-server/inner/data.bin": random.Random(1).randbytes(300_000),
        "/s01/from-server/inner/empty.txt": b"",
    }
    for path, data in server_files.items():
        dav.put(path, data, mtime=1_700_000_000)
    local = ctx.local("a")
    put_text(os.path.join(local, "s01/from-client/note.txt"), "hello from client\n", 1_700_000_100)
    write_file(os.path.join(local, "s01/from-client/deep/blob.bin"), 2_500_000, 11)
    run = ctx.sync(local, label="first")
    clean_run(ctx, run, "first sync")
    no_server_errors(ctx, run, "first sync")
    for path, data in server_files.items():
        target = os.path.join(local, path.lstrip("/"))
        ctx.check(os.path.exists(target) and open(target, "rb").read() == data, f"downloaded {path}")
        if os.path.exists(target):
            ctx.equal(int(os.stat(target).st_mtime), 1_700_000_000, f"local mtime of {path} taken from server Last-Modified")
    compare(ctx, local, dav, "", "after first sync", journal=False)
    settle(ctx, local, "/")
    compare(ctx, local, dav, "", "after settle", journal=True)
    permissions = [e.permissions for p, e in dav.tree("/s01").items()]
    ctx.check(all(permissions), "every entry carries oc:permissions")
    ctx.check(all(e.oc_id and e.etag for e in dav.tree("/s01").values()), "every entry carries oc:id and getetag")
    ctx.equal(dav.stat("/s01/from-client/note.txt").mtime, 1_700_000_100, "server mtime of uploaded file equals local mtime (X-OC-Mtime honoured)")


def s02_nested_folders(ctx):
    dav = ctx.dav()
    remote = "/s02"
    dav.makedirs(remote)
    local = ctx.local("a")
    path = local
    for level in range(14):
        path = os.path.join(path, f"level{level:02d}")
        put_text(os.path.join(path, f"file{level}.txt"), f"local level {level}\n" * (level + 1))
    for sibling in range(6):
        put_text(os.path.join(local, "level00", "level01", "level02", f"sib{sibling}", "x.txt"), f"sibling {sibling}")
    server_path = remote + "/srv"
    parts = [f"s{n}" for n in range(12)]
    dav.makedirs(server_path + "/" + "/".join(parts))
    for index in range(len(parts)):
        dav.put(server_path + "/" + "/".join(parts[: index + 1]) + f"/f{index}.txt", f"server level {index}".encode())
    run = ctx.sync(local, remote=remote, label="a")
    clean_run(ctx, run, "sync a")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "client a")
    other = ctx.local("b")
    run = ctx.sync(other, remote=remote, label="b")
    clean_run(ctx, run, "sync b (fresh client)")
    compare(ctx, other, dav, remote, "client b", journal=False)


NAMES = [
    "space name.txt",
    "ünïcödé-éàç.txt",
    "日本語のファイル.txt",
    "Привет мир.txt",
    "emoji 😀 file 🎉.txt",
    "עברית.txt",
    "with#hash.txt",
    "percent%20sign.txt",
    "100%.txt",
    "plus+sign.txt",
    "amp&ersand.txt",
    "semi;colon.txt",
    "equals=sign.txt",
    "at@sign.txt",
    "brackets [1] {2}.txt",
    "paren (1).txt",
    "quote'single.txt",
    "comma,name.txt",
    "tilde~name.txt",
    "exclaim!.txt",
    "dollar$caret^.txt",
    "UPPER lower MiXeD.TXT",
    "a" * 200 + ".txt",
    "multiple   spaces   here.txt",
    "no_extension",
]


def s03_names(ctx):
    dav = ctx.dav()
    remote = "/s03"
    dav.makedirs(remote)
    local = ctx.local("a")
    for index, name in enumerate(NAMES):
        put_text(os.path.join(local, "up", name), f"local {index} {name}\n")
        put_text(os.path.join(local, "up", name + " dir", name), f"nested {index}\n")
        dav.makedirs(remote + "/down/" + name + " folder")
        dav.put(remote + "/down/" + name, f"server {index}\n".encode())
        dav.put(remote + "/down/" + name + " folder/" + name, f"server nested {index}\n".encode())
    run = ctx.sync(local, remote=remote, label="a")
    clean_run(ctx, run, "sync a")
    no_server_errors(ctx, run, "sync a")
    settle(ctx, local, remote)
    missing_local = [n for n in NAMES if not os.path.exists(os.path.join(local, "down", n))]
    ctx.check(not missing_local, f"server-created names arrived locally: missing {missing_local}")
    entries = ctx.dav().tree(remote + "/up")
    on_server = {p.rsplit("/", 1)[1] for p in entries}
    missing_remote = [n for n in NAMES if n not in on_server]
    ctx.check(not missing_remote, f"client-created names arrived on server: missing {missing_remote}")
    compare(ctx, local, dav, remote, "names")
    raw = [e for e in ctx.recorder.since(0) if "%2520" in e["path"] or "%23" in e["path"]]
    ctx.note(f"requests carrying escaped special characters: {len(raw)}")


def s04_empty_files(ctx):
    dav = ctx.dav()
    remote = "/s04"
    dav.makedirs(remote + "/srv")
    local = ctx.local("a")
    for name in ("one.txt", "two.dat", "sub/three"):
        put_text(os.path.join(local, "cli", name), b"")
    for name in ("s1.txt", "s2.bin"):
        dav.put(remote + "/srv/" + name, b"")
    dav.put(remote + "/srv/fills.txt", b"")
    run = ctx.sync(local, remote=remote, label="a")
    clean_run(ctx, run, "sync empty files")
    no_server_errors(ctx, run, "sync empty files")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "empty files")
    for path in ("/s04/cli/one.txt", "/s04/srv/s1.txt"):
        entry = dav.stat(path)
        ctx.equal(entry.size if entry else None, 0, f"{path} has size 0 on server")
    put_text(os.path.join(local, "cli/one.txt"), "now with content\n", int(time.time()) + 30)
    put_text(os.path.join(local, "srv/fills.txt"), "filled\n", int(time.time()) + 30)
    os.truncate(os.path.join(local, "cli/two.dat"), 0)
    dav.put(remote + "/srv/s2.bin", b"server filled\n", mtime=int(time.time()) + 60)
    run = ctx.sync(local, remote=remote, label="b")
    clean_run(ctx, run, "sync empty -> content")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "empty to content and back")
    put_text(os.path.join(local, "cli/one.txt"), b"", int(time.time()) + 90)
    run = ctx.sync(local, remote=remote, label="c")
    clean_run(ctx, run, "sync content -> empty")
    compare(ctx, local, dav, remote, "content to empty", journal=False)
    ctx.equal(dav.stat(remote + "/cli/one.txt").size, 0, "file truncated to empty on server")


def s05_chunked_300mb(ctx):
    dav = ctx.dav()
    remote = "/s05"
    dav.makedirs(remote)
    capabilities = dav.ocs("GET", "/ocs/v1.php/cloud/capabilities?format=json")[1]
    chunking = capabilities["ocs"]["data"]["capabilities"].get("dav", {}).get("chunking") if isinstance(capabilities, dict) else None
    ctx.note(f"capabilities dav.chunking={chunking!r}")
    local = ctx.local("a")
    size = 300_000_000
    write_file(os.path.join(local, "big.bin"), size, 5)
    expected = sha_file(os.path.join(local, "big.bin"))
    run = ctx.sync(local, remote=remote, env=NO_DYNAMIC_CHUNKS, label="up", timeout=1500)
    clean_run(ctx, run, "chunked upload sync")
    no_server_errors(ctx, run, "chunked upload sync")
    chunk_puts = [e for e in run.entries if e["method"] == "PUT" and CHUNK.search(e["path"])]
    mkcols = [e for e in run.entries if e["method"] == "MKCOL" and "/remote.php/dav/uploads/" in e["path"]]
    moves = [e for e in run.entries if e["method"] == "MOVE" and e["path"].endswith("/.file")]
    direct = [e for e in run.entries if e["method"] == "PUT" and "/remote.php/dav/files/" in e["path"] and e["path"].endswith("big.bin")]
    ctx.equal(len(mkcols), 1, "one MKCOL for the upload folder")
    ctx.equal(len(chunk_puts), 3, "300 MB at 100 MiB chunks is sent as 3 PUTs")
    ctx.equal(len(moves), 1, "one MOVE of .file to the destination")
    ctx.check(not direct, "no single PUT of the whole file")
    if chunk_puts:
        ctx.check(all(e["status"] == 201 for e in chunk_puts), f"chunk PUT statuses {[e['status'] for e in chunk_puts]} are 201")
        offsets = [int(e["req_headers"].get("oc-chunk-offset", -1)) for e in chunk_puts]
        ctx.equal(sorted(offsets), [0, 104_857_600, 209_715_200], "OC-Chunk-Offset sequence")
        ctx.equal(sum(e["req_len"] for e in chunk_puts), size, "bytes sent equal file size")
    if moves:
        ctx.check(moves[0]["status"] in (201, 204), f"MOVE status {moves[0]['status']}")
        ctx.check(moves[0]["resp_headers"].get("oc-fileid"), "MOVE response has OC-FileId")
        ctx.check(moves[0]["resp_headers"].get("etag") or moves[0]["resp_headers"].get("oc-etag"), "MOVE response has ETag/OC-ETag")
        ctx.check("x-oc-mtime" in moves[0]["req_headers"], "MOVE carried X-OC-Mtime")
    ctx.equal(dav.sha256(remote + "/big.bin"), expected, "server content sha256 equals local")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after chunked upload", hashes=False)
    if mkcols:
        gone = dav.session.request("PROPFIND", dav.base + mkcols[0]["path"], headers={"Depth": "0"})
        ctx.equal(gone.status_code, 404, "upload folder is removed after the MOVE")
    other = ctx.local("b")
    run = ctx.sync(other, remote=remote, label="down", timeout=1500)
    clean_run(ctx, run, "download sync")
    ctx.equal(sha_file(os.path.join(other, "big.bin")), expected, "downloaded 300 MB content sha256")


def s06_resume_after_abort(ctx):
    dav = ctx.dav()
    remote = "/s06"
    dav.makedirs(remote)
    local = ctx.local("a")
    size = 300_000_000
    write_file(os.path.join(local, "big.bin"), size, 6)
    expected = sha_file(os.path.join(local, "big.bin"))
    env = dict(NO_DYNAMIC_CHUNKS)
    env.update({"OWNCLOUD_CHUNK_SIZE": "50000000", "OWNCLOUD_MIN_CHUNK_SIZE": "50000000", "OWNCLOUD_MAX_CHUNK_SIZE": "50000000"})

    def abort_in_third_chunk(method, path, sent):
        return method == "PUT" and bool(re.search(r"/uploads/[^/]+/[^/]+/00003$", path)) and sent >= 10_000_000

    first = ctx.sync(local, remote=remote, env=env, kill_when=abort_in_third_chunk, label="aborted", timeout=900)
    ctx.check(first.killed, "client was aborted while sending chunk 3")
    started = [e for e in first.entries if e["method"] == "MKCOL" and "/remote.php/dav/uploads/" in e["path"]]
    ctx.equal(len(started), 1, "first run created one upload folder")
    if not started:
        return
    folder = started[0]["path"]
    time.sleep(1)
    dav2 = ctx.dav()
    response = dav2.session.request("PROPFIND", dav2.base + folder, headers={"Depth": "1"})
    ctx.equal(response.status_code, 207, "upload folder survives the abort and can be listed")
    sizes = {}
    for chunk, length in re.findall(r"/(\d{5})</[dD]:href>.*?<[dD]:getcontentlength>(\d+)<", response.text, re.S):
        sizes[chunk] = int(length)
    ctx.note(f"chunks on server after abort: {sizes}")
    ctx.equal(sizes.get("00001"), 50_000_000, "chunk 1 complete on server")
    ctx.equal(sizes.get("00002"), 50_000_000, "chunk 2 complete on server")
    ctx.check("00003" not in sizes or sizes["00003"] == 50_000_000, f"a truncated chunk 3 must not be listed as a chunk (listed with {sizes.get('00003')})")
    ctx.check(not dav.exists(remote + "/big.bin"), "target file does not exist before the upload finished")
    second = ctx.sync(local, remote=remote, env=env, label="resumed", timeout=900)
    clean_run(ctx, second, "resumed sync")
    resent = [e["path"].rsplit("/", 1)[1] for e in second.entries if e["method"] == "PUT" and CHUNK.search(e["path"])]
    ctx.check("00001" not in resent and "00002" not in resent, f"chunks 1 and 2 are not sent again (sent {resent})")
    ctx.check(any(e["method"] == "PROPFIND" and e["path"] == folder for e in second.entries), "client listed the existing upload folder to resume")
    ctx.check(not any(e["method"] == "MKCOL" and "/uploads/" in e["path"] for e in second.entries), "no new upload folder was created")
    ctx.equal(dav.sha256(remote + "/big.bin"), expected, "assembled file sha256 equals local")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after resume", hashes=False)


def prepare_rename_tree(ctx, remote):
    dav = ctx.dav()
    dav.makedirs(remote)
    local = ctx.local("a")
    put_text(os.path.join(local, "a.txt"), "content of a\n" * 50, 1_700_000_000)
    put_text(os.path.join(local, "keep.txt"), "keep me\n" * 40, 1_700_000_000)
    put_text(os.path.join(local, "dirA/x.txt"), "x file\n" * 30, 1_700_000_000)
    write_file(os.path.join(local, "dirA/y.bin"), 120_000, 7)
    put_text(os.path.join(local, "dirA/nested/z.txt"), "z file\n" * 20, 1_700_000_000)
    put_text(os.path.join(local, "other/o.txt"), "other\n", 1_700_000_000)
    run = ctx.sync(local, remote=remote, label="setup")
    clean_run(ctx, run, "setup sync")
    settle(ctx, local, remote)
    return dav, local


def content_requests(run):
    return [e for e in run.entries if e["method"] in ("PUT", "GET") and "/remote.php/dav/files/" in e["path"]]


def s07_rename(ctx):
    remote = "/s07"
    dav, local = prepare_rename_tree(ctx, remote)
    before = {p: e for p, e in dav.tree(remote).items()}
    os.rename(os.path.join(local, "a.txt"), os.path.join(local, "b.txt"))
    os.rename(os.path.join(local, "dirA"), os.path.join(local, "dirB"))
    run = ctx.sync(local, remote=remote, label="local-rename")
    clean_run(ctx, run, "local rename sync")
    moves = [e for e in run.entries if e["method"] == "MOVE"]
    ctx.check(len(moves) >= 2, f"renames sent as MOVE (got {len(moves)})")
    ctx.check(all(e["status"] in (201, 204) for e in moves), f"MOVE statuses {[e['status'] for e in moves]}")
    ctx.check(not [e for e in content_requests(run) if e["method"] == "PUT"], "no file content was uploaded for a rename")
    after = dav.tree(remote)
    ctx.check("/s07/b.txt" in after and "/s07/a.txt" not in after, "server has b.txt and no a.txt")
    ctx.check("/s07/dirB/x.txt" in after and "/s07/dirA" not in after, "server has dirB with children and no dirA")
    ctx.equal(after["/s07/b.txt"].oc_id if "/s07/b.txt" in after else None, before["/s07/a.txt"].oc_id, "file id preserved across rename")
    ctx.equal(after["/s07/dirB"].oc_id if "/s07/dirB" in after else None, before["/s07/dirA"].oc_id, "folder id preserved across rename")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after local rename")
    inode = os.stat(os.path.join(local, "keep.txt")).st_ino
    dav.move(remote + "/keep.txt", remote + "/kept.txt")
    dav.move(remote + "/dirB", remote + "/dirC")
    run = ctx.sync(local, remote=remote, label="remote-rename")
    clean_run(ctx, run, "remote rename sync")
    ctx.check(not content_requests(run), f"no file content transferred for a remote rename: {[(e['method'], e['path']) for e in content_requests(run)][:4]}")
    ctx.check(os.path.exists(os.path.join(local, "kept.txt")) and not os.path.exists(os.path.join(local, "keep.txt")), "local file renamed")
    ctx.check(os.path.exists(os.path.join(local, "dirC/x.txt")) and not os.path.exists(os.path.join(local, "dirB")), "local folder renamed")
    if os.path.exists(os.path.join(local, "kept.txt")):
        ctx.equal(os.stat(os.path.join(local, "kept.txt")).st_ino, inode, "local file renamed in place (same inode)")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after remote rename")


def s08_move(ctx):
    remote = "/s08"
    dav, local = prepare_rename_tree(ctx, remote)
    before = dav.tree(remote)
    os.rename(os.path.join(local, "a.txt"), os.path.join(local, "other/a.txt"))
    os.rename(os.path.join(local, "dirA/nested"), os.path.join(local, "other/nested"))
    run = ctx.sync(local, remote=remote, label="local-move")
    clean_run(ctx, run, "local move sync")
    moves = [e for e in run.entries if e["method"] == "MOVE"]
    ctx.check(len(moves) >= 2, f"moves sent as MOVE (got {len(moves)})")
    ctx.check(not [e for e in content_requests(run) if e["method"] == "PUT"], "no file content uploaded for a move")
    after = dav.tree(remote)
    ctx.equal(after.get("/s08/other/a.txt").oc_id if "/s08/other/a.txt" in after else None, before["/s08/a.txt"].oc_id, "file id preserved across move")
    ctx.equal(after.get("/s08/other/nested/z.txt").oc_id if "/s08/other/nested/z.txt" in after else None, before["/s08/dirA/nested/z.txt"].oc_id, "child id preserved across folder move")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after local move")
    dav.move(remote + "/keep.txt", remote + "/dirA/keep.txt")
    dav.move(remote + "/other", remote + "/dirA/other")
    run = ctx.sync(local, remote=remote, label="remote-move")
    clean_run(ctx, run, "remote move sync")
    ctx.check(not content_requests(run), f"no file content transferred for a remote move: {[(e['method'], e['path']) for e in content_requests(run)][:4]}")
    ctx.check(os.path.exists(os.path.join(local, "dirA/keep.txt")) and os.path.exists(os.path.join(local, "dirA/other/nested/z.txt")), "local tree matches the remote move")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after remote move")


def s09_delete(ctx):
    remote = "/s09"
    dav, local = prepare_rename_tree(ctx, remote)
    os.remove(os.path.join(local, "a.txt"))
    shutil.rmtree(os.path.join(local, "dirA/nested"))
    run = ctx.sync(local, remote=remote, label="local-delete")
    clean_run(ctx, run, "local delete sync")
    deletes = [e for e in run.entries if e["method"] == "DELETE"]
    ctx.check(len(deletes) >= 2, f"deletes sent as DELETE (got {len(deletes)})")
    ctx.check(all(e["status"] in (200, 204, 404) for e in deletes), f"DELETE statuses {[e['status'] for e in deletes]}")
    tree = dav.tree(remote)
    ctx.check("/s09/a.txt" not in tree and "/s09/dirA/nested" not in tree and "/s09/dirA/nested/z.txt" not in tree, "deleted items are gone on the server")
    ctx.check("/s09/dirA/x.txt" in tree and "/s09/keep.txt" in tree, "siblings survive")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after local delete")
    dav.delete(remote + "/keep.txt")
    dav.delete(remote + "/dirA")
    run = ctx.sync(local, remote=remote, label="remote-delete")
    clean_run(ctx, run, "remote delete sync")
    ctx.check(not os.path.exists(os.path.join(local, "keep.txt")), "remote-deleted file removed locally")
    ctx.check(not os.path.exists(os.path.join(local, "dirA")), "remote-deleted folder removed locally")
    ctx.check(os.path.exists(os.path.join(local, "other/o.txt")), "untouched item still present")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after remote delete")


def s10_conflict(ctx):
    dav = ctx.dav()
    remote = "/s10"
    dav.makedirs(remote)
    local = ctx.local("a")
    put_text(os.path.join(local, "doc.txt"), "base version\n", 1_700_000_000)
    put_text(os.path.join(local, "untouched.txt"), "same\n", 1_700_000_000)
    clean_run(ctx, ctx.sync(local, remote=remote, label="setup"), "setup sync")
    settle(ctx, local, remote)
    base_etag = dav.stat(remote + "/doc.txt").etag
    local_text = "edited locally, a bit longer than before\n"
    remote_text = "edited on the server, noticeably much longer than the local edit\n"
    put_text(os.path.join(local, "doc.txt"), local_text, int(time.time()) + 100)
    dav.put(remote + "/doc.txt", remote_text.encode(), mtime=int(time.time()) + 200)
    ctx.check(dav.stat(remote + "/doc.txt").etag != base_etag, "server etag changes when the file is overwritten")
    run = ctx.sync(local, remote=remote, label="conflict")
    clean_run(ctx, run, "conflict sync")
    names = sorted(n for n in os.listdir(local) if not n.startswith(".sync") and not n.startswith("._sync"))
    conflicts = [n for n in names if CONFLICT_PATTERN.search(n)]
    ctx.equal(len(conflicts), 1, f"exactly one conflict copy in {names}")
    ctx.equal(open(os.path.join(local, "doc.txt")).read(), remote_text, "doc.txt holds the server version locally")
    if conflicts:
        ctx.equal(open(os.path.join(local, conflicts[0])).read(), local_text, "conflict copy holds the local edit")
        uploaded = [e for e in run.entries if e["method"] == "PUT" and e["path"].endswith(quote(conflicts[0]))]
        if uploaded:
            ctx.note(f"conflict upload headers: {uploaded[0]['req_headers']}")
    dav.put(remote + "/touch.txt", b"nudge so that the next run rediscovers the local conflict copy\n")
    settle(ctx, local, remote)
    capabilities = dav.ocs("GET", "/ocs/v1.php/cloud/capabilities?format=json")[1]
    uploads = bool(capabilities["ocs"]["data"]["capabilities"].get("uploadConflictFiles"))
    ctx.note(f"capability uploadConflictFiles={uploads} (capabilities.cpp:397, syncengine.cpp:605: conflict files are excluded from sync unless the server advertises it)")
    if conflicts:
        if uploads:
            ctx.equal(dav.get(remote + "/" + conflicts[0]).decode(), local_text, "conflict copy was uploaded with the local edit")
        else:
            ctx.check(not dav.exists(remote + "/" + conflicts[0]), "conflict copy stays local when uploadConflictFiles is not advertised")
    ctx.equal(dav.get(remote + "/doc.txt").decode(), remote_text, "doc.txt on the server is unchanged by the conflict")
    compare(ctx, local, dav, remote, "after conflict", skip=None if uploads else (lambda p: bool(CONFLICT_PATTERN.search(p))))
    put_text(os.path.join(local, "doc.txt"), "second edit, local only\n", int(time.time()) + 300)
    run = ctx.sync(local, remote=remote, label="after")
    clean_run(ctx, run, "ordinary edit after a conflict")
    ctx.equal(dav.get(remote + "/doc.txt").decode(), "second edit, local only\n", "ordinary edit uploads after the conflict is resolved")
    puts = [e for e in run.entries if e["method"] == "PUT" and e["path"].endswith("/doc.txt")]
    if puts:
        ctx.check("if-match" in puts[0]["req_headers"], f"overwrite sends If-Match (headers {puts[0]['req_headers']})")
        ctx.check(puts[0]["status"] in (201, 204), f"overwrite status {puts[0]['status']}")


def s11_many_small_files(ctx):
    dav = ctx.dav()
    remote = "/s11"
    dav.makedirs(remote)
    local = ctx.local("a")
    generator = random.Random(11)
    total = 2000
    for index in range(total):
        directory = f"d{index % 40:02d}/sub{(index // 40) % 5}"
        put_text(os.path.join(local, directory, f"file{index:04d}.dat"), generator.randbytes(generator.randint(1, 10_000)), 1_700_000_000 + index)
    run = ctx.sync(local, remote=remote, label="up", timeout=1700)
    if ctx.target != "control":
        clean_run(ctx, run, "upload sync")
    no_server_errors(ctx, run, "upload sync")
    ctx.note(f"2000 files uploaded in {run.seconds:.0f}s, requests {run.summary()}")
    files = [e for p, e in dav.tree(remote).items() if not e.is_dir]
    ctx.equal(len(files), total, "all 2000 files arrived on the server")
    bulk = [e for e in run.entries if e["method"] == "POST" and e["path"].endswith("/remote.php/dav/bulk")]
    puts = [e for e in run.entries if e["method"] == "PUT"]
    ctx.check(bulk or len(puts) >= total * 0.99, f"files sent either by bulk upload ({len(bulk)} POSTs) or single PUTs ({len(puts)})")
    settle(ctx, local, remote)
    compare(ctx, local, dav, remote, "after 2000-file upload")
    other = ctx.local("b")
    run = ctx.sync(other, remote=remote, label="down", timeout=1700)
    clean_run(ctx, run, "download sync")
    ctx.note(f"2000 files downloaded in {run.seconds:.0f}s, requests {run.summary()}")
    compare(ctx, other, dav, remote, "after 2000-file download", journal=False)


def s12_readonly_share(ctx):
    bob = ctx.dav("bob")
    alice = ctx.dav("alice")
    bob.makedirs("/ro_share/sub")
    bob.put("/ro_share/file1.txt", b"read only content\n", mtime=1_700_000_000)
    bob.put("/ro_share/sub/file2.txt", b"nested read only\n", mtime=1_700_000_000)
    bob.put("/ro_share/will-delete.txt", b"do not delete\n", mtime=1_700_000_000)
    status, body = bob.ocs("POST", "/ocs/v2.php/apps/files_sharing/api/v1/shares", data={"path": "/ro_share", "shareType": "0", "shareWith": ctx.users["alice"][0], "permissions": "1"})
    ok = status == 200 and isinstance(body, dict) and body.get("ocs", {}).get("meta", {}).get("statuscode") in (100, 200)
    if not ctx.check(ok, f"share creation via OCS answered {status} {str(body)[:200]}"):
        raise Blocked("cannot create the read-only share through the OCS shares API")
    deadline = time.time() + 20
    found = False
    while time.time() < deadline and not found:
        found = alice.exists("/ro_share")
        time.sleep(0.5)
    if not ctx.check(found, "received share appears in the recipient's files at /ro_share"):
        raise Blocked("share is not visible to the recipient")
    root = alice.stat("/ro_share")
    ctx.note(f"permissions of the read-only share root: {root.permissions!r}")
    ctx.check(not set("WCK") & set(root.permissions), f"read-only share root has no W/C/K permission letters ({root.permissions!r})")
    ctx.check(root.permissions != "", "share root has oc:permissions")
    file_entry = alice.stat("/ro_share/file1.txt")
    ctx.check(not set("WDNV") & set(file_entry.permissions), f"file in read-only share has no W/D/N/V ({file_entry.permissions!r})")
    local = ctx.local("a")
    run = ctx.sync(local, remote="/ro_share", label="down")
    clean_run(ctx, run, "initial download of the share")
    ctx.check(os.path.exists(os.path.join(local, "sub/file2.txt")), "share content downloaded")
    put_text(os.path.join(local, "file1.txt"), "tampered locally\n", int(time.time()) + 50)
    put_text(os.path.join(local, "new-file.txt"), "must not upload\n")
    put_text(os.path.join(local, "newdir/inner.txt"), "must not upload either\n")
    os.remove(os.path.join(local, "will-delete.txt"))
    run = ctx.sync(local, remote="/ro_share", label="mutate")
    writes = [(e["method"], e["path"], e["status"]) for e in run.entries if e["method"] in ("PUT", "DELETE", "MKCOL", "MOVE", "POST")]
    ctx.check(not writes, f"client sent no write requests into the read-only share: {writes[:5]}")
    ctx.equal(bob.get("/ro_share/file1.txt"), b"read only content\n", "owner's file unchanged")
    ctx.check(bob.exists("/ro_share/will-delete.txt"), "owner's file not deleted")
    ctx.check(not bob.exists("/ro_share/new-file.txt") and not bob.exists("/ro_share/newdir"), "new local items not created on the server")
    ctx.equal(open(os.path.join(local, "file1.txt"), "rb").read(), b"read only content\n", "local modification of a read-only file is reverted")
    ctx.check(os.path.exists(os.path.join(local, "will-delete.txt")), "locally deleted read-only file is restored")


def s13_quota_exceeded(ctx):
    dav = ctx.dav("carol")
    dav.makedirs("/s13")
    root = dav.stat("/")
    try:
        available = int(float(root.quota_available))
    except ValueError:
        available = -3
    ctx.note(f"carol quota-available-bytes={root.quota_available!r} quota-used-bytes={root.quota_used!r}")
    if available <= 0:
        raise Blocked(f"carol has no finite positive quota (quota-available-bytes={root.quota_available!r})")
    first = int(available * 0.6)
    second = int(available * 0.6)
    remote = "/s13"
    dav.makedirs(remote)
    local = ctx.local("a")
    write_file(os.path.join(local, "within.bin"), first, 13)
    run = ctx.sync(local, who="carol", remote=remote, label="within")
    clean_run(ctx, run, "upload within quota")
    ctx.equal(dav.stat(remote + "/within.bin").size, first, "file within quota stored")
    left = dav.stat("/").quota_available
    ctx.note(f"quota-available-bytes after first upload: {left}")
    direct = dav.request("PUT", "/s13-direct.bin", data=os.urandom(second))
    ctx.equal(direct.status_code, 507, "direct PUT beyond quota answers 507 Insufficient Storage")
    ctx.check(not dav.exists("/s13-direct.bin"), "rejected PUT leaves no file behind")
    write_file(os.path.join(local, "over.bin"), second, 14)
    write_file(os.path.join(local, "small-after.txt"), 100, 15)
    run = ctx.sync(local, who="carol", remote=remote, label="over")
    attempted = [e for e in run.entries if e["method"] == "PUT" and "over.bin" in e["path"]]
    ctx.note(f"over-quota upload attempts: {[(e['status'], e['req_len']) for e in attempted]}; exit code {run.returncode}")
    ctx.check(not dav.exists(remote + "/over.bin"), "over-quota file is not on the server")
    ctx.equal(dav.stat(remote + "/within.bin").size, first, "earlier file intact")
    ctx.note(f"small file uploaded after quota failure: {dav.exists(remote + '/small-after.txt')}")
    ctx.check(run.returncode != 0 or not attempted, "client reports an error (non-zero exit) for the over-quota file")


def s14_second_sync_no_transfers(ctx):
    dav = ctx.dav()
    remote = "/s14"
    dav.makedirs(remote + "/server/inner")
    generator = random.Random(14)
    for index in range(20):
        dav.put(f"{remote}/server/inner/s{index}.bin", generator.randbytes(generator.randint(0, 50_000)), mtime=1_700_000_000 + index)
    local = ctx.local("a")
    for index in range(30):
        put_text(os.path.join(local, f"client/d{index % 5}/f{index}.dat"), generator.randbytes(generator.randint(0, 50_000)), 1_700_000_500 + index)
    for name in ("empty-1", "empty-2"):
        put_text(os.path.join(local, "client", name), b"")
    put_text(os.path.join(local, "client/ünï cödé 日本.txt"), "unicode\n")
    first = ctx.sync(local, remote=remote, label="first")
    clean_run(ctx, first, "first sync")
    ctx.check(len(first.transfers()) > 40, f"first sync transfers data ({len(first.transfers())} requests)")
    before = {p: e.etag for p, e in dav.tree(remote).items()}
    second = ctx.sync(local, remote=remote, label="second")
    clean_run(ctx, second, "second sync")
    ctx.equal(second.transfers(), [], "second sync issues no PUT/GET/MKCOL/DELETE/MOVE")
    after = {p: e.etag for p, e in dav.tree(remote).items()}
    ctx.check(before == after, "reading does not change any etag on the server")
    third = ctx.sync(local, remote=remote, label="third")
    clean_run(ctx, third, "third sync")
    ctx.equal(third.transfers(), [], "third sync issues no transfers")
    ctx.note(f"second sync requests {second.summary()}, third {third.summary()}")
    compare(ctx, local, dav, remote, "steady state")


ALL = [
    ("s01_first_sync_down_and_up", s01_first_sync_down_and_up),
    ("s02_nested_folders", s02_nested_folders),
    ("s03_unicode_spaces_special_names", s03_names),
    ("s04_empty_files", s04_empty_files),
    ("s05_chunked_upload_300mb", s05_chunked_300mb),
    ("s06_resume_after_aborted_upload", s06_resume_after_abort),
    ("s07_local_and_remote_rename", s07_rename),
    ("s08_local_and_remote_move", s08_move),
    ("s09_local_and_remote_delete", s09_delete),
    ("s10_conflict_both_sides_changed", s10_conflict),
    ("s11_2000_small_files", s11_many_small_files),
    ("s12_read_only_share", s12_readonly_share),
    ("s13_quota_exceeded", s13_quota_exceeded),
    ("s14_second_sync_no_transfers", s14_second_sync_no_transfers),
]
