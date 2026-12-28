import type { ApiAccess } from "../../src/modelChat";
import { t } from "../../src/i18n";
import { Icon } from "./icons";

export const textOnly: ApiAccess = { rotation: false, files: false, commands: false };
export const needsAgent = (access: ApiAccess) => access.rotation || access.files || access.commands;

export function accessSummary(access: ApiAccess) {
  return [access.files && t("Project files"), access.commands && t("Run commands")].filter(Boolean).join(", ") || t("Text only");
}

export function ConnectionAccess({ value, onChange, disabled }: {
  value: ApiAccess; onChange(value: ApiAccess): void; disabled?: boolean;
}) {
  const options = [
    ["rotation", "refresh", t("Automatic rotation"), t("When switching, this account may receive the entire conversation.")],
    ["files", "folder", t("Project files"), t("Allow reading and editing project files")],
    ["commands", "terminal", t("Run commands"), t("Require confirmation before each command")],
  ] as const;
  return <div className="connection-permissions">
    <div className="connection-rows">
      {options.map(([key, icon, title, detail]) =>
        <button key={key} type="button" className="connection-row" disabled={disabled}
          role="switch" aria-checked={value[key]} aria-label={title} aria-describedby={"access-" + key}
          onClick={() => onChange({ ...value, [key]: !value[key] })}>
          <Icon name={icon} />
          <span><strong>{title}</strong><small id={"access-" + key}>{detail}</small></span>
          <span className="connection-switch" aria-hidden="true" />
        </button>)}
    </div>
    {value.commands && <p className="connection-note"><Icon name="alert" />{t("Commands can access files. The provider receives command output.")}</p>}
    {value.files && <p className="connection-note"><Icon name="shield" />{t("The provider receives the contents of files it reads.")}</p>}
  </div>;
}
