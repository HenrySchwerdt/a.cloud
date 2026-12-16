import json
import re
from xml.etree import ElementTree

NS = {"d": "DAV:", "oc": "http://owncloud.org/ns", "nc": "http://nextcloud.org/ns"}
FAIL = "FAIL"
WARN = "WARN"


class Problems:
    def __init__(self):
        self.items = []

    def fail(self, message):
        self.items.append((FAIL, message))

    def warn(self, message):
        self.items.append((WARN, message))

    def failures(self):
        return [m for level, m in self.items if level == FAIL]

    def warnings(self):
        return [m for level, m in self.items if level == WARN]


def load_json(response, problems, label):
    try:
        return json.loads(response.body.decode("utf-8"))
    except Exception as error:
        problems.fail(f"{label}: body is not JSON ({error}); first bytes {response.body[:80]!r}")
        return None


def java_get_boolean(value):
    return isinstance(value, bool) or (isinstance(value, str) and value.lower() in ("true", "false"))


def java_get_int(value):
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return True
    if isinstance(value, float):
        return True
    return isinstance(value, str) and re.fullmatch(r"-?\d+", value) is not None


def java_get_string(value):
    return value is not None and not isinstance(value, (dict, list)) or isinstance(value, (dict, list))


def swift_type(value, expected):
    if value is None:
        return True
    if expected is bool:
        return isinstance(value, bool)
    if expected is int:
        return isinstance(value, int) and not isinstance(value, bool)
    if expected is str:
        return isinstance(value, str)
    if expected == "strings":
        return isinstance(value, list) and all(isinstance(v, str) for v in value)
    return isinstance(value, dict)


OWNCLOUD_VERSION_UNPARSEABLE = re.compile(r"[^\d.]")


def android_version_valid(text):
    dots = text.count(".")
    padded = text + ".0" * max(0, 3 - dots)
    digits = OWNCLOUD_VERSION_UNPARSEABLE.sub("", padded)
    try:
        [int(part) for part in digits.split(".")[:4]]
        return True
    except ValueError:
        return False


def android_status(response):
    problems = Problems()
    if response.status != 200:
        problems.fail(f"GetStatusRemoteOperation accepts only HTTP 200, got {response.status}")
        return problems
    data = load_json(response, problems, "status.php")
    if not isinstance(data, dict):
        return problems
    installed = data.get("installed")
    if not java_get_boolean(installed):
        problems.fail(f"`installed` must be a boolean (getBoolean throws JSONException => INSTANCE_NOT_CONFIGURED), got {installed!r}")
    elif installed is not True and str(installed).lower() != "true":
        problems.fail("`installed` is false => INSTANCE_NOT_CONFIGURED")
    version = data.get("version")
    if not isinstance(version, str):
        problems.fail(f"`version` must be a string (getString), got {version!r}")
    elif not android_version_valid(version):
        problems.fail(f"`version` {version!r} not parseable by OwnCloudVersion => BAD_OC_VERSION")
    if "extendedSupport" in data and not java_get_boolean(data["extendedSupport"]):
        problems.fail("`extendedSupport` present but not boolean")
    if data.get("maintenance") is True:
        problems.warn("maintenance=true: ios/desktop show maintenance mode")
    return problems


def android_auth_probe(response):
    problems = Problems()
    if response.status in (401, 403):
        header = response.header("www-authenticate", "")
        if "basic" not in header.lower():
            problems.fail(f"HEAD /remote.php/dav answered {response.status} but WWW-Authenticate {header!r} has no `basic` => AuthenticationMethod.UNKNOWN")
    elif response.status != 200:
        problems.fail(f"HEAD /remote.php/dav without credentials must be 401/403 (basic) or 200, got {response.status}")
    return problems


