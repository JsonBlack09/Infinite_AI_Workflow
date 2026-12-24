import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { binaryName, currentTarget, readArg, targetTriple } from "./daemon-targets.mjs";

const args = process.argv.slice(2);
const target = readArg(args, "--target") ?? args.find((arg) => !arg.startsWith("--")) ?? currentTarget();
targetTriple(target);
const { displayName, version } = JSON.parse(await readFile("package.json", "utf8"));

run("node", ["scripts/check-daemon.mjs", `--target=${target}`]);

const tempDir = await mkdtemp(path.join(os.tmpdir(), "multiagent-vscodeignore-"));
const ignoreFile = path.join(tempDir, ".vscodeignore");
try {
  const baseIgnore = await readFile(".vscodeignore", "utf8");
  // vsce treats negated ignore patterns as unconditional inclusions.
  // Select exactly one native executable, even after building other targets.
  await writeFile(ignoreFile, `${baseIgnore.trimEnd()}\n!bin/${target}/${binaryName(target)}\n`);

  run(process.execPath, [
    vsceEntrypoint(),
    "package",
    "--target",
    target,
    "--out",
    `${displayName.replaceAll(" ", "-")}-${target}-${version}.vsix`,
    "--readme-path",
    // VS Code cannot show package-relative images on the extension details page.
    // Local builds have no published screenshots to link to.
    args.includes("--local") ? "docs/listing/local.md" : "docs/listing/marketplace.md",
    "--ignoreFile",
    ignoreFile,
  ]);
} finally {
  await rm(tempDir, { recursive: true, force: true });
}

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { cwd: process.cwd(), stdio: "inherit" });
  if (result.error) {
    console.error(result.error.message);
    process.exit(1);
  }
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function vsceEntrypoint() {
  return path.join(process.cwd(), "node_modules", "@vscode", "vsce", "vsce");
}
