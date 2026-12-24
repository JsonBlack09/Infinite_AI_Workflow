# Infinite AI Workflow

**Accounts switch automatically. Your task keeps going.**

Each time an account reaches its usage limit, Infinite AI Workflow
automatically switches to the next available account. Your task continues
in the same tab without you having to restart it or repeat your instructions.

Use local and cloud models, VS Code models and coding agents in one workspace.
Choose from 300+ API presets or connect your own compatible endpoint.

**Free for individuals, including commercial work.** Organizations need a
[paid license](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml)
before use. Donations do not buy a license.

If Infinite AI Workflow saves you time, consider donating via Tribute.
Found a bug? Tell us how to reproduce it.

**[💜 Donate via Tribute][donate]** · **[🐛 Report a bug][bug]** · **[💡 Suggest a feature][feature]**

With **Auto-switch accounts** enabled for a supported agent, rotation
continues as long as another account is available. If all accounts reach
their limits, the task can wait and resume automatically after a reset.
Provider limits and charges still apply.

By **JsonBlack Oleg Y.** · [GitHub repository](https://github.com/JsonBlack09/Infinite_AI_Workflow)
· [Project guide](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/docs/README.md)
· [License](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE)
· [Known issues](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues)

## Open your first chat

Before your first task, confirm your use in **Infinite AI Workflow: License**.
You can change or clear your choice there. The extension stores it in your
VS Code profile without sending a license check to a server.

1. Open a trusted workspace and select the Infinite AI Workflow icon in the Activity Bar.
2. Open **☰ → Open Settings → Providers** and choose a connection below.
3. Select **New chat** or **Save and start chat**.

Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

| What you want to do | What to connect | How it works |
| --- | --- | --- |
| Ask questions or discuss code you paste | Ollama, LM Studio, a VS Code model such as GitHub Copilot, OpenRouter, Hugging Face or a compatible API | Text chat with local history. The model receives the conversation and has no project file or command tools. |
| Work on files with an ACP agent | Google Antigravity, Mistral Vibe or Kimi Code | Install the local program and sign in. The agent controls file and command access. Handle questions, permissions and Autopilot in the chat. |
| Keep a coding task running across usage limits | Codex CLI or Claude Code | Enable automatic account rotation. At each limit, the next available account continues the same task. You can queue requests and review changes in the same tab. |

Open **Settings → Providers** to get started. For a custom API, choose
OpenAI Chat Completions, OpenAI Responses or Anthropic Messages.
Check the endpoint before entering a key. Provider charges may apply.

For Codex or Claude Code, use the folder button beside **New session**
to pick a working folder. Empty folders work without Git. With write access
to one folder, the agent edits that folder directly. Review Git changes
with `/diff`.

**Local** and **Cloud** switch the chat list. Use **Cloud → New session**
or **Settings → Providers**. Under **Sign in with an account**, connect
Google Antigravity, Mistral Vibe or Kimi Code through their installed
ACP programs. Use OpenRouter, Hugging Face or an available VS Code model
for a text chat. **Local models** finds Ollama and LM Studio.
Under **API**, review the endpoint before entering its key.
Keys stay in VS Code SecretStorage. API chats are saved locally and have
no access to files or commands. Localhost connections appear in **Local**.
With a compatible signed-in Claude Code extension, refresh its cloud history
to read available conversations inside Infinite AI Workflow.

In a Codex or Claude Code task, **Enter** sends now and **Alt+Enter** queues a request.
Turn **Queue** on to swap the shortcuts. Edit, reorder, pause or delete
pending messages above the composer. They start one at a time after the
current task finishes. Stop pauses the list.
Structured questions from local Codex and Claude Code appear above the
composer. Choose an option or type an answer and select **Continue**.
The sidebar shows a **?** beside chats waiting for your answer.

In project agent chats, **Autopilot** follows built-in rules and your settings to send messages to
the model you selected. It uses no additional AI models. It can answer
question forms with your instructions, request another step after replies,
or do both. Hover over **Autopilot** to see what **CONTINUE**, **DONE** and
**BLOCKED** mean at the end of a reply. A separate section explains question
forms and permission requests. For **BLOCKED**, choose **Continue without me** (the
default) or **Wait for my reply**. Both keep Autopilot enabled.
Open the gear below the composer to edit the
messages, profiles and limits. Hover over **?** or focus it with Tab for
help. Click to keep the hint open. **Night** defaults to 08:00
local time and prevents idle sleep on Windows. Automatic turns consume
provider quota. **Permission requests** defaults to **Ask me**. You can
decline requests or approve verified reads and edits of existing project files.
The rule also applies to pending requests. **Stop** cancels
pending runs and disables Autopilot for the chat.

Click the pinned request at the top of a long reply to see it in full.
Use the arrows on the right to move between your messages. The counter
opens a list with search available from ten loaded requests.

Chat formats Markdown automatically, including tables, nested lists and code
blocks. The top-right button copies a single block or table. **Copy** below
the message keeps the full original markup.
Right-click a link to copy its address or text. For local files, you can
also copy the full path, show the file in its folder or open HTML in the browser.

## Find and organize sessions

**Account & usage** shows the selected chat's account. Below the account name, the
bars show the remaining five-hour and weekly quotas and their reset times
when reported. Choose **All accounts** to compare and manage accounts.
The forecast shows time until a quota pause and the expected wait.
Expand it for the next stretch of work, local times, active chats
and consumption rates. The forecast updates when new
accounts report their limits. Expand **At limit** in the account menu
to see which accounts will be ready first. The estimate includes other
accounts of the same provider when automatic switching is available.
The first estimate needs 10 minutes of active measurements and a quota
change. The extension keeps up to 14 days of local usage statistics and
checks its predictions against later readings. After enough checks, a
range shows how much forecast errors can affect the result.

Changing access during a local Codex or Claude Code task interrupts the
current step and automatically resumes the same chat with the new permissions.

In **Session Manager**, select **Active** to see running and waiting sessions.
Use the filter menu to find drafts, approvals, finished sessions or failures.
Search matches session titles and original requests.
The first meaningful request names the chat and all its parts locally.
Use **Rename** to set a name or **Regenerate title** to rebuild it from that
request. Neither automatic nor manual naming uses model quota.

Choose **New group** and enter a name. Drag a session onto the group or choose
**Move to group…** from the session menu. Groups are saved locally in the
VS Code workspace. **Ungroup sessions** removes the group and keeps its chats.

## Choose how a task continues

Connect at least two Codex CLI or Claude Code accounts in **Settings → Accounts**.
Enable **Auto-switch accounts** to continue the task automatically each time
an account reaches its limit. In the chat's agent menu, select
**Auto** for Codex or Claude Code, or pick a specific starting account.
With **Auto-switch accounts** off, Auto picks the first available account
for that provider and stays with it. With switching on, Auto uses the
selected strategy from the first message.

- **In order** starts at the top of the list and wraps around on later switches.
- **Balance limits** (default for new chats) picks the available account with
  the highest percentage of weekly quota left. Ties follow the same circular
  order. Accounts without weekly data come last.

The chat shows the account it uses. Sending another message or changing
strategy keeps that account. Select **Auto** again to choose afresh on the
next message.

With switching enabled, the next agent starts a fresh conversation in the same
tab. It uses the same working files and continues from the latest saved
progress. The original request and attachments stay available as requirements.
Queued requests wait for completion. If work never started, the full request
is retried. The extension builds the summary locally without an extra model
call. Your draft stays in the composer.
Expand the current chat in the sidebar to review earlier parts, newest
first. **Open current chat** at the bottom takes you back in one click.

A task budget set as a percentage of one account's weekly quota keeps the
task on that account.

## Extension ID and storage

This build uses the extension ID `Darklight.octoai-infinite`. Search for
`@ext:Darklight.octoai-infinite` in Settings. Commands and settings use the
`octoaiInfinite.*` prefix. Saved preferences are still recognized. When upgrading from 0.7.x, finish active tasks,
disable the previous extension and restart all VS Code windows.
Keep it installed while its data directory is in use.
Leave the previous data directory in place for chat history and account profiles.
Installing the VSIX alone does not import accounts or chats.

## Settings and language

Use **☰ → Open Settings** next to Autopilot. The Command Palette opens the same
dialog.

English is the default. Click the globe beside the composer to open the
list of 36 language options, or go to **Settings → General → Interface language**.
Choose **Follow VS Code** to match the editor. Changes apply immediately
to open chats and the sidebar. The Command Palette and VS Code settings
always use the editor’s language.

## Transfer accounts and settings

In a trusted workspace, choose **☰ → Export Accounts and Settings…** beside
**Autopilot**. Select individual accounts, model defaults, switching rules
and saved Autopilot profiles in the dialog. Choose a password-
protected `.octoai` file or readable JSON. Account labels and saved prompts
may contain private information. Keep the password separately.

On the other device, choose **Import Accounts and Settings…** to review
changes. Existing accounts keep their settings and order. New Autopilot
profiles start disabled. JSON from 0.9.1 still works. Use **Manage Accounts**
to sign in. The file excludes credentials and chats.

Use **⋯ → Export Chat…** on a chat row to save one part or the entire
conversation as Markdown or JSON. The export includes attachment names
and omits the files themselves and tool logs.

[Report a security issue privately](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md)
· [⭐ Star on GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow)

---

**Every donation helps. Every bug report matters.**

Include the steps to reproduce a bug, what you expected and what happened.
Remove private code and credentials before posting.

**[💜 Donate via Tribute][donate]** · **[🐛 Report a bug][bug]** · **[💡 Suggest a feature][feature]**

[donate]: https://web.tribute.tg/d/Xmp
[bug]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml
[feature]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=feature_request.yml
