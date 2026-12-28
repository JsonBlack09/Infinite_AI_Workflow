document.addEventListener("DOMContentLoaded", () => {
  // The theme centers the active item. Keep search in view when both fit.
  window.addEventListener("load", () => requestAnimationFrame(() => {
    const panel = document.querySelector(".wy-side-scroll");
    const active = panel.querySelector("[aria-current=page]");
    if (active && active.getBoundingClientRect().bottom + panel.scrollTop < innerHeight) panel.scrollTop = 0;
  }));
  const menu = document.querySelector(".guide-language");
  const field = menu.querySelector("input");
  const choices = [...menu.querySelectorAll("a[hreflang]")];
  const normalize = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  const keywords = choices.map(link => normalize(link.textContent + " " + link.hreflang + " " + names.of(link.hreflang)));
  function filter() {
    const query = normalize(field.value);
    choices.forEach((link, index) => link.hidden = !keywords[index].includes(query));
    menu.querySelector("p").hidden = choices.some(link => !link.hidden);
  }
  menu.addEventListener("toggle", () => {
    if (!menu.open) {
      field.value = "";
      filter();
      return;
    }
    filter();
    menu.querySelector("nav").scrollTop = 0;
    field.focus({ preventScroll: true });
  });
  field.addEventListener("input", filter);
  document.addEventListener("pointerdown", event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener("focusout", event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });
  menu.addEventListener("keydown", event => {
    if (!menu.open) return;
    const visible = choices.filter(link => !link.hidden);
    if (event.key === "Escape") {
      event.preventDefault();
      menu.open = false;
      menu.querySelector("summary").focus();
    } else if (event.key === "Enter" && event.target === field && visible.length) {
      event.preventDefault();
      (visible.find(link => link.hreflang === normalize(field.value)) || visible[0]).click();
    } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      const position = visible.indexOf(event.target);
      const next = position + (event.key === "ArrowDown" ? 1 : -1);
      (visible[next] || field).focus();
    }
  });

  const form = document.querySelector(".guide-search");
  const search = form.querySelector("input");
  const results = document.querySelector("#guide-results");
  const tree = document.querySelector("#guide-menu");
  const pages = window.guidePages.map(([file, title, text]) => [file, title, normalize(text)]);
  function showResults() {
    const query = normalize(search.value);
    const words = query.split(/\s+/);
    results.hidden = !query;
    tree.hidden = !!query;
    results.replaceChildren();
    if (!query) return;
    const matches = pages.filter(([, , text]) => words.every(word => text.includes(word)));
    matches.sort((a, b) => Number(normalize(b[1]).includes(query)) - Number(normalize(a[1]).includes(query)));
    for (const [file, title, text] of matches) {
      const link = document.createElement("a");
      link.href = file;
      link.dir = "auto";
      link.textContent = title;
      const excerpt = document.createElement("small");
      const start = Math.max(0, text.indexOf(words[0]) - 30);
      excerpt.textContent = text.slice(start, start + 105).replace(/\s+/g, " ");
      link.append(excerpt);
      results.append(link);
    }
    if (!matches.length) results.textContent = results.dataset.empty;
  }
  search.addEventListener("input", showResults);
  form.addEventListener("submit", event => {
    event.preventDefault();
    showResults();
    results.querySelector("a")?.click();
  });
  search.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      search.value = "";
      showResults();
    }
  });
});
