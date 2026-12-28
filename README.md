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

<img src="media/support/banner.png" width="860" alt="Free to use. Powered by your support. Every donation helps. Every bug report matters.">

If Infinite AI Workflow saves you time, consider donating via Tribute.
Found a bug? Tell us how to reproduce it.

[<img src="media/support/donate.png" width="102" alt="Donate via Tribute">][donate]
[<img src="media/support/report-bug.png" width="136" alt="Report a bug">][bug]
[<img src="media/support/suggest-feature.png" width="170" alt="Suggest a feature">][feature]

[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) ·
[JetBrains Marketplace](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) ·
[Download VSIX and ZIP packages](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) ·
[Website and demo](https://jsonblack09.github.io/Infinite_AI_Workflow/) ·
[JetBrains preview](jetbrains/README.md) ·
[JetBrains privacy policy](jetbrains/PRIVACY.md) ·
[Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) ·
[Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/) · [Guide source](docs/manual/en/index.md) ·
[Project guide](docs/README.md) · [API catalog](docs/REFERENCE.md#api-presets) ·
[Known issues](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues) ·
[⭐ Star on GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow)

![Infinite AI Workflow in VS Code with a coding task, chat history and changes for review](media/marketplace-workbench.png)

Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

## Install

For IntelliJ IDEA, PyCharm and other compatible JetBrains IDEs, follow the
[JetBrains installation guide](jetbrains/README.md#install-the-preview).

1. In VS Code 1.99 or later, open **Extensions**, search for `Darklight.octoai-infinite` and choose **Install**.
2. Open **Infinite AI Workflow: Open Chat** in the Command Palette, then **☰ → Open Settings → Connections → Add connection**. Select a connection and start a chat.

For manual installation, download the [VSIX](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest)
for Windows, Linux or macOS and your processor (x64 or ARM64). Choose
**Extensions → … → Install from VSIX…** and reload the window if prompted.

The extension ID remains `Darklight.octoai-infinite` so your existing settings and history remain available.

**Settings → Connections** brings accounts and models together. Choose
**Add connection** to sign in with an installed agent, pick a cloud provider,
find a local model or enter a custom API. Star favorite models and check
the next account in the rotation forecast. Only enabled connections appear
in the chat menu. Pausing a connection keeps its credentials and history.
See [connection permissions](docs/README.md#model-api-accounts)
and [screenshots](docs/product/connections.md). Open **☰ → Support the author**
in chat to visit the [Tribute page](https://web.tribute.tg/d/Xmp).

Before your first task, confirm your use in **Infinite AI Workflow: License**.
You can change or clear your choice there. The extension stores it in your
VS Code profile without sending a license check to a server.

The [free individual license](LICENSE) covers freelancers who sell their
work to companies. Employees working for their employer need coverage
under the employer's paid agreement.

### Account groups and chat controls

Press **↑** and **↓** in the message box to recall a prompt from that chat.
Move forward past the newest one to restore your draft. Edit before sending.
Minimize a question or approval to read the conversation while the task stays
paused. Closing the request or pressing **Esc** stops the task. To show token
counts in the chat list, open **Settings → General**.

Two groups can use their own accounts first and help each
other when every eligible member reaches a limit. Set **Use any available
account** in both groups and keep an active rotation strategy. With **Advanced
settings** off, sharing and parallel tasks are already allowed. See the
[example with 6 and 10 accounts](docs/manual/en/sharing.md) for one-way
sharing and ways to restrict the choice.

## Choose a connection

| Goal | Options |
| --- | --- |
| Chat with a local model | Ollama, LM Studio or a compatible local API |
| Use an existing cloud service | VS Code models, OpenRouter, Hugging Face or a [provider from the catalog](docs/REFERENCE.md#api-presets) |
| Connect your own API | OpenAI Chat Completions, OpenAI Responses or Anthropic Messages |
| Work on project files with an ACP agent | Google Antigravity, Mistral Vibe or Kimi Code |
| Queue coding tasks and automatically switch accounts | Two or more accounts in **Settings → Connections** |

Text chats receive the conversation. To read or edit project files, choose a coding agent and review its permissions.

## Set up automatic account rotation

1. Connect at least two eligible accounts from one or more providers in **Settings → Connections**.
2. Open **Settings → Groups**, create a group and add the accounts.
3. In **Rotation**, choose **In order** or **Most weekly quota left**. Save the group and select its name in the chat.

Rotation continues as long as another account is available. The next agent
gets a progress summary and works on the same files. Queued requests stay
in place. If all accounts reach their limits, the task can wait and resume
automatically after a reset. Provider quotas and fees still apply.

For [Model API accounts](docs/README.md#model-api-accounts), choose
**Automatic rotation**, **Project files** and **Run commands** independently.
The provider receives file contents and command output when these tools are used.
Each command requires confirmation. When switching, the service checks which
tools the task has used and skips API profiles that lack them.

![One CSV export task in VS Code with its three earlier chats expanded](media/marketplace-chat-tree.png)

*In this example, three switches created four parts of one task. Open any
earlier chat in **Session Manager** to see how the work progressed.*

![Active account, remaining five-hour and weekly quotas, and rotation forecast](media/marketplace-account-quota.png)

*In this example, **Account & usage** estimates 1 h 30 min on the current
account alone and 14 h 48 min before a pause with rotation. The forecast
changes with usage.*

### Continue after the last reply

If the last reply used up the quota, send your next request in the same chat.
With automatic rotation enabled, the next available account takes over.
If all eligible accounts are at their limits, **Waiting for quota** shows the
pending request. Choose **New chat with context** to review and edit a summary
and your draft in a separate tab before sending. Open the [chat row menu](docs/README.md#new-chat-with-context).

To remove a task and all its earlier chats, choose **⋯ → Delete** on the
current chat and confirm the number of parts. Save any worktree changes first.

## Check chat usage

Choose **⋯ → Statistics** on a chat to see reported input and output tokens,
agent time, your messages, tool calls and changed files where available.
Pick a chat by name or select **Entire chat chain** to compare usage across
account switches. Turn on **Show tokens in the chat list** to see a total
on a collapsed chain and individual counts when expanded.

For older Codex chats, the extension can recover token counts from a
matching local session report without sending another request. A dash
means the count is unknown. The ≥ symbol marks a partial total.

Try the [interactive example](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)
to compare three chats from one task.

## Development

[Build and run locally](docs/README.md#development) · [Contribute](.github/CONTRIBUTING.md) ·
[Release guide](docs/development/publishing.md) · [Changelog](CHANGELOG.md)

[Settings and commands](docs/REFERENCE.md) · [Troubleshooting](docs/README.md#troubleshooting) ·
[Support](.github/SUPPORT.md) · [Report a security issue privately](.github/SECURITY.md)

By **JsonBlack Oleg Y.** · [License](LICENSE) · [Third-party notices](licenses/NOTICE.md)

---

**Every donation helps. Every bug report matters.**

Include the steps to reproduce a bug, what you expected and what happened.
Remove private code and credentials before posting.

[<img src="media/support/donate.png" width="90" alt="Donate via Tribute">][donate]
[<img src="media/support/report-bug.png" width="120" alt="Report a bug">][bug]
[<img src="media/support/suggest-feature.png" width="150" alt="Suggest a feature">][feature]

[donate]: https://web.tribute.tg/d/Xmp
[bug]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml
[feature]: https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=feature_request.yml
