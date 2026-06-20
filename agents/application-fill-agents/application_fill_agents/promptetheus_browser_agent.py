from __future__ import annotations

from pathlib import Path
from typing import Any

from .shared import (
    DEMO_PROFILE,
    LINEAR_PRODUCT_ENGINEER_URL,
    AgentResult,
    AshbyRunner,
    apply_fill_plan,
    create_live_runner,
    first_pass_fill_plan,
    repair_fill_plan,
)


def run_promptetheus_agent(
    runner: AshbyRunner | None = None,
    profile: dict[str, str] | None = None,
    *,
    target_url: str = LINEAR_PRODUCT_ENGINEER_URL,
    headless: bool = True,
    screenshot_dir: Path | None = None,
) -> AgentResult:
    """Promptetheus-wrapped filler that observes and repairs the baseline miss."""

    from promptetheus.testing import capture_session

    active_runner = runner or create_live_runner(
        target_url=target_url,
        headless=headless,
        screenshot_dir=screenshot_dir,
    )
    active_profile = profile or DEMO_PROFILE
    screenshot_path: str | None = None

    try:
        with capture_session(
            agent="promptetheus_browser_agent",
            user_goal="Fill every required Ashby application field before submit.",
            tags=["browser-fill", "ashby", "repair-demo"],
        ) as cap:
            session = cap.session
            session.user_message("Fill this Ashby application from the candidate profile.")

            with session.span("inspect_form"):
                active_runner.navigate()
                session.browser_action("goto", active_runner.target_url, active_runner.target_url)
                required_fields = active_runner.inspect_required_fields()
                session.dom_snapshot(
                    url=active_runner.target_url,
                    visible_text="Required Ashby fields discovered",
                    selected_values={"required_fields": required_fields},
                )

            with session.span("first_pass_fill"):
                first_pass = first_pass_fill_plan(active_profile)
                for label, value in first_pass.items():
                    active_runner.fill_field(label, value)
                    session.browser_action(
                        "fill",
                        label,
                        active_runner.target_url,
                        metadata={"omits_projects_on_first_pass": label != "Projects"},
                    )

            first_errors = active_runner.validate_required_fields()
            if first_errors:
                session.goal_check(False, mismatches=first_errors)
                session.state_change(
                    "validation_failed",
                    before={"errors": first_errors},
                    after={"repair": "fill missing Projects field from profile"},
                )

                with session.span("repair_missing_fields"):
                    repair_plan = repair_fill_plan(
                        required_fields,
                        active_runner.filled_values(),
                        active_profile,
                    )
                    apply_fill_plan(active_runner, repair_plan)
                    for label in repair_plan:
                        session.browser_action("repair_fill", label, active_runner.target_url)

            final_errors = active_runner.validate_required_fields()
            success = len(final_errors) == 0
            session.goal_check(success, mismatches=final_errors)

            if success:
                active_runner.render_mock_success()
                session.browser_action("mock_submit_success", "local mock success screen", active_runner.target_url)
                session.agent_message("Application staged; real Submit was not clicked.")
                stage = "mock_submitted"
            else:
                session.agent_message("Application still needs review.")
                stage = "validation_failed"

        return AgentResult(
            agent_name="promptetheus_browser_agent",
            target_url=active_runner.target_url,
            success=success,
            stage=stage,
            filled_values=active_runner.filled_values(),
            validation_errors=final_errors,
            events=cap.events,
            screenshot_path=screenshot_path,
        )
    finally:
        active_runner.close()


def event_summary(events: list[dict[str, Any]]) -> list[str]:
    return [str(event["type"]) for event in events]


if __name__ == "__main__":
    result = run_promptetheus_agent()
    print(result)
    print("events:", event_summary(result.events))
