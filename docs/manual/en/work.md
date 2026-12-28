# Working with project files

## Pick the folder and model

Use the folder control beside the new chat button. Start in an empty directory, subfolder or Git checkout. The extension keeps the subfolder you chose and leaves repository creation to you. Choose one folder for a new chat. After work begins, changing folders opens a separate tab and leaves the original task and draft intact.

Choose an available model and reasoning level if supported. Provider choices can differ. Recheck reasoning after changing models. In a supported chat, `/status` shows the run configuration.

## Choose access

| Mode | Suitable for |
| --- | --- |
| **Read only** | Exploring code and planning changes |
| **Workspace** | Project edits with permission requests for review |
| **Full access** | Trusted tasks that require commands or files outside the project. Ordinary prompts may be bypassed |

In a local Codex or Claude Code chat, use the access control beside the composer or enter `/permissions read-only`, `/permissions write` or `/permissions full-access`. Changing access during a run interrupts the current step and resumes the task with the new permissions. Earlier actions remain in place. Resuming can use quota.

API profiles have [additional permissions](api.md). With ACP the installed program controls access. Autopilot handles only requests that actually reach the chat.

## Example fix with a verifiable result

1. Use `git status --short` in a test checkout to record pending changes. Start with **Read only**.
2. Ask “Find the CSV export function. Explain what happens to a comma inside a product name and suggest a minimal test.” Verify the path and function in the project.
3. Review the plan and switch to **Workspace**. Ask for a regression test with `Coffee, whole bean`, a reproduction and a fix. Review the suggested test command separately.
4. Use `/diff` or the editor's Git view. Check that parsing the CSV produces a single field containing the comma and that existing tests pass. Compare the changed files with step one.

Use the [chat queue](queue.md) for dependent edits in one checkout. Choose separate working folders for independent work. Save any worktree changes you need before deleting an older task.
