from __future__ import annotations

import argparse
import shutil
from pathlib import Path
from typing import Literal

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


Mode = Literal["pass", "fail"]
DEFAULT_VIDEO_DIR = Path("/private/tmp/demo-agent-recordings")
DEFAULT_VIEWPORT = (1080, 1920)


def run_recording_demo(
    *,
    mode: Mode,
    launcher_url: str,
    target_url: str = LINEAR_PRODUCT_ENGINEER_URL,
    runner: AshbyRunner | None = None,
    profile: dict[str, str] | None = None,
    headless: bool = False,
    video_dir: Path = DEFAULT_VIDEO_DIR,
    slow_mo_ms: int = 90,
    hold_final_ms: int = 2500,
    viewport: tuple[int, int] = DEFAULT_VIEWPORT,
) -> AgentResult:
    active_profile = profile or DEMO_PROFILE
    active_runner = runner or create_live_runner(
        target_url=target_url,
        headless=headless,
        launcher_url=launcher_url,
        slow_mo_ms=slow_mo_ms,
        video_dir=video_dir,
        viewport=viewport,
    )
    success = False
    stage = "not_started"
    validation_errors: list[str] = []
    screenshot_path: str | None = None

    try:
        active_runner.navigate()
        required_fields = active_runner.inspect_required_fields()
        apply_fill_plan(active_runner, first_pass_fill_plan(active_profile))
        validation_errors = active_runner.validate_required_fields()

        if validation_errors:
            active_runner.click_submit_for_validation()

        if mode == "fail":
            stage = "validation_failed"
            success = False
            hold_final(active_runner, hold_final_ms)
        else:
            repair_plan = repair_fill_plan(
                required_fields,
                active_runner.filled_values(),
                active_profile,
            )
            apply_fill_plan(active_runner, repair_plan)
            validation_errors = active_runner.validate_required_fields()
            success = len(validation_errors) == 0
            if success:
                active_runner.render_mock_success()
                stage = "mock_submitted"
            else:
                stage = "validation_failed"
            hold_final(active_runner, hold_final_ms)

        return_result = AgentResult(
            agent_name=f"live_browser_{mode}_recording",
            target_url=target_url,
            success=success,
            stage=stage,
            filled_values=active_runner.filled_values(),
            validation_errors=validation_errors,
            screenshot_path=screenshot_path,
        )
    finally:
        active_runner.close()

    video_path = stable_video_path(active_runner.video_path(), video_dir, mode)
    return AgentResult(
        agent_name=return_result.agent_name,
        target_url=return_result.target_url,
        success=return_result.success,
        stage=return_result.stage,
        filled_values=return_result.filled_values,
        validation_errors=return_result.validation_errors,
        screenshot_path=return_result.screenshot_path,
        video_path=video_path,
    )


def hold_final(runner: AshbyRunner, hold_final_ms: int) -> None:
    page = getattr(runner, "page", None)
    if hold_final_ms <= 0 or page is None:
        return
    try:
        page.wait_for_timeout(hold_final_ms)
    except Exception:
        return


def stable_video_path(raw_video_path: str | None, video_dir: Path, mode: Mode) -> str | None:
    if raw_video_path is None:
        return None

    source = Path(raw_video_path)
    if not source.exists():
        return raw_video_path

    video_dir.mkdir(parents=True, exist_ok=True)
    target = video_dir / f"browser-{mode}.webm"
    if source.resolve() != target.resolve():
        if target.exists():
            target.unlink()
        shutil.move(str(source), target)
    return str(target)


def parse_viewport(value: str) -> tuple[int, int]:
    normalized = value.lower().replace(" ", "")
    if "x" not in normalized:
        raise argparse.ArgumentTypeError("viewport must use WIDTHxHEIGHT, for example 1080x1920")

    width_value, height_value = normalized.split("x", 1)
    try:
        width = int(width_value)
        height = int(height_value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("viewport width and height must be integers") from exc

    if width <= 0 or height <= 0:
        raise argparse.ArgumentTypeError("viewport width and height must be positive")

    return width, height


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Record a live Ashby browser agent demo.")
    parser.add_argument("--mode", choices=["pass", "fail"], required=True)
    parser.add_argument("--launcher", required=True, help="Local demo launcher URL, e.g. http://localhost:3020/browser/pass")
    parser.add_argument("--target", default=LINEAR_PRODUCT_ENGINEER_URL, help="Direct Ashby application URL.")
    parser.add_argument("--video-dir", default=str(DEFAULT_VIDEO_DIR), help="Directory for Playwright .webm output.")
    parser.add_argument("--headed", action="store_true", help="Show the Chromium window. Default behavior is also headed.")
    parser.add_argument("--headless", action="store_true", help="Run without showing Chromium.")
    parser.add_argument("--slow-mo-ms", type=int, default=90, help="Playwright slow motion delay in milliseconds.")
    parser.add_argument("--hold-final-ms", type=int, default=2500, help="Delay before closing the final frame.")
    parser.add_argument("--viewport", type=parse_viewport, default=DEFAULT_VIEWPORT, help="Recording viewport as WIDTHxHEIGHT. Defaults to 1080x1920.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    result = run_recording_demo(
        mode=args.mode,
        launcher_url=args.launcher,
        target_url=args.target,
        headless=args.headless and not args.headed,
        video_dir=Path(args.video_dir),
        slow_mo_ms=args.slow_mo_ms,
        hold_final_ms=args.hold_final_ms,
        viewport=args.viewport,
    )
    print(f"mode: {args.mode}")
    print(f"success: {result.success}")
    print(f"stage: {result.stage}")
    print(f"validation_errors: {result.validation_errors}")
    print(f"video: {result.video_path}")


if __name__ == "__main__":
    main()
