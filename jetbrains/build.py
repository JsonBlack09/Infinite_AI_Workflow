"""Build local plugin ZIPs using an unpacked IDE and matching native runtimes."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
from xml.etree import ElementTree
from xml.dom import minidom
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "scripts"))
from native_platform import verify_binary


def read_node(archive, checksum):
    with archive.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != checksum:
            raise SystemExit(f"Unexpected SHA-256 for {archive}")
        stream.seek(0)
        if archive.suffix == ".zip":
            with ZipFile(stream) as z:
                return z.read(archive.stem + "/node.exe"), z.read(archive.stem + "/LICENSE")
        base = archive.name.removesuffix(".tar.xz")
        with tarfile.open(fileobj=stream, mode="r:xz") as tar:
            return (tar.extractfile(base + "/bin/node").read(),
                    tar.extractfile(base + "/LICENSE").read())


def add_executable(z, name, data, target):
    verify_binary(data, target, name)
    entry = ZipInfo(name)
    entry.create_system = 3
    entry.external_attr = 0o100755 << 16
    z.writestr(entry, data, compress_type=ZIP_DEFLATED, compresslevel=5)


def plugin_logo():
    # Marketplace and the IDE plugin manager share a full-color 40px logo.
    data = (src / "pluginIcon.svg").read_bytes()
    logo = ElementTree.fromstring(data)
    if logo.tag != "{http://www.w3.org/2000/svg}svg" or (logo.get("width"), logo.get("height")) != ("40", "40"):
        raise ValueError("jetbrains/pluginIcon.svg must be a 40 × 40 SVG")
    return data


def descriptor(target, version, marketplace):
    template = (src / "plugin.xml").read_text(encoding="utf-8")
    if not marketplace:
        return version, template.replace("@VERSION@", version).replace("@EDITION@", f"Local preview for {target}.")

    platform, cpu = target.split("-")
    system = {"win32": "windows", "darwin": "mac", "linux": "linux"}[platform]
    arch = {"x64": "x86_64", "arm64": "arm64"}[cpu]
    variant = f"{version}-{system}-{arch}"
    edition = "Marketplace preview for local projects in IntelliJ-based IDEs 2026.1 or later."
    # Keep the HTML in CDATA and share all common plugin dependencies with manual builds.
    doc = minidom.parseString(template.replace("@VERSION@", variant).replace("@EDITION@", edition))
    root = doc.documentElement
    root.getElementsByTagName("idea-version")[0].setAttribute("since-build", "261")
    legacy = list(root.getElementsByTagName("depends"))
    dependencies = doc.createElement("dependencies")
    root.insertBefore(dependencies, legacy[0])
    ids = [dep.firstChild.data.strip() for dep in legacy]
    for dep in legacy:
        root.removeChild(dep)
    for plugin_id in [*ids, f"com.intellij.modules.os.{system}", f"com.intellij.modules.arch.{arch}"]:
        plugin = doc.createElement("plugin")
        plugin.setAttribute("id", plugin_id)
        dependencies.appendChild(plugin)
    return variant, root.toxml()


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--runtimes", type=Path, help="Build all targets using official Node archives in this directory")
parser.add_argument("--marketplace", action="store_true", help="Build OS/CPU-specific Marketplace ZIPs for IDEs 2026.1+")
args = parser.parse_args()
os.chdir(src.parent)
if not os.environ.get("IDE_HOME"):
    raise SystemExit("Set IDE_HOME to an IntelliJ-based IDE installation with JCEF and Terminal.")
ide = Path(os.environ["IDE_HOME"])
jbr = ide / "jbr"
if (jbr / "Contents/Home").exists():
    jbr = jbr / "Contents/Home"
javac = jbr / "bin" / ("javac.exe" if os.name == "nt" else "javac")
classpath = os.pathsep.join(str(p / "*") for p in (ide / "lib", ide / "plugins/terminal/lib"))
pkg = json.loads(Path("package.json").read_text(encoding="utf-8"))
version = pkg["version"]
node = Path(shutil.which("node")).resolve()
if args.runtimes:
    runtimes = {}
    for line in (src / "node-shasums.txt").read_text().splitlines():
        checksum, name = line.split()
        platform = name.split("-", 2)[2].split(".")[0]
        if platform.startswith("win-"):
            platform = "win32-" + platform.removeprefix("win-")
        runtimes[platform] = (args.runtimes / name, checksum)
    if set(runtimes) != {key.split(":")[1] for key in pkg["scripts"] if key.startswith("package:")}:
        raise SystemExit("Node runtime list does not match the release targets")
else:
    current = subprocess.check_output([node, "-p", "process.platform+'-'+process.arch"], text=True).strip()
    node_license = Path(os.environ.get("NODE_LICENSE", node.with_name("LICENSE")))
    if not node_license.is_file():
        raise SystemExit("Set NODE_LICENSE to the LICENSE file for the installed Node.js distribution.")
    runtimes = {current: None}
out = Path("dist/jetbrains-marketplace") / version if args.marketplace else Path("dist/jetbrains")
out.mkdir(parents=True, exist_ok=True)


def package(work, target, source, page):
    subprocess.run([node, "scripts/check-daemon.mjs", "--target=" + target], check=True)
    suffix = ".exe" if target.startswith("win32-") else ""
    daemon = Path("bin") / target / ("am-daemon" + suffix)
    variant, xml = descriptor(target, version, args.marketplace)
    archive = out / (f"Infinite-AI-Workflow-{variant}.zip" if args.marketplace
                     else f"Infinite-AI-Workflow-JetBrains-{target}-{version}.zip")
    binary, license_text = read_node(*source) if source else (node.read_bytes(), node_license.read_bytes())
    classes = work / "classes"
    with ZipFile(work / "workflow.jar", "w", ZIP_DEFLATED) as jar:
        for cls in classes.rglob("*.class"):
            jar.write(cls, cls.relative_to(classes))
        jar.writestr("META-INF/plugin.xml", xml)
        icon = Path("media/activity.svg").read_text().replace("currentColor", "#9d83eb")
        jar.writestr("activity.svg", icon)
        jar.writestr("META-INF/pluginIcon.svg", plugin_logo())
    with ZipFile(work / archive.name, "w", ZIP_DEFLATED) as z:
        root = "InfiniteAIWorkflow/"
        z.write(work / "workflow.jar", root + "lib/workflow.jar")
        runtime = root + "runtime/"
        z.write(work / "host.cjs", runtime + "host.cjs")
        z.writestr(runtime + "page.html", page)
        add_executable(z, runtime + "node" + suffix, binary, target)
        add_executable(z, runtime + daemon.as_posix(), daemon.read_bytes(), target)
        z.writestr(runtime + "licenses/node.txt", license_text)
        z.write("LICENSE", runtime + "LICENSE.txt")
        for file in [Path("package.json"), *Path("licenses").glob("*"), *Path("locales").glob("*.json")]:
            z.write(file, runtime + file.as_posix())
    return archive


with tempfile.TemporaryDirectory(prefix="iaw-build-", dir=out) as tmp:
    work = Path(tmp).resolve()
    subprocess.run([javac, "-encoding", "UTF-8", "-proc:none", "--add-modules", "jcef",
                    "-classpath", classpath, "-d", work / "classes", *src.glob("*.java")], check=True)
    # The Node host uses the same service, controller, license checks and UI as the VSIX.
    subprocess.run([node, "-e", """
        require('esbuild').buildSync({
          entryPoints: ['jetbrains/host.cjs'], bundle: true, platform: 'node',
          alias: {vscode: require('node:path').resolve('jetbrains/platform.cjs')},
          outfile: process.argv[1], format: 'cjs', target: 'node22'
        })
    """, work / "host.cjs"], check=True)
    assets = Path("dist/webview/assets")
    page = (src / "page.html").read_text(encoding="utf-8")
    page = page.replace("@ICON@", base64.b64encode(Path("media/icon.png").read_bytes()).decode())
    page = page.replace("@CSS@", (assets / "index.css").read_text(encoding="utf-8"))
    script = (assets / "index.js").read_text(encoding="utf-8").split("//# sourceMappingURL=")[0]
    page = page.replace("@JS@", script.replace("</script", r"<\/script"))
    archives = [package(work, target, source, page) for target, source in runtimes.items()]
    # A subsequent single-platform build invalidates the previous batch's checksums.
    sums = out / "SHA256SUMS"
    sums.unlink(missing_ok=True)
    for archive in archives:
        (work / archive.name).replace(archive)
        print(archive.resolve(), flush=True)
    if args.runtimes:
        checksums = [f"{hashlib.sha256(a.read_bytes()).hexdigest()}  {a.name}\n" for a in archives]
        sums.write_bytes("".join(checksums).encode("utf-8"))
