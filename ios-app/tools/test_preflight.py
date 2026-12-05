import os
import unittest
from unittest.mock import patch
from preflight import check

class TestBuildPolicy(unittest.TestCase):
    def test_simulator_has_no_live_fallback(self):
        with patch.dict(os.environ, {}, clear=True):
            check(release=False)

    def test_reject_public_room(self):
        with patch.dict(os.environ, {"META_ROOM_URL": "https://meta-bf3.pages.dev/"}, clear=True):
            with self.assertRaisesRegex(ValueError, "current public room"):
                check(release=False)

    def test_testflight_can_allow_only_the_exact_public_venue(self):
        env = {
            "META_ALLOW_PUBLIC_TESTFLIGHT_ROOM": "1",
            "META_ROOM_URL": "https://kimura-jane.github.io/meta/",
            "META_PRIVACY_URL": "https://jomonkusama.com/tateana/privacy/",
            "META_SUPPORT_URL": "https://jomonkusama.com/tateana/support/",
            "APP_BUNDLE_ID": "com.tateana.app",
            "APPLE_TEAM_ID": "T1E2S3T4I5",
        }
        with patch.dict(os.environ, env, clear=True):
            check(release=True)
            with self.assertRaisesRegex(ValueError, "current public room"):
                check(release=False)
            for url in ("https://kimura-jane.github.io/", "https://kimura-jane.github.io/meta/?invite=code", "https://meta-bf3.pages.dev/"):
                os.environ["META_ROOM_URL"] = url
                with self.assertRaisesRegex(ValueError, "current public room"):
                    check(release=True)

    def test_reject_credentials_and_insecure_urls(self):
        for url in ("http://staging.jomonkusama.com", "https://u:p@staging.jomonkusama.com"):
            with patch.dict(os.environ, {"META_ROOM_URL": url}, clear=True):
                with self.assertRaisesRegex(ValueError, "HTTPS URL"):
                    check(release=False)

    def test_release_has_no_placeholder_urls_or_identity(self):
        env = {key: "https://test.example.org/" for key in ("META_ROOM_URL", "META_PRIVACY_URL", "META_SUPPORT_URL")}
        with patch.dict(os.environ, env, clear=True):
            with self.assertRaisesRegex(ValueError, "development"):
                check(release=True)

    def test_requires_supplied_team_and_bundle_ids(self):
        env = {key: "https://review-test.jomonkusama.com/" for key in ("META_ROOM_URL", "META_PRIVACY_URL", "META_SUPPORT_URL")}
        with patch.dict(os.environ, env, clear=True):
            with self.assertRaisesRegex(ValueError, "APP_BUNDLE_ID"):
                check(release=True)
            os.environ["APP_BUNDLE_ID"] = "com.jomonkusama.metatest"
            with self.assertRaisesRegex(ValueError, "APPLE_TEAM_ID"):
                check(release=True)
            os.environ["APPLE_TEAM_ID"] = "T1E2S3T4I5"
            check(release=True)  # Valid input format only. It does not check registration.

if __name__ == "__main__":
    unittest.main()
