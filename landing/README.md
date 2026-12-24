# Infinite AI Workflow Landing Page

Standalone Vite React landing site for Infinite AI Workflow. It lives in `landing/` so the
marketing site can be deployed independently of the extension and Rust workspace.

## Commands

```bash
npm install
npm run dev
npm run build
npm run preview
npm run smoke:visual
```

The production artifact is `landing/dist`.

`npm run smoke:visual` builds the site, starts a local preview server and checks
six layouts, including a 320 px viewport and reduced motion. It verifies both
rotation screenshots and their full-size links, checks for console errors,
overflow and undersized buttons, and saves captures in `landing/artifacts/visual-smoke/`.
Set `CHROME_PATH` to use an installed Chrome executable with Playwright.

## Links

The links to the repository, installation guide, build instructions and license
use `PROJECT_URL` in `src/content.ts`.

## Assets

Vite bundles the two VS Code screenshots from `../media/marketplace-chat-tree.png`
and `../media/marketplace-account-quota.png` with the site's local tool logos.
Build from the repository so the screenshots are available. Deploy `landing/dist`
on its own.
