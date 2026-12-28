# Packaging Infinite AI Workflow

Infinite AI Workflow ships as a **platform-specific extension**: the daemon is a compiled
Rust binary, so each of the six targets gets its own VSIX containing exactly one
`am-daemon`. The Marketplace serves each user the build for their platform.

GitHub Actions publishes the same six files to GitHub Releases and the Marketplace.

## One-time Marketplace setup

1. Sign in to [Manage publishers](https://marketplace.visualstudio.com/manage).
   Select **JsonBlack Oleg Y. (Darklight)**. The ID in parentheses matches
   `publisher` in `package.json` and is part of the installed extension ID.
2. Open **Trusted Publishing → Create**. Use these settings for the release job.

   | Field | Value |
   | --- | --- |
   | Policy name | Infinite AI Workflow |
   | Repository owner | `JsonBlack09` |
   | Repository | `Infinite_AI_Workflow` |
   | Workflow | `release.yml` |
   | Environment | Leave empty |

3. Click **Create**. Only the Marketplace job requests a short-lived credential
   through GitHub Actions OIDC. It runs with Node.js 22 and `@vscode/vsce` 4.
   No publishing token needs to be stored. See the
   [VS Code Trusted Publishing guide](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing).

## Cutting a release

The [0.9.24 release](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/tag/v0.9.24)
comes from tag `v0.9.24` at `21f7eac`. The [later local VS Code build](verification.md#локальная-сборка-с-расширенными-настройками-групп)
still reports 0.9.24. Give the next release its own version and execution
record. Check remote tags first and verify the actual packages in both IDEs.
The previous execution record covers the published tag only.

```sh
# 1. Bump the version locally.
npm version patch --no-git-tag-version
# 2. Update CHANGELOG.md, test the packaged change and record the results.
python scripts/check_docs.py --release || exit 1
# Commit and push only after verifying the results.
# 3. Tag. The tag must match package.json or CI fails the release.
tag="v$(node -p "require('./package.json').version")"
git tag "$tag" && git push origin "$tag"
```

`.github/workflows/release.yml` then:

1. verifies the tag and the [execution record](verification.md) match `package.json`
   and checks the record is complete for publication under [П17](../rules/testing.md#проверка-фактического-исполнения),
2. builds all six daemons from `crates/` on hosts that can target them,
3. packages one VSIX per target (`check-daemon` blocks a stale or foreign binary),
4. runs each packaged daemon on its own OS and architecture before publishing.
   The [native check](../../.github/workflows/release.yml) runs
   `node scripts/smoke-daemon.mjs --api-rotation --codex-usage` with the pinned
   Codex CLI and local responses. It checks both statistics views and the ledger
   after each turn. A full manual build runs this check too. Single-target
   rebuilds only produce the requested artifact.
5. attaches the six verified VSIXes to a GitHub release, and
6. downloads the release, checks all six package identities and platforms,
   and publishes them with `vsce publish --oidc`.

## Rebuilding one target

If a build fails before a release exists, keep the successful artifacts.
Select **Actions → Release → Run workflow**, select the failed platform under
**Build one platform or all platforms**, and leave **Publish the existing GitHub
release** unchecked. This produces a build artifact only. Tag pushes always
build every platform. Before combining runs, verify that the application,
dependencies and packaged files match the tag. Verify the artifact digests
and run `python scripts/check-release.py <directory>` on all six packages.

## Native package checks

After attaching the six manual JetBrains ZIPs, run **Actions → Check published
packages** on the matching ref. The [workflow](../../.github/workflows/native-packages.yml)
checks the runner architecture, extracts the service from the published VSIX and
runs the packaged JetBrains host on each OS and CPU. Both checks use disposable
accounts and loopback responses. The VSIX check covers a restart and an edit
interrupted by HTTP 429. A queued follow-up must wait until the second account
has finished the edit and then read the updated file once. The JetBrains check
also verifies command approval. The IDE windows themselves are tested separately.

## Checking the live catalogs

For VS Code, install by ID in a disposable profile. Use the same empty
directories for the two commands. Leaving out the version checks which
release the editor actually selects.

```sh
test_root=$(mktemp -d) || exit 1
code --user-data-dir "$test_root/profile" --extensions-dir "$test_root/extensions" --install-extension Darklight.octoai-infinite
code --user-data-dir "$test_root/profile" --extensions-dir "$test_root/extensions" --list-extensions --show-versions
```

For JetBrains, record the update ID for each uploaded Marketplace ZIP.
Check `approve` and `listed` at `https://plugins.jetbrains.com/api/updates/<id>`.
The archive may already download by ID while the IDE still receives the
previous release. Use the [IDE download API](https://plugins.jetbrains.com/docs/marketplace/plugin-update-download.html)
for each combination of `Windows`, `Linux` and `MacOS` with `X86_64` and `ARM64`.
Check the update ID and filename after redirects. For example, this request
checks the version served to IntelliJ IDEA 2026.1 on Windows x64.

```sh
curl -fsSIL 'https://plugins.jetbrains.com/pluginManager?action=download&id=com.darklight.infiniteAIWorkflow&build=IU-261.27258.209&os=Windows&arch=X86_64'
```

Compare the extracted files with the uploaded Marketplace ZIP. The outer
archive size can change after upload. Check the listing, icon, change notes
and installation instructions separately.

## Retry Marketplace publication

If GitHub Releases already has all six files, use **Actions → Release → Run workflow**.
Choose `main`, check **Publish the existing GitHub release matching package.json
to Marketplace**, then click **Run workflow**. The job uses the version on
`main`, skips packages already published for the same version and platform,
and leaves the tag and release files intact. Verify all six targets in the
Marketplace. Leaving the box unchecked runs only the build for manual checks.

If authentication fails, compare the policy fields above with the workflow
run. A repository rename or workflow filename change requires a policy update.

## Local packaging

Each target needs a compatible toolchain. The following commands build Windows x64.

```powershell
npm ci
npm run build:daemon -- --target=win32-x64
npm run copy-daemon -- --target=win32-x64
npm run package:win32-x64

```

## Verifying a VSIX

Use the package for the target OS and architecture. Confirm that the CLI
belongs to the intended editor. The manifest requires VS Code 1.99.0 or
later in the 1.x series. Use a fresh profile and extensions directory and
record the package hash. For a Windows x64 test from the project root, check
the executable and the exact VSIX first. The example uses the local groups build.
Replace the path with your package when testing another build.

```powershell
$vsix = (Resolve-Path -LiteralPath 'dist/local-groups.vsix').Path
$editor = (Get-Command code.cmd -ErrorAction Stop).Source
$editor
& $editor --version
Get-FileHash -Algorithm SHA256 -LiteralPath $vsix
```

If `code.cmd` points to another installation, set `$editor` to the intended
CLI path and check its version again. Use an editor that honors both directory
options. In [portable mode](https://code.visualstudio.com/docs/setup/portable), the
`data` folder overrides both [CLI options](https://code.visualstudio.com/docs/configure/command-line).

```powershell
$testRoot = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$isolated = @('--user-data-dir', "$testRoot/profile", '--extensions-dir', "$testRoot/extensions")
& $editor @isolated --install-extension $vsix
& $editor @isolated --list-extensions --show-versions
```

Confirm the extension appears under `$testRoot/extensions`. Open a test
workspace with the same arguments, use demonstration accounts and follow the
[verification scenarios](verification.md). Compare installed files with the
archive, allowing for the editor's `__metadata` in `package.json`. Compare
`.vsixmanifest` separately with the archive entry `extension.vsixmanifest`. Before
any update to the working profile, follow the [backup procedure](../rules/safety.md#резервная-копия-перед-обновлением).

New local and release packages use [the same listing](../listing/marketplace.md).
The published 0.9.24 listing predates the new links. In the installed
extension’s **Details** tab, check that **Project website** is the first link
below the slogan. Verify the support banner, the three buttons and the four
screenshots with network access. The text link to Tribute also works when
images are blocked.

```sh
unzip -l Infinite-AI-Workflow-win32-x64-<version>.vsix
```

It must contain `dist/extension.js`, the webview bundle, `media/`, and exactly
one `bin/<target>/am-daemon`. It must not contain source maps, `node_modules/`,
raw `src/`, `webview/src/`, `crates/`, `target/`, or any local data or tokens.

## Marketplace asset rules

- The `icon` in `package.json` must be a PNG of at least 128x128. It cannot be an
  SVG. (`media/activity.svg` is a view-container icon inside the extension,
  which is unaffected by this rule.)
- docs/listing/marketplace.md and CHANGELOG images cannot be SVGs, and must resolve over HTTPS.
  Relative links are rewritten by `vsce` against the `repository` URL on the
  default branch, so referenced images must be committed there.
- Badges, if added, must come from a trusted provider.
- At most 30 keywords.

## Infinite AI Workflow icon

The extension listing, editor tab, and workbench share the transparent
256 × 256 PNG in `media/icon.png`. The Activity Bar uses a simplified,
theme-colored vector in `media/activity.svg` at 24 × 24.

The original PNG was generated using the built-in ImageGen tool with this prompt.

> Square transparent icon for a VS Code extension. One original, friendly electric violet octopus in a bold clean vector style. Rounded head, dark navy oval face visor, two bright cyan eyes, chunky curling tentacles. One raised tentacle ends in a large mint-cyan rounded badge bearing exactly “AI” in bold dark navy capitals. Keep the letters clear at small sizes. Center the compact silhouette with a narrow margin. No background, frame, shadow or other text.

## Updating the Marketplace screenshots

Build a screenshot-only development extension outside the repository:

```sh
node scripts/prepare-marketplace-capture.mjs /tmp/octoai-infinite-marketplace-capture/extension
code --new-window --disable-extensions \
  --extensionDevelopmentPath=/tmp/octoai-infinite-marketplace-capture/extension \
  /tmp/octoai-infinite-marketplace-capture/acme-web
```

Create a small fictional project with `src/orders/export.ts` in `acme-web`
first. The capture host opens that source file and the CSV export chat.
Open **Settings → Accounts** for the second image.

The capture host uses the extension's actual webview provider and UI with the
`preview.ts` fixture. It uses fictional task and account data and runs no daemon
or provider commands. It is separate from the packaged extension. Capture the
VS Code window, including its tabs and activity bar; do not use standalone
browser previews or screenshots of the desktop app for this listing.

Save the workbench and account settings as `media/marketplace-workbench.png`
and `media/marketplace-accounts.png`. Expand the four parts of the CSV export task
in **Session Manager** for `media/marketplace-chat-tree.png`. Expand the forecast
in **Account & usage** for `media/marketplace-account-quota.png`.
Keep the example-data captions in `docs/listing/marketplace.md` and check a local
VSIX to confirm the README and all four images are included before publishing.

## References

- Publishing: https://code.visualstudio.com/api/working-with-extensions/publishing-extension
- Continuous integration: https://code.visualstudio.com/api/working-with-extensions/continuous-integration
- Platform-specific extensions: https://code.visualstudio.com/api/working-with-extensions/publishing-extension#platformspecific-extensions
- Webview security: https://code.visualstudio.com/api/extension-guides/webview
- Workspace Trust: https://code.visualstudio.com/api/extension-guides/workspace-trust
