## JetBrains preview history

These entries describe the project's releases. Availability in Marketplace depends on review and the IDE platform. Check **Versions** for packages offered through Marketplace.

### 0.9.35

- Create groups in **Settings → Groups**. Choose an order or prefer the most weekly quota left. Decide which groups can share accounts and whether busy accounts can accept more tasks.
- See how many accounts are working in each group and how many tasks each account has. Sort accounts, move a member between groups and undo the move.
- Keep a running summary, recent messages and task progress together when changing accounts, models or providers. Summaries can use provider tokens. Review what you share before switching.
- Answer one question at a time. Minimize a request to read the conversation while work stays paused. Close it or press Esc to stop the task. Submitted answers stay in the conversation.
- Recall sent prompts with ↑ and ↓ in agent and model chats. Move past the newest prompt to restore your draft. Browsing history never sends a message.
- Choose whether to show token counts in the chat list under **Settings → General**. The choice applies across projects in the same profile.
- Improve chat tabs, account selection and display of local quota reset times.
- Open the [guide in 36 languages](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/). Search within your language or switch languages without leaving the chapter.

### 0.9.24

Send a follow-up in the same chat when the last reply used up the quota.
**New chat with context** opens an editable summary and draft in another tab.
Manage **Auto-switch accounts** and the strategy in the chat's account menu.
Deleting the current chat asks for confirmation before removing earlier parts.

### 0.9.23

**⋯ → Statistics** now counts Codex follow-ups once, even when the agent
repeats a running total. Older chats can show token counts again when the
matching local session report is available. You can check them without
sending a new message.

### 0.9.22

Choose **⋯ → Statistics** on a chat to see input and output tokens,
agent time, messages, tool calls and changed files where available.
Pick another chat by name or compare token usage across the entire chain.
Turn on token counts in the chat list from the same panel.

**Settings → Connections** brings accounts and models together. Choose
**Add connection** to sign in with an installed agent, pick a cloud provider,
find a local model or enter a custom API. Star favorite models and check
the next account in the rotation forecast. Only enabled connections appear
in the chat menu. Pausing a connection keeps its credentials and history.

Choose rotation, file access and command execution independently for compatible API connections. Commands require confirmation. When a limit interrupts a task, rotation skips API profiles that lack required tools. Quotas stay readable while selection is disabled.

### 0.9.18

Add an account under **Settings → Accounts → Model API**. For coding tasks,
enable **Agent · Project files** on a trusted provider with tool support.
After a limit, the next available account can read the saved edits and continue
the task. The chat permission setting controls edits and commands.

[Release notes and manual installation ZIPs](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.18)

### 0.9.17

- Follow a single CSV export task through three account switches in the updated guide.
- Compare estimated working time on the active account and with rotation in **Account & usage**. The examples use demonstration data.
- The guide explains the existing switching behavior. No changes to the rotation algorithm are required.

[0.9.17 release and manual installation ZIPs](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.17)

### 0.9.16

- Open Infinite AI Workflow in a JetBrains tool window for trusted local projects.
- Open the model list directly when no model is selected and see the reasoning level beside the chosen model.

[0.9.16 release](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.16) · [Full project changelog](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/CHANGELOG.md)
