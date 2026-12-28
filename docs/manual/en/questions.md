# Questions and approvals

A question clarifies your instructions. An approval grants access to a specific action. Check the operation, working folder and files before granting access.

## Answer a question

In local Codex and Claude Code chats the form appears above the composer. An open question adds **?** beside the chat and keeps it in **Active**. Answer ordinary text questions in chat.

## Move between questions

The form shows one question at a time.

![Question 1 of 2 with navigation, collapse and stop buttons](../../product/vscode-question-first-0933.png)

1. **1/2** means question one of two. Use the right arrow to read the next question without answering. Go back with the left arrow.
2. Selecting one option advances to the next unanswered question. For multiple choices or custom text, use **Next**. Enter in a text field activates the current button. Shift+Enter inserts a line.
3. Return to any skipped required question, check your answers and submit the form.
4. Use **×** or Esc inside the form to stop the task. Your main chat draft stays in place.

![Question 2 of 2 asks for the filename and includes the submission button](../../product/vscode-question-second-0933.png)

## Collapse a request

Select the up arrow beside **×**. A single row shows **Waiting for answer** or **Waiting for approval**. You can read the chat while the agent waits. Select the down arrow to return to the same page with your text and selections intact.

![Collapsed filename question on page 2 of 2](../../product/vscode-question-folded-0933.png)

You can also collapse approval requests, MCP forms and ACP agent prompts. The **×** button still stops the task when the request is collapsed.

**Send** answers the current request. Closing the form stops the whole task in that chat, including other pending requests. The queue waits for you to resume it. Other chats continue independently. Earlier builds could continue working after you closed a question.

When asked to run a command, change a file or use a tool, **Deny** refuses that action. The **Stop run** cross stops the whole task. Changes already made stay on disk.

## Answers in chat

![The two answers show the CSV format and the chosen file name](../../product/vscode-question-answers.png)

Submitting a form leaves a message in the chat. Each question shows the options you selected or the text you typed. Expand a question with an arrow to review its original options and descriptions. You can copy the answers.

Reopening the chat also shows answers saved by earlier versions. If an earlier version truncated a long answer, only the saved part is available. Private fields and unsent drafts stay out of this message. Replies to questions attached to a message still appear as ordinary chat messages.

## Apps and MCP forms

Check the selected account and requested access when Codex offers an app connection. For an MCP form, inspect the server name and fields. **Send** submits your answers. **Deny** refuses the request. Closing an MCP form or the last chat tab with that form stops the task. Keep secrets out of the form. Check the destination before following a link.

ACP forms with fixed choices or multiple fields require your input. Automatic answers can fill one free-text field. If a form disappears before you can answer, check [Autopilot settings](autopilot.md).
