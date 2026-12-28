## Keep one task going across usage limits

Each time an account reaches its limit, Infinite AI Workflow automatically picks the next available account and continues the task in the same tab. You can leave the request in place, including any follow-up messages in the queue.

[Watch the 55-second demo](https://jsonblack09.github.io/Infinite_AI_Workflow/#jetbrains) · [Open the video directly](https://jsonblack09.github.io/Infinite_AI_Workflow/rotation.mp4)

### Set up rotation

1. In the plugin's **Settings → Connections**, connect at least two eligible accounts. Use only accounts and providers authorized for your project.
2. Open **Settings → Groups**, create a group and add the accounts.
3. In **Rotation**, choose **In order** or **Most weekly quota left**. Save the group and select its name in the chat.
4. Leave the budget unlimited or set a token budget. A percentage of one account's weekly quota pins the task to that account.

[Read the Docs](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/)

### Follow a switch

Suppose you ask for a CSV export with tests. The first agent edits the export code and reaches its limit. The next agent can use the same files and a summary of the work to finish the tests. A new conversation starts under the same task.

![The CSV export task in Session Manager after three account switches](https://raw.githubusercontent.com/JsonBlack09/Infinite_AI_Workflow/main/media/jetbrains-chat-tree.png)

Expand the task in **Session Manager** to read earlier conversations. In this example, part 4 is active. The original request, attachments and a progress summary may go to another provider. Review the [privacy policy](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/jetbrains/PRIVACY.md) before mixing providers.

### Plan for the next reset

![Account and usage with example five-hour and weekly quotas](https://raw.githubusercontent.com/JsonBlack09/Infinite_AI_Workflow/main/media/jetbrains-account-quota.png)

Open **Account & usage** to see the current account and reset times. Here the forecast estimates 1 h 30 min on this account and 14 h 48 min with rotation. The estimate changes with usage. If all eligible accounts reach their limits, the plugin can wait and resume when a quota resets. Provider limits, terms and fees still apply.

### Compatibility when switching

Open **Connections → … → Permissions** to choose which API accounts participate. The forecast shows a possible next account. At the limit, the service checks availability and skips API profiles that lack tools the task has used. Each API command requires confirmation.
