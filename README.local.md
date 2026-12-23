# OctoAI-Infinite

Run **Codex** and **Claude Code** in VS Code. Organize local sessions, review
file changes and keep a task in the same editor tab when another account
takes over. You can start with one signed-in provider.

By **JsonBlack Oleg Y.** · [Source and documentation](https://github.com/JsonBlack09/OctoAI-Infinite)
· [По-русски](https://github.com/JsonBlack09/OctoAI-Infinite/blob/main/README.ru.md)
· [MIT license](https://github.com/JsonBlack09/OctoAI-Infinite/blob/main/LICENSE)

## Open your first chat

1. Open a trusted workspace and sign in to Claude Code or Codex.
2. Select the octopus in the Activity Bar. Choose **New session** to use
   the current workspace or **Local** to pick any folder for a new tab.
   Empty folders work without Git.
3. Choose a permission level. With write access to one folder, your agent
   edits files directly in that folder.
4. Send a request. In a Git checkout, review changes with `/diff`.

During a local task, **Enter** sends now and **Alt+Enter** queues a request.
Turn **Queue** on to swap the shortcuts. Edit, reorder, pause or delete
pending messages above the composer. They start one at a time after the
current task finishes. Stop pauses the list.
Structured questions from local Codex and Claude Code appear above the
composer. Choose an option or type an answer and select **Continue**.
The sidebar shows a **?** beside chats waiting for your answer.

Use **Autopilot** below the composer to skip questions, continue after
replies, or do both. The gear opens editable prompts, profiles, optional
run and time limits and repeat detection. **Night** defaults to 08:00
local time and prevents idle sleep on Windows. Automatic turns consume
provider quota. Tool approvals and budgets still apply. **Stop** cancels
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

**Account & Usage** shows the selected chat's account. Below **Email**, the
bars show the remaining five-hour and weekly quotas and their reset times
when reported. Choose **View details** to compare and manage accounts.
**Continuous work** estimates how long the current workload can continue
before a pause. **Pause** and **Work** show the expected wait and the next
stretch of work. Expand the confidence row for local times, active chats
and consumption rates. The forecast updates when new
accounts report their limits. Expand **At limit** in the account menu
to see which accounts will be ready first. The estimate includes other
accounts of the same provider when automatic switching is available.
The first estimate needs 10 minutes of active measurements and a quota
change. The extension keeps up to 14 days of local usage statistics and
checks its predictions against later readings. After enough checks, a
range shows how much forecast errors can affect the result.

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

Arrange accounts in **Settings → Accounts**. In the chat's agent menu, select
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
`@ext:Darklight.octoai-infinite` in Settings. Commands and settings still use
the `multiagent.*` prefix. When upgrading from 0.7.x, finish active tasks,
disable or uninstall the previous extension and restart all VS Code windows.
Leave the previous data directory in place for chat history and account profiles.
Installing the VSIX alone does not import accounts or chats.
