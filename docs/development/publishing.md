# Packaging Infinite AI Workflow

Infinite AI Workflow ships as a **platform-specific extension**: the daemon is a compiled
Rust binary, so each of the six targets gets its own VSIX containing exactly one
`am-daemon`. The Marketplace serves each user the build for their platform.

Releases are cut by GitHub Actions. Publishing by hand is the fallback.

## One-time Marketplace setup

1. Create the publisher at https://marketplace.visualstudio.com/manage. The
   publisher ID must match `publisher` in `package.json` (currently
   `Darklight`).
2. In Azure DevOps, open your profile menu → **Personal access tokens** →
   **New Token**. Choose **All accessible organizations**, then
   **Custom defined → Marketplace → Manage**.
3. In the GitHub repository, add the token as an Actions secret named
   `VSCE_PAT` under **Settings → Secrets and variables → Actions**.

This uses a Marketplace PAT for the current setup. It does not require an Azure
subscription, resource group, managed identity, service connection, or
federated credential.

## Cutting a release

```sh
# 1. Bump the version and land it on main.
npm version 0.2.0 --no-git-tag-version
# 2. Update CHANGELOG.md, commit, and push.
# 3. Tag. The tag must match package.json or CI fails the release.
git tag v0.2.0 && git push origin v0.2.0
```

`.github/workflows/release.yml` then:

1. verifies the tag matches `package.json`,
2. builds all six daemons from `crates/` on hosts that can target them,
3. packages one VSIX per target (`check-daemon` blocks a stale or foreign binary),
4. attaches the VSIXes to a GitHub release, and
5. publishes all six VSIXes to the Marketplace using `VSCE_PAT`.

## Publishing by hand

Only when CI is unavailable. Every target must be built on a host that can
target it; never substitute a binary built for another OS or architecture.

```powershell
npm ci
npm run build:daemon -- --target=win32-x64
npm run copy-daemon -- --target=win32-x64
npm run package:win32-x64

$env:VSCE_PAT = "<paste locally; never commit or send this value>"
npx @vscode/vsce publish --packagePath Infinite-AI-Workflow-win32-x64-<version>.vsix
Remove-Item Env:VSCE_PAT
```

## Verifying a VSIX

For a local build, use `npm run package:win32-x64 -- --local` with the
appropriate target. This selects `docs/listing/local.md` so the Details page works
offline. The release build uses `docs/listing/marketplace.md` with hosted screenshots.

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

Replace `media/marketplace-workbench.png` and `media/marketplace-accounts.png`.
Keep the example-data captions in `docs/listing/marketplace.md` and check a local
VSIX to confirm the README and both images are included before publishing.

## References

- Publishing: https://code.visualstudio.com/api/working-with-extensions/publishing-extension
- Continuous integration: https://code.visualstudio.com/api/working-with-extensions/continuous-integration
- Platform-specific extensions: https://code.visualstudio.com/api/working-with-extensions/publishing-extension#platformspecific-extensions
- Webview security: https://code.visualstudio.com/api/extension-guides/webview
- Workspace Trust: https://code.visualstudio.com/api/extension-guides/workspace-trust
