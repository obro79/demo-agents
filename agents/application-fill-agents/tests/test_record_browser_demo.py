from __future__ import annotations

import unittest

from application_fill_agents.record_browser_demo import run_recording_demo
from application_fill_agents.playwright_ashby import mobile_context_options
from application_fill_agents.shared import FakeAshbyRunner


class RecordBrowserDemoTests(unittest.TestCase):
    def test_fail_demo_omits_projects_and_stops_on_validation(self) -> None:
        runner = FakeAshbyRunner()

        result = run_recording_demo(
            mode="fail",
            launcher_url="http://localhost:3020/browser/fail",
            runner=runner,
            hold_final_ms=0,
        )

        self.assertFalse(result.success)
        self.assertEqual(result.stage, "validation_failed")
        self.assertIn("Projects is required", result.validation_errors)
        self.assertNotIn("Projects", result.filled_values)
        self.assertFalse(runner.mock_success_rendered)
        self.assertTrue(runner.closed)

    def test_pass_demo_repairs_projects_and_renders_mock_success(self) -> None:
        runner = FakeAshbyRunner()

        result = run_recording_demo(
            mode="pass",
            launcher_url="http://localhost:3020/browser/pass",
            runner=runner,
            hold_final_ms=0,
        )

        self.assertTrue(result.success)
        self.assertEqual(result.stage, "mock_submitted")
        self.assertEqual(result.validation_errors, [])
        self.assertIn("Projects", result.filled_values)
        self.assertTrue(runner.mock_success_rendered)
        self.assertTrue(runner.closed)

    def test_mobile_context_options_default_to_recording_viewport(self) -> None:
        options = mobile_context_options()

        self.assertEqual(options["viewport"], {"width": 393, "height": 852})
        self.assertEqual(options["record_video_size"], {"width": 393, "height": 852})
        self.assertTrue(options["is_mobile"])
        self.assertTrue(options["has_touch"])


if __name__ == "__main__":
    unittest.main()
