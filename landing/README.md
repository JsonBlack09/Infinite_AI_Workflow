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

The production artifact is `landing/dist`. The [project site](https://jsonblack09.github.io/Infinite_AI_Workflow/)
is served from the root of the separate `gh-pages` branch. Vite uses relative
paths so the app also works under the project prefix.

`npm run smoke:visual` builds the site, starts a local preview server and checks
six layouts, including a 320 px viewport and reduced motion. It verifies both
rotation screenshots and their full-size links, checks for console errors,
overflow and undersized buttons, and saves captures in `landing/artifacts/visual-smoke/`.
It compares the header image and favicon with the extension icon byte for byte.
It also checks the demo poster, controls, MP4 response, direct link,
asset paths and the two strategies in the [interactive example](https://jsonblack09.github.io/Infinite_AI_Workflow/#extension).
The example shows three fictional accounts. When the first reaches its limit,
**In order** selects the second and **Balance limits** selects the third.
Keep the explanation independent of provider names.
The [chat statistics example](https://jsonblack09.github.io/Infinite_AI_Workflow/#statistics)
uses the three fictional chats from the [sidebar test](../scripts/check-chat-statistics.mjs).
The smoke test checks each chat by name, the combined input and output counts,
the direct link, the Connections menu path and the Tribute link.
Set `CHROME_PATH` to use an installed Chrome executable with Playwright.

## Links

The links to the repository, installation guide, latest release, build instructions
and license use `PROJECT_URL` in `src/content.ts`. The support button uses
`DONATION_URL` from the same file.

## Assets

The header and browser tab share [the extension icon](../media/icon.png).
The Tribute button uses [the chat menu octopus](../webview/src/support-octopus.webp).
Vite emits one hashed PNG for both. In development the favicon uses Vite's
file URL because the shared image lives outside the site root.

Vite bundles the two VS Code screenshots from `../media/marketplace-chat-tree.png`
and `../media/marketplace-account-quota.png` with the site's local tool logos.
Build from the repository so the screenshots are available. Deploy `landing/dist`
on its own. The [55-second demo](public/rotation.mp4) and [poster](public/rotation.jpg)
use the JetBrains view of the CSV export fixture in [preview.ts](../webview/preview.ts).
The silent H.264 video shows the agent menu, a simulated switch, test results,
the session tree and a quota estimate. Its simulated time and forecast differ
from the still screenshots. It contains no production conversations.

## Publishing

Run `npm run smoke:visual` from this directory. In a separate checkout of
`gh-pages`, copy only the contents of the resulting `dist` directory and
keep `.nojekyll`. Review the diff for obsolete hashed assets and unintended
files before committing. Push only that branch. Check the Pages deployment in
GitHub Actions, then open the deployed page on desktop and mobile, check image
requests and seek through the video. A push to `main` alone does not deploy this site.
