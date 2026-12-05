import datetime as dt
import unittest
from derive_testflight_signing import build_number, choose_team, profile_team

class SigningInputsTests(unittest.TestCase):
    def setUp(self):
        self.now = dt.datetime(2026, 12, 5)
        self.bundle = "com.tateana.app"
        self.team = "T1E2S3T4I5"
        self.profile = {
            "TeamIdentifier": [self.team],
            "ExpirationDate": self.now + dt.timedelta(days=1),
            "Entitlements": {"application-identifier": "X1Y2Z3A4B5." + self.bundle,
                             "com.apple.developer.team-identifier": self.team},
        }
    def test_exact_app_profile(self):
        self.assertEqual(profile_team(self.profile, self.bundle, self.now), self.team)
        self.assertIsNone(profile_team(self.profile, "com.tateana.other", self.now))
    def test_not_expired_or_device_specific_or_enterprise(self):
        for key, value in {"ExpirationDate": self.now, "ProvisionedDevices": ["device"],
                           "ProvisionsAllDevices": True}.items():
            self.assertIsNone(profile_team(self.profile | {key: value}, self.bundle, self.now))
    def test_team_must_be_unique(self):
        self.assertEqual(choose_team([self.team, self.team], self.bundle), self.team)
        for teams in ([], [self.team, "A1B2C3D4E5"]):
            with self.assertRaises(ValueError):
                choose_team(teams, self.bundle)
    def test_number_default_and_override(self):
        self.assertEqual(build_number({"PROJECT_BUILD_NUMBER": "8"}), "8")
        self.assertEqual(build_number({"META_BUILD_NUMBER": "12", "PROJECT_BUILD_NUMBER": "8"}), "12")
        with self.assertRaises(ValueError):
            build_number({"META_BUILD_NUMBER": "0"})
