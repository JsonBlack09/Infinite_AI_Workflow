"""Verify the entire set of GitHub release assets before publishing any VSIX."""

import json
import sys
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZipFile


def check_release(directory):
    project = json.loads(Path("package.json").read_text(encoding="utf-8"))
    version = project["version"]
    prefix = project["displayName"].replace(" ", "-")
    targets = [key.removeprefix("package:") for key in project["scripts"]
               if key.startswith("package:")]
    expected = {f"{prefix}-{target}-{version}.vsix": target for target in targets}
    actual = {file.name for file in directory.glob("*.vsix")}
    if not expected or actual != expected.keys():
        raise SystemExit(f"Unexpected or missing VSIXes: {sorted(actual ^ expected.keys())}")

    for name, target in expected.items():
        with ZipFile(directory / name) as package:
            manifest = json.loads(package.read("extension/package.json"))
            xml = ElementTree.fromstring(package.read("extension.vsixmanifest"))
            identity = xml.find("{*}Metadata/{*}Identity")
            for key, field in (("publisher", "Publisher"), ("name", "Id"), ("version", "Version")):
                if manifest.get(key) != project[key] or identity.get(field) != project[key]:
                    raise SystemExit(f"{name}: mismatched {key}")
            if identity.get("TargetPlatform") != target:
                raise SystemExit(f"{name}: mismatched platform")
            for path, source in [("LICENSE.txt", "LICENSE"), ("licenses/legacy-mit.txt", "licenses/legacy-mit.txt")]:
                actual_text = package.read(f"extension/{path}").decode("utf-8").splitlines()
                if actual_text != Path(source).read_text(encoding="utf-8").splitlines():
                    raise SystemExit(f"{name}: mismatched {source}")
            print(f"Verified {name}")


if __name__ == "__main__":
    check_release(Path(sys.argv[1]))
