from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from .shared import REQUIRED_FIELDS


class PlaywrightAshbyRunner:
    """Local Playwright driver for staging a real Ashby application form.

    This class never clicks the real Ashby Submit control. A successful run means
    all known required fields were staged and then the page was replaced with a
    local mock success screen.
    """

    def __init__(
        self,
        *,
        target_url: str,
        headless: bool = True,
        screenshot_dir: Path | None = None,
    ) -> None:
        self.target_url = target_url
        self.headless = headless
        self.screenshot_dir = screenshot_dir
        self._playwright: Any | None = None
        self._browser: Any | None = None
        self._page: Any | None = None
        self._values: dict[str, str] = {}
        self._required_fields: list[str] = list(REQUIRED_FIELDS)

    def close(self) -> None:
        if self._browser is not None:
            self._browser.close()
            self._browser = None
        if self._playwright is not None:
            self._playwright.stop()
            self._playwright = None

    @property
    def page(self) -> Any:
        if self._page is None:
            raise RuntimeError("Playwright page has not been initialized; call navigate() first")
        return self._page

    def navigate(self) -> None:
        try:
            from playwright.sync_api import sync_playwright
        except ImportError as exc:
            raise RuntimeError(
                "Playwright is required for the live Ashby demo. Install with "
                "`pip install -r agents/application-fill-agents/requirements.txt` "
                "and then run `python -m playwright install chromium`."
            ) from exc

        self._playwright = sync_playwright().start()
        launch_options: dict[str, Any] = {"headless": self.headless}
        if local_chrome_path() is not None:
            launch_options["channel"] = "chrome"
        self._browser = self._playwright.chromium.launch(**launch_options)
        self._page = self._browser.new_page(viewport={"width": 1365, "height": 900})
        try:
            self.page.goto(self.target_url, wait_until="domcontentloaded", timeout=45_000)
        except Exception:
            # Ashby occasionally keeps the initial navigation open while assets
            # stream. The form render check below is the real readiness gate.
            pass
        try:
            self.page.wait_for_load_state("networkidle", timeout=15_000)
        except Exception:
            pass
        run_first_successful(
            [
                lambda: self.page.get_by_text("Submit Application", exact=True).wait_for(timeout=10_000),
                lambda: self.page.get_by_text("Submit", exact=True).wait_for(timeout=10_000),
            ],
            "Ashby application form did not render a submit control",
        )
        self._required_fields = self._extract_required_fields()

    def inspect_required_fields(self) -> list[str]:
        return list(self._required_fields)

    def fill_field(self, label: str, value: str) -> None:
        if label == "Resume":
            self._upload_resume(value)
        elif label == "Are you based in US or Canada?":
            self._answer_yes_no_field(label, value)
        else:
            self._fill_text_field(label, value)
        self._values[label] = value

    def validate_required_fields(self) -> list[str]:
        return [
            f"{label} is required"
            for label in self._required_fields
            if not self._values.get(label, "").strip()
        ]

    def render_mock_success(self) -> None:
        self.page.set_content(
            """
            <!doctype html>
            <html>
              <head><title>Mock Application Submitted</title></head>
              <body style="font-family: system-ui; padding: 48px;">
                <h1>Mock submission complete</h1>
                <p>The agent staged every required Ashby field and stopped before
                the real Submit button.</p>
              </body>
            </html>
            """,
            wait_until="domcontentloaded",
        )

    def filled_values(self) -> dict[str, str]:
        return dict(self._values)

    def screenshot(self, name: str) -> str | None:
        if self.screenshot_dir is None:
            return None
        self.screenshot_dir.mkdir(parents=True, exist_ok=True)
        path = self.screenshot_dir / f"{name}.png"
        self.page.screenshot(path=str(path), full_page=True)
        return str(path)

    def _extract_required_fields(self) -> list[str]:
        extracted = self.page.evaluate(
            """
            () => {
              const posting = window.__appData?.posting;
              const sections =
                posting?.applicationFormDefinition?.sections ??
                posting?.formDefinition?.sections ??
                posting?.form?.formDefinition?.sections ??
                [];
              const labels = [];
              for (const section of sections) {
                const fields = section.fields ?? section.fieldEntries ?? [];
                for (const entry of fields) {
                  if (entry?.isRequired === true && entry?.field?.title) {
                    labels.push(entry.field.title.replace(/\\s+/g, " ").trim());
                  }
                }
              }
              return labels;
            }
            """
        )
        normalized = [normalize_label(item) for item in extracted if isinstance(item, str)]
        return normalized or list(REQUIRED_FIELDS)

    def _fill_text_field(self, label: str, value: str) -> None:
        attempts = [
            lambda: self.page.get_by_label(label, exact=True).fill(value, timeout=5_000),
            lambda: self.page.get_by_placeholder(label, exact=True).fill(value, timeout=5_000),
            lambda: self._fill_near_text(label, value),
        ]
        run_first_successful(attempts, f"Could not fill text field: {label}")

    def _upload_resume(self, value: str) -> None:
        path = Path(value)
        if not path.exists():
            raise FileNotFoundError(f"resume fixture not found: {path}")
        attempts = [
            lambda: self.page.set_input_files('input[type="file"]', str(path), timeout=5_000),
            lambda: self.page.get_by_label("Resume", exact=True).set_input_files(str(path), timeout=5_000),
            lambda: self.page.get_by_label("Resume/CV", exact=True).set_input_files(str(path), timeout=5_000),
        ]
        run_first_successful(attempts, "Could not upload resume file")

    def _answer_yes_no_field(self, label: str, value: str) -> None:
        desired = "Yes" if value.strip().lower() in {"yes", "true", "1"} else "No"
        attempts = [
            lambda: self.page.get_by_label(desired, exact=True).click(timeout=5_000),
            lambda: self.page.get_by_text(desired, exact=True).last.click(timeout=5_000),
            lambda: self._click_near_text(label, desired),
        ]
        run_first_successful(attempts, f"Could not answer boolean field: {label}")

    def _fill_near_text(self, label: str, value: str) -> None:
        return self.page.evaluate(
            """
            ({ label, value }) => {
              const normalizedLabel = label.replace(/\\s+/g, " ").trim().toLowerCase();
              const candidates = Array.from(document.querySelectorAll("input, textarea"));
              for (const element of candidates) {
                const text = (element.closest("label, div, section")?.innerText ?? "")
                  .replace(/\\s+/g, " ")
                  .trim()
                  .toLowerCase();
                if (text.includes(normalizedLabel)) {
                  element.focus();
                  element.value = value;
                  element.dispatchEvent(new Event("input", { bubbles: true }));
                  element.dispatchEvent(new Event("change", { bubbles: true }));
                  return true;
                }
              }
              throw new Error(`field not found near label ${label}`);
            }
            """,
            {"label": label, "value": value},
        )

    def _click_near_text(self, label: str, desired: str) -> None:
        return self.page.evaluate(
            """
            ({ label, desired }) => {
              const normalizedLabel = label.replace(/\\s+/g, " ").trim().toLowerCase();
              const buttons = Array.from(document.querySelectorAll("button, [role=button], label"));
              for (const element of buttons) {
                const containerText = (element.closest("section, div")?.innerText ?? "")
                  .replace(/\\s+/g, " ")
                  .trim()
                  .toLowerCase();
                const elementText = (element.innerText ?? element.textContent ?? "")
                  .replace(/\\s+/g, " ")
                  .trim()
                  .toLowerCase();
                if (containerText.includes(normalizedLabel) && elementText === desired.toLowerCase()) {
                  element.click();
                  return true;
                }
              }
              throw new Error(`choice ${desired} not found near label ${label}`);
            }
            """,
            {"label": label, "desired": desired},
        )


def normalize_label(label: str) -> str:
    compact = " ".join(label.split())
    if compact == "Are you based in US or Canada?":
        return "Are you based in US or Canada?"
    return compact


def local_chrome_path() -> Path | None:
    explicit = os.environ.get("LOCAL_CHROME_PATH")
    candidates = [
        Path(explicit) if explicit else None,
        Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        Path("/Applications/Chromium.app/Contents/MacOS/Chromium"),
        Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
    ]
    for candidate in candidates:
        if candidate is not None and candidate.exists():
            return candidate
    return None


def run_first_successful(attempts: list[Any], error_message: str) -> None:
    last_error: BaseException | None = None
    for attempt in attempts:
        try:
            attempt()
            return
        except BaseException as exc:
            last_error = exc
    raise RuntimeError(error_message) from last_error
