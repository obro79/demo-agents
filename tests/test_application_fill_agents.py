from __future__ import annotations

import importlib.util
import os
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
AGENTS = ROOT / "agents" / "application-fill-agents"
sys.path.insert(0, str(AGENTS))

# The instrumented agent test needs the Promptetheus SDK. Point at a local
# checkout via PROMPTETHEUS_SDK_PATH, otherwise rely on a pip-installed
# `promptetheus`. Either way the baseline test (no SDK) still runs in CI.
_sdk_path = os.environ.get("PROMPTETHEUS_SDK_PATH")
if _sdk_path and Path(_sdk_path).exists():
    sys.path.insert(0, _sdk_path)

_HAS_PROMPTETHEUS = importlib.util.find_spec("promptetheus") is not None

from application_fill_agents import FakeAshbyRunner, run_baseline_agent, run_promptetheus_agent
from application_fill_agents.shared import LINEAR_PRODUCT_ENGINEER_URL


class ApplicationFillAgentTests(unittest.TestCase):
    def test_baseline_agent_fills_all_required_fields(self) -> None:
        # Regression test for the omitted-Projects bug: the baseline agent must
        # fill every required field (including Projects) and stage successfully.
        # RED until the fix lands in shared.first_pass_fill_plan; GREEN after.
        result = run_baseline_agent(runner=FakeAshbyRunner())

        self.assertTrue(result.success)
        self.assertEqual(result.stage, "staged")
        self.assertEqual(result.validation_errors, [])
        self.assertIn("Projects", result.filled_values)
        self.assertTrue(result.filled_values["Projects"].strip())
        self.assertEqual(result.target_url, LINEAR_PRODUCT_ENGINEER_URL)

    @unittest.skipUnless(_HAS_PROMPTETHEUS, "promptetheus SDK not available")
    def test_promptetheus_agent_repairs_projects_and_records_browser_trace(self) -> None:
        runner = FakeAshbyRunner()
        result = run_promptetheus_agent(runner=runner)

        self.assertTrue(result.success)
        self.assertEqual(result.stage, "mock_submitted")
        self.assertEqual(result.validation_errors, [])
        self.assertIn("https://github.com/taylor/demo-agents", result.filled_values["Projects"])
        self.assertTrue(runner.mock_success_rendered)

        event_types = [event["type"] for event in result.events]
        self.assertIn("browser_action", event_types)
        self.assertIn("dom_snapshot", event_types)
        self.assertIn("goal_check", event_types)
        self.assertIn("session_end", event_types)

        goal_checks = [event for event in result.events if event["type"] == "goal_check"]
        self.assertEqual(goal_checks[0]["payload"]["passed"], False)
        self.assertEqual(goal_checks[-1]["payload"]["passed"], True)

        browser_actions = [event for event in result.events if event["type"] == "browser_action"]
        action_names = [event["payload"]["action"] for event in browser_actions]
        self.assertIn("repair_fill", action_names)
        self.assertIn("mock_submit_success", action_names)

    @unittest.skipUnless(os.environ.get("RUN_LIVE_ASHBY") == "1", "live Ashby test is opt-in")
    def test_live_linear_ashby_promptetheus_agent_stages_without_real_submit(self) -> None:
        result = run_promptetheus_agent(headless=False)

        self.assertTrue(result.success)
        self.assertEqual(result.stage, "mock_submitted")
        self.assertEqual(result.validation_errors, [])
        self.assertEqual(result.target_url, LINEAR_PRODUCT_ENGINEER_URL)


if __name__ == "__main__":
    unittest.main()
