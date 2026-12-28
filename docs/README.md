# Infinite AI Workflow project guide

**Accounts switch automatically. Your task keeps going.**

Each time an account reaches its usage limit, Infinite AI Workflow
automatically switches to the next available account. Your task continues
in the same tab without you having to restart it or repeat your instructions.

Use local and cloud models, VS Code models and coding agents in one workspace.
Choose from 300+ API presets or connect your own compatible endpoint.
Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

With automatic rotation enabled for a supported agent, rotation
continues as long as another account is available. If all accounts reach
their limits, the task can wait and resume automatically after a reset.
Provider limits and charges still apply.

[Overview](../README.md) · [Connections](#choose-a-connection) · [Account switching](#automatic-account-switching) ·
[Installation](#install) · [Build](#development) · [Architecture](#architecture) · [Reference](REFERENCE.md) · [Troubleshooting](#troubleshooting)

[Online guide](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/) · [Guide source](manual/en/index.md) ·
[Build the Read the Docs site locally](development/readthedocs.md)

## Find the right instructions

Open [Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/) for the guide in 36 languages.
This reference covers 0.9.35. Open **☰ → Open Settings** to find [the active section](product/vscode-settings-tabs.png).

| Feature | Where to start |
| --- | --- |
| Groups and conversations | [Account groups](#account-groups), [questions](manual/en/questions.md) and [the chat queue](manual/en/queue.md) |
| Conversation memory | [Conversation memory and token use](manual/en/rotation.md#how-conversation-memory-works) |
| Account activity | [Group counts](manual/en/groups.md#reading-the-group-counts) and [submitted answers](manual/en/questions.md#answers-in-chat) |
| Member order | [Sorting and moving accounts](manual/en/groups.md#sorting-and-moving-accounts) |
| Prompt history | [Reuse a prompt with ↑ and ↓](manual/en/history.md#reuse-a-prompt) |
| JetBrains tool window | [JetBrains guide](../jetbrains/README.md) for the published preview |

The local changes below were tested in VS Code on Windows x64. Installing the
published VSIX or JetBrains ZIP does not add these controls.

## Choose a connection

Open **Settings → Connections
→ Add connection**. **Connections** combines the account list and saved models.
Chat and model settings show enabled connections only. Star a model to
list it first. Open the account menu in the chat to choose a rotation
strategy and see the estimated next account. Expand **At limit**
to see quota percentages and reset times. You can select an account again
once its limit resets.

In agent and model chats, **☰ → Support the author** opens
[Tribute](https://web.tribute.tg/d/Xmp) in the browser. The menu icon
is bundled with the extension.

See the [installation guide](#install) and
[screenshots](product/connections.md).

| What you want to do | What to connect | How it works |
| --- | --- | --- |
| Ask questions or discuss code you paste | Ollama, LM Studio, a VS Code model such as GitHub Copilot, OpenRouter, Hugging Face or a compatible API | Text chat with local history. The model receives the conversation and has no project file or command tools. |
| Edit files with an API model | [Model API](#model-api-accounts) under **Settings → Connections** | Choose a model with tool support and enable **Agent · Project files**. The provider receives file contents and command output. |
| Work on files with an ACP agent | Google Antigravity, Mistral Vibe or Kimi Code | Install the local program and sign in. The agent controls file and command access. Handle questions, permissions and Autopilot in the chat. |
| Keep a coding task running across usage limits | Two or more accounts in **Settings → Connections** | Enable automatic account rotation. At each limit, the next available account continues the same task. You can queue requests and review changes in the same tab. |

Open **Settings → Connections → Add connection** to get started. For a custom API, choose
OpenAI Chat Completions, OpenAI Responses or Anthropic Messages.
Check the endpoint before entering a key. Provider charges may apply.

![Infinite AI Workflow workbench with a task continuing on the next account](../media/marketplace-workbench.png)

*Example project in VS Code. The first account reaches its limit while adding CSV export.
The next agent continues on the same files and reports the test results.*

## Continue a task after a usage limit

Connect at least two eligible accounts under **Settings → Connections**.
[Add the accounts to a group](#account-groups). Select a strategy in **Rotation**.
Save the group and select its name in chat.

- **Continue in the same tab.** The next agent works on the same files with
  [context from the conversation](#what-the-next-agent-receives). Earlier conversations remain in history.
- **Choose how accounts rotate.** Follow your account order or prefer the
  available account with the highest percentage of weekly quota left.
- **Wait for recovery and resume automatically.** If no eligible account is
  ready, the task can wait for the earliest known reset. If the reset time
  is unknown, the extension retries every 10 minutes.
- Review earlier parts of the conversation in the sidebar. Your draft,
  queued requests and working files stay with the task.

![One CSV export task in VS Code with its three earlier chats expanded](../media/marketplace-chat-tree.png)

*In this example, the account changed three times. Select any of the three
earlier chats under part 4 in **Session Manager** to review that step.*

## MCP requests and app suggestions in Codex

A server form is
separate from an agent's [clarifying questions](#working-with-codex-and-claude-code).
Check the server name and the fields.
**Send** submits the values. **Deny** declines the request. Closing the MCP form or its last tab stops the task.
Never enter passwords or API keys. For a URL request, review the HTTPS
address before choosing **Open in browser**. Opening an approved URL in the
browser still needs [end-to-end verification](backlog/later.md). Codex may decline requests
itself in read-only mode. Choose **Open** on an MCP App to load its
self-contained view. [Capabilities and limits](provider-capabilities.md#safety-invariants).

A suggested app appears below the activity
list, even when the list is collapsed. **Connect** opens its ChatGPT page.
Check the account and permissions there before granting access. If the
suggestion has no supported app ID, **Open in browser** opens the directory.
Search results and permission checks appear separately in the activity list.
**Not installed** is an app status. Old chat entries retain their original
results.

## Chat statistics

Choose **⋯ → Statistics** on a chat to see reported input and output tokens,
agent time, your messages, tool calls and changed files where available.
Pick a chat by name or select **Entire chat chain** to compare usage across
account switches. Turn on **Show tokens in the chat list** to see a total
on a collapsed chain and individual counts when expanded.

Starting with 0.9.23, older Codex chats can use the last reported counters
in a matching local session. Cached input is already part of the input count.
A dash means no report is available. **≥** marks a partial token total.
**≈** marks estimated time, including turns recorded before 0.9.22.
The switch is off by default. Open
**Settings → General** to change it for every workspace in your profile.
Try the [interactive example](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)
to compare token counts across three chats.

## What Infinite AI Workflow provides

### Coding agent sessions

Choose a preferred agent for each new session and switch between sessions
without losing their transcripts or repository state.

- **Model API** profiles can use project tools when you enable them for
  the account. [Review permissions and data sharing](#model-api-accounts).
- **Claude Code** runs through its headless CLI adapter, including its plan-style
  read-only workflow.
- **Codex** runs through its app-server adapter, including live in-workbench
  approval cards for commands, file changes, and other tool actions.

Infinite AI Workflow also passes through provider-owned skills, plugins, MCP servers, and
Codex apps/connectors when they are available in the selected provider profile.
Open the menu of a signed-in account and choose **Open terminal** to manage that profile with
the provider's own plugin or MCP commands.
It does not scrape or control the proprietary desktop apps. See the
[provider capability boundary](provider-capabilities.md) for the supported
matrix, account-isolation behavior, and safety invariants.
- Agent events are normalized into the same transcript so status changes,
  rate limits, handoffs, approvals, and results remain readable.

### Chat history and navigation

Press **↑** in the message box to recall
earlier prompts in this chat. **↓** moves forward and restores your draft
and cursor. In multiline text, use the first and last lines respectively,
including wrapped lines. You can edit the copy before sending it. The arrows
never send a message or reattach files. Saved prompts remain available
after a restart in both agent and model chats.

Open **Session Manager** in the sidebar. **Local** and **Cloud** switch
the list of chats. The folder button beside **New session** opens a chat
in a different folder. **New group** organizes related chats.
Search by title or request, or use **Active** to find running and waiting tasks.
The extension names each new chat locally from your first meaningful request.
If you start with a greeting, it waits for a description of the task.
**Rename** sets a name for every part of the chat. **Regenerate title**
rebuilds it from the original request, even for older chats. Both actions
preserve part numbers. Naming never calls a model or consumes provider quota.

Your messages sit on the right. When a request scrolls out of view, click
its preview at the top to read it in full. Use the arrows on the right to
move between requests. The counter opens a list of your loaded messages,
with search available from ten messages. The bottom arrow returns to the
latest reply.

Chat renders Markdown in live replies and saved sessions. Wide tables
scroll horizontally. Use the top-right button to copy one code block or
table. **Copy** below the message preserves the full Markdown source.
Local file links open in VS Code. Trusted chat folders and Infinite AI Workflow screenshot folders
support inline PNG, JPEG, GIF and WebP previews up to 5 MiB. Remote images
appear as links so opening a chat does not contact external image hosts.
Right-click a link to see its address and choose **Copy link** or **Copy link text**.
Local files also offer **Copy file path** and **Show in folder**. For HTML files
in trusted chat folders, choose **Open in browser** to view the rendered page.

Sessions are stored locally and can be resumed later. Each session keeps its
objective, selected agent, model settings, permission posture, repository
assignment, progress, provider session identifiers, and transcript.

- Open independent chats in separate editor tabs from the sidebar.
- Switch chats without losing unsent text, attachments, or edits. Use **Drafts**
  to find chats with unfinished messages. Each Infinite AI Workflow view keeps its
  drafts in memory until you close or reload it.
- If sending fails, return to the original chat to recover the message. If
  you already started another message, **Restore message** appends the unsent
  text and files to your current draft.

### Working with Codex and Claude Code

- Use **Queue** below the composer to defer new requests while the agent
  works. Enter and Alt+Enter swap between live input and queueing. With an
  empty, idle chat both send immediately. If live input is unavailable, choose
  **Queue** or **Stop and send**. Check uncertain delivery before resending.
- Edit, reorder, send or remove future tasks above the composer. Pause holds
  the list. Stop also stops the current task. Turning Queue off only affects
  new input. The next message starts after completion, including any needed
  Autopilot continuations. Recovered older requests start paused.
- The queue follows the active chat. If you change
  the group or pick another account during a task, a request to join the old
  queue stays in the composer. Switch back to queue it, or wait until the
  task finishes and send the draft to your new selection. The
  [queue on a busy account](#account-groups) schedules work from separate chats.
- The extension asks local Codex and Claude Code to show clarifications in a
  form above the composer. Chats waiting for your answer have a **?** and stay in **Active**.
  The arrows beside [**1/2**](product/vscode-question-first.png) let you skip a question
  and return to it. Picking one option advances to the next unanswered question.
  For multiple choices or a typed reply, select **Next**. Select [**Send**](product/vscode-question-second.png) once
  all questions in the form have answers. When typing a reply, Enter activates the
  button and Shift+Enter inserts a line break. The agent
  waits for your input. [Collapse the request](manual/en/questions.md#collapse-a-request)
  with the up arrow to read the chat. The down arrow restores your answers.
  Use **×** or Esc inside the form to stop the task.
  Your chat draft stays in place.
  [Your submitted answers](manual/en/questions.md#answers-in-chat)
  stay in the conversation. Expand a question to see the original options.
  If several requests arrive together, the arrows move between them. Sending
  answers the current request. Closing stops all pending requests for this task.
- **Autopilot** follows built-in rules and your settings to send messages
  to the model you selected. It uses no additional AI models. It can answer
  question forms with your instructions, request another step after replies,
  or do both. Hover over **Autopilot** to see how it handles the **CONTINUE**,
  **DONE** and **BLOCKED** signals at the end of a reply. The tooltip also
  explains how question forms and permission requests work during a task.
  For **BLOCKED**, choose **Continue without me**
  (the default) or **Wait for my reply**. Both keep Autopilot enabled.
  Open the gear below the composer and hover
  over a **?** or focus it with Tab for an example. Click to keep the hint
  open and press Escape to dismiss it. Edit the messages and limits or save
  a profile for this workspace. **Night** uses the next 08:00 local time
  and can prevent idle sleep on Windows. Automatic turns use provider quota.
  **Stop** cancels the countdown and turns off Autopilot for this chat.
  Tool approvals and budgets still apply.
- Stop a running session, inspect its current state, and continue it later.
- Edit and resend a previous message. The corrected request replaces that
  message and the conversation that followed it. Canceling the edit restores
  your earlier draft.

### Connecting models and agents

Open **Settings → Connections → Add connection** or **Cloud → New session**.
To see which accounts are available for automatic rotation, open **Settings → Connections**.

Select **Copy sign-in link** next to **Sign in**
on a Codex account or open its **…** menu. Paste the link into a browser
on the same computer. Keep VS Code open and keep the link private. Copying
again returns the same link while sign-in is pending. Select **Cancel** to
end the attempt before requesting a fresh link.

To remove a saved account, open its **…** menu in **Connections**, choose
**Remove account** and check the name before confirming. For an account linked
to a text connection, choose **Return to text only** to keep the text chat
connection. This also removes the account from its group. An empty group keeps its rules.
Existing chats remain available.

- **Installed agent** includes Codex, Claude Code and three ACP
  agents. Install Google Antigravity, Mistral Vibe or Kimi Code, choose
  **Sign in** and follow the instructions in the VS Code terminal.
  Select **New chat** to work in a trusted local folder inside Infinite AI Workflow.
  The agent controls file and command access. Infinite AI Workflow handles permission
  requests, question forms and Autopilot. Restarting VS Code pauses ACP
  automation.
- For text chats, sign in to OpenRouter or Hugging Face in a local VS Code
  window using your browser. If automatic registration fails, enter a public
  Hugging Face client ID under **Advanced**. **Find VS Code models** lists
  accessible models including GitHub Copilot.
- **Local model** checks Ollama and LM Studio on ports 11434 and 1234.
  Choose **Other local server** to enter a different URL.

Under **Cloud provider**, pick a preset,
check the API domain, enter the key for that service and select or type a
model ID. **Save and start chat** opens a new Infinite AI Workflow tab. **Custom API**
supports OpenAI Chat Completions, Responses and Anthropic Messages.

Text chats send the conversation to the chosen model and may use a separate
API quota. They have no file or command tools. API keys and browser tokens go in
VS Code SecretStorage. Connections and keys are excluded from settings exports.
Localhost API chats appear in **Local**. Other API and VS Code model chats
appear in **Cloud**. Their history is saved locally per workspace.

In agent chats, **Autopilot → Permission requests** defaults to **Ask me**. You can decline
requests automatically or approve verified reads and edits of existing
project files. New and pending requests follow the saved rule while
Autopilot is on. The rule only applies when the agent asks for permission. With ACP, Autopilot
can answer a single free-text field. You answer forms with several fields or
fixed choices.

With the Claude Code extension installed and signed in, **Refresh Claude Code
chats** requests the cloud session list. Open a row to read its text inside
Infinite AI Workflow. This depends on the installed Claude CLI version and account access.
Switching lists never uploads a project or starts a cloud task.

### Working folders for coding agents

Use the folder button beside **New session** to start in any folder, including an empty one.
In a new chat, click the folder icon and select a recent folder or **Browse…**.
Once the agent has started, selecting another folder opens a separate chat.
The original tab keeps its working directory, task and draft. Selecting a
subfolder keeps the agent in that directory.

New chats use one working folder. Pin frequently used folders in the picker.
In VS Code, the folder containing the active file is preferred when available.
Existing chats with multiple repositories keep their worktrees.
With one local repository and write access, the agent edits your checkout directly.
**Uncommitted changes** includes edits that were already in that checkout.
For sessions using managed worktrees, review **Task changes** and apply them
back to the visible repository when you are ready.

Repository features include:

- Current VS Code workspace detection for faster local setup.
- Local project selection and repository attachment.
- Multiple repository assignments for a session where supported.
- Worktree isolation and branch tracking.
- Diff loading and change review from the workbench.
- Commit and checkpoint support.

### Model, reasoning, and execution controls

The composer exposes the controls that affect future runs instead of hiding
them in provider-specific command lines.

- Select a discovered provider model or use the provider default.
- Set reasoning effort when the selected model supports it.
- Save separate profiles for your providers so manual and automatic provider
  switches use the intended model and effort every time.
- Choose `Read only`, `Workspace`, or `Full access` for local runs.

The model browser reflects the models and capabilities discovered from the
active providers. Codex is queried through its live app-server catalog; Claude
Code aliases, CLI help, user allowlists, environment overrides, and settings are
merged with a current fallback catalog. Latest-tracking Claude aliases remain
available alongside exact versioned IDs. If a selected model does not support
the current reasoning choice, Infinite AI Workflow repairs the choice to a supported value.

### Automatic account switching

With automatic rotation enabled, each time an account reaches its
usage limit the next available account automatically continues the same
task. Rotation repeats until the task finishes or no account is available.

Choose a starting account or **Auto**. Click the icon beside your group
to change its rotation strategy. The current task stays with the account
that picked it up, even if an earlier account's quota resets.

The quota reset notice appears once in chat. Hover over the send button
to check how a deferred follow-up will be handled.

- **In order** starts at the top of your list. On a limit or failure,
  it takes the next available account and wraps around to the beginning.
- **Most weekly quota left** (default for new chats) compares the percentage of weekly
  quota left on each available account. For example, 75% wins over 40%. Ties follow
  circular order. Infinite AI Workflow uses the latest available readings and falls back
  to circular order if no candidate reports a weekly quota.

Unavailable accounts are skipped even when they have weekly quota left.
A task budget expressed as a percentage of one account's weekly quota
disables rotation for that task.

### Account groups

In a new chat, **Auto** compares
eligible accounts across providers. Picking a model limits the provider.
The strategy icon beside **Ungrouped** also controls **Auto**. A weekly
percentage budget still keeps the task on one account.

1. Open **Settings → Groups → New group**. Name the group and add members
   under [**Accounts**](product/vscode-groups-members-0928.png). A member can
   belong to one group. Use **…** to reorder, move or remove it.
2. Under [**Rotation**](product/vscode-groups-simple-0928.png), choose **Most weekly
   quota left**, **In order** or **Off**. Choose what happens at the limit
   and save. You can also change the strategy with the icon beside the group
   in the [chat menu](product/vscode-group-picker.png).
3. Select the group by name for the next request. You can assign a group
   when creating or renaming a chat folder. **No group restriction** removes
   the binding. Unlink chats and folders before deleting a group. Confirming
   deletion leaves unsaved edits to other groups in the form.

In [the group list](manual/en/groups.md#reading-the-group-counts),
**6/10** means six of ten group members are available. The purple people
icon counts busy accounts. If two of the six are busy, four are free.
Hover to see the full group name, quotas, reset times and active chats.
The blue **▶** shows each account’s task count, including tasks awaiting
approval. Idle accounts have no marker.

[Sort the table and move accounts](manual/en/groups.md#sorting-and-moving-accounts)
from the chat picker. Hover over a group, click a column header to sort
or use the folder beside an account to move it. **Undo** restores the last
move. Sorting keeps the group's rotation order.

The [account table](product/vscode-group-side-0932.png)
opens to the right of the list when there is room. Narrow panels keep the
table above or below the menu. Move between names
to compare groups. Click a name to select that group for the chat.

#### When the group reaches its limits

With switching enabled, the chosen action applies when all eligible members
have reached a limit. A busy account or a sign-in problem alone does not
trigger a switch to another group.

| Action | Eligible accounts |
| --- | --- |
| Wait for reset | The original group's members after a reset |
| Use an ungrouped account | The chosen account, or a candidate selected by the Ungrouped strategy |
| Use another group | A particular group or all groups that allow sharing |
| Use any available account | Candidates from sharing groups and ungrouped accounts |

Each source uses its own strategy to nominate an account. The original
group chooses among the candidates. An unavailable explicit choice never
expands to other sources. [Conversation history](#what-the-next-agent-receives) may
go to another provider. If quota returns during a task, the chat keeps
showing the account doing the work. The next request can return to the
original group.

#### Advanced settings

**Example with two groups.** With 6 accounts in A and 10 in B, enable
**Most weekly quota left** and **Use any available account** in both.
Leave **Advanced settings** off. Each group uses its own members first.
After A runs out, B can offer a member even if B's own action is **Wait for
reset**. A group with its strategy set to **Off** offers no candidate.
See the [step-by-step example and sharing matrix](manual/en/sharing.md).

New groups start with **Advanced settings** off. They allow sharing and
parallel work without giving their own tasks priority. Accounts that can
start immediately are preferred, then the least busy ones. The group's
strategy breaks ties. Quotas and service capacity still apply.

[Advanced settings](product/vscode-groups-advanced-0928.png) apply to the accounts
in the group, including when another group uses them. Existing groups
created before these controls retain their restrictions with advanced
settings enabled. Switching the mode off restores the ordinary rules.
Switch it back on to recover your choices.

| Allow multiple tasks on one account | Allow tasks to run in parallel | When all eligible accounts are busy |
| --- | --- | --- |
| Off | Hidden | Wait for a free account without assigning one |
| On | Off | Queue on the selected account until it is free |
| On | On | Start another task immediately if capacity allows |

With sharing enabled, **Prioritize this group’s tasks** gives its pending
work precedence over other groups' requests. Running work continues.
For example, if the only available account already has three tasks, ordinary
mode lets it start a fourth. To wait for the first three to finish, enable
multiple tasks and clear the nested parallel option.

### Model API accounts

Under **Connections → … → Permissions**,
set **Automatic rotation**, **Project files** and **Run commands** independently.
New API connections default to manual text chat. Each API command needs
confirmation even with full access.

Open **Settings → Connections → Add connection → Custom API**.
You can also select a preset under **Cloud provider**.

1. Name the account and select the API format. Chat Completions, Responses and
   Messages append `/chat/completions`, `/responses` and `/messages` respectively.
2. Enter the base URL including any version prefix, for example
   `https://example.com/v1`. Use HTTPS and leave credentials and query parameters
   out of the URL. A server on localhost can use HTTP without a key.
3. Enter the model ID and the API key. Check that you trust the destination
   with the conversation and any code it contains. The provider may charge for requests.
   Save the connection and review **… → Permissions**. The first request checks access to the model.
4. Enable **Automatic rotation** and choose **In order** for the group. HTTP 429 marks this profile
   as limited. The service uses the retry time when supplied. Profiles without
   weekly readings rank behind measured accounts under **Most weekly quota left**.

**Project tools are optional.** Choose **Project files** only for a trusted
provider and a model that supports function calls. Choose **Run commands**
separately. Commands can access files directly. The next provider can receive
[earlier messages, code and filenames](#what-the-next-agent-receives). Rotation skips API
profiles that lack the tools the task has used. Raw attachments are excluded.

The provider receives file contents and command output when it uses tools.
Read-only access permits directory listings and reading files. Workspace write
also allows creating files and replacing a unique passage in a file the model
has read. Each API command needs confirmation, even with full access. Review permissions
before switching accounts. A new account can reread saved changes without
replaying the previous provider's tool transcript.

File tools use relative paths, existing directories and UTF-8 files up to
128 KiB. Hidden paths and symlinks are excluded. Commands run in the project
root for up to 60 seconds with limited output. A turn stops at 40 model requests
or 80 tool calls. Each request can incur charges.

The local service stores the URL, protocol, model ID and key together in the
operating system credential vault. The account list can display the host and model.
An export includes the profile label and position but excludes the connection
details and key. After import on another computer, open **Settings · API** in the
account menu and enter all connection fields again. Use the same action to
replace a key or correct a URL after a failed request.

### What the next agent receives

An automatic switch starts a fresh conversation in the same editor tab.
Agents with workspace tools use the same working files. Once work has started, the
original request and its attachments serve as background requirements.
For work you authorized, the agent checks the outcome of an interrupted
action before proceeding. Queued requests wait
for the current task to finish. If the provider stopped before work began, Infinite AI Workflow
retries the full request. Your unsent
draft stays in the composer. The sidebar shows earlier parts under the
current chat, newest first. Click the chevron to fold the list.
Sidebar search also finds folded parts. Click
**Open current chat** at the bottom of any earlier part to return.

Infinite AI Workflow resumes a compatible provider session when possible. A fresh
session receives a bounded summary that can include the objective, recent
user instructions, decisions, open questions, plan steps, recent replies,
changed files, public answers to clarification forms and check results.
An automatic summary may use provider tokens.
Raw terminal logs and fields marked secret on question forms are excluded.

A fresh session receives the conversation
in order from the selected branch. The extension preserves speaker roles,
answers and the context of short replies. For example, “the second option”
follows the alternatives proposed by the assistant. An old pause may still
appear in its original place in history. It does not become a new instruction.
The agent is asked to respect a pending choice and answer a question
without treating a proposal as permission to act.

If the public conversation fits the available window, the extension sends
all of it. For long chats the same connection can summarize earlier turns in
the background. **This consumes additional tokens.** The summary and the
last message it covers are stored locally. Recent exchanges follow it.
Plans, file changes and check results are kept separately.

Public questions keep their options. Tool outcomes distinguish success,
failure and missing confirmation. A late limit after a pause, open form
or confirmed final answer does not start another reply. See [context
windows and compaction](manual/en/rotation.md#how-conversation-memory-works).

While a summary is unavailable, the extension uses the available history.
Earlier details or parts of an oversized message may be omitted. Review the
[new chat draft](#new-chat-with-context) before sending. Opening the draft
itself makes no model request.

### When the last reply used up the quota

Send the next request in the finished agent chat.
With auto-switch enabled, the next available account continues in the same
tab. If none is eligible, the request waits for a reset. With auto-switch off,
the request waits for the current account. **Waiting for quota** shows the
pending message in the transcript. You can also select a different
account before sending. A weekly percentage budget still prevents rotation.

### New chat with context

Use the [chat row menu](product/vscode-chat-context.png).
In the sidebar or conversation history, click **⋯** next to a chat or
right-click its row and choose **New chat with context**. You can pick an
earlier part of a conversation without opening it. The new tab includes
the selected chat’s context and, if that chat is open, a copy of its draft text.
Review the context, draft text, working folder, permissions and destination
account. Add attachments again if needed. The context can include code.
It reaches the model only when you send it. The separate chat starts with
its own queue and does not inherit managed worktrees.

In the sidebar, **⋯ → Delete** on the current chat shows the number of parts.
**Delete all parts** removes the entire chain, including folded history and
managed worktrees. Save any changes you need first. Deleting an earlier
part removes only that part.

### Multiple subscription accounts

In **Account & usage**, the bars below the account name show the remaining five-hour
and weekly quotas for the selected chat's account. Each bar includes the reset
time when available. Choose **All accounts** to compare accounts.

**In rotation** shows ready accounts out of all eligible accounts across
providers. An account waiting for a reset counts toward the total. Paused,
signed-out, blocked and unavailable installations are excluded. Sign-ins
without quota readings can still be ready. A repeated sign-in with the
same provider and email counts once.

![Active account, remaining five-hour and weekly quotas, and rotation forecast](../media/marketplace-account-quota.png)

*The example shows 1 h 30 min on this account alone and an estimated
14 h 48 min before a pause with rotation. Two of five accounts are ready.*

**Until a quota pause** estimates how much work remains at the current pace.
**Expected pause** shows how long you'll wait. Expand the forecast for local
times, the next stretch of work, confidence and calculation details. The estimate
updates as newly connected accounts report their quotas and limits reset.
With automatic switching enabled, it follows the rotation
strategy across distinct signed-in accounts of the same provider. A pinned
chat with switching off or a weekly percentage budget uses one account.

**Measuring** lasts until at least 10 minutes of active measurements and a
change in quota. Allow 15–30 active minutes for a more useful estimate.
Rounded weekly quotas may need hours. Waiting for an answer or approval
doesn't count. When all chats are idle, the estimate assumes one chat.

The extension keeps up to 14 days of usage statistics in local SQLite.
The forecast history contains model and reasoning settings, timing, quota
changes and prediction errors. It contains no messages. A weighted trend
and exponential smoothing estimate each window separately. The extension
compares predictions with later usage to adjust the rate. **High** requires
at least an hour of active measurements and consistent accuracy. After
eight checks for each relevant rate, **Time before pause** shows how past errors
would affect the estimate when the difference exceeds a minute. It is
an indication of variability. The forecast stops at one week and excludes
paid credits.

Add the accounts you want to use in **Settings → Connections**.
In the chat's account menu, expand **At limit** for the accounts waiting
on quota, sorted by when they can work again.
Infinite AI Workflow tracks limits separately. If every account is exhausted, it can
wait for the earliest known reset and resume when access returns.

![Example accounts with short-term and weekly limits in VS Code](../media/marketplace-accounts.png)

Each Codex account uses its own `CODEX_HOME`; each Claude account uses its own
`CLAUDE_CONFIG_DIR`. Claude setup tokens are stored in the operating system's
credential vault, never in Infinite AI Workflow's policy, database, repository, or
transcript.

Earned Codex usage-reset credits are disabled for every account by default.
Enabling them requires a per-account confirmation, uses Codex's supported
app-server redemption method with an idempotency key, and does not purchase
credits. Infinite AI Workflow disables Claude fast mode for pooled runs; Claude extra usage
remains an account-level provider setting and is not enabled by Infinite AI Workflow.

Account pools are intended only for accounts the user owns and is authorized
to use. Provider plan eligibility, concurrent-use rules, and subscription terms
remain controlled by the provider.

### Graceful session task budgets

Set a budget for each task or session from the composer gauge. You can choose no
limit, a token target, or a percentage of a Codex account’s weekly limit. Pick a
preset such as 1%, 2%, 5%, or 10%, or type your own value.

Budgets count follow-up turns, wrap up near the target, and pause cleanly
without draining queued work or silently switching to another quota. Codex uses
its reliably reported 7-day account window for percentage budgets, and Claude
supports token targets. See [the task budget guarantees and limitations](task-budgets.md)
for the provider matrix and percentage-window semantics.

### Execution availability

Agent programs run on the host. Ollama and LM Studio are available for
text chats. Automatic fallback to a local model, cloud handoff, LAN
collaboration and Docker Sandbox are disabled in this build. Saved settings
for those features are retained.

### Slash commands

In a Codex or Claude Code chat, type `/` in the composer to search Infinite AI Workflow's built-in command picker. These
commands become structured agent actions with the appropriate permission and
review behavior:

| Command | Purpose |
| --- | --- |
| `/plan <request>` | Create a plan without making changes. |
| `/review <scope>` | Review code or changes without making changes. |
| `/security-review <scope>` | Review pending changes for security risks. |
| `/model <id>` | Set the model for future runs. |
| `/permissions <mode>` | Set read-only, write, or full-access mode. |
| `/effort <level>` | Set reasoning effort for future runs. |
| `/init <request>` | Generate provider-native repository guidance. |
| `/debug <problem>` | Diagnose and fix a concrete problem. |
| `/simplify <scope>` | Simplify changed code and verify the result. |
| `/run <request>` | Build, launch, and observe the app. |
| `/verify <request>` | Verify behavior with tests, builds, or runtime checks. |
| `/diff` | Open the current Infinite AI Workflow changes view. |
| `/status` | Show the active run configuration. |
| `/new` | Start a fresh session. |
| `/resume` | Open session history. |
| `/stop` | Stop the active run. |
| `/settings` | Open Infinite AI Workflow settings. |
| `/help` | List supported Infinite AI Workflow commands. |

Aliases include `/code-review`, `/permission`, `/reasoning`, `/clear`,
`/reset`, `/history`, and `/config`.

## Requirements

- VS Code 1.99 or newer and a trusted workspace.
- For text chat, a running local model server, an accessible VS Code model
  or a supported API connection.
- For project work, install and sign in to the chosen agent. Options include
  [Claude Code](https://code.claude.com/docs/en/setup),
  [Codex CLI](https://github.com/openai/codex) and the ACP programs above.

Node.js 22 (used by CI) or a compatible newer version is required for development and packaging, but is not a
runtime requirement for users installing a published extension.

## Install

In VS Code, open **Extensions**, search for `Darklight.octoai-infinite` and
choose **Install** on the [Visual Studio Marketplace listing](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite).
For JetBrains IDEs, use the [plugin installation guide](../jetbrains/README.md#install-the-preview).

For manual installation, download the VSIX from the [latest Infinite AI Workflow release](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest)
for your platform. In VS Code, choose **Extensions → … → Install from VSIX…**
and select the downloaded file. Reload the window if prompted.
VS Code keeps the extension ID `Darklight.octoai-infinite`.
When upgrading from 0.7.x, finish active tasks,
disable the old extension and restart all VS Code windows after installation.
Keep the old extension installed while its data directory is in use.
Keep the previous data directory in place for existing chats and account profiles.

```sh
code --install-extension ./Infinite-AI-Workflow-<target>-<version>.vsix
```

After installation, open the Infinite AI Workflow icon in the Activity Bar or run
**Infinite AI Workflow: Open Chat** from the Command Palette. In **☰ → Open
Settings → Connections → Add connection**, connect a model or sign in to a project agent.
For Codex and Claude Code, choose a working folder and access level before
sending the first request.

### Transfer accounts and settings

In a trusted workspace, choose **☰ → Open Settings → Export**. In the dialog, select
individual accounts, provider and model defaults, the resume setting and saved
Autopilot profiles. Choose a password-protected `.octoai`
file or readable JSON. Account labels may contain email addresses. Autopilot
profiles include saved prompts. Keep the password separately.

**☰ → Open Settings → Import** previews new accounts and changes to
user settings. Existing accounts keep their order and preferences. New
accounts retain their relative order, provider, sign-in method, enabled
state and reset credit preference. New Autopilot profiles start disabled
in the current workspace. JSON exports from 0.9.1 still work. Sign in
through **Settings → Connections** on the destination device. Chats, access
tokens and API keys are excluded. Both transfer commands also remain available
in the Command Palette.

For [account groups](#account-groups), select all members
of each group to include its rules. Include the group you plan to use at
the limit as well. Empty groups and partially selected groups are omitted.
Exporting preferences alone includes no groups. Import skips groups with
a conflicting name, ID or membership. Check the preview and recheck the
chosen fallback after import. Chat folder bindings stay on the original device.

A settings export cannot restore an authenticated session. See the
[backup and restore procedure](development/README.md#резервная-копия-и-экспорт)
before replacing a working installation.

### Export a chat

Choose **⋯ → Export Chat…** on the conversation row. For a chat with
multiple parts, select the entire conversation or just that part. Markdown
and JSON exports include saved messages, answers, timestamps and attachment
names. They omit attachment contents and tool logs.

## Permissions and safety

Infinite AI Workflow keeps its daemon on a loopback-only authenticated socket. The bundled
`am-daemon` process owns the SQLite database, agent subprocesses, worktrees,
and local JSON-RPC transport.

Permission choices are explicit:

- **Read only** asks the provider to plan or inspect without writing.
- **Workspace** allows normal workspace edits while retaining provider
  safeguards.
- **Full access** opts into the provider's full-automation mode.

Changing the access selector or using `/permissions` during a local Codex
or Claude Code task interrupts the current step. Infinite AI Workflow resumes the same
provider session with the selected permissions. The queue stays in place.
Continuation may consume quota. Earlier actions are not undone. If the
provider cannot resume the session, check the chat before continuing.

Codex can show live approval cards for individual actions in the workbench.
Claude Code's headless CLI uses non-interactive permissions. Review the
provider's permissions before enabling **Full access**.

## Development

Clone the repository and install the locked dependency set:

```sh
git clone https://github.com/JsonBlack09/Infinite_AI_Workflow.git
cd Infinite_AI_Workflow
npm ci
```

Run the checks used during development:

```sh
npm test
cargo test --workspace
npm run build
```

Build and package a local extension for the current platform:

```sh
npm run build:daemon -- --target=win32-x64  # choose your target
npm run copy-daemon -- --target=win32-x64
npm run package:win32-x64
```

Test the exact VSIX in an [isolated profile](development/publishing.md#verifying-a-vsix)
first. The development helper below builds another package, installs it in
the selected editor and reopens the current workspace. It does not back up
the profile. Use a disposable editor environment for development.

```sh
npm run install:local
```

Supported daemon targets are `darwin-arm64`, `darwin-x64`, `linux-x64`,
`linux-arm64`, `win32-x64`, and `win32-arm64`. Cross-platform builds need the
Rust target, a compatible linker, and the native C toolchain required by
dependencies such as `ring`.

The ignored live-agent test uses the real Codex CLI and may consume provider
quota:

```sh
cargo test -p am-daemon --test live_approval -- --ignored --nocapture --test-threads=1
```

## Architecture

```text
VS Code extension ---- text chats (VS Code models, local and remote APIs)
        |         +--- local ACP programs and Claude cloud history reader
        |
        | authenticated local JSON-RPC
        v
am-daemon -- am-core -- am-agents -- Claude Code / Codex
    |          |          |
    |          |          +-- provider adapters and event normalization
    |          +-- orchestration, scheduling, policy, approvals, handoffs
    +-- SQLite state, worktrees, process lifecycle, local/sandbox runtime
```

The repository is intentionally split into small Rust crates:

| Crate | Responsibility |
| --- | --- |
| `am-proto` | Shared wire and domain types. |
| `am-db` | SQLite connection, migrations, and repositories. |
| `am-vcs` | Git worktrees, diffs, commits, and repository helpers. |
| `am-agents` | Claude Code and Codex adapters plus event normalization. |
| `am-core` | Orchestration, scheduling, policy, approvals, and handoffs. |
| `am-daemon` | Headless process management and authenticated local transport. |

## Repository layout

### Project documentation

| Topic | Start here |
|---|---|
| Workspace instructions and current work | [AGENTS.md](../AGENTS.md), [rules](../RULES.md), [context](../CONTEXT.md), [next session](../prompt-next-session.md) |
| Product, decisions and release history | [Product guide](product/README.md), [decisions](product/decisions.md), [project history](project-history.md) |
| Known issues and open work | [Issue index](../ISSUES.md), [backlog](backlog/README.md) |
| Development and publishing | [Checks by component](development/README.md), [scripts](../scripts/README.md), [publishing](development/publishing.md) |
| Store descriptions and screenshots | [Listing sources](listing/README.md), [JetBrains](../jetbrains/README.md), [website](../landing/README.md) |
| Russian guides | [Project guide](ru/README.md), [usage](ru/usage.md) |

### Source files

The root README is the quick start. The [reference](REFERENCE.md) lists all command IDs, settings, ACP programs and API presets. Run `npm run docs` to refresh it after changing the manifest or catalog.

Edit default English extension labels in `package.nls.json` and translated labels
in [locales/manifest](../locales/manifest/). The compile step copies the translated
files beside `package.json` for VS Code. The generated copies are ignored by Git.
Edit webview messages in [locales](../locales/) or the corresponding built-in dictionary.

```text
.github/             Workflows, issue forms, security and contribution policies
docs/listing/        Local and Marketplace extension details
docs/development/    Release instructions
docs/archive/        Historical design notes and disabled features
locales/             Interface catalogs and manifest translation sources
licenses/            Third-party license texts and notices
src/                 Extension host and daemon client
webview/             React workbench UI
landing/             Infinite AI Workflow project website
crates/              Rust daemon workspace
media/               Extension icons and product preview
scripts/             Build, packaging, and daemon lifecycle helpers
```

## Configuration

Open **☰ → Open Settings** next to Autopilot. The dialog contains General,
Connections, [Groups](#account-groups) and Models & limits. **Export** and **Import** are
in the header. In a narrow panel, look for the arrow icons. The Command
Palette also opens the settings dialog.

English is the default. Click the globe beside the composer to open the
list of 36 language options, or go to **Settings → General → Interface language**.
Choose **Follow VS Code** to match the editor. Changes apply immediately
to open chats and the sidebar. The Command Palette and VS Code settings
always use the editor’s language.

- `octoaiInfinite.language` stores the selected language. Use `auto` to follow VS Code.
- `octoaiInfinite.defaultAgent` plus `octoaiInfinite.claude.model` / `.reasoning` and
  `octoaiInfinite.codex.model` / `.reasoning` for provider-specific run and switch
  profiles. The older shared defaults remain compatible with existing installs.
- `octoaiInfinite.defaultPermission` for the default permission level.

**Automatic switching and recovery**

- Configure the [group strategy](#account-groups) under
  **Groups → Rotation**. Use the **Ungrouped** icon to change the strategy for **Auto**.
- `octoaiInfinite.autoResumeOnLimitReset` enables resuming after a reset.
- The bundled service starts automatically.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Old name after an update | Check the active profile with `code --list-extensions --show-versions`. Install the latest VSIX in that profile and reload once work is saved. The ID stays `Darklight.octoai-infinite`. |
| No local models | Check the server on the extension host. Auto-discovery looks for `/v1/models` on loopback ports 11434 and 1234. For a different port, enter a custom base URL. |
| API returns 404 | Choose the matching protocol and include any version prefix in the base URL. The client appends the operation path. Enter the model ID manually if listing is unavailable. |
| Provider refuses the request | Check the key and model access for 401/403. Check the quota for 429. Standalone text chats under Providers stay on their original connection. See [Model API accounts](#model-api-accounts) for rotation. |
| No project tools | A text connection only receives messages. Choose a coding agent in a trusted working folder. |
| A task does not switch accounts | Check agent support, the chat switch, eligible accounts, reset times and whether a weekly budget pins the task. |
| Queue appears stuck | Check for a pending approval, question, paused queue or open queue editor. Verify delivery before resending an external action. |

- If the extension cannot find a daemon, run the target-specific build and copy
  commands above.
- If an agent is unavailable, install its CLI and authenticate it in the same
  environment used by VS Code.
- Repository and local CLI features require a trusted workspace; Restricted Mode
  intentionally limits them.
- Use the `Infinite AI Workflow` output channel for daemon startup, authentication, and
  subprocess diagnostics.
- For support questions, see [SUPPORT.md](../.github/SUPPORT.md). For security reports,
  see [SECURITY.md](../.github/SECURITY.md).

## Contributing

Read [CONTRIBUTING.md](../.github/CONTRIBUTING.md) before opening a pull request. Please
include a focused description, tests for behavior changes, and any
platform-specific packaging notes.

## License

From 0.9.15, [individual use](../LICENSE) is free, including commercial
projects and freelance work. Use by or on behalf of an organization requires
a [paid agreement](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml)
in advance. This includes nonprofits, education and government. Only discuss
non-sensitive information in the public issue. Donations are voluntary.

The extension asks for confirmation before your first task. Run
**Infinite AI Workflow: License** to read the bundled terms, change the
selection or clear it. Only the choice is stored in this VS Code profile.
There is no online activation or automatic organization detection.
Previous MIT grants and the [original notices](../licenses/legacy-mit.txt)
remain in effect for the material they cover.

See [NOTICE.md](../licenses/NOTICE.md) for third-party credits and the [release guide](development/publishing.md)
for release and Marketplace packaging notes.
