# Infinite AI Workflow

**Accounts switch automatically. Your task keeps going.**

**[Project website](https://jsonblack09.github.io/Infinite_AI_Workflow/)** · **[Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/)** · [GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow) · [Project guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/docs/README.md)

Each time an account reaches its usage limit, Infinite AI Workflow
automatically switches to the next available account. Your task continues
in the same tab without you having to restart it or repeat your instructions.

Use local and cloud models, VS Code models and coding agents in one workspace.
Choose from 300+ API presets or connect your own compatible endpoint.

**Free for individuals, including commercial work.** Organizations need a
[paid license](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml)
before use. Donations do not buy a license.

<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/banner.png" width="860" alt="Free to use. Powered by your support. Every donation helps. Every bug report matters.">

If Infinite AI Workflow saves you time, consider [donating via Tribute][donate].
Found a bug? Tell us how to reproduce it.

[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/donate.png" width="90" alt="Donate via Tribute">][donate]
[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/report-bug.png" width="120" alt="Report a bug">][bug]
[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/suggest-feature.png" width="150" alt="Suggest a feature">][feature]

By **JsonBlack Oleg Y.**
· [License](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE)
· [Known issues](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues)

![Infinite AI Workflow in VS Code showing a task, its chat history and changes for review](https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/marketplace-workbench.png)

*In this example, the first account reaches its limit while adding CSV export.
The extension switches accounts automatically, and the next agent tests the changes in the same tab.*

## Choose a connection

Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

| What you want to do | What to connect | How it works |
| --- | --- | --- |
| Ask questions or discuss code you paste | Ollama, LM Studio, a VS Code model such as GitHub Copilot, OpenRouter, Hugging Face or a compatible API | Text chat with local history. The model receives the conversation and has no project file or command tools. |
| Edit files with an API model | A compatible API connection with **Project files** enabled | Select a model with tool support. Allow commands separately if needed. |
| Work on files with an ACP agent | Google Antigravity, Mistral Vibe or Kimi Code | Install the local program and sign in. The agent controls file and command access. Handle questions, permissions and Autopilot in the chat. |
| Keep a coding task running across usage limits | Two or more accounts in **Settings → Connections** | Enable automatic account rotation. At each limit, the next available account continues the same task. You can queue requests and review changes in the same tab. |

**Settings → Connections** brings accounts and models together. Choose
**Add connection** to sign in with an installed agent, pick a cloud provider,
find a local model or enter a custom API. Star favorite models and check
the next account in the rotation forecast. Only enabled connections appear
in the chat menu. Pausing a connection keeps its credentials and history.

Use **… → Permissions** on a compatible API connection to allow automatic
rotation, project files and commands independently. You confirm each API
command before it runs. The provider can receive file contents and command
output. Existing connections keep their permissions after the update.
Choose **☰ → Support the author** in chat to open the Tribute page.

For a custom API, choose
OpenAI Chat Completions, OpenAI Responses or Anthropic Messages.
Check the endpoint before entering a key. Provider charges may apply.

## Continue a task after a usage limit

Connect at least two eligible accounts from one or more providers in
**Settings → Connections**. Create a group in **Settings → Groups**, add the
accounts and choose a strategy under **Rotation**. Save it and click its name
in chat. Rotation skips API profiles that lack tools the task has used.

When a limit interrupts work, the next agent can receive a summary, recent
messages and task progress. This may share context with another provider.
Preparing a summary can consume tokens. If work never started, the full request is retried.
Earlier parts stay in the sidebar under the current chat.
Use **Open current chat** to return from an earlier part.

![One CSV export task in VS Code with its three earlier chats expanded](https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/marketplace-chat-tree.png)

*Example task after three automatic account switches. Part 4 is selected.
The three earlier chats are grouped under it, newest first.*

If all accounts reach their limits, the task can wait and resume automatically after a reset.
Provider limits and charges still apply.

### Choose how accounts rotate

Rotation continues as long as another account is available. Infinite AI
Workflow tracks each account separately and skips accounts at their limit.

- **In order** starts at the top of the list and wraps around on later switches.
- **Most weekly quota left** (default for new chats) picks the available account with
  the highest percentage of weekly quota left. Ties follow your account order.
- **Wait for a reset.** Enable automatic resume to wait for the earliest
  known reset and continue when access returns.
  If the reset time is unknown, the extension retries every 10 minutes.

Choose **Auto** to apply the strategy from the first message, or pick a
specific starting account. Follow-up messages keep the current account.

### Account groups

The selected group uses its own eligible accounts first. It prefers a free
account, then the least busy one. The strategy breaks ties.
For example, set **Most weekly quota left** and **Use any available account**
in two groups with 6 and 10 accounts. When all six reach their limits, the
same task can continue on an eligible account from the other group.
This works both ways. Ungrouped accounts can also qualify.

With **Advanced settings** off, groups allow sharing and parallel tasks.
**Wait for reset** keeps a group's own tasks there. To stop other groups
from using its members, turn on advanced settings and disable sharing.
To queue work on a busy account, allow multiple tasks and clear **Allow
tasks to run in parallel**. A task summary may reach another provider.

Press **↑** and **↓** in the message box to recall a prompt from that chat.
Move forward past the newest one to restore your draft. Edit before sending.
Minimize a question or approval to read the conversation while the task stays
paused. Closing the request or pressing **Esc** stops the task. To show token
counts in the chat list, open **Settings → General**.

[Set up account sharing](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/sharing.html) · [Reuse a prompt](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/history.html)

![Active account, remaining five-hour and weekly quotas, and rotation forecast](https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/marketplace-account-quota.png)

*In this example, **Account & usage** estimates 1 h 30 min on the current account
alone and 14 h 48 min before a pause with rotation. The forecast changes with usage.*

![Infinite AI Workflow account settings showing example accounts, remaining quotas and the reset time for a limited account](https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/marketplace-accounts.png)

*Example accounts in the extension’s VS Code settings panel. Each account has its own
sign-in, usage state, and place in the rotation.*

### Continue after the last reply

If the last reply used up the quota, send your next request in the same chat.
With automatic rotation enabled, the next available account takes over.
If all eligible accounts are at their limits, **Waiting for quota** shows the
pending request. Choose **New chat with context** to review and edit a summary
and your draft in a separate tab before sending.

To remove a task and all its earlier chats, choose **⋯ → Delete** on the
current chat and confirm the number of parts. Save any worktree changes first.

## Organize and review tasks

Choose **⋯ → Statistics** on a chat to see reported input and output tokens,
agent time, your messages, tool calls and changed files where available.
Pick a chat by name or select **Entire chat chain** to compare usage across
account switches. Turn on **Show tokens in the chat list** to see a total
on a collapsed chain and individual counts when expanded.

For older Codex chats, the extension can recover token counts from a
matching local session report without sending another request. A dash
means the count is unknown. The ≥ symbol marks a partial total.

Each task keeps its conversation, files, and follow-up requests together.
The transcript shows where switches happened. When the work is ready, you can
review the changes in the same workbench.

- **Local chat titles.** Your first meaningful request names all parts of a
  chat. Use **Rename** or **Regenerate title** in the chat menu. Naming
  works entirely on your computer and uses no model quota.
- **Chat navigation.** Your request stays at the top of long replies.
  Move between requests with the arrows on the right. Click the counter
  to browse your messages and search lists of ten or more.
- **Markdown.** Read formatted tables, lists and code in live responses
  and saved chats. Copy a code block, a table or the full Markdown message.
- **Queue in Codex and Claude Code.** Send now with **Enter** or queue with **Alt+Enter**. Turn on
  **Queue** to swap these shortcuts while the agent works. Edit, reorder,
  pause or delete pending requests above the composer.
- **Questions.** Answer local Codex and Claude Code questions above the
  composer. Choose a suggested option or enter a custom reply.
- **Autopilot.** Built-in rules and your settings determine when to send
  answers and requests to continue to the model you selected.
  Autopilot uses no additional AI models. Hover over its switch to see
  how it handles task status signals, question forms and permission requests.
  When your model sends **BLOCKED** at the end of a reply, Autopilot
  can send your instructions or wait for your reply while staying on.
  Open the gear and use **?** for examples. Pick a profile, edit the messages
  or set limits on automatic runs. Automatic turns
  consume provider quota. Autopilot asks you about permissions by default.
  You can approve verified project file reads or edits automatically, or
  decline requests. Changes apply to pending requests too. With ACP, you
  answer forms with multiple fields or fixed choices. Autopilot can fill in
  a single free-text field.
- **Quota forecast.** See how long you can work and the expected pause.
  Expand the forecast to see the next stretch of work, local times, active
  chats, consumption rates and the range once enough history is available.
  The forecast updates as new accounts report quotas. Expand **At limit**
  in the account menu to see upcoming resets.
- **Drafts in each chat.** Switch conversations while composing or editing a
  message. Text and attachments stay in memory until you close or reload the
  view. If sending fails, recover the message in its original chat.
- **Local and Cloud.** Switch the chat list. With a compatible Claude Code
  extension, open your Claude cloud history inside Infinite AI Workflow for reading.
- **Provider setup.** Sign in to OpenRouter or Hugging Face in your browser,
  find VS Code models, scan local servers or choose an API preset.
  API keys and browser tokens are stored in VS Code SecretStorage.

### Project controls for Codex and Claude Code

- **Any local folder.** Use the folder button next to **New session** to start in an empty folder, a
  subfolder, or a checkout. Choosing another folder after a task starts opens
  a separate chat and leaves the current draft in place.
- **Changes you can review.** With write access to one local repository, the
  agent edits your checkout directly. Review uncommitted changes in the workbench.
- **Permissions you choose.** Choose Read only, Workspace, or Full access.
  Changing access during a local task interrupts the current step and
  automatically resumes the same chat under the new permissions.
  Approve actions in the workbench when a run needs your permission.
- **Separate model choices.** Save a model and reasoning level for each provider
  so a switch uses the settings you want.
- **Task budgets.** Set a token target, or a percentage of weekly usage for
  Codex, to have a task wrap up near your target and pause. A weekly
  percentage budget keeps the task on one account.
- **Working folders.** Pick one folder per new chat and pin frequently used
  projects. Existing chats with multiple repositories keep their worktrees.
- **Slash commands.** Type `/` to find commands such as `/diff`, `/review`,
  `/model` and `/permissions`.

## Get started

Before your first task, confirm your use in **Infinite AI Workflow: License**.
You can change or clear your choice there. The extension stores it in your
VS Code profile without sending a license check to a server.

1. Install the **Infinite AI Workflow** VSIX (`Darklight.octoai-infinite`) for your
   platform and open a trusted workspace. If upgrading from 0.7.x, disable the
   old extension and restart VS Code when your tasks finish.
2. Open the Infinite AI Workflow icon in the Activity Bar or run **Infinite AI Workflow: Open Chat**.
3. Choose **☰ → Open Settings → Connections → Add connection**. Connect a text model or sign in
   to a local agent. Install only the CLI for the agent you plan to use.
4. Choose **New chat** or **Save and start chat**. For a coding task, check
   the working folder and permissions before sending your request.

English is the default. Click the globe beside the composer to open the
list of 36 language options, or go to **Settings → General → Interface language**.
Choose **Follow VS Code** to match the editor. Changes apply immediately
to open chats and the sidebar. The Command Palette and VS Code settings
always use the editor’s language.

In a trusted workspace, **☰ → Open Settings → Export** lets you
select accounts, model defaults, the resume setting and Autopilot profiles.
Choose a password-protected `.octoai` file or readable JSON. Labels and saved
prompts may contain private information. **☰ → Open Settings → Import**
previews changes. Sign in through **Settings → Connections** on the new device.
Chats, access tokens and API keys are excluded. To save one conversation as Markdown
or JSON, use **⋯ → Export Chat…** on its row.

Infinite AI Workflow uses your existing provider access. Accounts you add have separate
credentials and session history. Codex reset credits are off by default, and
Infinite AI Workflow does not enable Claude paid extra usage.

[Project guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/docs/README.md)
· [Support](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SUPPORT.md)
· [Report a security issue privately](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md)
· [⭐ Star on GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow)

---

**Every donation helps. Every bug report matters.**

Include the steps to reproduce a bug, what you expected and what happened.
Remove private code and credentials before posting.

[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/donate.png" width="90" alt="Donate via Tribute">][donate]
[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/report-bug.png" width="120" alt="Report a bug">][bug]
[<img src="https://github.com/JsonBlack09/Infinite_AI_Workflow/raw/HEAD/media/support/suggest-feature.png" width="150" alt="Suggest a feature">][feature]

[donate]: https://web.tribute.tg/d/Xmp
[bug]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml
[feature]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=feature_request.yml
