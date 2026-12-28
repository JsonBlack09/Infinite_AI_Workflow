# User guide

**Infinite AI Workflow** brings models and coding agents into your editor. When an account reaches its limit, automatic rotation moves the same task to the next available account from the same or another provider. Work continues in the same tab.

- [Your first chat](start.md) Install the extension, set the language and check the first reply in VS Code or JetBrains.
- [Connections](connections.md) Choose a local model, a cloud service or a coding agent with file access.
- [Two groups with 6 and 10 accounts](sharing.md) See who gets the next task and how to limit sharing.
- [Message queue](queue.md) Clarify the current task or schedule the next one.
- [Quotas and statistics](usage.md) Compare the forecast, task budget and token reports.
- [When a task stops](troubleshooting.md) Find the cause by message, HTTP status or chat state.

Use the language switcher at the bottom of the page to open the same chapter in the other language.

## Which instructions apply?

Open **☰ → Open Settings**. Both the release and the December 27, 2026 local VS Code build display 0.9.24. Check the controls you see.

Since local build 0.9.28, VS Code underlines the current section. Press **Tab** to focus the next tab and **Enter** to open it.

| In your editor | Read |
| --- | --- |
| Strategy in the agent menu, no Groups section | [Automatic switching in release 0.9.24](rotation.md) |
| Groups section, export and import in the header | [Account groups in the local build](groups.md) |
| Local VS Code builds 0.9.26–0.9.33 | [Conversation memory and token use](rotation.md#how-conversation-memory-works) |
| Local builds 0.9.27–0.9.33 | [Group counts](groups.md#reading-the-group-counts) and [submitted answers](questions.md#answers-in-chat) |
| Local builds 0.9.29–0.9.33 | [Sorting and moving accounts](groups.md#sorting-and-moving-accounts) |
| Folders only in the chat list | [Organizing conversations](history.md) |

See the [reference](reference.md) for editor commands, defaults and agent executables. The [API catalog](../catalog.md) lists endpoints and protocols.

[Русское руководство](../index.md) · [GitHub project](https://github.com/JsonBlack09/Infinite_AI_Workflow) · [Support the author](https://web.tribute.tg/d/Xmp)

```{toctree}
:hidden:
:maxdepth: 1
:caption: Getting started

start
connections
api
work
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: Accounts and limits

rotation
groups
sharing
usage
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: Working in chat

queue
questions
autopilot
history
```

```{toctree}
:hidden:
:maxdepth: 1
:caption: Reference

transfer
troubleshooting
reference
```
