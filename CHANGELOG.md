# Changelog

## 0.9.35

- Create groups in **Settings → Groups**. Choose an order or prefer the most weekly quota left. Decide which groups can share accounts and whether busy accounts can accept more tasks.
- See how many accounts are working in each group and how many tasks each account has. Sort accounts, move a member between groups and undo the move.
- Keep a running summary, recent messages and task progress together when changing accounts, models or providers. Summaries can use provider tokens. Review what you share before switching.
- Answer one question at a time. Minimize a request to read the conversation while work stays paused. Close it or press Esc to stop the task. Submitted answers stay in the conversation.
- Recall sent prompts with ↑ and ↓ in agent and model chats. Move past the newest prompt to restore your draft. Browsing history never sends a message.
- Choose whether to show token counts in the chat list under **Settings → General**. The choice applies across projects in the same profile.
- Improve chat tabs, account selection and display of local quota reset times.
- Open the [guide in 36 languages](https://infinite-ai-workflow-docs.readthedocs-hosted.com/latest/en/). Search within your language or switch languages without leaving the chapter.

## 0.9.24

- Pick one working folder per new chat and pin frequent folders. Existing
  chats with several repositories keep their worktrees.
- In VS Code, open a linked file outside the project once with confirmation,
  open folders in the file manager and choose where to view HTML files.
- The rotation forecast lists up to two next accounts in order.
- Manage **Auto-switch accounts** and the rotation strategy in the chat’s
  account menu only. Existing chats keep their choices.
- Account order and strategy determine the next
  account. Work stays on the current account when another recovers. With automatic
  resume enabled, an unknown reset time triggers a retry every 10 minutes.
- Use **Refresh accounts** for connection status. VS Code starts the bundled
  service automatically and ignores old custom executable paths.
- Open **☰ → Open Settings** to export or import accounts and settings.
  The export dialog explains which data stays on the device.
- Deleting the current chat removes all its earlier parts after confirmation.
  Deleting an earlier part still removes only that part.
- Send a follow-up after the last reply used up the account quota. With
  auto-switch enabled, the next available account continues in the same tab.
  If no eligible account is ready, the message waits for a reset.
- Choose **New chat with context** to review and edit a local summary
  and the current draft in a separate tab before sending.

## 0.9.23

- Count token usage reported during Codex app-server turns, including
  follow-ups in an existing chat. Ignore repeated cumulative reports.
- Recover missing chat statistics from the matching local Codex session
  when its usage report is available. The chat list and Statistics use
  the same counts. Missing chats remain marked in chain totals.

## 0.9.22

- Choose **⋯ → Statistics** in the chat list or open chat. See reported input
  and output tokens, agent time, your messages, tool calls and changed files
  where available. Missing or partial usage reports are marked.
- Pick a chat by name or compare token usage and account switches across
  the entire chain. Enable optional token counts in the chat list.

- Choose **☰ → Support the author** in chat to open the author's Tribute
  page in your browser. The menu icon loads locally.
- Keep account names, quota percentages and reset times readable in the expanded
  list of accounts at their limit. Selection stays disabled until reset.
- Pick a saved connection in chat. Paused profiles stay in Connections.
  The model menu shows the selected provider's models and lets you star favorites.
- Review the estimated next account and choose a rotation strategy for new
  chats. When a limit interrupts file or command work, automatic rotation
  skips API profiles that lack the tools already used by the task.
- Add an existing CLI sign-in explicitly. Saved accounts and chat history
  remain available after the update.
- Open Settings → Connections to see accounts and saved models together.
  Add an installed agent, choose a cloud provider, find a local model or
  enter a custom API. Existing connections retain their credentials and chats.
- Select automatic rotation, project files and command execution separately
  for compatible API connections. New connections start in manual text mode.
  API commands require confirmation, including in Full access mode.

## 0.9.18

- Add Model API profiles to Settings → Accounts. When a profile reports a
  limit, automatic switching can continue the same task on another account.
  The operating system credential vault keeps the connection details and key.
- Enable **Agent · Project files** per account for models with native tool calls.
  Inspect files, make targeted edits and run commands under the chat permission
  policy. Files read by the model and command output go to the provider.
  After a switch the next agent can check the saved changes and finish the work.
  Profiles default to text access.
- Restore readable Russian license prompts.

## 0.9.17

- Explain automatic account rotation in all 36 extension descriptions. Each
  time an account reaches its usage limit, Infinite AI Workflow automatically
  switches to the next available account and continues the same task in the
  same tab. The switching behavior is unchanged.
- Show how to find earlier chats after three switches and compare the quota
  forecast for one account with the forecast for rotation. The VS Code and
  JetBrains guides include screenshots with example data.
- Update the JetBrains preview description and size the plugin logo at 40 × 40.

## 0.9.16

- Open the model list directly when no model is selected. Show the reasoning level alongside the selected model.
- Keep the activity indicator's highlight on its track throughout the turn.
- Prepare platform packages for Open VSX and a JetBrains tool window preview.

## 0.9.15

- Individuals can use Infinite AI Workflow for free, including for commercial
  work. Organizations need a separate paid agreement before use. The new
  [license](LICENSE) preserves existing rights to previously licensed material.
- Confirm use once before starting a task. Run **Infinite AI Workflow: License**
  to read the license, change the selection or request terms for an organization.
  The extension stores the choice locally.
- Add a support banner to the README and Marketplace listing, with direct
  links to donate via Tribute, report a bug or suggest a feature.
- Keep the same links available as text in the offline extension guide.

## 0.9.13

- Show ready accounts across providers under **In rotation**, including
  accounts without usage samples. Keep time estimates provider-specific.
- Describe local models, cloud services, VS Code models, coding agents and
  300+ API presets in the extension listing and all 36 localized descriptions.
- Document connection setup, permissions, account switching, data storage,
  troubleshooting, development and release checks.

## 0.9.12

- Rename the extension to Infinite AI Workflow. The extension ID,
  existing settings, account profiles and chat data stay in place.
- Choose from 36 interface languages in the composer or General settings.
  English is the default. Choose Follow VS Code to match your editor.
  Arabic, Hebrew, Persian and Urdu use a right-to-left layout.
- Clarify connection options and the differences between text chats,
  ACP agents and Codex or Claude Code tasks.
- Explain how to continue a task in the same tab when another Codex
  or Claude Code account is available.
- Add an optional donation link to the extension and project pages.

## 0.9.11

- Choose how Autopilot handles permission requests. Ask by default, decline,
  or approve verified reads and edits of existing project files. Changes
  apply to pending requests as well as new ones.
- Add session approval to supported requests and show the proposed action.
- Group providers by account sign-in, local models and API connections.
  Discover Ollama and LM Studio models or sign in to OpenRouter and
  Hugging Face through the browser.
- Chat with Google Antigravity, Mistral Vibe and Kimi Code through their
  local ACP programs. Handle permission requests and forms in the chat.

## 0.9.10

- Separate task status signals from question forms and permission requests
  in the Autopilot tooltip and settings. The guide shows what the model
  reports and how Autopilot responds with your current settings.
- Use Page Up and Page Down to read the tooltip in short windows.

## 0.9.9

- Choose how Autopilot handles a request for help. It can send a separate
  editable message or wait for your reply. Both options keep it enabled.
  Repeated help signals without progress can pause automatic messages.
- Show all three task signals and how the selected settings handle them
  in the Autopilot tooltip and settings.
- Send a reply to a waiting task immediately even when Queue is enabled.

## 0.9.8

- Apply permission changes in a running local Codex or Claude Code chat.
  The extension interrupts the current step and resumes the same provider session.
  The selected mode updates after confirmation. The queue stays in place.
- Show time until a quota pause and its duration together. Expand for local
  times, the next stretch of work and the assumptions behind the estimate.
- Open account management directly from the sidebar, shorten the quota
  summaries and group CLI diagnostics under Providers. Session status
  shows the current chat's permissions and usage.

## 0.9.7

- Switch between local and cloud chats in the sidebar. Use the folder icon
  next to **New session** to start in a different folder. Read Claude Code
  cloud history in the extension when the installed CLI and account support it.
- Add text chats through VS Code models, API presets and custom endpoints.
  Store API keys separately in VS Code SecretStorage.
- Explain how Autopilot uses built-in rules to message
  the model selected for the chat. Clarify which model receives requests
  from **Continue now** and how automatic requests count toward its quota.

## 0.9.6

- Group the Autopilot status, run counter, stop time and action beside its
  switch. In narrow panels they move together below it. Queue and the language
  switch stay on the right.
- Format long countdowns in minutes or hours. Explain when Autopilot turns off
  to wait for the user's help.

## 0.9.5

- Explain Autopilot settings in the selected language. Hover, focus or click
  the question marks for examples of when the agent continues or stops.
- Show how consecutive attempts without progress differ from the total run
  limit. The checkboxes now turn each optional limit on.

## 0.9.4

- Hide Autopilot and Queue status lines in live and saved replies, copied
  messages and chat exports. Omit empty replies left by a status line.
  Keep user messages, inline examples and fenced code intact.

## 0.9.3

- Switch languages from the right side of the Autopilot row.
  Open chats, drafts and settings stay in place when the language changes.
- Open settings from the chat menu or Command Palette. Select data, format
  and password in one export dialog. Chat export stays in each chat's menu.
- Use the extension name for commands and preferences. Older preferences
  and exports remain readable. Hidden features and duplicate defaults no longer
  appear in VS Code settings.

## 0.9.2

- Choose individual accounts, model defaults, switching rules and saved
  Autopilot profiles. Export with a password or as readable JSON. Review
  changes on import. Existing 0.9.1 JSON files still work. Sign-ins stay local.
- Save a single conversation or part as Markdown or JSON from the **⋯**
  menu on its row. Chats are separate from settings exports.

## 0.9.1

- Open the extension's Command Palette actions from **☰** next to Autopilot.
- Export and import account settings with a preview of new entries. Existing
  profiles keep their settings and order. Sign in on the destination device.

## 0.9.0

- Register the extension as `Darklight.octoai-infinite`. Keep existing chat
  storage, commands and VS Code settings when upgrading from 0.7.x.
- Show a moving highlight along two intersecting infinity symbols while an
  agent works. Reduced motion keeps the symbol still.
- Group the Autopilot toggle and its settings on one gray background.
- Pick a working folder in one click or use **Select multiple** for Git
  repositories. Switching folders after a task starts opens a new tab.

## 0.7.43

- Update the product name across the extension, downloads and documentation.
  Existing installations keep the same extension ID, commands and settings.
- Upgrade chat storage on first launch, preserving queued messages and attachments.

## 0.7.42

- Choose **Queue** per local chat. Enter and Alt+Enter switch between
  live input and future tasks. A rejected live message returns to the composer.
- Edit, reorder, pause, send or remove waiting messages above the composer.
  Stop preserves the list. Recovered older follow-ups start paused.
- Keep future requests separate from provider retries, account rotation
  and Autopilot continuations. Start one request after the current task finishes.

## 0.7.41

- Add per-chat Autopilot with Questions only, Autonomous and Night profiles,
  editable prompts, workspace presets, optional time and run limits, a
  progress guard and a Windows idle sleep option.
- Handle blocking and background questions while preserving permissions.
  Keep the policy across account switches and cancel scheduled runs with Stop.

## 0.7.40

- Right-click a Markdown link in chat to see its address, copy the link or
  its text, or open it. For local files, copy the full file path, show the
  file in its folder, or open a trusted HTML file in the browser.

## 0.7.39

- Remove the count of earlier parts next to the current chat in the sidebar.
  A question mark appears beside the title while a form needs an answer.
  Chats with pending questions stay in **Active** even if the run has finished.

## 0.7.38

- Resume work from the latest saved progress after an account switch. Keep
  the original request and attachments as background requirements. If the
  provider stopped before work began, retry the original request in full.
- Prioritize new queued input. Include recent corrections, public answers to
  clarification forms, plan steps and uncertain tool outcomes in local
  checkpoints. Creating a checkpoint uses no additional model call.

## 0.7.37

- Tell local Codex and Claude Code to use the question form for clarifications
  in new and resumed chats. Keep action approvals separate.
- Display questions attached to Codex messages above the composer. Answers
  reach the running turn or continue the same chat after it finishes.

## 0.7.36

- Make **Balance limits** the default for new chats with auto-switching enabled.
  The **Continuous work** estimate uses the same default. Existing chats keep
  their saved strategy, and **In order** remains available in the agent menu.

## 0.7.35

- Generate chat names entirely on-device, including **Regenerate title**.
  Remove the extra model request and the **Smart chat titles** switch.
- Skip greetings, acknowledgements, code blocks and attachment references.
  Shorten requests while preserving technical names.
  Existing names and part numbers stay in place on upgrade.

## 0.7.34

- Name new chats from the first meaningful user request. Keep existing names
  on upgrade. All parts of a task share the name and keep their numbers.
- Add **Regenerate title** next to **Rename**. A manual rename takes priority
  over any earlier request still in progress.
- Add **Smart chat titles** under **Models & limits**. By default, Codex or
  Claude Code can refine the local name with a separate, tool-free request
  using the same account. Disable it to avoid the extra quota use.

## 0.7.33

- Keep a one-line preview of your request at the top while you read a long
  reply. Your messages sit to the right and replies start on the left.
- Jump between your messages with the arrows on the right. Click the counter
  to browse loaded requests or search them once there are ten or more.
- Show earlier parts of a task below the current chat in the sidebar, newest
  first. The sidebar remembers folded branches across account switches.
  The link at the top of the editor is gone. From an earlier part you can
  return directly to the current chat using **Open current chat**.

## 0.7.32

- Start each command list collapsed, including while the agent is working.
  Click the status line to toggle the list. New commands in the same list
  preserve your choice.

## 0.7.31

- Format Markdown automatically in new and saved chat messages, including
  tables, nested lists, checklists, headings, links and fenced code.
- Copy a single code block or Markdown table with the button at its top
  right. A checkmark confirms that the clipboard was updated.
- Open file links in VS Code and preview local PNG, JPEG, GIF and WebP
  images up to 5 MiB from trusted chat folders and extension screenshot
  folders. Remote images appear as links and load only when opened.

## 0.7.30

- Estimate **Continuous work** from active time across parallel chats.
  Track model and reasoning settings separately and exclude time spent
  waiting for answers and approvals.
- Keep 14 days of local quota statistics and adjust each rate against
  subsequent measurements. Long Codex runs check for missing quota reports
  once a minute through the running app server.
- Expand the confidence row below the forecast for quota rates, local
  pause and resume times, active chats and a range based on past errors.
  Initial measurement takes at least 10 active minutes and a quota change.

## 0.7.29

- Start a chat in any local folder, including an empty directory or a Git
  checkout without a first commit. A selected subfolder stays the working
  directory. The extension leaves Git setup to you.
- Use **Local** or **Add folder** to choose a working directory. Git diff
  and managed worktrees remain available for checkouts with a commit.

## 0.7.28

- Show the first quota pause and the next stretch of work below **Continuous
  work**. Update the forecast when accounts join the pool or quotas reset.
- Group accounts at their limit in one expandable row per provider, with the
  earliest time an account can work again.
- Show structured questions from local Codex and Claude Code above the
  composer. Return answers to the original request and mark chats waiting
  for input in the session list.

## 0.7.27

- Press **Enter** to steer a running local Codex turn. **Alt+Enter** queues
  the message for later. The transcript shows each accepted follow-up once.
- Show estimated continuous working time below the quota bars. The estimate
  uses recent consumption, available accounts and reported reset times.

## 0.7.26

- Update the author credit to **JsonBlack Oleg Y.** in the extension,
  documentation, website and license.

## 0.7.25

- Move the usage bars from account settings to **Account & Usage** in the
  sidebar. The bars show remaining quota and reset times for the selected
  chat's account. **View details** still lists usage for each account.

## 0.7.24

- Show the extension name in the sidebar header and the chat title in
  each row. Find unfinished messages with the **Drafts** filter.
- Name chats from the first sentence of the assistant's first reply.
  Update older prompt-based titles and preserve custom names.
- Update project links to [the project repository](https://github.com/JsonBlack09/Infinite_AI_Workflow).

## 0.7.23

- Unify the extension name in VS Code, documentation
  and VSIX downloads. The extension ID, commands and settings stay the same.

## 0.7.22

- Use the full width of the Sessions sidebar in VS Code, keeping the controls
  and text aligned inside each row.
- Update the extension description, author and project links for
  [the project repository](https://github.com/JsonBlack09/Infinite_AI_Workflow).

## 0.7.21

- Replace **First available** with **Auto**. With account switching on, Auto
  uses the chat's strategy to choose the starting account for the selected provider.
- Keep that account for follow-ups and strategy changes. Show the account
  and its limits in the chat menu and status monitor.

## 0.7.20

- Show the current account and local session history in collapsible sidebar sections.
- Search sessions, filter by status and organize chats in workspace groups.
  A chat keeps its group across automatic account switches.
- Select **Local** to open a project in a new chat without changing an existing chat.

## 0.7.19

- Open independent chats in editor tabs from the sidebar. On automatic
  account changes, reuse the task's tab and keep earlier parts in history.
- Let each chat follow the account list in circular order or select the
  available account with the most weekly quota remaining by percentage.
- Keep working files, queued requests and unsent drafts with the task.
  Supply a fresh agent with recent user instructions, plan steps, changed
  files and check results when available.

## 0.7.18

- Register the extension as `Darklight.multiagent` with its own `multiagent.*`
  settings, commands and views.
- Keep chats and isolated account profiles in the extension's own VS Code storage.
  Installing the package alone does not copy data from another extension.

## 0.7.17

- Rename the extension and introduce the octopus icon. Existing
  chats, settings, and command shortcuts keep their original identifiers.
- Keep separate drafts for each chat and New Session, including files and
  unfinished edits. Recover a failed message in its original chat without
  overwriting newer text or attachments.
- Keep attached files in the composer when using local commands such as
  `/status` or `/model`.
- Keep New Session selected during refreshes and restore the transcript when
  returning to the previous chat.
- Defer automatic memory-related reloads while any chat has unsent work or
  an operation is awaiting a reply.
- Handle late updates when closing and reopening a panel, and stop the
  background service cleanly when the extension shuts down.

## 0.7.16

- Honor Full access for Codex and Claude Code, and preserve permission choices
  when models, accounts, or budgets refresh.
- Attach images, PDFs, and files to tasks, including messages that contain only
  attachments. Keep attachments available across provider switches.
- Edit a message and replace the later conversation with a new run using the
  corrected request and attachments.
- Move the file attachment button into the composer controls and align permission
  names with desktop: Read only, Workspace, and Full access.
- Simplify the welcome screen and remove example prompt tiles.
- Refresh the Marketplace description and screenshots to show the extension
  inside VS Code and explain how tasks continue across account limits.

## 0.7.15

- Animate the reasoning thumb and purple fill together over 180ms when changing
  levels, while keeping direct dragging immediate and respecting reduced motion.

## 0.7.14

- Give the reasoning rail a muted purple track and lavender progress fill.
- Capitalize raw GPT and Claude model labels in selectors and settings while
  preserving the provider IDs used for requests and saved preferences.

## 0.7.13

- Use Medium when a model supports it but has no valid reasoning default; retain
  saved choices and reported defaults, and select only supported levels.
- Align slider stops with the thumb centres and extend the rail beneath the
  endpoints so the first dot no longer protrudes beyond the rounded track.

## 0.7.12

- Simplify the model and reasoning selector with neutral colours, a smaller panel,
  centred effort/model typography, and a quieter composer pill.
- Move provider switching into a compact menu and use plain model rows with one
  checkmark. Remove repeated reasoning labels and oversized provider tabs.
- Preserve keyboard controls, actual model defaults, provider preferences and
  failed-save recovery; keep model names readable in narrow sidebars.

## 0.7.11

- Redesign model selection as a compact pill and focused popover, with a separate
  model list and a stepped reasoning slider for both Codex and Claude Code.
- Show each model's actual reasoning levels, reset to its reported default, and
  preserve saved choices across providers. Commit slider changes on release.
- Support keyboard navigation, search for long lists, nested Escape navigation,
  missing defaults, single-level models, and models without adjustable reasoning.
- Keep model names readable in the smallest sidebars and respect light/dark themes
  and reduced motion.

## 0.7.10

- Remove GitHub browsing, sign-in and cloning from the extension, including
  the command, settings entry and unused host requests. Select local projects
  through the folder picker; existing local clones remain available.

## 0.7.9

- Combine provider, actual model and supported reasoning choices in a searchable
  composer menu. Remove the Default model option; remember choices per provider,
  restore them across panels, and recover cleanly from failed saves.
- Remove the redundant session status/account subtitle from the chat header.
- Review visible repositories against current HEAD so committed edits clear.
  Include staged, unstaged and untracked edits without modifying the Git index;
  retain committed task changes in isolated worktrees until applied.
- Refresh open repository reviews on Git changes with debounced, coalesced reads.
  Label review scopes explicitly and retain readable narrow repository controls.

## 0.7.8

- Replace the ambiguous repository button with a labeled, searchable picker.
  Separate chat selection from connection actions and confirm disconnections inline.
- Share structured usage allowances and reset times across Accounts and Session
  Status, including partial reports and available fallback-provider allowances.
- Use themed choice menus in account forms, model settings and reasoning controls.
  Add model search and explicit provider/model loading states.
- Keep repository and status dialogs stable across content changes; preserve parent
  surfaces and keyboard focus when nested menus are selected or dismissed.

## 0.7.7

- Unify Status, repository search, composer menus, approvals and shared-workspace
  surfaces with the compact settings design. Show the selected account in Status.
- Open GitHub search immediately with a spinner, recoverable inline errors and
  retry. Keep cached results visible and respect closing during a pending fetch.
- Publish account and model changes without rereading the workspace or sending
  conversation history. Recheck entitlements immediately after account switching
  and discard probes invalidated by a switch or settings change.
- Reuse GitHub lists briefly per signed-in session, serve loaded workspaces on
  reopening, and skip unchanged webview storage writes.
- Preserve native input keyboard handling inside menus and restore focus on Escape.
- Update event-listener, chacha20 and spin to compatible patched releases.

## 0.7.6

- Keep settings at the same size across sections, loading and error states.
  Scroll content inside the dialog and keep its footer visible in short windows.
- Give conversation search, change review and other dialogs stable dimensions
  so filtering and expanding content do not move the surrounding surface.

## 0.7.5

- Replace general loading tiles and elapsed timers with a compact Radix spinner;
  keep the tile animation for streaming messages. Show enabled toggles in green.
- Coalesce concurrent workspace refreshes and publish accounts and policy before
  slow model probes finish. Keep existing data visible during background checks.
- Reuse detection for 60 seconds and pause readiness polling while unfocused.
  Explicit refresh, account activation and completed sign-in trigger fresh discovery.
- Deliver streaming tokens directly without full workspace reads and batch token
  bursts once per animation frame. Flush live updates before merging history.
- Refresh account states after automatic switching, limits and recovery without
  forcing model probes. Reject attempts to switch to a limited or signed-out account.

## 0.7.4

- Keep chats, repositories and accounts visible through connection failures;
  show tile loaders and skeleton rows until checks finish, with retry on errors.
- Delay settings until saved values arrive instead of flashing defaults.
- Use compact single-line chat rows without status dots or repeated completion
  dates; tighten search dialogs, menus and settings, and shorten their labels.
- Adapt Beautiful UI file chips and unified diffs into expandable change previews,
  with actual line numbers and additions/deletions. Require a loaded diff to apply.
- Preserve keyboard navigation, focus restoration and Escape dismissal during loading.

## 0.7.3

- Show one account row per authenticated provider/email in both account management
  and the run picker; preserve stored profiles and credentials when reordering.
- Temporarily pause local models and Docker execution, hide their controls and
  settings, stop readiness probes, and disable automatic local fallback.
- Replace the old history popup with a searchable conversation dialog and shared
  sidebar rows. Search titles and original requests, clear filters, navigate with
  arrows/Enter, and open search with Ctrl/Cmd+K.
- Use desktop-style right-click and overflow menus for conversation actions;
  retain edit forms on failures and await deletion acknowledgements.
- Refine conversation spacing, file chips, search fields, empty states and icons.

## 0.7.2

- Replace toast popups with quiet status updates, persistent dismissible errors,
  and a recent-activity menu. Preserve unresolved errors through successful actions.
- Replace tall account cards with compact rows and desktop-style action menus;
  remove green outlines and usage bars, and display readable plans such as Pro Lite.
- Standardize button sizes, field spacing, menu surfaces and close controls across
  settings and the composer. Use the desktop's menu primitive for keyboard navigation,
  placement, outside-click dismissal and focus restoration.
- Keep Settings open when dismissing nested menus and recover cleanly from a failed
  extension message transport.

## 0.7.1

- Keep accounts and models visible during readiness refresh and transient probe
  errors; prevent older background results from overwriting recent account edits.
- Collapse multiple authenticated profiles for the same provider/email into one
  run-picker choice while retaining their individual profiles in account management.
- Render the account picker in a fixed overlay with reliable outside-click and
  keyboard behavior, larger labels, and real provider logos.
- Adapt the desktop's tile loader, shimmer labels, elapsed time, expandable tool
  traces and changed-file chips, including smooth completion disclosures.
- Use the desktop font stack and clearer text sizes, remove blur transitions,
  and keep multiline drafts sized correctly after programmatic edits and resizing.

## 0.7.0

- Bring desktop provider account behavior into the extension: shared CLI sign-ins,
  isolated profiles, active account selection, email/plan identity, session affinity,
  and more reliable authentication and usage-limit recovery.
- Discover the current Claude lineup from the installed CLI and refresh account
  and model readiness while the workbench is open and when VS Code regains focus.
- Redesign the workbench with a responsive session sidebar, search, rename and
  ordering actions, a composer account switcher, clearer states, and theme-native
  account management with provider usage windows.
- Make account changes and settings saves await host acknowledgements; preserve
  concurrent account edits and restore messages after failed submissions.
- Preserve completed replies and streaming text when delayed history arrives,
  and add a jump-to-latest control, accessible dialogs, and reduced-motion styles.
- Port desktop runtime fixes for queues, fallback, budgets, sessions, and worktree
  application while retaining the extension's Docker support.

## 0.6.2

- Make isolated Codex and Claude account sign-in update in place as soon as
  authentication completes, using bounded status checks that never start a
  model turn or consume provider usage.
- Replace the oversized account editor with compact account rows, focused
  connection actions, and collapsed advanced settings.
- Refine account removal, reset-credit confirmation, alerts, responsive layout,
  and provider-error handling with quieter, theme-native UI.
- Preserve provider account state during settings changes so newly added or
  authenticated accounts no longer disappear behind a stale detection cache.
- Temporarily disable and hide Cloud Continuity and same-network collaboration
  at both the UI and runtime boundaries while preserving their implementation.

## 0.6.1

- Stop rejecting provider-native slash-shaped input while keeping interactive
  plugin and MCP setup in the provider's own CLI.
- Add a compact account-scoped **Open CLI** action for managing provider tools
  inside each isolated signed-in profile without copying credentials.
- Simplify Settings and session budgets by removing unsupported integration
  controls, verbose fallback copy, and the oversized usage summary.
- Show reported Codex weekly usage as a small label only when that telemetry is
  available, and hide unsupported budget choices.
- Align slash-command provider badges and rename Continuity to Cloud Continuity
  throughout the UI and documentation.
- Emphasize seamless task continuation across multiple signed-in accounts in
  the README and Marketplace listing.

## 0.5.2

- Fix daemon startup for existing databases when migration files were embedded
  with different Windows and Unix line endings.
- Surface the daemon's actual startup failure instead of only reporting exit
  code 1.
- Replace narrow settings icon tiles with a labeled, scrollable section bar and
  ensure secondary actions remain visible across VS Code themes.
- Simplify account actions, remove detached plus icons, and trim verbose helper
  copy throughout Settings.

## 0.5.1

- Redesign Settings around a calm, spacious navigation and content hierarchy
  with larger icons, cleaner controls, and restrained theme-native surfaces.
- Save account additions, priority, authentication mode, enabled state, and
  reset-credit preferences immediately, so sign-in never depends on a separate
  Apply step.
- Move popover menus into a document-level overlay layer so Recent Sessions and
  other menus cannot fade beneath or be clipped by the workbench.
- Refine account rows, provider readiness, model profiles, confirmation dialogs,
  responsive layouts, and global menu interaction targets.
- Add regression coverage for overlay layering and immediate account setup.

## 0.5.0

- Add an ordered multi-account pool for Codex and Claude subscriptions with
  isolated provider-owned authentication and seamless per-account failover.
- Persist account-specific limit/reset state and resume waiting work as soon as
  any authenticated slot becomes available.
- Store Claude setup tokens in the OS credential vault and keep credentials out
  of policies, project files, transcripts, and debug output.
- Keep earned Codex reset-credit redemption off by default behind a per-account
  confirmation, and disable Claude fast-mode paid usage for pooled runs.
- Add a polished Accounts manager for adding, naming, pausing, authenticating,
  reordering, and removing account slots.
- Add five-account failover simulation, credential isolation, durable reset
  state, wire-protocol, and full regression coverage.

## 0.4.0

- Add the current Claude Fable 5.1, Claude Opus 5, and GPT-6 Astra families,
  including model-specific reasoning effort choices.
- Keep model discovery current through the installed Codex app-server catalog,
  Claude CLI/config discovery, latest-tracking Claude aliases, and resilient
  built-in fallbacks when a CLI cannot be queried.
- Add independent Claude and Codex model/reasoning profiles for new runs,
  automatic fallback switches, and exact switch-back restoration.
- Replace the long settings form with a polished, responsive sectioned settings
  experience and refine the workbench's surfaces, depth, and spacing.
- Make the collaboration overwrite test portable across Windows and POSIX line
  endings.

## 0.3.0

- Add encrypted LAN collaboration across multiple installations and
  independent Claude Code or Codex accounts, with simple invite pairing,
  persistent device credentials, revocation, presence, and device-aware agent
  selection.
- Share bounded handoff prompts, live progress, follow-up turns, and Codex
  approvals without additional model calls.
- Run remote work in isolated managed worktrees with fenced leases,
  coordinator-side repository writer locks, host review, conflict detection,
  and recoverable explicit overwrite.

## 0.2.2

- Document token and weekly-percentage task budgets in the README and
  Marketplace listing, and add the session budget screenshot.

## 0.2.1

- Start new-thread runs immediately instead of waiting for a full refresh.
- Remember the last agent, model, and reasoning selection for new sessions.
- Keep the Working indicator visually consistent from its first frame.
- Keep provider task budgets aligned with reliable telemetry: Claude token-only
  budgets and Codex weekly-usage budgets.

## 0.2.0

- Add graceful per-session token targets and Codex weekly-usage percentage
  targets with private usage reconciliation, closeout guidance, and pause-safe
  handoffs.
- Add static task-budget controls to the composer and document provider
  limitations and response-boundary behavior.

## 0.1.5

- Resolve the agent CLI by newest installed version instead of first directory
  hit: machines with a stale npm-global Codex next to the auto-updating Codex
  desktop-app/IDE-extension install were pinned to the old CLI, hiding new
  models (e.g. GPT-5.5 and the GPT-5.6 Sol/Terra/Luna family) from the picker.
  The Codex app's managed install directory now participates in discovery.

_0.1.4 was tagged but never published; its changes ship in 0.1.5._

- Detect the Codex model catalog live from the installed CLI over the
  app-server `model/list` RPC (the removed `codex debug models` subcommand is
  kept only as a fallback for older CLIs), so new models and their per-model
  reasoning efforts appear without an extension update.
- Show the Claude lineup with proper versioned names (Claude Fable 5, Claude
  Opus 4.8/4.7/4.6, Claude Sonnet 5, Claude Sonnet 4.6, Claude Haiku 4.5) and
  fold the CLI's `fable`/`opus`/`sonnet`/`haiku` aliases into those entries.
- Offer only the reasoning efforts each model actually supports (e.g. no
  `xhigh` on the 4.6 generation, Default-only for Haiku 4.5) and read the
  supported effort levels from `claude --help` so future levels are picked up
  automatically.
- Refresh the built-in fallback model lists shown when no CLI is installed.
- Keep custom model ids typed into the picker flowing through to both CLIs
  unchanged.
- Anchor popover menus (including Run options) to the trigger's fixed edge so
  they no longer open slightly offset to the left.

## 0.1.3

- Add a focused Marketplace README highlighting agent switching, automatic
  limit-reset resume, and cloud continuity.
- Use the Marketplace README when packaging every platform-specific VSIX.
- Satisfy current stable Clippy lints in the agent detection and process helpers.

- Remove the unused embedded MCP server and bridge from the daemon workspace.
- Refresh the open-source documentation, contributor guidance, and workbench preview.

## 0.1.0

- Initial production release.
- Adds the Workbench sidebar and editor panel.
- Supports Claude Code and Codex session routing through the bundled daemon.
- Supports VS Code GitHub OAuth, local repository attachment, queued turns, and
  Codex Docker Sandbox readiness/sign-in flows.
- Adds bounded interruption recovery, rate-limit switching/switchback, and
  cloud continuity across configured sleep/shutdown lifecycle events.
