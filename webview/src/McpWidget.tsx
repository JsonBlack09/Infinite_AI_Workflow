import { useEffect, useRef, useState } from "react";
import { t } from "../../src/i18n";

type Resource = {html: string; server: string; arguments: unknown; result: unknown};

// Keep the resource inert until it is in a sandbox with an opaque origin.
// The parent CSP permits only tagged inline scripts. The child's additional
// policy blocks all external scripts, requests, navigation targets and forms.
function widgetDocument(html: string) {
  const nonce = document.getElementById("octoai-locale")?.nonce;
  if (!nonce) return "";
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("base,meta,link,iframe,object,embed,script[src]").forEach(el => el.remove());
  template.content.querySelectorAll("script,style").forEach(el => el.setAttribute("nonce",nonce));
  return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" ' +
    'content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; base-uri \'none\'; form-action \'none\'">' +
    '<meta name="referrer" content="no-referrer">' + template.innerHTML;
}

function AppFrame({resource}: {resource: Resource}) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let initialized = false;
    let sent = false;
    function receive(event: MessageEvent) {
      if (!element?.contentWindow || event.source !== element.contentWindow || event.origin !== "null") return;
      const msg = event.data;
      if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string") return;
      const send = (payload: object) => element.contentWindow?.postMessage({jsonrpc:"2.0", ...payload}, "*");
      const id = msg.id;
      if (msg.method === "ui/initialize" && id != null && !initialized) {
        initialized = true;
        send({id, result:{protocolVersion:"2026-01-26", hostInfo:{name:"Infinite AI Workflow",version:"1"},
          hostCapabilities:{}, hostContext:{displayMode:"inline", availableDisplayModes:["inline"],
            theme:document.documentElement.classList.contains("light") || document.body.classList.contains("vscode-light") ? "light" : "dark"}}});
      } else if (msg.method === "ui/notifications/initialized" && initialized && !sent) {
        sent = true;
        send({method:"ui/notifications/tool-input",params:{arguments:resource.arguments}});
        send({method:"ui/notifications/tool-result",params:resource.result});
      } else if (msg.method === "ui/notifications/size-changed" && Number.isFinite(msg.params?.height)) {
        element.height = String(Math.min(600, Math.max(80, Math.ceil(msg.params.height))));
      } else if (id != null) {
        send({id,error:{code:-32601,message:"Method not supported"}});
      }
    }
    window.addEventListener("message",receive);
    element.srcdoc = widgetDocument(resource.html);
    return () => window.removeEventListener("message",receive);
  }, [resource]);
  return <iframe ref={frame} sandbox="allow-scripts" referrerPolicy="no-referrer" height="240" title={resource.server} />;
}

export function McpWidget({data}: {data: unknown}) {
  const [open, setOpen] = useState(false);
  const resource = data as Resource | null;
  if (typeof resource?.html !== "string" || typeof resource.server !== "string") return null;
  return <section className="mcp-widget">
    <button className="secondary-btn" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? t("Close") : t("Open")} · MCP · <bdi>{resource.server}</bdi>
    </button>
    {open && <AppFrame resource={resource} />}
  </section>;
}
