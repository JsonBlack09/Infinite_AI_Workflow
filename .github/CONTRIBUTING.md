# Contributing to Infinite AI Workflow

Before starting a large feature, [open an issue](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues) to discuss the approach.

## Development setup

1. Install Node.js 22 or a compatible newer version, Rust, and the VS Code Extension Development Host requirements.
2. Install the dependencies with `npm ci`.
3. Run `npm test` for the TypeScript unit tests and webview typecheck.
4. Run `cargo test --workspace` for the Rust workspace.
5. Run `npm run build` before packaging or opening a pull request.

The extension launches the daemon binary from `bin/<target>/`. That directory is build output and is not committed, so build your own before running the extension:

```sh
npm run build:daemon -- --target=darwin-arm64   # your platform
npm run copy-daemon -- --target=darwin-arm64
```

After `npm test` and `npm run build`, run `node scripts/smoke-daemon.mjs` to
check the copied binary against a temporary database. Run `npm run test:vscode`
to check activation and panel reopening in the Extension Development Host.
Set `VSCODE_EXECUTABLE_PATH` to an existing VS Code executable to use that
installation for the tests.

Release CI builds all six targets from `crates/` on hosts that can target them. Building a target other than your own additionally needs that target's native linker and C toolchain.

## Documentation

Update the [English](../docs/README.md) and [Russian](../docs/ru/README.md)
guides when behavior changes. Mark features that only exist in a local
build and check labels in the target IDE. Run `npm run docs` to refresh
the generated reference, `node scripts/docs-reference.mjs --check` to verify
it and `python scripts/check_docs.py` to check navigation and local links.
Use the [verification guide](../docs/development/README.md) for runtime checks.

## Pull requests

CI runs `npm test` and the extension build on Linux, macOS, and Windows, plus `cargo fmt --check`, `cargo clippy -D warnings`, and `cargo test --workspace`. Run them locally first:

- Keep changes focused and include tests for behavior changes.
- Do not commit generated `bin/`, `dist/`, `out/`, or `target/` directories.
- Do not add credentials, provider tokens, database files, or private workspace paths.
- Run `git diff --check`, `npm test`, `cargo test --workspace`, and `npm run build` before submitting.
- Use a Conventional Commit subject such as `feat(webview): add session history filtering` or `fix(daemon): reject expired client tokens`.

## Reporting security issues

Please do not open a public issue for a suspected vulnerability. Follow the process in [SECURITY.md](SECURITY.md).
