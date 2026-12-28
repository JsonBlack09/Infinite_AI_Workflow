"""Check project navigation without reading local credentials or generated output."""
import argparse
from collections import Counter
from functools import lru_cache
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
MANUAL = sorted((ROOT / "docs/manual").rglob("*.md"))
ENTRY_POINTS = (
    "AGENTS.md", "CLAUDE.md", "CONTEXT.md", "RULES.md", "ISSUES.md", "PRODUCT.md",
    "prompt-next-session.md", "docs/README.md", "docs/development/README.md", "docs/development/verification.md",
    "docs/listing/README.md", "docs/listing/tribute.md", "docs/project-history.md", "scripts/README.md",
    "README.md", "docs/development/readthedocs.md", "docs/listing/marketplace.md",
    "docs/ru/README.md", "docs/ru/usage.md",
    "jetbrains/PRIVACY.md", "jetbrains/README.md", "landing/README.md",
    "docs/listing/jetbrains/description.html", "docs/listing/jetbrains/getting-started.html",
)


@lru_cache(maxsize=None)
def read(file):
    return file.read_text(encoding="utf-8-sig")


def anchors(file):
    source = read(file)
    ids = set(re.findall(r'<a\s+id="([^"]+)"', source))
    for heading in re.findall(r"^#{1,6} +(.+)$", source, re.MULTILINE):
        ids.add(re.sub(r"[^\w -]", "", heading.lower()).replace(" ", "-"))
    return ids


def check_links(file):
    for number, line in enumerate(read(file).splitlines(), 1):
        for link in re.findall(r"\]\(([^)]+)\)", line):
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            target = (file.parent / unquote(url.path)).resolve() if url.path else file
            if (not target.is_relative_to(ROOT) or target.name.lower() == "creds.md"
                    or not target.exists() or (url.fragment and target.suffix == ".md"
                    and unquote(url.fragment) not in anchors(target))):
                yield f"{file.relative_to(ROOT)}:{number}: invalid link {link}"


def check_rotation_copy():
    # Keep adapter-specific setup instructions separate from the general promise (П16).
    brand = re.compile(r"\b(?:Codex|Claude|ChatGPT)\b", re.I)
    rotation = re.compile(
        r"rotat|switch(?:es|ing)? accounts|account switch|usage limit|(?:two|more) .{0,70}accounts|"
        r"ротац|смен\w* аккаунт|переключ\w* (?:на )?аккаунт|достиг\w* лимит|два аккаунта", re.I)
    for file in [ROOT / "package.nls.json", *(ROOT / "locales/manifest").glob("*.json")]:
        description = json.loads(read(file))["description"]
        if len(set(brand.findall(description.lower()))) >= 2:
            yield f"{file.relative_to(ROOT)}: check the short description for a provider pair (П16)"
    sources = [
        "README.md", "PRODUCT.md", "docs/README.md", "docs/ru/README.md", "docs/ru/usage.md",
        "docs/listing/marketplace.md", "jetbrains/README.md",
        "jetbrains/plugin.xml", "landing/src/App.tsx",
    ]
    sources.extend(file.relative_to(ROOT).as_posix() for file in (ROOT / "docs/listing/jetbrains").glob("*.*"))
    sources.extend(file.relative_to(ROOT).as_posix() for file in MANUAL)
    for name in sources:
        source = read(ROOT / name)
        # Include wrapped sentences and lists below a separate Markdown heading.
        blocks = re.split(r"\n(?:[ \t]*\n)+", source.strip())
        for index, block in enumerate(blocks):
            if rotation.search(block) and block.startswith("#") and index + 1 < len(blocks):
                block += "\n" + blocks[index + 1]
            text = " ".join(block.lower().split())
            if len(set(brand.findall(text))) >= 2 and rotation.search(text):
                yield f"{name}: use available accounts instead of a provider pair (П16)"
                break


