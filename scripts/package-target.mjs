import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import JSZip from "jszip";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { binaryName, currentTarget, readArg, targetTriple } from "./daemon-targets.mjs";

const args = process.argv.slice(2);
const target = readArg(args, "--target") ?? args.find((arg) => !arg.startsWith("--")) ?? currentTarget();
targetTriple(target);
const { displayName, version } = JSON.parse(await readFile("package.json", "utf8"));
const vsix = `${displayName.replaceAll(" ", "-")}-${target}-${version}.vsix`;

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
    vsix,
    "--readme-path",
    // VS Code cannot show package-relative images on the extension details page.
    // Local builds have no published screenshots to link to.
    args.includes("--local") ? "docs/listing/local.md" : "docs/listing/marketplace.md",
    "--ignoreFile",
    ignoreFile,
  ]);
  // vsce inherits the build machine's file modes. Windows cannot store the
  // execute bit for a Linux or macOS binary, so fix it before signing.
  if (!target.startsWith("win32-")) {
    const zip = await JSZip.loadAsync(await readFile(vsix), { checkCRC32: true });
    const daemon = zip.file(`extension/bin/${target}/${binaryName(target)}`);
    if (!daemon) throw new Error(`Missing daemon for ${target}`);
    if (daemon.unixPermissions !== 0o100755) {
      daemon.unixPermissions = 0o100755;
      const archive = await zip.generateAsync({ type: "nodebuffer", platform: "UNIX", compression: "DEFLATE" });
      const temp = `${vsix}.${process.pid}.tmp`;
      try {
        await writeFile(temp, archive);
        await rename(temp, vsix);
      } finally {
        await rm(temp, { force: true });
      }
    }
  }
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
