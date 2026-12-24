import { russian } from "./russian";

import type { Language } from "./languages";
export type { Language } from "./languages";

export type Messages = Readonly<Record<string, string>>;
export type Locale = { language: Language; auto: boolean; messages?: Messages };
let translations: Messages | undefined;
let automatic = false;
export const followsEditor = () => automatic;
export const currentLocale = (): Locale => ({ language, auto: automatic, messages: translations });
let language: Language = "en";
export let isJetBrains = false;
export function useJetBrainsHost() { isJetBrains = true; }
const listeners = new Set<() => void>();
export const getLanguage = () => language;
export function subscribeLanguage(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setLanguage(next: Language, messages?: Messages, auto = false) {
  if (next === language && auto === automatic && messages === translations) return;
  translations = messages;
  automatic = auto;
  language = next;
  for (const listener of listeners) listener();
}

/** Translate interface copy only. Interpolated names and content stay verbatim. */
export function t(source: string, ...args: (string | number | undefined | null)[]): string {
  const catalog = language === "ru" ? russian : translations;
  const copy = catalog && Object.hasOwn(catalog, source) ? catalog[source] : source;
  const localized = isJetBrains
    ? copy.replaceAll("VS Code", "JetBrains IDE").replaceAll("SecretStorage", "Password Safe")
    : copy;
  return args.length ? localized.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? "")) : localized;
}
