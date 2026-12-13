"""Allocate the next build using the existing Codemagic ASC integration."""
import json
import os
import re
import subprocess
import sys

MIN_UPLOADED_BUILD = 10

def run_cli(*args):
    return subprocess.check_output(["app-store-connect", *args], text=True).strip()

def next_number(bundle, run=run_cli):
    apps = json.loads(run("apps", "list", "--bundle-id-identifier", bundle, "--strict-match-identifier", "--json"))
    matches = [a for a in apps if a.get("attributes", {}).get("bundleId") == bundle]
    if len(matches) != 1 or not re.fullmatch(r"[0-9]+", str(matches[0].get("id", ""))):
        raise ValueError("Expected exactly one App Store Connect app for the configured bundle ID")
    app_id = str(matches[0]["id"])
    raw = run("get-latest-testflight-build-number", "--platform", "IOS", app_id)
    if not re.fullmatch(r"[0-9]+", raw):
        raise ValueError("Cannot verify latest TestFlight build number; refusing to guess")
    number = max(MIN_UPLOADED_BUILD, int(raw)) + 1
    if number > 9999:
        raise ValueError("Build number exceeds supported range")
    return number

if __name__ == "__main__":
    try:
        print(next_number(os.environ["APP_BUNDLE_ID"]))
    except (ValueError, KeyError, TypeError, OSError, subprocess.CalledProcessError) as exc:
        sys.exit(f"Build number allocation failed: {exc}")
