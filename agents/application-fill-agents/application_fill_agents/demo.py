from __future__ import annotations

import argparse

from .baseline_browser_agent import run_baseline_agent
from .promptetheus_browser_agent import event_summary, run_promptetheus_agent
from .shared import FakeAshbyRunner, LINEAR_PRODUCT_ENGINEER_URL


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the real Ashby two-agent demo.")
    parser.add_argument("--target", default="linear", help="Use 'linear' or a direct Ashby application URL.")
    parser.add_argument("--headed", action="store_true", help="Show the local browser window.")
    parser.add_argument("--mock", action="store_true", help="Use the deterministic fake runner instead of Playwright.")
    args = parser.parse_args()

    target_url = LINEAR_PRODUCT_ENGINEER_URL if args.target == "linear" else args.target
    if args.mock:
        baseline = run_baseline_agent(runner=FakeAshbyRunner(target_url=target_url))
        wrapped = run_promptetheus_agent(runner=FakeAshbyRunner(target_url=target_url))
    else:
        baseline = run_baseline_agent(target_url=target_url, headless=not args.headed)
        wrapped = run_promptetheus_agent(target_url=target_url, headless=not args.headed)

    print("baseline:", baseline.success, baseline.stage, baseline.validation_errors)
    print("promptetheus:", wrapped.success, wrapped.stage, wrapped.validation_errors)
    print("promptetheus_events:", event_summary(wrapped.events))


if __name__ == "__main__":
    main()
