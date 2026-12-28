"""Build the reader's guide only. Development notes live outside this tree."""
import json
import os
from pathlib import Path

project = "Infinite AI Workflow"
author = "JsonBlack Oleg Y."
copyright = f"2026, {author}"
root = Path(__file__).resolve().parents[2]
release = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
language = "ru"
extensions = ["myst_parser"]
myst_heading_anchors = 3

html_theme = "furo"
html_title = project
html_baseurl = os.environ.get("READTHEDOCS_CANONICAL_URL", "")
html_logo = "../../media/icon.png"
html_favicon = html_logo
html_static_path = ["_static"]
html_css_files = ["manual.css"]
templates_path = ["_templates"]
html_use_index = False
html_copy_source = False
html_show_sourcelink = False
# Keep search usable from file:// without fetching result pages over HTTP.
html_show_search_summary = False
html_theme_options = {
    "light_css_variables": {"color-brand-primary": "#2755ae", "color-brand-content": "#2054b6"},
    "dark_css_variables": {"color-brand-primary": "#a3c6ff", "color-brand-content": "#95caff"},
}
