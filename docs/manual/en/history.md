# Chat history and context

## Find a conversation

Search **Session Manager** by title or request. **Active** shows working and waiting tasks. **Drafts** finds unsent messages. Titles come from the first meaningful request locally. **Rename** changes the whole chain. **Regenerate title** rebuilds the name without model quota. Use folders to organize chats and [account groups](groups.md) to choose who works on them.

**Local** shows installed agents' tasks and local server chats. **Cloud** shows external APIs, VS Code models and available Claude Code history. Switching lists doesn't upload project files. With a compatible Claude Code extension, refresh its cloud history for read-only access. It stays in memory until the window closes.

## Revisit a previous part

![Example showing part four above three earlier chats](../../../media/marketplace-chat-tree.png)

After three switches, part four is at the top. The three earlier chats appear below, newest first. Search finds collapsed parts. Select **Open current chat** at the bottom of an earlier part to return. Compare their [statistics](usage.md).

In long replies click the pinned request at the top to read it in full. The arrows on the right move between requests. The counter opens a list with search from ten loaded requests onward. Copy a code block or table on its own, or use **Copy** under the reply for the whole Markdown message.

## New chat with context

- In release 0.9.24 use the button above the composer.
- In the local VS Code build select **⋯ → New chat with context** on the desired row. You can pick an earlier part without opening it.

![Chat row menu in the local VS Code build](../../product/vscode-chat-context.png)

Review the conversation context in the new tab and the copy of the draft text from an open chat. Remove unwanted details, check folder, permissions and account, and add attachments again. The model receives the text when you send it. The separate chat starts without the original queue and worktrees. Copy important drafts before reloading the window.

In local version 0.9.26 the draft preserves speakers and message order. If you see “the second option”, check that the preceding answer includes the list of options. For a long discussion review the [summary and recent exchanges](rotation.md#how-conversation-memory-works).

## Delete a part or a chain

[Export the conversation](transfer.md) and save useful worktree edits first. On the current chat, **⋯ → Delete** shows the part count. Deleting all parts includes collapsed chats. Deleting an earlier row affects just that part. Check the count before confirming.
