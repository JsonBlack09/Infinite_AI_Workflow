# Infinite AI Workflow

**Any AI. Hit a limit? Auto-switch.**

Use local and cloud models, VS Code models and coding agents in one workspace.
Choose from 300+ API presets or connect your own compatible endpoint.
Ask a model to explain a code snippet, or give a coding agent a project folder
and review its changes in VS Code.

[Download the latest VSIX](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) ·
[Project guide](docs/README.md) · [API catalog](docs/REFERENCE.md#api-presets) ·
[GitHub repository](https://github.com/JsonBlack09/Infinite_AI_Workflow)

**Help us find bugs.** Try the extension on a real task and
[report problems in GitHub Issues](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues).
Include the steps to reproduce the issue, what you expected and what happened.
Remove private code and credentials before posting.

![Infinite AI Workflow in VS Code with a coding task, chat history and changes for review](media/marketplace-workbench.png)

## Install

1. Download the [release](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) for Windows, Linux or macOS and your processor (x64 or ARM64).
2. In VS Code 1.99 or later, choose **Extensions → … → Install from VSIX…**. Select the file and reload the window if prompted.
3. Open **Infinite AI Workflow: Open Chat** in the Command Palette, then **☰ → Open Settings → Providers**. Select a connection and start a chat.

The extension ID remains `Darklight.octoai-infinite` so your existing settings and history remain available.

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

By **JsonBlack Oleg Y.** · [MIT license](LICENSE) · [Third-party notices](licenses/NOTICE.md) · [Donate via Tribute](https://web.tribute.tg/d/Xmp)
