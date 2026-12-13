import json
import unittest
from next_build_number import next_number

class NextBuildNumberTests(unittest.TestCase):
    def run_for(self, raw, apps=None):
        calls=[]
        def cli(*args):
            calls.append(args)
            if args[0]=="apps":
                return json.dumps(apps if apps is not None else [{"id":"123","attributes":{"bundleId":"com.tateana.app"}}])
            return raw
        result=next_number("com.tateana.app", cli)
        self.assertEqual(calls[1], ("get-latest-testflight-build-number","--platform","IOS","123"))
        return result
    def test_current(self):
        self.assertEqual(self.run_for("10"), 11)
    def test_later(self):
        self.assertEqual(self.run_for("11"), 12)
        self.assertEqual(self.run_for("25"), 26)
    def test_floor(self):
        self.assertEqual(self.run_for("9"), 11)
    def test_bad_response(self):
        for raw in ("", "None", "10.1", "9999"):
            with self.assertRaises(ValueError):
                self.run_for(raw)
    def test_wrong_app(self):
        with self.assertRaises(ValueError):
            self.run_for("10", [{"id":"123","attributes":{"bundleId":"com.other.app"}}])
