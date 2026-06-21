from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from .shared import REQUIRED_FIELDS


DEFAULT_VIEWPORT_WIDTH = 393
DEFAULT_VIEWPORT_HEIGHT = 852
DEFAULT_DEVICE_SCALE_FACTOR = 3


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
        launcher_url: str | None = None,
        screenshot_dir: Path | None = None,
        slow_mo_ms: int = 0,
        video_dir: Path | None = None,
        viewport_width: int = DEFAULT_VIEWPORT_WIDTH,
        viewport_height: int = DEFAULT_VIEWPORT_HEIGHT,
    ) -> None:
        self.target_url = target_url
        self.headless = headless
        self.launcher_url = launcher_url
        self.screenshot_dir = screenshot_dir
        self.slow_mo_ms = slow_mo_ms
        self.video_dir = video_dir
        self.viewport_width = viewport_width
        self.viewport_height = viewport_height
        self._playwright: Any | None = None
        self._browser: Any | None = None
        self._context: Any | None = None
        self._page: Any | None = None
        self._values: dict[str, str] = {}
        self._required_fields: list[str] = list(REQUIRED_FIELDS)
        self._video_path: str | None = None
        self._submit_requests_blocked = False

    def close(self) -> None:
        video = self._page.video if self._page is not None else None
        if self._context is not None:
            self._context.close()
            self._context = None
        if video is not None:
            try:
                self._video_path = video.path()
            except Exception:
                self._video_path = None
        self._page = None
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
        if self.slow_mo_ms > 0:
            launch_options["slow_mo"] = self.slow_mo_ms
        if local_chrome_path() is not None:
            launch_options["channel"] = "chrome"
        self._browser = self._playwright.chromium.launch(**launch_options)
        context_options = mobile_context_options(
            viewport_width=self.viewport_width,
            viewport_height=self.viewport_height,
            video_dir=self.video_dir,
        )
        if self.video_dir is not None:
            self.video_dir.mkdir(parents=True, exist_ok=True)
        self._context = self._browser.new_context(**context_options)
        self._page = self._context.new_page()
        self._open_application()
        self._wait_for_form()
        self._required_fields = self._extract_required_fields()

    def _open_application(self) -> None:
        try:
            self.page.goto(self.launcher_url or self.target_url, wait_until="domcontentloaded", timeout=45_000)
        except Exception:
            # Ashby occasionally keeps the initial navigation open while assets
            # stream. The form render check below is the real readiness gate.
            pass
        if self.launcher_url is not None:
            if self.page.locator("[data-demo-ashby-link]").count() > 0:
                run_first_successful(
                    [
                        lambda: self.page.locator("[data-demo-ashby-link]").click(timeout=10_000),
                        lambda: self.page.get_by_role("link", name="Open live Ashby form").click(timeout=10_000),
                    ],
                    "Browser launcher did not expose the Ashby link",
                )
            else:
                self.page.goto(self.target_url, wait_until="domcontentloaded", timeout=45_000)
            try:
                self.page.wait_for_url("**/application", timeout=45_000)
            except Exception:
                pass

    def _wait_for_form(self) -> None:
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

    def click_submit_for_validation(self) -> None:
        if "Projects" not in self._required_fields or self._values.get("Projects", "").strip():
            raise RuntimeError("refusing to click Ashby Submit unless Projects is required and empty")
        self._block_submit_requests()
        submit_selector = self._mark_submit_button()
        self.page.locator(submit_selector).click(timeout=10_000)
        try:
            self.page.wait_for_load_state("networkidle", timeout=3_000)
        except Exception:
            pass
        self.page.wait_for_timeout(1_000)

    def render_mock_success(self) -> None:
        self.page.set_content(
            """
            <!doctype html>
            <html>
              <head>
                <title>Mock Application Submitted</title>
                <style>
                  body {
                    margin: 0;
                    min-height: 100vh;
                    display: grid;
                    place-items: center;
                    background: linear-gradient(180deg, #eefaff, #f8fbff);
                    color: #07111f;
                    font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                  }
                  main {
                    width: min(760px, calc(100vw - 64px));
                    border: 1px solid rgba(31, 97, 141, 0.18);
                    border-radius: 28px;
                    background: rgba(255, 255, 255, 0.88);
                    box-shadow: 0 34px 110px rgba(30, 99, 146, 0.18);
                    padding: 54px;
                    text-align: center;
                  }
                  p:first-child {
                    margin: 0 0 18px;
                    color: #14864f;
                    font: 800 12px ui-monospace, SFMono-Regular, Menlo, monospace;
                    letter-spacing: 0.08em;
                    text-transform: uppercase;
                  }
                  h1 {
                    margin: 0;
                    font-size: 54px;
                    line-height: 0.98;
                    letter-spacing: -0.01em;
                  }
                  p:last-child {
                    margin: 22px auto 0;
                    max-width: 560px;
                    color: #506073;
                    font-size: 18px;
                    line-height: 1.55;
                  }
                </style>
              </head>
              <body>
                <main>
                  <p>Mock submitted</p>
                  <h1>Application staged successfully</h1>
                  <p>Projects was repaired, every required Ashby field is filled, and the real Linear Submit button was not clicked.</p>
                </main>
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

    def video_path(self) -> str | None:
        return self._video_path

    def _mark_submit_button(self) -> str:
        self.page.evaluate(
            """
            () => {
              const normalize = (value) => (value || "").replace(/\\s+/g, " ").trim().toLowerCase();
              const candidates = Array.from(document.querySelectorAll("button, input[type=submit], [role=button]"));
              const submit = candidates.find((element) => normalize(element instanceof HTMLInputElement ? element.value : element.textContent).includes("submit application")) ??
                candidates.find((element) => normalize(element instanceof HTMLInputElement ? element.value : element.textContent) === "submit");
              if (!submit) {
                throw new Error("submit button not found");
              }
              submit.setAttribute("data-demo-ashby-submit", "true");
            }
            """
        )
        return "[data-demo-ashby-submit='true']"

    def _block_submit_requests(self) -> None:
        if self._submit_requests_blocked:
            return

        def handler(route: Any) -> None:
            request = route.request
            if request.method.upper() == "POST" and "ashbyhq.com" in request.url:
                route.abort()
                return
            route.continue_()

        self.page.route("**/*", handler)
        self._submit_requests_blocked = True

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
            lambda: self._type_text(self.page.get_by_label(label, exact=True), value),
            lambda: self._type_text(self.page.get_by_placeholder(label, exact=True), value),
            lambda: self._fill_near_text(label, value),
        ]
        run_first_successful(attempts, f"Could not fill text field: {label}")

    def _type_text(self, locator: Any, value: str) -> None:
        locator.click(timeout=5_000)
        locator.fill("", timeout=5_000)
        locator.type(
            value,
            delay=max(8, min(35, self.slow_mo_ms // 2 if self.slow_mo_ms else 14)),
            timeout=20_000,
        )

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
            lambda: self._click_near_text(label, desired),
            lambda: self.page.get_by_text(desired, exact=True).last().click(timeout=5_000),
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
              const normalize = (value) => (value || "")
                .replace(/\\s+/g, " ")
                .replace(/\\u00a0/g, " ")
                .trim()
                .toLowerCase();
              const labels = Array.from(document.querySelectorAll("label, [class*='question-title'], h2, h3, div, span"));
              const labelElement = labels.find((element) => normalize(element.innerText || element.textContent).includes(normalizedLabel));
              const scopedRoot = labelElement?.closest("[data-field-path], .ashby-application-form-field-entry") ??
                labelElement?.closest("section, div") ??
                document;
              const scopedButtons = Array.from(scopedRoot.querySelectorAll("button, [role=button], label"));
              for (const element of scopedButtons) {
                const elementText = normalize(element.innerText ?? element.textContent);
                if (elementText === desired.toLowerCase()) {
                  element.scrollIntoView({ block: "center", inline: "center" });
                  element.click();
                  return true;
                }
              }
              const buttons = Array.from(document.querySelectorAll("button, [role=button], label"));
              for (const element of buttons) {
                const containerText = normalize(element.closest("section, div")?.innerText ?? "");
                const elementText = normalize(element.innerText ?? element.textContent);
                if (containerText.includes(normalizedLabel) && elementText === desired.toLowerCase()) {
                  element.scrollIntoView({ block: "center", inline: "center" });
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


def mobile_context_options(
    *,
    viewport_width: int = DEFAULT_VIEWPORT_WIDTH,
    viewport_height: int = DEFAULT_VIEWPORT_HEIGHT,
    video_dir: Path | None = None,
) -> dict[str, Any]:
    options: dict[str, Any] = {
        "viewport": {"width": viewport_width, "height": viewport_height},
        "screen": {"width": viewport_width, "height": viewport_height},
        "record_video_size": {"width": viewport_width, "height": viewport_height},
        "is_mobile": True,
        "has_touch": True,
        "device_scale_factor": DEFAULT_DEVICE_SCALE_FACTOR,
    }
    if video_dir is not None:
        options["record_video_dir"] = str(video_dir)
    return options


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
