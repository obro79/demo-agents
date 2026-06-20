from __future__ import annotations

from pathlib import Path

from .shared import (
    DEMO_PROFILE,
    LINEAR_PRODUCT_ENGINEER_URL,
    AgentResult,
    AshbyRunner,
    apply_fill_plan,
    create_live_runner,
    first_pass_fill_plan,
)


def run_baseline_agent(
    runner: AshbyRunner | None = None,
    profile: dict[str, str] | None = None,
    *,
    target_url: str = LINEAR_PRODUCT_ENGINEER_URL,
    headless: bool = True,
    screenshot_dir: Path | None = None,
) -> AgentResult:
    """Bare browser filler that deterministically omits Projects."""

    active_runner = runner or create_live_runner(
        target_url=target_url,
        headless=headless,
        screenshot_dir=screenshot_dir,
    )
    active_profile = profile or DEMO_PROFILE

    try:
        active_runner.navigate()
        apply_fill_plan(active_runner, first_pass_fill_plan(active_profile))
        validation_errors = active_runner.validate_required_fields()
        success = len(validation_errors) == 0
        return AgentResult(
            agent_name="baseline_browser_agent",
            target_url=active_runner.target_url,
            success=success,
            stage="staged" if success else "validation_failed",
            filled_values=active_runner.filled_values(),
            validation_errors=validation_errors,
        )
    finally:
        active_runner.close()


if __name__ == "__main__":
    print(run_baseline_agent())
