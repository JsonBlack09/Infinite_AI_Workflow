# Troubleshooting

Open the current part of the chat. Check its state, account and last completed action. In VS Code open **View → Output → Infinite AI Workflow**. Before retrying a command, check its effects in the files or log.

## Connection and reply problems

| Symptom | Check and next step |
| --- | --- |
| No **Groups** section | Release 0.9.24 uses the agent menu. [Identify the build](index.md) |
| Commands missing or service fails to start | Check the active profile, trusted folder, VSIX platform and startup log. Save work before restarting all windows |
| Model missing | Check connection status, sign-in and model access in this profile. For a local server check [port and discovery](connections.md) |
| Sign-in requires a local window | With SSH, WSL or containers, use a local VS Code window for browser login |
| Agent executable missing | Verify the [program name](reference.md) and extension host PATH. Restart the editor after installation |
| Model replies without seeing the project | Check the folder, chat mode, [file permissions](api.md) and model tool support |
| HTTP 401 or 403 | Check login, key and access to that specific model |
| HTTP 404 | Check base URL, version prefix and protocol. Avoid adding the operation path twice. Enter a manual model ID if discovery fails |
| HTTP 429 | Check the reset time, other eligible accounts and limit action. Plain text chat alone doesn't enable rotation |

## No account switch

1. Check that the strategy is enabled and no percentage budget is active. For API accounts check rotation and access to previously used tools.
2. Verify all eligible group members are at a limit. Busy accounts and login problems have different remedies.
3. Check [sharing directions](sharing.md). Review the requesting group's action, then the owning group's strategy and sharing setting. Selecting one specific source keeps that boundary.
4. If quota returns while another account works, let the current task finish. Check which account takes the next request.

## A chat stalls or disappears

Check the [queue](queue.md), open edits, [questions](questions.md), permissions, budget and [stop conditions](autopilot.md). For **Delivery unconfirmed** read the history first. For a missing chat check the profile, workspace, filters, **Local** or **Cloud** list and collapsed parts. Leave the database intact.

## Report a problem

In a [bug report](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), include OS and architecture, IDE and extension versions, installation method, connection type, steps, expected and actual results. For 0.9.24 include whether **Groups** is present. Attach a sanitized log excerpt without account details, code, sign-in URLs or keys.

[Report a vulnerability privately](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Discussions](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Support the author via Tribute](https://web.tribute.tg/d/Xmp). Donations are optional and do not provide an organization license.
