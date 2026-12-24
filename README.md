# Infinite AI Workflow

**Any AI. Hit a limit? Auto-switch.**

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

[Download the latest VSIX](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) ·
[JetBrains preview](jetbrains/README.md) ·
[Project guide](docs/README.md) · [API catalog](docs/REFERENCE.md#api-presets) ·
[Known issues](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues) ·
[⭐ Star on GitHub](https://github.com/JsonBlack09/Infinite_AI_Workflow)

![Infinite AI Workflow in VS Code with a coding task, chat history and changes for review](media/marketplace-workbench.png)

Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

## Install

For IntelliJ IDEA, PyCharm and other compatible JetBrains IDEs, follow the
[JetBrains ZIP installation guide](jetbrains/README.md).

1. Download the [VSIX](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) for Windows, Linux or macOS and your processor (x64 or ARM64).
2. In VS Code 1.99 or later, choose **Extensions → … → Install from VSIX…**. Select the file and reload the window if prompted.
3. Open **Infinite AI Workflow: Open Chat** in the Command Palette, then **☰ → Open Settings → Providers**. Select a connection and start a chat.

The extension ID remains `Darklight.octoai-infinite` so your existing settings and history remain available.

Before your first task, confirm your use in **Infinite AI Workflow: License**.
You can change or clear your choice there. The extension stores it in your
VS Code profile without sending a license check to a server.

The [free individual license](LICENSE) covers freelancers who sell their
work to companies. Employees working for their employer need coverage
under the employer's paid agreement.

## Choose a connection

| Goal | Options |
| --- | --- |
| Chat with a local model | Ollama, LM Studio or a compatible local API |
| Use an existing cloud service | VS Code models, OpenRouter, Hugging Face or a [provider from the catalog](docs/REFERENCE.md#api-presets) |
| Connect your own API | OpenAI Chat Completions, OpenAI Responses or Anthropic Messages |
| Work on project files with an ACP agent | Google Antigravity, Mistral Vibe or Kimi Code |
| Queue coding tasks and automatically switch accounts | Codex CLI or Claude Code |

Text chats receive the conversation. To read or edit project files, choose a coding agent and review its permissions.
When a supported account reaches a limit, **Auto-switch accounts** can continue the task in the same tab with another available account.
If every account is at its limit, the task can wait for a reset. Provider quotas and fees still apply.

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
