"""Resolve TestFlight signing values from the provisioning profiles Codemagic installs."""
import datetime as dt
import os
from pathlib import Path
import plistlib
import re
import subprocess

def profile_team(profile, bundle, now):
    expiry = profile.get("ExpirationDate")
    if not isinstance(expiry, dt.datetime) or expiry <= now:
        return None
    entitlements = profile.get("Entitlements") or {}
    app = entitlements.get("application-identifier", "")
    if not isinstance(app, str) or app.partition(".")[2] != bundle:
        return None
    if (entitlements.get("get-task-allow") or profile.get("ProvisionedDevices")
            or profile.get("ProvisionsAllDevices")):
        return None
    teams = profile.get("TeamIdentifier")
    if not isinstance(teams, list) or len(teams) != 1:
        return None
    team = teams[0]
    if not isinstance(team, str) or not re.fullmatch(r"[A-Z0-9]{10}", team):
        return None
    if entitlements.get("com.apple.developer.team-identifier", team) != team:
        return None
    return team

def choose_team(teams, bundle):
    teams = set(teams)
    if not teams:
        raise ValueError(f"No unexpired App Store provisioning profile installed for {bundle}")
    if len(teams) > 1:
        raise ValueError(f"Multiple Apple teams have App Store provisioning profiles for {bundle}; keep only the intended profile in Codemagic")
    return teams.pop()

def build_number(env):
    value = env.get("META_BUILD_NUMBER") or env.get("PROJECT_BUILD_NUMBER", "")
    if not re.fullmatch(r"[1-9][0-9]{0,3}", value):
        raise ValueError("Set META_BUILD_NUMBER to an unused integer from 1 to 9999")
    return value

def discover_team(bundle, home):
    folders = (
        home / "Library/MobileDevice/Provisioning Profiles",
        home / "Library/Developer/Xcode/UserData/Provisioning Profiles",
    )
    now = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)
    teams = set()
    for folder in folders:
        for path in folder.glob("*.mobileprovision"):
            try:
                raw = subprocess.check_output(["security", "cms", "-D", "-i", str(path)], stderr=subprocess.DEVNULL)
                parsed = plistlib.loads(raw)
            except (subprocess.CalledProcessError, plistlib.InvalidFileException, ValueError):
                continue
            team = profile_team(parsed, bundle, now)
            if team:
                teams.add(team)
    return choose_team(teams, bundle)

if __name__ == "__main__":
    try:
        team = discover_team(os.environ["APP_BUNDLE_ID"], Path.home())
        number = build_number(os.environ)
        with Path(os.environ["CM_ENV"]).open("a", encoding="utf-8") as target:
            target.write(f"APPLE_TEAM_ID={team}\nMETA_BUILD_NUMBER={number}\n")
        print(f"Matched an App Store profile for {os.environ['APP_BUNDLE_ID']}; using build {number}")
    except (KeyError, OSError, ValueError) as exc:
        raise SystemExit(str(exc)) from None
