# Infinite AI Workflow for JetBrains IDEs

**Accounts switch automatically. Your task keeps going.**

Each time an account reaches its usage limit,
Infinite AI Workflow automatically switches to the next available account.
Your task continues in the same tab without you having to restart it or
repeat your instructions.

## Install the preview

Choose one installation method for Windows, Linux or macOS on x64 or ARM64.

- **Marketplace (2026.1 or later).** Open **Settings → Plugins → Marketplace**,
  search for [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow)
  and click **Install**. The IDE selects the package for your machine.
- **Manual installation (2024.3 or later).** Download the matching
  `Infinite-AI-Workflow-JetBrains-…zip` from
  [GitHub Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest).
  In **Settings → Plugins → ⚙ → Install Plugin from Disk…**, select the ZIP
  without unpacking it. The source code ZIP is for developers.

Restart the IDE if requested, open a trusted local project and choose
**View → Tool Windows → Infinite AI Workflow**.
Select **New session** to open a chat. Use the tool window actions for settings,
refresh and license management.

To set up automatic rotation, connect at least two accounts in the plugin’s
**Settings → Connections**. Add the accounts to a group under **Settings → Groups**.
Choose **In order** or **Most weekly quota left**, save and select the group in chat.
The next agent receives recent messages and a progress
summary and works on the same files. If all accounts reach their limits, the
plugin can wait and resume your task automatically when a quota resets.

**Settings → Connections** brings accounts and models together. Choose
**Add connection** to sign in with an installed agent, pick a cloud provider,
find a local model or enter a custom API. Star favorite models and check
the next account in the rotation forecast. Only enabled connections appear
in the chat menu. Pausing a connection keeps its credentials and history.

