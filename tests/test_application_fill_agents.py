from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
AGENTS = ROOT / "agents" / "application-fill-agents"
PROMPTETHEUS = Path("/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus")

for path in (AGENTS, PROMPTETHEUS):
    sys.path.insert(0, str(path))

from application_fill_agents import FakeAshbyRunner, run_baseline_agent, run_promptetheus_agent
from application_fill_agents.shared import LINEAR_PRODUCT_ENGINEER_URL


class ApplicationFillAgentTests(unittest.TestCase):
    def test_baseline_agent_has_deterministic_missing_projects_failure(self) -> None:
        result = run_baseline_agent(runner=FakeAshbyRunner())

        self.assertFalse(result.success)
        self.assertEqual(result.stage, "validation_failed")
        self.assertEqual(result.validation_errors, ["Projects is required"])
        self.assertNotIn("Projects", result.filled_values)
        self.assertEqual(result.target_url, LINEAR_PRODUCT_ENGINEER_URL)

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
