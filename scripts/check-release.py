"""Validate a complete VSIX release locally, including Open VSX staging."""

import hashlib
import json
import shutil
import sys
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile
from native_platform import verify_binary


def check_release(directory, stage=False):
    project = json.loads(Path("package.json").read_text(encoding="utf-8"))
    version = project["version"]
    prefix = project["displayName"].replace(" ", "-")
    targets = [key.removeprefix("package:") for key in project["scripts"]
               if key.startswith("package:")]
    expected = {f"{prefix}-{target}-{version}.vsix": target for target in targets}
    source_dir = Path.cwd() if stage else directory
    pattern = f"{prefix}-*-{version}.vsix" if stage else "*.vsix"
    actual = {file.name for file in source_dir.glob(pattern)}
    if not expected or actual != expected.keys():
        raise SystemExit(f"Unexpected or missing VSIXes: {sorted(actual ^ expected.keys())}")

    checksums = []
    for name, target in expected.items():
        with ZipFile(source_dir / name) as package:
            manifest = json.loads(package.read("extension/package.json"))
            xml = ElementTree.fromstring(package.read("extension.vsixmanifest"))
            identity = xml.find("{*}Metadata/{*}Identity")
            for key, field in (("publisher", "Publisher"), ("name", "Id"), ("version", "Version")):
                if manifest.get(key) != project[key] or identity.get(field) != project[key]:
                    raise SystemExit(f"{name}: mismatched {key}")
            if identity.get("TargetPlatform") != target:
                raise SystemExit(f"{name}: mismatched platform")
            binary = "am-daemon.exe" if target.startswith("win32") else "am-daemon"
            daemon = f"bin/{target}/{binary}"
            executables = [p for p in package.namelist() if p.startswith("extension/bin/")]
            if executables != ["extension/" + daemon]:
                raise SystemExit(f"{name}: expected only {daemon}")
            entry = package.getinfo("extension/" + daemon)
            if not target.startswith("win32-") and (
                    entry.create_system != 3 or not (entry.external_attr >> 16 & 0o100)):
                raise SystemExit(f"{name}: missing execute permission on {daemon}")
            files = [daemon, "dist/extension.js", "dist/webview/assets/index.js",
                     "dist/webview/assets/index.css", "readme.md", "media/icon.png"]
            readme = package.read("extension/readme.md").decode("utf-8")
            for screenshot in ("workbench", "accounts", "chat-tree", "account-quota"):
                image = f"media/marketplace-{screenshot}.png"
                if f"/{image})" not in readme:
                    raise SystemExit(f"{name}: listing is missing {image}")
                files.append(image)
            for path in files:
                data = package.read("extension/" + path)
                if path == daemon:
                    verify_binary(data, target, name)
                if not data or (stage and path != "readme.md" and data != Path(path).read_bytes()):
                    raise SystemExit(f"{name}: missing or stale {path}")
            if manifest.get("license") != project["license"] or manifest["engines"] != project["engines"]:
                raise SystemExit(f"{name}: mismatched license or engines")
            for path, source in [("LICENSE.txt", "LICENSE"),
                                 ("licenses/NOTICE.md", "licenses/NOTICE.md"),
                                 ("licenses/legacy-mit.txt", "licenses/legacy-mit.txt")]:
                actual_text = package.read(f"extension/{path}").decode("utf-8").splitlines()
                if actual_text != Path(source).read_text(encoding="utf-8").splitlines():
                    raise SystemExit(f"{name}: mismatched {source}")
            print(f"Verified {name}")
        if stage:
            checksum = hashlib.sha256((source_dir / name).read_bytes()).hexdigest()
            checksums.append(f"{checksum}  {name}\n")
    if stage:
        # Leave other local releases in the repository root. Never stage a
        # partial set or mix new files with an unrelated release.
        extra = {file.name for file in directory.glob("*.vsix")} - expected.keys()
        if extra:
            raise SystemExit(f"Move older VSIXes out of {directory} before staging: {sorted(extra)}")
        directory.mkdir(parents=True, exist_ok=True)
        for name in expected:
            shutil.copyfile(source_dir / name, directory / name)
        (directory / "SHA256SUMS").write_bytes("".join(checksums).encode("utf-8"))


if __name__ == "__main__":
    if sys.argv[1:] == ["--open-vsx"]:
        check_release(Path("dist/open-vsx"), stage=True)
    else:
        check_release(Path(sys.argv[1]))