def login_init(response, client):
    problems = Problems()
    if not 200 <= response.status < 300:
        problems.fail(f"login flow init needs a 2xx status, got {response.status}")
        return problems, None
    data = load_json(response, problems, "login/v2")
    if not isinstance(data, dict):
        return problems, None
    poll = data.get("poll")
    if not isinstance(poll, dict):
        problems.fail("`poll` object missing")
        return problems, None
    token = poll.get("token")
    endpoint = poll.get("endpoint")
    login = data.get("login")
    for name, value in (("poll.token", token), ("poll.endpoint", endpoint), ("login", login)):
        if not isinstance(value, str) or not value:
            problems.fail(f"`{name}` must be a non-empty string, got {value!r}")
    if isinstance(endpoint, str) and not endpoint.startswith(("http://", "https://")):
        problems.fail(f"poll.endpoint must be an absolute URL, got {endpoint!r}")
    if isinstance(login, str) and not login.startswith(("http://", "https://")):
        problems.fail(f"login must be an absolute URL, got {login!r}")
    return problems, data


def poll_pending(response):
    problems = Problems()
    if response.status != 404:
        problems.fail(f"poll before the user approved must answer 404 (clients keep polling), got {response.status}")
    return problems


def poll_done(response):
    problems = Problems()
    if response.status != 200:
        problems.fail(f"poll after approval must answer 200, got {response.status}")
        return problems, None
    data = load_json(response, problems, "login/v2/poll")
    if isinstance(data, dict):
        for name in ("server", "loginName", "appPassword"):
            if not isinstance(data.get(name), str) or not data.get(name):
                problems.fail(f"`{name}` must be a non-empty string")
    return problems, data


def ocs_envelope(data, problems, wanted_status=None):
    if not isinstance(data, dict) or not isinstance(data.get("ocs"), dict):
        problems.fail("body has no `ocs` object")
        return None, None
    meta = data["ocs"].get("meta")
    if not isinstance(meta, dict):
        problems.fail("ocs.meta missing")
        return None, None
    if wanted_status and meta.get("statuscode") not in wanted_status:
        problems.fail(f"ocs.meta.statuscode {meta.get('statuscode')!r} not in {wanted_status}")
    return meta, data["ocs"].get("data")


def android_capabilities(response):
    problems = Problems()
    if response.status not in (200, 304):
        problems.fail(f"capabilities must answer 200 (or 304 for If-None-Match), got {response.status}")
        return problems
    data = load_json(response, problems, "capabilities")
    meta, body = ocs_envelope(data, problems, (200,))
    if meta is None:
        return problems
    if str(meta.get("status", "")).lower() != "ok":
        problems.fail(f"meta.status must be 'ok', got {meta.get('status')!r}")
    if "message" not in meta:
        problems.fail("meta.message key missing (getString throws JSONException)")
    if not isinstance(body, dict):
        problems.fail("ocs.data missing")
        return problems
    version = body.get("version")
    if version is not None:
        if not isinstance(version, dict):
            problems.fail("data.version is not an object")
        else:
            for key in ("major", "minor", "micro"):
                if not java_get_int(version.get(key)):
                    problems.fail(f"data.version.{key} must be an integer (getInt), got {version.get(key)!r}")
            for key in ("string", "edition"):
                if key not in version:
                    problems.fail(f"data.version.{key} missing (getString throws)")
            if "extendedSupport" in version and not java_get_boolean(version["extendedSupport"]):
                problems.fail("data.version.extendedSupport not boolean")
    else:
        problems.warn("data.version missing: android falls back to the status.php version only")
    caps = body.get("capabilities")
    if not isinstance(caps, dict):
        problems.warn("data.capabilities missing: android keeps defaults")
        return problems
    check_android_blocks(caps, problems)
    return problems


def need(problems, container, path, kind):
    value = container.get(path)
    checker = {"bool": java_get_boolean, "int": java_get_int, "string": lambda v: v is not None}[kind]
    if path not in container or not checker(value):
        problems.fail(f"capabilities `{path}` must be present as {kind} (org.json get{kind.capitalize()}), got {value!r}")
        return False
    return True


