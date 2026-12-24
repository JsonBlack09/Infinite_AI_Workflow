# Infinite AI Workflow for JetBrains IDEs

## Install the preview

Download the `Infinite-AI-Workflow-JetBrains-…zip` for your platform from
[GitHub Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest).
The automatically generated source code ZIP is for developers.

In **Settings → Plugins → ⚙ → Install Plugin from Disk…**, choose the ZIP for the
machine running the IDE. Leave it zipped. Restart the IDE if requested, open a
trusted local project and choose **View → Tool Windows → Infinite AI Workflow**.
Select **New session** to open a chat. Use the tool window actions for settings,
refresh and license management.

Each ZIP includes Node.js and the Rust service. Choose `win32` for Windows,
`darwin` for macOS or `linux` for Linux, with `x64` or `arm64` matching the
IDE. The plugin requires IntelliJ Platform 2024.3 or later, a JetBrains
Runtime with JCEF and the Terminal plugin enabled.

The tool window and chat were tested on the IntelliJ IDEA Community 2024.3.7.1
and PyCharm 2024.3 test platforms on Windows x64. The packaged host and daemon
were also tested on Ubuntu x64 under WSL. macOS, ARM64, remote development
and provider sign-in flows still need runtime testing. The chat includes its
own model selector. Providers that require the VS Code language model API
are unavailable in this host.

Each project has its own chat history, provider configuration, license
declaration and daemon data under `infinite-ai-workflow` in the IDE configuration
directory. API keys go through JetBrains Password Safe. Profiles and history
are separate from VS Code. Installed system CLIs may still discover existing
sign-ins. The [license](../LICENSE) applies to both editions.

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

For all six local previews, place the archives in [node-shasums.txt](node-shasums.txt)
from the [Node.js distribution](https://nodejs.org/dist/v26.15.1/) in one
directory, and build each matching daemon in `bin/<target>`. Then run
`npm run jetbrains:build -- --runtimes <directory>`. The build verifies the
archive digests and native architectures, then writes six ZIPs and
`SHA256SUMS` to `dist/jetbrains`. Run the smoke test on each target host.

These local previews use manual platform selection. JetBrains Marketplace
[platform-specific distribution](https://plugins.jetbrains.com/docs/marketplace/os-architecture-specific-plugin-versions.html)
requires a separate 2026.1+ build with explicit OS and architecture dependencies.

The Java tool window owns the child process and uses its standard streams for
private JSON messages. Each embedded browser sends workbench events through a
tab-specific JCEF callback. Only the host can request native file dialogs,
clipboard access, terminals and credential storage. The shared TypeScript
controller handles provider selection, license checks and the daemon protocol.
