# Application Fill Agents

Two Python agents for the Promptetheus real-browser demo.

- `baseline_browser_agent` opens the real Linear Ashby application page and
  deterministically fails by omitting the required `Projects` field.
- `promptetheus_browser_agent` performs the same first pass, records the failed
  goal check with Promptetheus, repairs `Projects`, verifies the staged form,
  and renders a local mock success screen.

Default live target:

```text
https://jobs.ashbyhq.com/linear/0c7c2e26-0a98-42cf-a47c-9a3999fb513b/application
```

The agents never click Linear's real Submit button. Success means the required
fields are staged in the browser and the page is then replaced with a local mock
success screen.

## Setup

The Promptetheus SDK is expected at:

```bash
/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus
```

Install the browser dependency:

```bash
python -m pip install -r agents/application-fill-agents/requirements.txt
python -m playwright install chromium
```

## Run

Run the live browser demo headless:

```bash
PYTHONPATH="/Users/owenfisher/Desktop/projects/demo-agents/agents/application-fill-agents:/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus" \
python -m application_fill_agents.demo --target linear
```

Show the browser window:

```bash
PYTHONPATH="/Users/owenfisher/Desktop/projects/demo-agents/agents/application-fill-agents:/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus" \
python -m application_fill_agents.demo --target linear --headed
```

Run without Playwright/network using the deterministic fake runner:

```bash
PYTHONPATH="/Users/owenfisher/Desktop/projects/demo-agents/agents/application-fill-agents:/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus" \
python -m application_fill_agents.demo --mock
```

## Tests

Run deterministic tests:

```bash
PYTHONDONTWRITEBYTECODE=1 \
PYTHONPATH="/Users/owenfisher/Desktop/projects/demo-agents/agents/application-fill-agents:/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus" \
python -m unittest tests.test_application_fill_agents
```

Opt into the real Ashby Playwright integration test:

```bash
RUN_LIVE_ASHBY=1 \
PYTHONDONTWRITEBYTECODE=1 \
PYTHONPATH="/Users/owenfisher/Desktop/projects/demo-agents/agents/application-fill-agents:/Users/owenfisher/Desktop/projects/promptetheus-sdk/packages/promptetheus" \
python -m unittest tests.test_application_fill_agents
```
