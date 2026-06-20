# Devin Agent Workflow

This workflow describes how to assign tasks to Devin for autonomous execution.

## About Devin

Devin is an autonomous AI software engineer that can:
- Plan and execute complex coding tasks
- Debug and fix issues
- Build features end-to-end
- Run tests and validate changes
- Work independently with minimal supervision

## How to Assign Tasks

1. **Define the task clearly** - Provide specific requirements and success criteria
2. **Assign to Devin** - Use the Devin interface to create a new task
3. **Monitor progress** - Devin will provide updates as it works
4. **Review results** - Check the implementation and provide feedback if needed

## Task Assignment Format

```text
Task: [Clear description of what needs to be done]
Context: [Relevant background information]
Success Criteria: [How to verify the task is complete]
Constraints: [Any limitations or requirements]
```

## Example Tasks

- "Add a new API endpoint for user authentication"
- "Debug the failing test in tests/test_auth.py"
- "Refactor the database connection logic to use connection pooling"
- "Write documentation for the new feature in docs/"

## Integration

To integrate Devin with this repository:
1. Ensure Devin has access to the repository
2. Configure any necessary API keys or credentials
3. Set up the Devin workspace with this repo
4. Reference AGENTS.md for repo-specific guidelines
