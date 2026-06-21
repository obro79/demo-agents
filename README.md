# demo-agents

A small demo repository for experimenting with lightweight agent workflows.

## Contents

- `agents/demo-workflow.md` - a simple multi-agent workflow example.
- `agents/devin-workflow.md` - workflow for assigning tasks to Devin.
- `agents/application-fill-agents/` - two Python application-fill agents:
  a deterministic failing browser filler and a Promptetheus-wrapped repair
  agent.
- `agents/browser-fill-agent/` - standalone extraction of the job-application
  browser fill agent from `recruitttt/recruit-main`.
- `AGENTS.md` - repo-local working instructions for coding agents.

## Goal

Keep this repo minimal and easy to fork while testing agent handoffs, review
loops, and task decomposition patterns.

<!-- Promptetheus closed test PR: manual-smoke / manual-smoke-session -->
