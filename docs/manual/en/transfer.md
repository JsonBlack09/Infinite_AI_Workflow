# Export, import and privacy

## Choose the right file

| Goal | Action | Excluded |
| --- | --- | --- |
| Move accounts and preferences | Export and import `.octoai` or JSON | Chats, tokens, passwords and API keys |
| Keep a readable conversation | Export chat to Markdown or JSON | Attachment contents and tool logs |
| Preserve sign-in before updating | Make a separate protected backup and test restoration | Even password-protected settings exports exclude sign-in data |

## Move preferences

1. In a trusted workspace, open **☰ → Open Settings → Export**. In release 0.9.24 the controls sit below the settings sections. In the local VS Code build they appear in the header, as arrows in narrow panels.
2. Select accounts, provider and model defaults, automatic resume and any Autopilot profiles you want. Review labels and instructions for private information.
3. Choose a password-protected `.octoai` file. Keep the password separately. Readable JSON is suitable only when you control access to the contents.
4. On the destination choose **Import** and review additions and changes. Existing accounts keep their order and settings. New Autopilot profiles appear disabled in this workspace.
5. Open **Connections → Sign in** for each new account. Re-enter the protocol, endpoint, model and key in the Model API settings. Review permissions and run a [short test](start.md) while the original installation is still available.

## Move groups in the local build

Choose every member of each group. If A uses B, include all of B as well. Partial and empty groups are skipped. Exporting model settings alone excludes groups. Import skips groups that conflict by name, ID or membership with a saved group. Verify the action at the limit and reassign groups to chat folders.

## Save a conversation

Select **⋯ → Export Chat…** on the chat row. Choose one part or the whole chain. The file includes requests, replies, timestamps and attachment names. Chat JSON cannot be imported as settings. Remove private data and code before sharing a file.

## Where data lives

In local build 0.9.26 the service stores the [summary of earlier messages](rotation.md#how-conversation-memory-works) and the ID of the last message it covers in the chat database. Settings exports exclude both.

Text connections belong to your VS Code profile. Their keys and browser credentials use SecretStorage. Text and ACP history depend on the workspace. The service stores conversations, queues and statistics in local SQLite. Sign-in may depend on the system credential store and separate CLI profiles. In-memory drafts can disappear when the view closes.

To preserve sign-in during an upgrade, separately back up the account list, connection policies and authentication material appropriate to each login method. Protect the backup, exclude conversations and test restoration outside the working profile. Keep the original installation intact if verification fails. Revoked sessions may require a new sign-in.