def check_android_blocks(caps, problems):
    core = caps.get("core")
    if core is not None:
        if not isinstance(core, dict) or not java_get_int(core.get("pollinterval")):
            problems.fail("capabilities.core.pollinterval must be an integer when `core` is present")
        elif "mod-rewrite-working" in core and not java_get_boolean(core["mod-rewrite-working"]):
            problems.fail("core.mod-rewrite-working must be boolean")
    sharing = caps.get("files_sharing")
    if isinstance(sharing, dict):
        need(problems, sharing, "resharing", "bool")
        if "api_enabled" in sharing and not java_get_boolean(sharing["api_enabled"]):
            problems.fail("files_sharing.api_enabled must be boolean")
        public = sharing.get("public")
        if public is not None:
            if not isinstance(public, dict) or not need(problems, public, "enabled", "bool"):
                pass
            else:
                password = public.get("password")
                if password is not None:
                    need(problems, password, "enforced", "bool")
                expire = public.get("expire_date")
                if expire is not None:
                    need(problems, expire, "enabled", "bool")
        user = sharing.get("user")
        if user is not None:
            need(problems, user, "send_mail", "bool")
        federation = sharing.get("federation")
        if federation is not None:
            need(problems, federation, "outgoing", "bool")
            need(problems, federation, "incoming", "bool")
    files = caps.get("files")
    if isinstance(files, dict):
        need(problems, files, "bigfilechunking", "bool")
        for key in ("undelete", "versioning"):
            if key in files and not java_get_boolean(files[key]):
                problems.fail(f"files.{key} must be boolean")
        if "locking" in files and not isinstance(files["locking"], (str, int, float)) or isinstance(files.get("locking"), bool):
            problems.fail(f"files.locking must be a string such as \"1.0\", got {files.get('locking')!r}")
        chunked = files.get("chunked_upload")
        if chunked is not None and "max_size" in chunked and not java_get_int(chunked["max_size"]):
            problems.fail("files.chunked_upload.max_size must be an integer")
        for key in ("forbidden_filename_characters", "forbidden_filenames", "forbidden_filename_extensions", "forbidden_filename_basenames"):
            if key in files and not isinstance(files[key], list):
                problems.fail(f"files.{key} must be an array")
        direct = files.get("directEditing")
        if direct is not None and "etag" not in direct:
            problems.fail("files.directEditing.etag missing (getString throws)")
    theming = caps.get("theming")
    if isinstance(theming, dict):
        for key in ("name", "slogan", "color"):
            if key not in theming:
                problems.fail(f"theming.{key} missing (getString throws JSONException, whole capabilities parse fails)")
    notifications = caps.get("notifications")
    if notifications is not None:
        if not isinstance(notifications, dict) or not isinstance(notifications.get("ocs-endpoints"), list):
            problems.fail("notifications.ocs-endpoints must be an array when `notifications` is present")
    e2e = caps.get("end-to-end-encryption")
    if e2e is not None:
        need(problems, e2e, "enabled", "bool")
        if "api-version" not in e2e:
            problems.fail("end-to-end-encryption.api-version missing (getString throws)")
    status = caps.get("user_status")
    if status is not None:
        need(problems, status, "enabled", "bool")
        need(problems, status, "supports_emoji", "bool")
    docs = caps.get("richdocuments")
    if docs is not None and not isinstance(docs.get("mimetypes"), list):
        problems.fail("richdocuments.mimetypes must be an array when richdocuments is present")


