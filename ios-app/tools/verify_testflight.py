"""Validate manual TestFlight inputs and inspect the IPA before any upload."""
import argparse
import os
import plistlib
import re
import shlex
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

def settings():
    build = os.getenv("META_BUILD_NUMBER", "")
    if not re.fullmatch(r"[1-9][0-9]{0,3}", build) or int(build) < 2:
        raise ValueError("META_BUILD_NUMBER: set the next unused integer from 2 to 9999")
    values = {k: os.environ[k] for k in
              ("APP_BUNDLE_ID", "APPLE_TEAM_ID", "META_ROOM_URL", "META_PRIVACY_URL", "META_SUPPORT_URL")}
    if any(urlsplit(values[k]).query or urlsplit(values[k]).fragment for k in
           ("META_ROOM_URL", "META_PRIVACY_URL", "META_SUPPORT_URL")):
        raise ValueError("Use permanent HTTPS links, without tokens, queries or fragments")
    return values | {"META_BUILD_NUMBER": build}

def configure_project(path, values):
    # Profile discovery must see the real signing identity before archive.
    src = path.read_text(encoding="utf-8")
    for old, new in [
        ("PRODUCT_BUNDLE_IDENTIFIER: com.example.jomonmeta.preflight",
         f"PRODUCT_BUNDLE_IDENTIFIER: {values['APP_BUNDLE_ID']}"),
        ('DEVELOPMENT_TEAM: ""', f"DEVELOPMENT_TEAM: {values['APPLE_TEAM_ID']}"),
    ]:
        if src.count(old) != 1:
            raise ValueError(f"Missing or ambiguous XcodeGen setting: {old.split(':')[0]}")
        src = src.replace(old, new)
    path.write_text(src, encoding="utf-8")

def verify_ipa(path, values):
    with zipfile.ZipFile(path) as ipa:
        matches = [n for n in ipa.namelist() if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", n)]
        if len(matches) != 1:
            raise ValueError("Expected one iOS application in the IPA")
        name = matches[0]
        info = plistlib.loads(ipa.read(name))
        prefix = name.removesuffix("Info.plist")
        if any(prefix + artifact not in ipa.namelist() for artifact in
               ("embedded.mobileprovision", "_CodeSignature/CodeResources", "Assets.car")):
            raise ValueError("Expected provisioning, code signature and compiled assets")
        sdk = re.fullmatch(r"iphoneos(\d+)(?:\.\d+)*", info.get("DTSDKName", ""))
        if not sdk or int(sdk[1]) < 27:
            raise ValueError("Expected an iPhoneOS 27+ SDK build")
        expected = {
            "MinimumOSVersion": "15.0",
            "CFBundleDisplayName": "竪穴式生住居",
            "CFBundleDevelopmentRegion": "ja",
            "CFBundleLocalizations": ["ja"],
            "CFBundleIdentifier": values["APP_BUNDLE_ID"],
            "CFBundleShortVersionString": "0.1.1",
            "UIBackgroundModes": ["audio"],
            "CFBundleVersion": values["META_BUILD_NUMBER"],
            "MetaRoomURL": values["META_ROOM_URL"],
            "MetaPrivacyURL": values["META_PRIVACY_URL"],
            "MetaSupportURL": values["META_SUPPORT_URL"],
        }
        for key, value in expected.items():
            if info.get(key) != value:
                raise ValueError(f"IPA setting mismatch: {key}")
        print(f"Validated IPA settings: {info['CFBundleShortVersionString']} ({info['CFBundleVersion']}) {info['DTSDKName']}")

if __name__ == "__main__":
    from preflight import check
    p = argparse.ArgumentParser()
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--xcargs", action="store_true")
    mode.add_argument("--ipa")
    mode.add_argument("--configure-project", type=Path)
    args = p.parse_args()
    try:
        check(True)
        v = settings()
        if args.xcargs:
            keys = {"APP_BUNDLE_ID": "PRODUCT_BUNDLE_IDENTIFIER", "APPLE_TEAM_ID": "DEVELOPMENT_TEAM",
                    "META_BUILD_NUMBER": "CURRENT_PROJECT_VERSION"}
            print(shlex.join([f"{keys.get(key, key)}={value}" for key, value in v.items()]))
        elif args.ipa:
            verify_ipa(args.ipa, v)
        elif args.configure_project:
            configure_project(args.configure_project, v)
            print("XcodeGen signing settings prepared")
        else:
            print("TestFlight inputs validated")
    except (KeyError, ValueError, OSError, zipfile.BadZipFile) as exc:
        p.exit(1, f"{exc}\n")