For [Model API profiles](../docs/README.md#model-api-accounts) use
**… → Permissions** to choose rotation, file access and commands separately.
Every API command requires confirmation. The chat menu **☰ → Support the
author** opens the donation page in your browser. Review [what is sent to the provider](PRIVACY.md).

## One task across multiple accounts

[Watch the 55-second demo](https://jsonblack09.github.io/Infinite_AI_Workflow/#jetbrains)
or [open the MP4](https://jsonblack09.github.io/Infinite_AI_Workflow/rotation.mp4).
The demo uses the plugin interface with simulated messages, test results and quotas.

![One CSV export task with three earlier chats under the active fourth part](../media/jetbrains-chat-tree.png)

*In this example, the account changed three times. Part 4 is active. Expand
the task in **Session Manager** to read the earlier chats.*

![Account and usage showing the current account, remaining quotas, reset times and rotation forecast](../media/jetbrains-account-quota.png)

*In this example, **Account & usage** estimates 1 h 30 min on the current
account alone and 14 h 48 min before a pause with rotation. The forecast
changes with usage.*

[Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/) · [Set up account sharing](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/sharing.html)

Press **↑** and **↓** in the message box to recall a prompt from that chat.
Move forward past the newest one to restore your draft. Edit before sending.
Minimize a question or approval to read the conversation while the task stays
paused. Closing the request or pressing **Esc** stops the task. To show token
counts in the chat list, open **Settings → General**.

### Continue after the last reply

If the last reply used up the quota, send your next request in the same chat.
With automatic rotation enabled, the next available account takes over.
If all eligible accounts are at their limits, **Waiting for quota** shows the
pending request. Choose **New chat with context** to review and edit a summary
and your draft in a separate tab before sending.

To remove a task and all its earlier chats, choose **⋯ → Delete** on the
current chat and confirm the number of parts. Save any worktree changes first.

## Chat statistics

Choose **⋯ → Statistics** on a chat to see reported input and output tokens,
agent time, your messages, tool calls and changed files where available.
Pick a chat by name or select **Entire chat chain** to compare usage across
account switches. Turn on **Show tokens in the chat list** to see a total
on a collapsed chain and individual counts when expanded.
Try the [interactive example](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)
to compare three chats from one task.

Since 0.9.23, older Codex chats can recover counts from a matching local
session report. Open **Statistics** without sending another message.
A dash means no count is available. The **≥** symbol marks a partial total.
See the [IDEA verification screenshots](../docs/development/verification-0.9.23.md).

## Requirements and compatibility

Each ZIP includes Node.js and the Rust service. Choose `win32` for Windows,
`darwin` for macOS or `linux` for Linux, with `x64` or `arm64` matching the
IDE. The plugin requires IntelliJ Platform 2024.3 or later, a JetBrains
Runtime with JCEF and the Terminal plugin enabled.

The tool window and chat were tested on Windows x64 with IntelliJ IDEA
Community 2024.3.7.1, PyCharm 2024.3 and IntelliJ IDEA 2026.1.
The [0.9.24 package checks](https://github.com/JsonBlack09/Infinite_AI_Workflow/actions/runs/52011113164)
ran the bundled host and daemon on Windows, Linux and macOS on x64 and ARM64.
They used local responses to verify that an edit continued after HTTP 429,
a queued request ran once and the host asked for command approval. These
[checks](../docs/development/verification.md#проверка-после-публикации-26-декабря)
ran without opening an IDE window.
The IDE interface on other targets, remote development and provider sign-in
flows still need testing. The chat includes its own model selector.
Providers that require the VS Code language model API are unavailable in this host.

Each project has its own chat history, provider configuration, license
declaration and daemon data under `infinite-ai-workflow` in the IDE configuration
directory. Text connections use JetBrains Password Safe.
**Model API** profiles store the endpoint, model, protocol
and key together in the operating system credential vault. Profiles and
history are separate from VS Code. Add a system CLI sign-in explicitly under **Installed agent**. The [license](../LICENSE) applies to both editions.

Read the [privacy policy](PRIVACY.md) before connecting accounts. A switch
can send the original request, attachments and a progress summary to a
different provider. The policy explains how to remove conversations,
profiles and stored credentials.

## Build and test

Run from the repository root with the usual Node dependencies installed,
Python 3.11+ and a matching build of the service in `bin/<target>`. Set `IDE_HOME`
to the IDE installation containing `lib`, `jbr` and `plugins/terminal`.
The build uses that IDE's Java 21 compiler and JCEF module. Use a portable
Node.js distribution with its matching LICENSE file. Set `NODE_LICENSE` to
the license path if it is outside the runtime directory.

```powershell
$env:IDE_HOME = 'C:\Program Files\JetBrains\PyCharm2024.3'
npm run jetbrains:build
npm run jetbrains:smoke
```

The build produces a native ZIP in `dist/jetbrains` for the current Node.js
platform and architecture. The smoke test unpacks it into a temporary directory,
starts the bundled host and daemon, opens an isolated project, checks cancellation
and confirmation of the license dialog, exchanges a message with a loopback
model, switches language and closes the chat. The test substitutes an in-memory
credential store for Password Safe. It requires no provider account.
On macOS, run it with the default Keychain available. The host inherits
`HOME` to let macOS locate the Keychain. The test project, plugin data
and CLI profiles use temporary directories.

Add `--api-rotation` to test two disposable Model API profiles. The test
uses the operating system credential vault, edits a disposable file and returns
HTTP 429. The next profile reads the edit, changes the file, requests permission
for `git --version` and verifies the result in the same tab. It removes the test profiles afterward.

For all six local previews, place the archives in [node-shasums.txt](node-shasums.txt)
from the [Node.js distribution](https://nodejs.org/dist/v26.15.1/) in one
directory, and build each matching daemon in `bin/<target>`. Then run
`npm run jetbrains:build -- --runtimes <directory>`. The build verifies the
archive digests and native architectures, then writes six ZIPs and
`SHA256SUMS` to `dist/jetbrains`. Run the smoke test on each target host.

These local previews use manual platform selection. For JetBrains Marketplace
[platform-specific distribution](https://plugins.jetbrains.com/docs/marketplace/os-architecture-specific-plugin-versions.html)
run `npm run jetbrains:build -- --marketplace --runtimes <directory>`.
The separate ZIPs in `dist/jetbrains-marketplace/<version>/` target build 261
or later. Their descriptors specify the OS and CPU. Run
`npm run jetbrains:smoke -- --marketplace` on the matching host. Check the
IDE separately with Plugin Verifier and an isolated local project. Neither
command uploads a package. Update the change notes in `plugin.xml` for each release.

The Java tool window owns the child process and uses its standard streams for
private JSON messages. Each embedded browser sends workbench events through a
tab-specific JCEF callback. Only the host can request native file dialogs,
clipboard access, terminals and credential storage. The shared TypeScript
controller handles provider selection, license checks and the daemon protocol.