def ios_capabilities(response):
    problems = Problems()
    if not 200 <= response.status < 300:
        problems.fail(f"capabilities must be 2xx, got {response.status}")
        return problems
    data = load_json(response, problems, "capabilities")
    meta, body = ocs_envelope(data, problems)
    if meta is None:
        return problems
    for key, kind in (("status", str), ("message", str), ("statuscode", int)):
        if not swift_type(meta.get(key), kind):
            problems.fail(f"ocs.meta.{key} has the wrong JSON type for Codable: {meta.get(key)!r}")
    if not isinstance(body, dict):
        problems.fail("ocs.data missing")
        return problems
    version = body.get("version")
    if not isinstance(version, dict):
        problems.fail("data.version missing (non-optional in Codable => capabilities decoding fails => invalidData)")
    else:
        for key, kind in (("string", str), ("minor", int), ("micro", int), ("major", int)):
            if key not in version or version[key] is None or not swift_type(version[key], kind):
                problems.fail(f"data.version.{key} must be a {kind.__name__}, got {version.get(key)!r}")
    caps = body.get("capabilities")
    if not isinstance(caps, dict):
        problems.fail("data.capabilities missing (non-optional)")
        return problems
    check_ios_blocks(caps, problems)
    return problems


IOS_SCHEMAS = {
    "downloadlimit": {"enabled": bool, "defaultLimit": int},
    "sharing": {"api_versions": "strings"},
    "files_sharing": {"api_enabled": bool, "group_sharing": bool, "resharing": bool, "default_permissions": int, "public": dict},
    "theming": {k: str for k in ("color", "color-element", "color-text", "color-element-bright", "color-element-dark", "name", "slogan", "url", "logo", "background", "logoheader", "favicon")}
    | {"background-default": bool, "background-plain": bool},
    "end-to-end-encryption": {"enabled": bool, "api-version": str, "keys-exist": bool},
    "richdocuments": {"mimetypes": "strings", "direct_editing": bool},
    "activity": {"apiv2": "strings"},
    "notifications": {"ocs-endpoints": "strings"},
    "terms_of_service": {"enabled": bool, "term_uuid": str},
    "files": {
        "undelete": bool,
        "api-feature-lock-type": bool,
        "locking": str,
        "comments": bool,
        "versioning": bool,
        "directEditing": dict,
        "bigfilechunking": bool,
        "version_deletion": bool,
        "version_labeling": bool,
        "windows_compatible_filenames": bool,
        "forbidden_filenames": "strings",
        "forbidden_filename_basenames": "strings",
        "forbidden_filename_characters": "strings",
        "forbidden_filename_extensions": "strings",
    },
}


def check_ios_blocks(caps, problems):
    for block, schema in IOS_SCHEMAS.items():
        value = caps.get(block)
        if value is None:
            continue
        if not isinstance(value, dict):
            problems.fail(f"capabilities.{block} must be an object for Codable")
            continue
        for key, kind in schema.items():
            if key in value and not swift_type(value[key], kind):
                problems.fail(f"capabilities.{block}.{key} has the wrong JSON type for Swift Codable (expected {kind if isinstance(kind, str) else kind.__name__}, got {value[key]!r}); the whole capabilities decode fails")
    public = (caps.get("files_sharing") or {}).get("public")
    if isinstance(public, dict) and not isinstance(public.get("enabled"), bool):
        problems.fail("files_sharing.public.enabled is non-optional Bool in Codable")


def user_info(response, expected_login, client):
    problems = Problems()
    if response.status != 200:
        problems.fail(f"cloud/user must answer 200, got {response.status}")
        return problems
    data = load_json(response, problems, "cloud/user")
    meta, body = ocs_envelope(data, problems, (200,) if client == "ios" or client == "android" else (100, 200))
    if meta is None:
        return problems
    if not isinstance(body, dict):
        problems.fail("ocs.data missing")
        return problems
    if str(body.get("id", "")).lower() != expected_login.lower():
        problems.fail(f"data.id {body.get('id')!r} must equal the login name {expected_login!r} (desktop forces a new login otherwise)")
    if not isinstance(body.get("display-name"), str):
        problems.warn("data.display-name missing: client shows the id")
    quota = body.get("quota")
    if not isinstance(quota, dict):
        problems.warn("data.quota missing: quota bar shows nothing (android treats absent quota as unavailable)")
    else:
        for key in ("used", "quota", "free", "total"):
            if key not in quota:
                problems.warn(f"data.quota.{key} missing")
    return problems


