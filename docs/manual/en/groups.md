# Account groups

**Local VS Code build with Settings → Groups.** In the 0.9.24 marketplace release use the [agent menu](rotation.md).

An account group determines who can run a task. A chat folder organizes conversations. You can assign a group to a folder. See [two groups with 6 and 10 accounts](sharing.md) for a complete example.

## Create and select a group

1. Open **Settings → Connections**. Enable the accounts, finish signing in and allow [automatic rotation](api.md) on participating API profiles.
2. Select **Settings → Groups → New group**. Choose a unique name up to 60 characters. Names are case insensitive.
3. Add members on the **Accounts** tab. Each account belongs to at most one group. Use **…** on a member to reorder it or move it between groups.
4. Under **Rotation**, set the strategy and the action to take at the limit. Choose **Save group**.
5. Click the **group name** in the account picker to select it for your next request. The icon to its left changes the group's strategy. Check the name before sending. You can also assign a group when creating or renaming a chat folder. **No group restriction** removes that assignment.

![The Accounts tab shows six members and a menu on each row](../../product/vscode-groups-members-0928.png)

## Choose another group at the limit

![The development group uses list order and can switch to the translation group](../../product/vscode-groups-simple-0928.png)

The screenshot shows a specific destination. To allow all sharing groups, select the last option in each group.

## How a member is chosen

Accounts that can start now take precedence. Of those, the service prefers the least busy. The strategy breaks ties.

| Strategy | Result |
| --- | --- |
| **Most weekly quota left** | The highest remaining weekly percentage wins. Equal readings follow list order |
| **In order** | Follows the group's member order |
| **Off** | Disables automatic switching. The group also stops offering candidates to other groups |

In a new chat, **Auto** can choose across eligible providers. A model selection can restrict the provider. The icon beside **Ungrouped** also controls **Auto**. Select a group explicitly to start with its members.

## Reading the group counts

![Sample quota forecast in 0.9.31 with four tasks on two accounts](../../product/vscode-account-tasks-0931.png)

In local build 0.9.31, **2/6** means two of the six group members are available. The **2** beside the purple people icon means both are busy. In the table, E shows **▶ 3** and F shows **▶ 1** for a total of four tasks.

- **Available** counts connected group members eligible for rotation with no current limit, including busy members. Accounts borrowed from other groups are excluded.
- The **people icon** counts each busy account once. In builds 0.9.27–0.9.30, the group row used ▶ for this count.
- A **blue ▶** shows the task count for one account, including tasks awaiting approval. The icon and count disappear when the account is idle.
- **Free** counts available members with no active task. Earlier builds used this number in the menu fraction.

Long names end in an ellipsis. Hover over the group to see its full name, quotas, reset times and active chats. When everyone is busy, [advanced settings](#advanced-settings) determine when the next task can start.

## Sorting and moving accounts

Starting with local VS Code build 0.9.29, open the account picker and **hover over the group name**. Clicking the name selects the group for the chat. With the keyboard, focus the group and press **Tab** to reach the column headers.

In local build 0.9.32 the table opens to the right of the group list, or to the left in a right-to-left layout. Narrow panels keep the table above or below the menu, as in 0.9.30–0.9.31. Move between names to compare groups. To sort or move an account, move directly to the table. You can cross other group names on the way.

![Sample quota forecast in 0.9.32 with the account table to the right of the group list](../../product/vscode-group-side-0932.png)

- **Reset** lists the earliest known upcoming reset first. An account that has reached two limits may have to wait for both. The weekday appears before the local time. Hover over the time for the full date.
- Click **Account**, **Plan**, **5h**, **Week** or **Reset**. Click again to reverse the sort. Missing values appear as dashes and stay at the end.
- Sorting affects only the view. Change rotation order under **Settings → Groups → Accounts**.

Click the **folder to the left of the provider icon** to see the full address and availability counts for other groups. Select a destination, **Ungrouped** or **Create group…**. The change saves immediately and the account joins the end of the destination list. A running task continues and the chat keeps its selected group.

The table stays open for further moves. While the picker is open, **Undo** restores the last moved account to its original position. Press **Esc** to close the destination list, then the table, then the picker.

![Example of moving an account to another group](../../product/vscode-group-move-0929.png)

In this sample forecast, the demo connections report reset times only. The plan and quota percentages are unknown. After the move, the undo button appears beside the address.

![Undo restores the previous position](../../product/vscode-group-undo-0929.png)

## When the group reaches its limits

With switching enabled, the chosen action applies once all eligible members have reached a limit. An empty group, a sign-in error or all members being busy alone won't trigger a switch.

| Action | Where the service looks |
| --- | --- |
| **Wait for reset** | The original group after a reset |
| **Use an ungrouped account** | A selected account or the choice of the Ungrouped strategy |
| **Use another group** | One specific group or all groups that allow sharing |
| **Use any available account** | Sharing groups and ungrouped accounts |

Each source offers a candidate using its own strategy. If several candidates qualify, the original group compares them by load and its own strategy. If you named a single source, the search stays within that choice even when it is unavailable. Review [what can go to another provider](rotation.md) before enabling sharing.

## Advanced settings

New groups start with **Advanced settings** off. Sharing, multiple tasks and parallel execution are allowed. The group's own work has no priority. Groups saved before this switch existed retain their restrictions with advanced settings on. Turning it off applies the ordinary rules. Turning it back on restores your saved choices.

![The translation group allows sharing and parallel tasks and prioritizes its own requests](../../product/vscode-groups-advanced-0928.png)

Check the group **that owns the account**. Clear **Allow other groups to use this group’s accounts** to stop offering members to other groups. With sharing enabled, **Prioritize this group’s tasks** gives pending work from the owner precedence. Running tasks continue.

| Allow multiple tasks on one account | Allow tasks to run in parallel | When all eligible members are busy |
| --- | --- | --- |
| Off | Hidden | Wait for a free account without assigning one |
| On | Off | Queue on a specific account until it is free |
| On | On | Start another task if quota and service capacity allow |

Parallel chats can edit the same files. Use separate working folders or run related changes in sequence. The [message queue](queue.md) controls requests within one chat.

## Edit or delete

Unlink chats and folders before deleting a group. Confirming deletion leaves unsaved edits to other groups in the form. Removing a connection also removes its account from the group. Empty groups retain their settings and are skipped during [export](transfer.md).
