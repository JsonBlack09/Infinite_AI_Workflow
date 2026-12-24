import { useSyncExternalStore } from "react";
import { followsEditor, getLanguage, setLanguage, subscribeLanguage, t, type Locale } from "../../src/i18n";
import { direction, isLanguage, languageNames, type Language } from "../../src/languages";
import { post } from "./bridge";
import { ActionMenu, MenuItem, MenuSeparator } from "./controls";
import { Icon } from "./icons";

export function useLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

export function applyLanguage({ language, messages, auto }: Locale) {
  if (!isLanguage(language)) return;
  document.documentElement.lang = language;
  document.documentElement.dir = direction(language);
  setLanguage(language, messages, auto);
}

const languages = Object.keys(languageNames) as Language[];

export function LanguageSwitch() {
  const language = useLanguage();
  const auto = useSyncExternalStore(subscribeLanguage, followsEditor, followsEditor);
  const label = t("Interface language");
  const name = languageNames[language];
  const selected = auto ? "auto" : language;
  // Use the short Tagalog code for Filipino. Both Chinese scripts have the code ZH.
  const code = language === "fil" ? "TL" : language.slice(0, 2).toUpperCase();
  const item = (value: Language | "auto", text: string) =>
    <MenuItem key={value} role="menuitemradio" aria-checked={selected === value} textValue={text}
      onSelect={() => { if (value !== selected) post({ type: "setLanguage", language: value }); }}>
      <bdi lang={value === "auto" ? language : value}>{text}</bdi>
      {selected === value && <Icon name="check" />}
    </MenuItem>;
  return <div className="language-switch">
    <ActionMenu label={label} side="top" fixedSide className="language-menu"
      trigger={<button type="button" dir="ltr" aria-label={label} aria-description={name} title={`${label} · ${name}`}>
        <Icon name="globe" /><span>{code}</span>
      </button>}>
      {item("auto", t("Follow VS Code"))}
      <MenuSeparator />
      {languages.map(key => item(key, languageNames[key]))}
    </ActionMenu>
  </div>;
}
