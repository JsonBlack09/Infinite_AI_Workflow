# Questions and approvals

A question clarifies your instructions. An approval grants access to a specific action. Check the operation, working folder and files before granting access.

## Answer a question

In local Codex and Claude Code chats the form appears above the composer. An open question adds **?** beside the chat and keeps it in **Active**. In release 0.9.24 select an option or enter a custom reply and choose **Continue**. Answer ordinary text questions in chat.

## Move between questions

The local VS Code build shows one question at a time.

![Question 1 of 2 asks for the report format, with arrows and a close button](../../product/vscode-question-first.png)

1. **1/2** means question one of two. Use the right arrow to read the next question without answering. Go back with the left arrow.
2. Selecting one option advances to the next unanswered question. For multiple choices or custom text, use **Next**. Enter in a text field activates the current button. Shift+Enter inserts a line.
3. Return to any skipped required question, check your answers and submit the form.
4. In local VS Code build 0.9.33, use **×** or Esc inside the form to stop the task. Your main chat draft stays in place.

![Question 2 of 2 asks for the filename and includes the submission button](../../product/vscode-question-second.png)

In 0.9.33, the agent waits for your input. Use the arrows to switch questions. **Send** answers the current request. Closing the form stops the whole task in that chat, including other pending requests. The queue waits for you to resume it. Other chats continue independently. Earlier builds could continue working after you closed a question.

When asked to run a command, change a file or use a tool, **Deny** refuses that action. The **Stop run** cross stops the whole task. Changes already made stay on disk.

## Answers in chat

![The two answers show the CSV format and the chosen file name](../../product/vscode-question-answers.png)

In local build 0.9.27, submitting a form leaves a message in the chat. Each question shows the options you selected or the text you typed. Expand a question with an arrow to review its original options and descriptions. You can copy the answers.

Reopening the chat also shows answers saved by earlier versions. If an earlier version truncated a long answer, only the saved part is available. Private fields and unsent drafts stay out of this message. Replies to questions attached to a message still appear as ordinary chat messages.

## Apps and MCP forms

Check the selected account and requested access when Codex offers an app connection. For an MCP form, inspect the server name and fields. **Send** submits your answers. **Deny** refuses the request. In local build 0.9.33, closing an MCP form or the last chat tab with that form stops the task. Keep secrets out of the form. Check the destination before following a link.

ACP forms with fixed choices or multiple fields require your input. Automatic answers can fill one free-text field. If a form disappears before you can answer, check [Autopilot settings](autopilot.md).
