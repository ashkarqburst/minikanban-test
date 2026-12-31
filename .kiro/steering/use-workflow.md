---
inclusion: always
---
# Always use the deliver-change workflow

When the user asks for any code change, bug fix or Jira ticket in minikanban-test,
run the deliver-change workflow. Do not edit code directly and do not start a separate spec.

Set the inputs yourself:
- task: the user's full request, or the Jira ticket URL
- jira_key: the ticket ID, or none if there is no ticket
- base_branch: main

Do not run it for questions, explanations or listing Jira tickets.
If the workflow is not available, stop and tell the user. Do not make the change another way.

If you are already running as a step inside a workflow, ignore this file and do only your step.