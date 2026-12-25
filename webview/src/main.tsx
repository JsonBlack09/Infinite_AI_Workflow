import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { applyLanguage } from "./language";
import { useJetBrainsHost } from "../../src/i18n";
import { ComposerDrafts } from "./composerDrafts";
import { ErrorBoundary, reportUncaughtErrors } from "./errorBoundary";
import { answerHealthChecks } from "./health";
import "./styles.css";
import "./tailwind.css";
import "./settings.css";
import "./desktop.css";
import "./ai.css";
import "./controls.css";
import "./tabs.css";
import "./autopilot.css";
import "./modelChats.css";
import "./connections.css";

// Keep unsent work across retries from the error screen within this webview.
const drafts = new ComposerDrafts();
if (document.documentElement.dataset.host === "jetbrains") useJetBrainsHost();
const locale = document.getElementById("octoai-locale")?.textContent;
if (locale) applyLanguage(JSON.parse(locale));
reportUncaughtErrors();
answerHealthChecks(drafts);
createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App drafts={drafts} />
    </ErrorBoundary>
  </React.StrictMode>
);
