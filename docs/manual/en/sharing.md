# Two groups with 6 and 10 accounts

**Local VS Code build.** Two groups can help each other without an extra permission step. With **Advanced settings** off, sharing is already allowed.

## Set up mutual access

Open each group under **Settings → Groups**. Check these settings on the **Rotation** tab and save each group.

| Setting | Group A | Group B |
| --- | --- | --- |
| Members | A1…A6 | B1…B10 |
| Auto-switching | Most weekly quota left | Most weekly quota left |
| When the group reaches its limits | Use any available account | Use any available account |
| Advanced settings | Off | Off |

Select **A** in the chat. Assume all members are signed in, support the tools the task needs and are the only accounts available. Leave the weekly percentage budget off.

1. As long as A has an eligible member with quota, A uses its own accounts. More quota in B alone won't trigger a switch.
2. Once all six accounts reach their limits, B offers a member. Among equally busy accounts with readings, B picks the highest percentage of weekly quota left.
3. Even if all ten members are busy, a suitable member of B with quota can start another task in parallel, subject to service capacity.
4. If A's quota resets mid-task, the running task stays with B. The next request can return to A. This works in both directions.

**Worked example.** With equal load and no weekly readings, a test server returned HTTP 429 for every member of the original group. Two independent runs produced A1 → … → A6 → B1 and B1 → … → B10 → A1. Actual order varies with availability, load and quota readings.

## Change one direction

The action at the limit controls where this group's work can go. Sharing controls whether other groups can use this group's members.

| Change from the initial setup | Can A use B? | Can B use A? |
| --- | --- | --- |
| Keep the initial settings | Yes | Yes |
| Set B to **Wait for reset** | Yes | No |
| Enable advanced settings in B and disable sharing there | No | Yes |
| Set both to **Wait for reset** | No | No |

This table assumes an active strategy in both groups. Choosing **Off** under **Auto-switching** in B stops B from offering a candidate and from switching automatically to A.

## Limit the scope

- **Only A and B.** The broad option can include a future third group or ungrouped accounts. Set **Use another group** in each and choose the other by name.
- **Only this group's work.** Select **Wait for reset** and disable sharing in advanced settings. Assign this specific group to the chat. **Auto** has a wider scope.
- **Share, one task at a time.** In the owning group, allow multiple tasks and clear the nested parallel option. Clear both if you also want to avoid assigning a waiting task to a particular account.

## If the chat is waiting

Check [account selection](groups.md) and [queue status](queue.md). A busy account, a failed login and missing tool permissions are separate issues. If all eligible quotas are exhausted, check [automatic resume](rotation.md). A summary of your work can reach another provider.
