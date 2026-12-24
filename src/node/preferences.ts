import * as vscode from "vscode";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveLanguage, type Language } from "../languages";
import { currentLocale, setLanguage, type Messages } from "../i18n";

export const namespace = "octoaiInfinite";

export function configuredLanguage(): Language {
  const value = vscode.workspace.getConfiguration(namespace).get<string>("language");
  return resolveLanguage(value, vscode.env.language);
}

// Only the selected catalog is read and shared with open webviews.
export function loadLanguage(root: string, language: Language) {
  const preference = vscode.workspace.getConfiguration(namespace).get<string>("language");
  const current = currentLocale();
  let messages: Messages | undefined;
  if (language !== "en" && language !== "ru") {
    messages = current.language === language ? current.messages : undefined;
    if (!messages) {
      try {
        messages = JSON.parse(readFileSync(join(root, "locales", language + ".json"), "utf8"));
      } catch (error) {
        console.warn("Infinite AI Workflow could not load translations", language, error);
      }
    }
  }
  setLanguage(language, messages, preference === "auto");
}

// New keys take precedence within each scope. Never write into legacy settings
// or copy a workspace executable path into the user's global preferences.
export function preferences() {
  const current = vscode.workspace.getConfiguration(namespace);
  const old = vscode.workspace.getConfiguration("multiagent");
  function inspect<T>(key: string) {
    const next = current.inspect?.<T>(key);
    const previous = old.inspect?.<T>(key);
    const shared = key === "autoResumeOnLimitReset" ? "resumeWithEarliestAgent"
      : /^(claude|codex)\.model$/.test(key) ? "defaultModel"
      : /^(claude|codex)\.reasoning$/.test(key) ? "defaultReasoning" : undefined;
    const fallback = shared ? old.inspect?.<T>(shared) : undefined;
    if (!next && !previous && !fallback) return undefined;
    function legacy(value?: T, sharedValue?: T) {
      return (typeof value === "string" && !value.trim() ? undefined : value) ?? sharedValue;
    }
    const machineOnly = key === "daemonPath";
    return {
      defaultValue: next?.defaultValue,
      globalValue: next?.globalValue ?? legacy(previous?.globalValue, fallback?.globalValue),
      workspaceValue: machineOnly ? undefined : next?.workspaceValue ?? legacy(previous?.workspaceValue, fallback?.workspaceValue),
      workspaceFolderValue: machineOnly ? undefined : next?.workspaceFolderValue ?? legacy(previous?.workspaceFolderValue, fallback?.workspaceFolderValue),
    };
  }
  return {
    inspect,
    get<T>(key: string, defaultValue: T): T {
      const field = inspect<T>(key);
      return field?.workspaceFolderValue ?? field?.workspaceValue ?? field?.globalValue ?? current.get<T>(key, defaultValue);
    },
    update: (key: string, value: unknown, target: vscode.ConfigurationTarget) => current.update(key, value, target),
  };
}
