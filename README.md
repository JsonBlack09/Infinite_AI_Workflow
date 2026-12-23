# OctoAI-Infinite

Run **Codex** and **Claude Code** in VS Code. Give each task its own editor
tab, organize local sessions by project and review file changes alongside the
conversation. If an account reaches a limit, OctoAI-Infinite can continue the task
in the same tab with another account.

By **JsonBlack Oleg Y.** · [Installation](#install) · [Build a VSIX](#development) ·
[Русский](README.ru.md) · [MIT license](LICENSE)

![OctoAI-Infinite workbench with a task continuing from Codex to Claude](media/marketplace-workbench.png)

*Example project in VS Code. Codex reaches its limit while adding CSV export.
Claude Code continues on the same files and reports the test results.*

## Keep your work moving

Start with one signed-in provider. To enable automatic switching, add another
account under **Settings → Accounts** and turn on **Auto-switch accounts**
in the chat's agent menu.

- **Continue in the same tab.** The next agent works on the same files with
  a summary of the task. Earlier conversations remain in history.
- **Choose how accounts rotate.** Follow your account order or prefer the
  available account with the highest percentage of weekly quota left.
- **Wait for recovery and resume automatically.** If no fallback agent is
  ready, OctoAI-Infinite can wait for the provider's reset, resume the task when it is
  available again, and switch back to the original provider when configured.
- **Keep every transition reviewable.** Durable transcripts, queued turns,
  checkpoints, managed worktrees, diffs, and approval state stay attached to
  the same task as it moves between agents and execution environments.

## What OctoAI-Infinite provides

### One workbench for Claude Code and Codex

OctoAI-Infinite puts both supported agent CLIs behind one VS Code workbench. Choose
the preferred agent for each new session, keep separate session history, and
switch between sessions without losing their transcripts or repository state.

- **Claude Code** runs through its headless CLI adapter, including its plan-style
  read-only workflow.
- **Codex** runs through its app-server adapter, including live in-workbench
  approval cards for commands, file changes, and other tool actions.

OctoAI-Infinite also passes through provider-owned skills, plugins, MCP servers, and
Codex apps/connectors when they are available in the selected provider profile.
Open the menu of a signed-in account and choose **Open terminal** to manage that profile with
the provider's own plugin or MCP commands.
It does not scrape or control the proprietary desktop apps. See the
[provider capability boundary](docs/provider-capabilities.md) for the supported
matrix, account-isolation behavior, and safety invariants.
- Agent events are normalized into the same transcript so status changes,
  rate limits, handoffs, approvals, and results remain readable.

### Persistent sessions and task history

Open **Session Manager** in the sidebar. Select **Local** to choose a project,
**New session** to start a chat, or **New group** to organize related chats.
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
Local file links open in VS Code. Trusted chat folders and OctoAI screenshot folders
support inline PNG, JPEG, GIF and WebP previews up to 5 MiB. Remote images
appear as links so opening a chat does not contact external image hosts.
Right-click a link to see its address and choose **Copy link** or **Copy link text**.
Local files also offer **Copy file path** and **Show in folder**. For HTML files
in trusted chat folders, choose **Open in browser** to view the rendered page.

Sessions are stored locally and can be resumed later. Each session keeps its
objective, selected agent, model settings, permission posture, repository
assignment, progress, provider session identifiers, and transcript.

You can:

- Open independent chats in separate editor tabs from the sidebar.
- Switch chats without losing unsent text, attachments, or edits. Use **Drafts**
  to find chats with unfinished messages. Each OctoAI-Infinite view keeps its
  drafts in memory until you close or reload it.
- If sending fails, return to the original chat to recover the message. If
  you already started another message, **Restore message** appends the unsent
  text and files to your current draft.
- Use **Queue** below the composer to defer new requests while a local agent
  works. Enter and Alt+Enter swap between live input and queueing. With an
  empty, idle chat both send immediately. If live input is unavailable, choose
  **Queue** or **Stop and send**. Check uncertain delivery before resending.
- Edit, reorder, send or remove future tasks above the composer. Pause holds
  the list. Stop also stops the current task. Turning Queue off only affects
  new input. The next message starts after completion, including any needed
  Autopilot continuations. Recovered older requests start paused.
- The extension asks local Codex and Claude Code to show clarifications in a
  form above the composer. Choose an option or enter your answer and select
  **Continue**. For questions attached to Codex messages, the reply steers
  the running turn or continues the same chat after completion. The sidebar
  marks chats waiting for your answer with a **?** and keeps them in **Active**.
- **Autopilot** below the composer can handle questions, continue after
  replies, or do both. Open the gear to edit the prompts and limits or save
  a profile for this workspace. **Night** uses the next 08:00 local time
  and can prevent idle sleep on Windows. Automatic turns use provider quota.
  **Stop** cancels the countdown and turns off Autopilot for this chat.
  Tool approvals and budgets still apply.
- Stop a running session, inspect its current state, and continue it later.
- Edit and resend a previous message. The corrected request replaces that
  message and the conversation that followed it. Canceling the edit restores
  your earlier draft.
- Organize longer tasks with plans, work nodes, handoffs, and durable progress
  markers.

### Working folders

Choose **Local** to start a chat in any folder, including an empty one.
In a new chat, click the folder icon and select a recent folder or **Browse…**.
Once the agent has started, selecting another folder opens a separate chat.
The original tab keeps its working directory, task and draft. Selecting a
subfolder keeps the agent in that directory.

Use a regular folder on its own. For Git checkouts with a commit, you can
choose **Select multiple** to use separate worktrees and review diffs. With a single local
repository and write access, the agent edits your current checkout directly.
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
- Save independent Claude and Codex profiles so manual and automatic provider
  switches use the intended model and effort every time.
- Choose `Read only`, `Workspace`, or `Full access` for local runs.

The model browser reflects the models and capabilities discovered from the
active providers. Codex is queried through its live app-server catalog; Claude
Code aliases, CLI help, user allowlists, environment overrides, and settings are
merged with a current fallback catalog. Latest-tracking Claude aliases remain
available alongside exact versioned IDs. If a selected model does not support
the current reasoning choice, OctoAI-Infinite repairs the choice to a supported value.

### Automatic account switching

Arrange accounts in **Settings → Accounts**. In the chat's agent menu, choose
**Auto** for a provider or pick a specific starting account. With **Auto-switch
accounts** on, Auto applies the chat's strategy to the first message. With
switching off, Auto chooses the first available account for that provider and
stays with it. The chat shows the chosen account and keeps it across messages
and strategy changes. Select **Auto** again to choose afresh on the next message.

- **In order** starts at the top of your list. On a limit or failure,
  it takes the next available account and wraps around to the beginning.
- **Balance limits** (default for new chats) compares the percentage of weekly
  quota left on each available account. For example, 75% wins over 40%. Ties follow
  circular order. OctoAI-Infinite uses the latest available readings and falls back
  to circular order if no candidate reports a weekly quota.

Unavailable accounts are skipped even when they have weekly quota left.
A task budget expressed as a percentage of one account's weekly quota
disables rotation for that task.

### What the next agent receives

An automatic switch starts a fresh conversation in the same editor tab.
The new agent uses the same working files. Once work has started, the
original request and its attachments serve as background requirements.
The agent continues from the first unfinished step. Queued requests wait
for the current task to finish. If the provider stopped before work began, OctoAI-Infinite
retries the full request. Your unsent
draft stays in the composer. The sidebar shows earlier parts under the
current chat, newest first. Click the chevron to fold the list.
Sidebar search also finds folded parts. Click
**Open current chat** at the bottom of any earlier part to return.

OctoAI-Infinite resumes a compatible provider session when possible. A fresh
session receives a bounded summary that can include the objective, recent
user instructions, decisions, open questions, plan steps, recent replies,
changed files, public answers to clarification forms and check results.
The extension builds this summary locally without an extra model call.
Older details can fall outside the summary. Raw terminal logs and fields
marked secret on question forms are excluded.

### Multiple subscription accounts

In **Account & Usage**, the bars below **Email** show the remaining five-hour
and weekly quotas for the selected chat's account. Each bar includes the reset
time when available. Choose **View details** to compare accounts.

**Continuous work** estimates the time until the first unavoidable pause at
the current pace. **Pause** shows how long you'll wait and **Work** shows
how much uninterrupted time follows. Expand the confidence row for local
times, active chats, quota consumption and forecast checks. The estimate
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
eight checks for each relevant rate, **Range** shows how past errors
would affect the estimate when the difference exceeds a minute. It is
an indication of variability. The forecast stops at one week and excludes
paid credits.

Add Codex and Claude subscription accounts in **Settings → Accounts**.
In the chat's account menu, expand **At limit** for the accounts waiting
on quota, sorted by when they can work again.
OctoAI-Infinite tracks limits separately. If every account is exhausted, it can
wait for the earliest known reset and resume when access returns.

![Example accounts with short-term and weekly limits in VS Code](media/marketplace-accounts.png)

Each Codex account uses its own `CODEX_HOME`; each Claude account uses its own
`CLAUDE_CONFIG_DIR`. Claude setup tokens are stored in the operating system's
credential vault, never in OctoAI-Infinite's policy, database, repository, or
transcript.

Earned Codex usage-reset credits are disabled for every account by default.
Enabling them requires a per-account confirmation, uses Codex's supported
app-server redemption method with an idempotency key, and does not purchase
credits. OctoAI-Infinite disables Claude fast mode for pooled runs; Claude extra usage
remains an account-level provider setting and is not enabled by OctoAI-Infinite.

Account pools are intended only for accounts the user owns and is authorized
to use. Provider plan eligibility, concurrent-use rules, and subscription terms
remain controlled by the provider.

### Graceful session task budgets

Set a budget for each task or session from the composer gauge. You can choose no
limit, a token target, or a percentage of your provider's weekly limit. Pick a
preset such as 1%, 2%, 5%, or 10%, or type your own value.

Budgets count follow-up turns, wrap up near the target, and pause cleanly
without draining queued work or silently switching to another quota. Codex uses
its reliably reported 7-day account window for percentage budgets, and Claude
supports token targets. See [the task budget guarantees and limitations](docs/task-budgets.md)
for the provider matrix and percentage-window semantics.

### Execution availability

This build runs the agent CLIs on the host. Cloud continuity, LAN
collaboration, Docker Sandbox, and Ollama or LM Studio model targets are
disabled. Their saved settings are retained.

### Slash commands

Type `/` in the composer to search OctoAI-Infinite's built-in command picker. These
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
| `/diff` | Open the current OctoAI-Infinite changes view. |
| `/status` | Show the active run configuration. |
| `/new` | Start a fresh session. |
| `/resume` | Open session history. |
| `/stop` | Stop the active run. |
| `/settings` | Open OctoAI-Infinite settings. |
| `/help` | List supported OctoAI-Infinite commands. |

Aliases include `/code-review`, `/permission`, `/reasoning`, `/clear`,
`/reset`, `/history`, and `/config`.

## Requirements

For users:

- VS Code 1.99 or newer.
- At least one supported provider CLI, installed and authenticated:
  - [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview)
  - [Codex CLI](https://github.com/openai/codex)
- A trusted VS Code workspace for repository access and local agent execution.

Node.js 20 or newer is required for development and packaging, but is not a
runtime requirement for users installing a published extension.

## Install

Install the OctoAI-Infinite package for your platform. VS Code registers it as
`Darklight.octoai-infinite`. When upgrading from 0.7.x, finish active tasks,
disable or uninstall the old extension and restart all VS Code windows after
installation. Both versions use the same commands and `multiagent.*` settings.
Keep the previous data directory in place for existing chats and account profiles.

```sh
code --install-extension ./OctoAI-Infinite-<target>-<version>.vsix
```

After installation, open the OctoAI-Infinite icon in the Activity Bar or run
**OctoAI-Infinite: Open Chat** from the Command Palette. Select an agent,
choose the permission level and working folder,
and start a session.

## Permissions and safety

OctoAI-Infinite keeps its daemon on a loopback-only authenticated socket. The bundled
`am-daemon` process owns the SQLite database, agent subprocesses, worktrees,
and local JSON-RPC transport.

Permission choices are explicit:

- **Read only** asks the provider to plan or inspect without writing.
- **Workspace** allows normal workspace edits while retaining provider
  safeguards.
- **Full access** opts into the provider's full-automation mode.

Codex can show live approval cards for individual actions in the workbench.
Claude Code's headless CLI uses non-interactive permissions. Review the
provider's permissions before enabling **Full access**.

## Development

Clone the repository and install the locked dependency set:

```sh
git clone https://github.com/JsonBlack09/OctoAI-Infinite.git
cd OctoAI-Infinite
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
npm run package:win32-x64 -- --local
```

Or use the development helper, which builds, packages, installs, and reopens
the current workspace:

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
VS Code extension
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

```text
src/                 Extension host and daemon client
webview/             React workbench UI
landing/             OctoAI-Infinite project website
crates/              Rust daemon workspace
media/               Extension icons and product preview
scripts/             Build, packaging, and daemon lifecycle helpers
```

## Configuration

OctoAI-Infinite's settings are available through **OctoAI-Infinite: Open Settings** or VS
Code settings search. Important groups include:

- `multiagent.defaultAgent` plus `multiagent.claude.model` / `.reasoning` and
  `multiagent.codex.model` / `.reasoning` for provider-specific run and switch
  profiles. The older shared defaults remain compatible with existing installs.
- `multiagent.defaultPermission` for the default permission level.
- `multiagent.autoSwitchOnLimit`, `switchBackOnRecovery`, and fallback priority
  for provider fallback behavior.
- `multiagent.daemonPath` to use a custom daemon binary during development.

## Troubleshooting

- If the extension cannot find a daemon, run the target-specific build and copy
  commands above, or set `multiagent.daemonPath`.
- If an agent is unavailable, install its CLI and authenticate it in the same
  environment used by VS Code.
- Repository and local CLI features require a trusted workspace; Restricted Mode
  intentionally limits them.
- Use the `OctoAI-Infinite` output channel for daemon startup, authentication, and
  subprocess diagnostics.
- For support questions, see [SUPPORT.md](SUPPORT.md). For security reports,
  see [SECURITY.md](SECURITY.md).

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Please
include a focused description, tests for behavior changes, and any
platform-specific packaging notes.

## License

The [MIT license](LICENSE) permits commercial use, modification and redistribution
of OctoAI-Infinite. Include both copyright notices and the MIT permission notice
with copies or substantial portions of the software.

See [NOTICE.md](NOTICE.md) for third-party credits and [PUBLISHING.md](PUBLISHING.md)
for release and Marketplace packaging notes.
