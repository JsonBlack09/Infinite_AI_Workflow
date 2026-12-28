import { useState } from "react";
import { t } from "../../src/i18n";
import type { AgentThreadEvent } from "./types";

type Suggestion = { id: string; name: string; description: string; icon: string | null };

export function pluginSuggestions(events: AgentThreadEvent[]) {
  const apps = new Map<string, Suggestion>();
  for (const event of events) {
    if (event.kind !== "tool_result") continue;
    const data = event.data as Record<string, unknown> | null;
    if (data?.ok !== true || !Array.isArray(data.plugin_suggestions)) continue;
    for (const app of data.plugin_suggestions.slice(0, 3)) {
      if (typeof app?.id !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(app.id)
          || typeof app.name !== "string" || !app.name.trim()) continue;
      apps.set(app.id, {
        id: app.id, name: app.name.trim().slice(0, 101),
        description: typeof app.description === "string" ? app.description.slice(0, 301) : "",
        icon: typeof app.icon === "string" && app.icon.length <= 2048 &&
          app.icon.startsWith("https://files.openai.com/content?") ? app.icon : null,
      });
    }
  }
  return [...apps.values()];
}

// Never open a URL supplied by a tool. Only connector IDs have an app page.
export function pluginPage({id, name}: Pick<Suggestion, "id" | "name">) {
  const connector = /^plugin_(asdk_app_[a-f0-9]{32})$/.exec(id)?.[1];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return connector && slug ? `https://chatgpt.com/apps/${slug}/${connector}` : "https://chatgpt.com/apps";
}

export function PluginCard({ app, onOpen }: { app: Suggestion; onOpen: (url: string) => void }) {
  const [broken, setBroken] = useState<string | null>(null);
  const url = pluginPage(app);
  const label = url === "https://chatgpt.com/apps" ? t("Open in browser") : t("Connect");
  return (
    <div className="ai-plugin-card">
      <span className="ai-plugin-icon" aria-hidden="true">
        {app.icon && broken !== app.icon
          ? <img alt="" src={app.icon} referrerPolicy="no-referrer" onError={() => setBroken(app.icon)} />
          : Array.from(app.name)[0]}
      </span>
      <div className="ai-plugin-info">
        <strong dir="auto">{app.name}</strong>
        <span className="ai-muted">ChatGPT · {t("Available")}</span>
        {app.description && <span dir="auto">{app.description}</span>}
      </div>
      <button type="button" className="primary-btn" title={url} aria-label={`${label} · ${app.name}`}
        onClick={() => onOpen(url)}>{label} ↗</button>
    </div>
  );
}
