# Installation and first chat

## VS Code

1. In VS Code 1.99 or later, open **Extensions** and find [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) by **Darklight**. Search for `Darklight.octoai-infinite` and choose **Install**.
2. For manual installation, download the **VSIX** from [Releases](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) for Windows, Linux or macOS and the matching x64 or ARM64 architecture. Choose **Extensions → … → Install from VSIX…** and select that file.
3. Open a trusted folder you know. Select the octopus icon in the Activity Bar or run **Infinite AI Workflow: Open Chat** in the Command Palette.
4. The interface starts in English. Use the globe beside the composer or **☰ → Open Settings → General → Interface language**. Choose **Follow VS Code** to match the editor. The Command Palette always follows the editor language.

## JetBrains

In an IDE version 2026.1 or later, open **Settings → Plugins → Marketplace**, find [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) and choose **Install**. For manual installation from 2024.3, download the JetBrains plugin ZIP for your platform. Select the intact archive in **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Restart if prompted. Open a trusted local project and choose **View → Tool Windows → Infinite AI Workflow → New session**. Use the tool window actions for settings and license management. Instructions marked “local VS Code build” apply to a different interface.

## Before you send

Confirm your use. In VS Code run **Infinite AI Workflow: License**. The choice is stored locally. Individuals can use the project for free, including commercial client work. Organizations need a paid license for work on their behalf. See the [project terms](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) or [request a license](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Open **☰ → Open Settings → Connections → Add connection** and [choose a model or agent](connections.md).
2. Choose **New chat** or **Save and start chat**. For your first agent run select **Read only** and check the folder.
3. Ask “Suggest two fields for an orders report.” After the reply ask “Use those fields in a CSV header.” Check that the same names come back. This test needs no private data or file access.
4. Reopen the conversation from the list. Check the two messages, connection name and model. If the reply is missing, see [troubleshooting](troubleshooting.md).

![Example task, chat history and changes for review in VS Code](../../../media/marketplace-workbench.png)

## Upgrades

Finish active work first. When upgrading from 0.7.x, disable the old extension, keep its data and restart all VS Code windows. Verify history and accounts before removing the old installation. [Settings export](transfer.md) excludes sign-in data. For the two 0.9.24 builds, check the [location of controls](index.md).
