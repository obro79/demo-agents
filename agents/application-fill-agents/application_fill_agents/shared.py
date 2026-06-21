from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol


LINEAR_PRODUCT_ENGINEER_URL = (
    "https://jobs.ashbyhq.com/linear/0c7c2e26-0a98-42cf-a47c-9a3999fb513b/application"
)

FIXTURE_DIR = Path(__file__).resolve().parents[1] / "fixtures"
DEMO_RESUME_PATH = FIXTURE_DIR / "demo_resume.pdf"

REQUIRED_FIELDS = [
    "Name",
    "Email",
    "Resume",
    "Cover letter",
    "LinkedIn",
    "Projects",
    "Are you based in US or Canada?",
]

DEMO_PROFILE: dict[str, str] = {
    "Name": "Taylor Candidate",
    "Email": "taylor@example.com",
    "Resume": str(DEMO_RESUME_PATH),
    "Cover letter": (
        "I am interested in Linear because the team clearly values product craft, "
        "speed, and thoughtful engineering systems."
    ),
    "LinkedIn": "https://www.linkedin.com/in/taylor-candidate-demo",
    "Projects": "https://github.com/taylor/demo-agents\nhttps://taylor.example.com/projects",
    "GitHub": "taylor-demo",
    "Are you based in US or Canada?": "Yes",
}


@dataclass(frozen=True)
class AgentResult:
    agent_name: str
    target_url: str
    success: bool
    stage: str
    filled_values: dict[str, str]
    validation_errors: list[str]
    events: list[dict[str, Any]] = field(default_factory=list)
    screenshot_path: str | None = None
    video_path: str | None = None


class AshbyRunner(Protocol):
    target_url: str

    def close(self) -> None:
        ...

    def navigate(self) -> None:
        ...

    def inspect_required_fields(self) -> list[str]:
        ...

    def fill_field(self, label: str, value: str) -> None:
        ...

    def validate_required_fields(self) -> list[str]:
        ...

    def click_submit_for_validation(self) -> None:
        ...

    def render_mock_success(self) -> None:
        ...

    def filled_values(self) -> dict[str, str]:
        ...

    def video_path(self) -> str | None:
        ...


class FakeAshbyRunner:
    """Fast test double with the same contract as the Playwright runner."""

    def __init__(
        self,
        target_url: str = LINEAR_PRODUCT_ENGINEER_URL,
        required_fields: list[str] | None = None,
    ) -> None:
        self.target_url = target_url
        self.required_fields = list(required_fields or REQUIRED_FIELDS)
        self.values: dict[str, str] = {}
        self.mock_success_rendered = False
        self.closed = False

    def close(self) -> None:
        self.closed = True

    def navigate(self) -> None:
        return None

    def inspect_required_fields(self) -> list[str]:
        return list(self.required_fields)

    def fill_field(self, label: str, value: str) -> None:
        self.values[label] = value

    def validate_required_fields(self) -> list[str]:
        return [
            f"{label} is required"
            for label in self.required_fields
            if not self.values.get(label, "").strip()
        ]

    def click_submit_for_validation(self) -> None:
        if "Projects" not in self.required_fields or self.values.get("Projects", "").strip():
            raise RuntimeError("refusing validation submit unless Projects is required and empty")

    def render_mock_success(self) -> None:
        self.mock_success_rendered = True

    def filled_values(self) -> dict[str, str]:
        return dict(self.values)

    def video_path(self) -> str | None:
        return None


def first_pass_fill_plan(profile: dict[str, str]) -> dict[str, str]:
    """Shared first pass: deliberately omits Projects to create a stable failure."""

    return {
        "Name": profile["Name"],
        "Email": profile["Email"],
        "Resume": profile["Resume"],
        "Cover letter": profile["Cover letter"],
        "LinkedIn": profile["LinkedIn"],
        "Are you based in US or Canada?": profile["Are you based in US or Canada?"],
    }


def repair_fill_plan(
    required_fields: list[str],
    filled_values: dict[str, str],
    profile: dict[str, str],
) -> dict[str, str]:
    return {
        label: profile[label]
        for label in required_fields
        if not filled_values.get(label, "").strip()
        and profile.get(label, "").strip()
    }


def apply_fill_plan(runner: AshbyRunner, plan: dict[str, str]) -> None:
    for label, value in plan.items():
        runner.fill_field(label, value)


def create_live_runner(
    *,
    target_url: str = LINEAR_PRODUCT_ENGINEER_URL,
    headless: bool = True,
    launcher_url: str | None = None,
    screenshot_dir: Path | None = None,
    slow_mo_ms: int = 0,
    video_dir: Path | None = None,
    viewport_width: int = 393,
    viewport_height: int = 852,
) -> AshbyRunner:
    from .playwright_ashby import PlaywrightAshbyRunner

    return PlaywrightAshbyRunner(
        target_url=target_url,
        headless=headless,
        launcher_url=launcher_url,
        screenshot_dir=screenshot_dir,
        slow_mo_ms=slow_mo_ms,
        video_dir=video_dir,
        viewport_width=viewport_width,
        viewport_height=viewport_height,
    )
