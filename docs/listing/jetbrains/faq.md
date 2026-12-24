## Why is the tool window missing?

Check that the plugin is enabled for your OS and CPU. The Marketplace packages require IntelliJ Platform 2026.1 or later. The [manual preview ZIPs](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) target 2024.3 or later. Both need a JetBrains Runtime with JCEF and an enabled Terminal plugin. Open a trusted local project and choose **View → Tool Windows → Infinite AI Workflow**.

## Why did my task pause?

Check **Account & usage** for the next reset. Rotation needs at least two eligible Codex CLI or Claude Code accounts, **Auto-switch accounts** enabled and an available alternative. A weekly percentage budget disables rotation. The task can also pause for approval or when it reaches its budget.

## Where did the earlier messages go?

Expand the task in **Session Manager**. Each switch starts another conversation in the same tab. Open an earlier part to read it, then choose **Open current chat** to return.

## Can code go to a different provider?

Yes. The next agent can use the same files and receive task context. Check the allowed accounts and fallback settings before starting. The [privacy policy](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/PRIVACY.md) describes the data involved.

## How do I get help?

Ask a setup question in [Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions), [report a bug](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml) or [request a feature](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=feature_request.yml). Include your IDE build, OS, CPU and plugin version. These pages are public. Remove credentials, private code and personal data. For sensitive reports use the [security policy](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md).
