# Message queue

**Queue** below the composer controls delivery in one chat. It starts off. Your choice survives restarts and account changes.

| State | Enter or Send | Alt+Enter |
| --- | --- | --- |
| Idle chat, empty list | Start now | Start now |
| Working, Queue off | Clarify the current task | Queue the next task |
| Working, Queue on | Queue the next task | Clarify the current task |
| Idle chat, list paused | Append if Queue is on, otherwise start now | Reverse that action once |

**Shift+Enter** adds a line. Turning off Queue changes how new messages are sent and keeps the existing list.

## Schedule tasks in order

While the agent writes an export, turn on Queue. Send “Test CSV fields containing commas”, then “Update the example in the guide”. Both appear above the composer. Use **Alt+Enter** for an immediate clarification such as “Keep the current column names”.

- Reorder, edit, send or delete items in the list. **Undo** is available for ten seconds after the last deletion.
- Editing a row holds automatic delivery. **Save** or Enter preserves attachments with the revised text. **Cancel** or Esc keeps the original. If you closed the tab while editing, check **Reopen edit** and **Cancel edit**.
- **Pause** holds the list and **Resume** releases it. **Stop** also stops the run and Autopilot. **Continue task** resumes the current task. **Start next** starts the first pending task if nothing blocks it.
- If the agent cannot take an immediate update, choose **Queue** or **Stop and send**. For **Delivery unconfirmed**, check whether the agent received the message before resending. There is no automatic retry.

## Why a message is still waiting

The next task waits for the current one to finish. Check open questions, permissions, automatic continuation, budget and pauses. After an account switch the current task resumes first. Review **Recovered messages** after an upgrade before choosing **Start next**.

**Local VS Code build.** If you change groups or select a different account during a run, an attempt to add a message to the old queue leaves it in the composer. Wait for the task to finish and send with the new choice, or switch back and queue the message.

| What you see | What is waiting |
| --- | --- |
| Message above the composer | The next request in this chat |
| **Waiting for an idle account** | No account assigned yet. Check whether multiple tasks are allowed |
| **Queued on account** and a name | Assigned to an account whose group has parallel execution off |
| **Waiting for quota** | Needs an available account or a quota reset |

[Advanced group settings](groups.md) control simultaneous work from different chats. For dependent tasks, keep the requests in one chat and check their order in the list.
