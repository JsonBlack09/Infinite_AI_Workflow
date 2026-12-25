import { t } from "../../src/i18n";
import type { ComponentProps } from "react";
import { contributes, displayName, sponsor } from "../../package.json";
import en from "../../package.nls.json";
import { useLanguage } from "./language";
import { paletteCommands } from "../../src/palette";
import { post } from "./bridge";
import { ActionMenu, MenuItem, MenuLabel, MenuSeparator } from "./controls";
import { Icon } from "./icons";

const icons: Record<string, ComponentProps<typeof Icon>["name"]> = {
  "octoaiInfinite.openWorkbench": "window",
  "octoaiInfinite.newSession": "plus",
  "octoaiInfinite.refresh": "refresh",
  "octoaiInfinite.connectLocalRepo": "folder",
  "octoaiInfinite.openSettings": "settings",
  "octoaiInfinite.openAccounts": "accounts",
  "octoaiInfinite.exportAccountSettings": "download",
  "octoaiInfinite.importAccountSettings": "upload",
};
const commands = paletteCommands(contributes);
const accountCommands = commands.filter(item => item.command.includes("Account"));
const generalCommands = commands.filter(item => !accountCommands.includes(item));

export function ExtensionMenu({ trusted }: { trusted: boolean }) {
  useLanguage();
  const names: Record<string, string> = en;
  const label = t("{0} commands", displayName);
  const renderItem = ({ command, title, enablement }: typeof commands[number]) =>
    <MenuItem key={command} disabled={!trusted && enablement === "isWorkspaceTrusted"}
      onSelect={() => post({ type: "paletteCommand", command })}>
      <Icon name={icons[command] ?? "sliders"} />{t(names[title.slice(1, -1)] ?? title)}
    </MenuItem>;

  return <ActionMenu label={label} side="top" align="start" className="extension-menu"
    trigger={<button type="button" className="extension-menu-trigger" title={label} aria-label={label}>
      <Icon name="menu" />
    </button>}>
    <MenuLabel>{displayName}</MenuLabel>
    {generalCommands.map(renderItem)}
    <MenuSeparator />
    {accountCommands.map(renderItem)}
    <MenuLabel>{trusted ? t("Sign-ins stay on this device.") : t("Trust the workspace to transfer settings.")}</MenuLabel>
    <MenuSeparator />
    <MenuItem className="support-author" title={sponsor.url}
      onSelect={() => post({ type: "openExternal", url: sponsor.url })}>
      {t("Support the author")}
    </MenuItem>
  </ActionMenu>;
}
