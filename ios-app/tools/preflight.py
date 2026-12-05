"""Fail closed on non-HTTPS configuration; reject placeholders for release."""
import argparse
import ipaddress
import os
import re
from urllib.parse import urlsplit

APPROVED_TESTFLIGHT_ROOM = "https://kimura-jane.github.io/meta/"
LIVE_WEB_HOSTS = {"meta-bf3.pages.dev", "kimura-jane.github.io"}
EXAMPLE_DOMAINS = {"example.com", "example.org", "example.net", "invalid", "localhost"}

def hostname(url: str, label: str, release: bool) -> str:
    if not url:
        if release:
            raise ValueError(f"{label}: required for release")
        return ""
    if url != url.strip() or any(c.isspace() for c in url):
        raise ValueError(f"{label}: invalid whitespace")
    parts = urlsplit(url)
    if parts.scheme != "https" or not parts.hostname or parts.username is not None or parts.password is not None:
        raise ValueError(f"{label}: expected an HTTPS URL with no embedded credentials")
    if parts.port not in (None, 443):
        raise ValueError(f"{label}: use HTTPS on the default port")
    host = parts.hostname.lower().rstrip(".")
    if not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z0-9-]+", host):
        raise ValueError(f"{label}: expected a DNS hostname")
    if release:
        try:
            ipaddress.ip_address(host)
        except ValueError:
            pass
        else:
            raise ValueError(f"{label}: use a public DNS hostname")
        if any(host == d or host.endswith("." + d) for d in EXAMPLE_DOMAINS) or host.endswith((".test", ".local")):
            raise ValueError(f"{label}: development address is not for release")
    return host

def check(release: bool) -> None:
    room = hostname(os.getenv("META_ROOM_URL", ""), "META_ROOM_URL", release)
    if room in LIVE_WEB_HOSTS and not (
        release and os.getenv("META_ALLOW_PUBLIC_TESTFLIGHT_ROOM") == "1"
        and os.getenv("META_ROOM_URL") == APPROVED_TESTFLIGHT_ROOM
    ):
        raise ValueError("META_ROOM_URL: do not connect the iOS draft to the current public room")
    for key in ("META_PRIVACY_URL", "META_SUPPORT_URL"):
        hostname(os.getenv(key, ""), key, release)
    if release:
        bundle = os.getenv("APP_BUNDLE_ID", "")
        if not re.fullmatch(r"[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+){2,}", bundle) or bundle.startswith("com.example."):
            raise ValueError("APP_BUNDLE_ID: use your registered Apple bundle ID")
        if not re.fullmatch(r"[A-Z0-9]{10}", os.getenv("APPLE_TEAM_ID", "")):
            raise ValueError("APPLE_TEAM_ID: use your actual Apple Developer Team ID")

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--release", action="store_true")
    args = p.parse_args()
    try:
        check(args.release)
    except ValueError as ex:
        p.exit(1, f"{ex}\n")
    print("iOS configuration check passed")
