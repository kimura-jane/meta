import os
import plistlib
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from verify_testflight import configure_project, settings, verify_ipa

ENV = dict(APP_BUNDLE_ID="com.tateana.app", APPLE_TEAM_ID="T123456789",
           META_ROOM_URL="https://stage.beta-fixture.net/",
           META_PRIVACY_URL="https://support.beta-fixture.net/privacy",
           META_SUPPORT_URL="https://support.beta-fixture.net/help", META_BUILD_NUMBER="2")

class TestTestFlight(unittest.TestCase):
    def test_rejects_zero_and_url_tokens(self):
        with patch.dict(os.environ, ENV | {"META_BUILD_NUMBER": "1"}, clear=True):
            with self.assertRaisesRegex(ValueError, "META_BUILD_NUMBER"):
                settings()
        with patch.dict(os.environ, ENV | {"META_ROOM_URL": ENV["META_ROOM_URL"] + "?token=fixture"}, clear=True):
            with self.assertRaisesRegex(ValueError, "without tokens"):
                settings()

    def test_signing_identity_present_during_project_generation(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "project.yml"
            f.write_text((Path(__file__).resolve().parents[1] / "project.yml").read_text())
            configure_project(f, ENV)
            self.assertIn("PRODUCT_BUNDLE_IDENTIFIER: com.tateana.app", f.read_text())
            self.assertNotIn("com.example.jomonmeta.preflight", f.read_text())
            self.assertIn("DEVELOPMENT_TEAM: T123456789", f.read_text())

    def test_real_ipa_metadata_checks_with_fixture(self):
        info = {"CFBundleDisplayName": "竪穴式生住居",
                "CFBundleDevelopmentRegion": "ja", "CFBundleLocalizations": ["ja"], "CFBundleShortVersionString": "0.1.1", "CFBundleVersion": "2", "UIBackgroundModes": ["audio"],
                "CFBundleIdentifier": ENV["APP_BUNDLE_ID"], "DTSDKName": "iphoneos27.2",
                "MinimumOSVersion": "15.0", "MetaRoomURL": ENV["META_ROOM_URL"],
                "MetaSupportURL": ENV["META_SUPPORT_URL"], "MetaPrivacyURL": ENV["META_PRIVACY_URL"]}
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "app.ipa"
            def write(metadata, signed=True):
                with zipfile.ZipFile(p, "w") as z:
                    prefix = "Payload/JOMONMeta.app/"
                    z.writestr(prefix + "Info.plist", plistlib.dumps(metadata))
                    if signed:
                        for artifact in ("embedded.mobileprovision", "_CodeSignature/CodeResources", "Assets.car"):
                            z.writestr(prefix + artifact, b"fixture")
            write(info)
            verify_ipa(p, ENV)
            write(info | {"CFBundleVersion": "1"})
            with self.assertRaisesRegex(ValueError, "CFBundleVersion"):
                verify_ipa(p, ENV)
            write(info | {"CFBundleShortVersionString": "0.1.0"})
            with self.assertRaisesRegex(ValueError, "CFBundleShortVersionString"):
                verify_ipa(p, ENV)
            write(info | {"UIBackgroundModes": []})
            with self.assertRaisesRegex(ValueError, "UIBackgroundModes"):
                verify_ipa(p, ENV)
            write(info | {"CFBundleDevelopmentRegion": "en"})
            with self.assertRaisesRegex(ValueError, "CFBundleDevelopmentRegion"):
                verify_ipa(p, ENV)
            write(info, signed=False)
            with self.assertRaisesRegex(ValueError, "code signature"):
                verify_ipa(p, ENV)
