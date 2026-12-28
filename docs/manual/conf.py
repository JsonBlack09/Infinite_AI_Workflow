"""Build the reader's guide only. Development notes live outside this tree."""
import json
import os
from pathlib import Path

project = "Infinite AI Workflow"
author = "JsonBlack Oleg Y."
copyright = f"2026, {author}"
directory = Path(__file__).resolve().parent
manifest = json.loads((directory.parents[1] / "package.json").read_text(encoding="utf-8"))
release = manifest["version"]
language = "ru"
extensions = ["myst_parser"]
myst_heading_anchors = 3

html_theme = "sphinx_rtd_theme"
html_title = project
html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "")
html_logo = "../../media/icon.png"
html_favicon = html_logo
html_static_path = ["_static"]
html_css_files = ["manual.css"]
html_js_files = ["manual.js"]
templates_path = ["_templates"]
html_use_index = False
html_copy_source = False
html_show_sourcelink = False
html_theme_options = {"version_selector": False, "language_selector": False}
html_context = {"display_vcs_links": False}

selector = manifest["contributes"]["configuration"]["properties"]["octoaiInfinite.language"]
languages = dict(zip(selector["enum"][1:], selector["enumItemLabels"][1:]))
strings = json.loads((directory / "navigation.json").read_text(encoding="utf-8"))
groups = {
    "Getting started": ["start", "connections", "api", "work"],
    "Accounts and limits": ["rotation", "groups", "sharing", "usage"],
    "Working in chat": ["queue", "questions", "autopilot", "history"],
    "Reference": ["transfer", "troubleshooting", "reference", "catalog"],
}
chapters = ["index", *sum(groups.values(), [])]


def path(code, chapter):
    return chapter if code == "ru" else f"{code}/{chapter}"


def page_context(app, name, template, context, doctree):
    code, _, chapter = name.rpartition("/")
    code = code or "ru"
    if chapter not in chapters:
        chapter = "index"
    home = path(code, "index")
    headings = {key: app.env.titles[path(code, key)].astext() for key in chapters}
    context.update(
        language=code, rtl=code in {"ar", "fa", "he", "ur"},
        root_doc=home, master_doc=home, parents=[], labels=strings[code],
        languages=languages, chapter=chapter, chapter_path=path,
        groups=groups, headings=headings,
    )
    for key, offset in (("prev", -1), ("next", 1)):
        position = chapters.index(chapter) + offset
        context[key] = None
        if 0 <= position < len(chapters):
            target = chapters[position]
            context[key] = dict(link=context["pathto"](path(code, target)), title=headings[target])


def write_search(app, exception):
    """A separate file per language keeps offline search small and local."""
    if exception or app.builder.name != "html":
        return
    for code in languages:
        pages = []
        for chapter in chapters:
            doc = path(code, chapter)
            text = app.env.get_doctree(doc).astext()
            pages.append([chapter + ".html", app.env.titles[doc].astext(), text])
        script = "window.guidePages = " + json.dumps(pages, ensure_ascii=False) + ";\n"
        (Path(app.outdir) / "_static" / f"guide-{code}.js").write_text(script, encoding="utf-8")


def setup(app):
    app.connect("html-page-context", page_context)
    app.connect("build-finished", write_search)
