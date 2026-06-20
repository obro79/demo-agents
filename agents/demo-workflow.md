# Demo Agent Workflow

This example shows a simple three-role workflow for turning an idea into a
reviewed change.

## Roles

| Role | Responsibility | Output |
| --- | --- | --- |
| Planner | Clarifies scope and breaks down the task | Short plan with risks |
| Builder | Implements the smallest useful change | Code or documentation diff |
| Reviewer | Checks correctness, clarity, and missing validation | Findings and follow-ups |

## Flow

1. Planner reads the request and defines success criteria.
2. Builder makes the scoped change.
3. Reviewer checks the diff against the success criteria.
4. Builder addresses actionable review findings.
5. The final response reports what changed and how it was validated.

## Example Prompt

```text
Planner: Convert the request into a short implementation plan.
Builder: Apply the plan with the smallest useful diff.
Reviewer: Review only for correctness, missed requirements, and validation gaps.
```