def check_execution_record(record, version):
    """Validate the manual record. The reviewer still has to run and observe the scenario."""
    lines = record.splitlines()
    if not lines or lines[0] != f"# Проверка {version}":
        yield f"П17: expected an execution record for {version}"
    if [line for line in lines if line.startswith("**Статус**")] != ["**Статус** Проверено для выпуска"]:
        yield "П17: release blocked until runtime verification is complete"
    for field in ("Среда", "Первоисточник", "Сценарий", "Ожидание", "Результат", "Ограничения"):
        if not any(line.startswith(f"**{field}** ") and line.split(" ", 1)[1].strip() for line in lines):
            yield f"П17: missing {field} in docs/development/verification.md"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", action="store_true", help="require a completed execution record for package.json")
    args = parser.parse_args()
    files = [ROOT / name for name in ENTRY_POINTS]
    files.extend(MANUAL)
    files.extend(sorted((ROOT / "docs/listing/jetbrains").glob("*.md")))
    for group in ("rules", "issues", "product", "backlog"):
        files.extend(sorted((ROOT / "docs" / group).glob("*.md")))
    missing = [file for file in files if not file.is_file()]
    if missing:
        raise SystemExit("Missing documents: " + ", ".join(str(f.relative_to(ROOT)) for f in missing))
    errors = [error for file in files for error in check_links(file)]
    if args.release:
        version = json.loads(read(ROOT / "package.json"))["version"]
        errors.extend(check_execution_record(read(ROOT / "docs/development/verification.md"), version))
    errors.extend(check_rotation_copy())
    if read(ROOT / "CLAUDE.md").strip() != "@AGENTS.md":
        errors.append("CLAUDE.md must import AGENTS.md")
    if "[П15](docs/rules/files.md#актуальность-документации)" not in read(ROOT / "AGENTS.md"):
        errors.append("AGENTS.md: link to the documentation update rule is missing")
    if "**П15.**" not in read(ROOT / "docs/rules/files.md") or "П15" not in read(ROOT / "RULES.md"):
        errors.append("Missing documentation update rule or index entry for П15")
    if "**П16.**" not in read(ROOT / "docs/rules/language.md") or "[П16]" not in read(ROOT / "AGENTS.md"):
        errors.append("Missing account rotation rule or entry point for П16")
    if ("**П17.**" not in read(ROOT / "docs/rules/testing.md")
            or "[П17](docs/rules/testing.md#проверка-фактического-исполнения)" not in read(ROOT / "AGENTS.md")
            or "П17" not in read(ROOT / "RULES.md")
            or "[П17]" not in read(ROOT / "docs/rules/publishing.md")):
        errors.append("Missing execution verification rule or required link to П17")
    if ("**П18.**" not in read(ROOT / "docs/rules/safety.md")
            or "[П18](docs/rules/safety.md#резервная-копия-перед-обновлением)" not in read(ROOT / "AGENTS.md")
            or "П18" not in read(ROOT / "RULES.md")
            or "[П18]" not in read(ROOT / "docs/rules/publishing.md")):
        errors.append("Missing backup rule or required link to П18")
    for group, index, pattern in (
        ("rules", "RULES.md", r"^\*\*П(\d+)\.\*\*"),
        ("issues", "ISSUES.md", r"^## №(\d+)\."),
    ):
        numbers = Counter()
        directory = ROOT / "docs" / group
        contents = read(ROOT / index)
        for file in sorted(directory.glob("*.md")):
            relative = file.relative_to(ROOT).as_posix()
            if f"]({relative})" not in contents:
                errors.append(f"{index}: missing {relative}")
            numbers.update(map(int, re.findall(pattern, read(file), re.MULTILINE)))
        if not numbers:
            errors.append(f"{index}: no entries")
        for number, count in numbers.items():
            if count > 1:
                errors.append(f"{index}: duplicate number {number}")
        if group == "issues" and f"Следующий свободный номер **№{max(numbers, default=0)+1}**" not in contents:
            errors.append("ISSUES.md: update the next issue number")
    if "/CREDS.md" not in read(ROOT / ".gitignore").splitlines():
        errors.append("Missing /CREDS.md in .gitignore")
    if (ROOT / ".git").exists():
        tracked = subprocess.check_output(["git", "ls-files", "--", "CREDS.md"], cwd=ROOT)
        if tracked.strip():
            errors.append("CREDS.md must remain local")
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Checked {len(files)} documents, links, indexes and credential exclusion.")


if __name__ == "__main__":
    main()
