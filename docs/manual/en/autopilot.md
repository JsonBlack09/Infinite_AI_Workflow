# Autopilot

Autopilot sends instructions to your selected model according to your rules. It uses no additional model. Automatic runs consume provider quota.

## Try a supervised run

1. Open the gear beside **Autopilot** in a new local chat. It starts off. Use **?** for examples.
2. Choose a profile before editing prompts. **Questions only** answers forms. **Autonomous** also continues the task. **Night** stops new runs at the next 08:00 local time.
3. Keep permission requests set to ask you. For a first test, allow two automatic runs and choose to wait when help is needed. Review the instruction sent instead of your answer. For example, “Use the format already in this project. Stop if you need access to an external system.”
4. **Save** leaves the current switch position unchanged. **Save and enable** turns it on for this chat. If the reply is already complete, choose **Continue now**. A counter of **1 / 2** means one automatic run used out of two.

## Three independent decisions

| Setting | Effect |
| --- | --- |
| Automatic answers | Sends your instruction for open and new forms. Ordinary text questions stay in chat |
| Permission requests | Wait for you, allow selected verifiable operations or decline requests |
| Automatic continuation | Send another message after a reply when the chosen condition holds |

Selected actions can cover one-time reads or edits of existing project files with verifiable paths. Commands, hidden paths, links and additional privileges need your decision. The rule applies to pending requests too. The agent retains actions already permitted by the chat.

## When another turn starts

- **Smart** considers `CONTINUE` and unfinished plan steps.
- **Until done** continues until `DONE`. Missing signals can trigger further requests.
- **After every reply** can continue even after `DONE`. A queued task takes precedence when the current one finishes.
- For `BLOCKED`, choose whether to send instructions to try a different approach or wait for your reply. While waiting, Enter delivers your reply immediately.

The default continuation delay is ten seconds. Form answers bypass the delay. Repeat protection checks file changes, command results, plan steps and reply text. It can ask for a different approach and stop consecutive attempts without progress.

## Stop a run

Set a total run limit, a stop time or a [budget](usage.md). A reply already in progress can end after the deadline. Keep the editor and service running. Windows can prevent automatic sleep during work. Manual sleep or closing the lid can interrupt work. Restarting VS Code stops ACP automatic runs.

Turn the switch off to let the current reply finish. **Stop** interrupts work, disables Autopilot and pauses the queue. Saved profiles can be reused in other chats in this workspace. Keep secrets out of the prompts as they are sent to the provider when a rule fires.
