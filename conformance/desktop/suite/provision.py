import secrets
import time

from .dav import Dav

USERS = ("alice", "bob", "carol")


def credentials_from_environment(environment):
    users = {}
    for name in USERS:
        value = environment.get(f"SUITE_USER_{name.upper()}")
        if not value:
            raise SystemExit(f"missing SUITE_USER_{name.upper()}=login:password")
        login, password = value.split(":", 1)
        users[name] = (login, password)
    return users


def provision_with_ocs(base_url, admin_login, admin_password, quota_label):
    admin = Dav(base_url, admin_login, admin_password)
    suffix = secrets.token_hex(3)
    users = {}
    for name in USERS:
        login = f"{name}{suffix}"
        password = secrets.token_urlsafe(18)
        status, body = admin.ocs("POST", "/ocs/v1.php/cloud/users?format=json", data={"userid": login, "password": password})
        ok = status == 200 and isinstance(body, dict) and body["ocs"]["meta"]["statuscode"] == 100
        if not ok:
            raise SystemExit(f"cannot create user {login}: {status} {body}")
        users[name] = (login, password)
    status, body = admin.ocs("PUT", f"/ocs/v1.php/cloud/users/{users['carol'][0]}?format=json", data={"key": "quota", "value": quota_label})
    if status != 200:
        raise SystemExit(f"cannot set quota: {status} {body}")
    time.sleep(1)
    return users