def parse_multistatus(response, problems, client):
    if response.status != 207:
        problems.fail(f"PROPFIND must answer 207, got {response.status}")
        return []
    content_type = response.header("content-type", "")
    if client == "desktop" and not re.search(r"(application|text)/xml; charset=\"?utf-8\"?", content_type, re.I):
        problems.fail(f"desktop requires Content-Type `application/xml; charset=utf-8`, got {content_type!r}")
    try:
        root = ElementTree.fromstring(response.body)
    except ElementTree.ParseError as error:
        problems.fail(f"multistatus is not well-formed XML: {error}")
        return []
    entries = []
    for node in root.findall("d:response", NS):
        entry = {"href": node.findtext("d:href", namespaces=NS), "props": {}, "missing": set()}
        for propstat in node.findall("d:propstat", NS):
            status = propstat.findtext("d:status", namespaces=NS) or ""
            if not status.startswith("HTTP/1.1 200"):
                if client == "desktop" and status.startswith("HTTP/") is False:
                    problems.fail(f"propstat status {status!r} is not an HTTP status line")
                for prop in propstat.find("d:prop", NS) or []:
                    entry["missing"].add(prop.tag)
                continue
            for prop in propstat.find("d:prop", NS) or []:
                entry["props"][prop.tag] = prop
        entries.append(entry)
    return entries


def text_of(entry, tag):
    node = entry["props"].get(tag)
    return None if node is None else (node.text or "")


DAV = "{DAV:}"
OC = "{http://owncloud.org/ns}"
NC = "{http://nextcloud.org/ns}"


def browse_entries(response, client):
    problems = Problems()
    entries = parse_multistatus(response, problems, client)
    if not entries:
        problems.fail("multistatus has no <d:response>")
        return problems, []
    for entry in entries:
        href = entry["href"] or ""
        etag = text_of(entry, DAV + "getetag")
        if etag is None:
            problems.fail(f"{href}: getetag missing (desktop: item error; ios/android: no change detection)")
        elif etag.strip('"') == "":
            problems.fail(f"{href}: getetag empty")
        resource = entry["props"].get(DAV + "resourcetype")
        is_dir = resource is not None and resource.find("d:collection", NS) is not None
        if text_of(entry, OC + "id") in (None, ""):
            (problems.fail if client in ("desktop", "ios") else problems.warn)(f"{href}: oc:id missing ({'desktop skips the item with an error; ios uses it as primary key' if client != 'android' else 'android remoteId null'})")
        if text_of(entry, OC + "fileid") in (None, ""):
            problems.warn(f"{href}: oc:fileid missing")
        if text_of(entry, OC + "permissions") in (None, ""):
            (problems.fail if client == "desktop" else problems.warn)(f"{href}: oc:permissions missing")
        if not is_dir and text_of(entry, DAV + "getcontentlength") in (None, ""):
            (problems.fail if client == "desktop" else problems.warn)(f"{href}: getcontentlength missing for a file")
        if text_of(entry, DAV + "getlastmodified") in (None, ""):
            problems.warn(f"{href}: getlastmodified missing")
        elif not re.fullmatch(r"[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT", text_of(entry, DAV + "getlastmodified")):
            problems.fail(f"{href}: getlastmodified {text_of(entry, DAV + 'getlastmodified')!r} is not RFC 1123 `EEE, dd MMM yyyy HH:mm:ss GMT` (ios date format, desktop RFC2822)")
        if is_dir and text_of(entry, OC + "size") in (None, ""):
            problems.warn(f"{href}: oc:size missing on a folder")
    return problems, entries
