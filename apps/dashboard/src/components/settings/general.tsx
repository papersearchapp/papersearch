import { SettingsSection, SettingsSelect, SettingsSwitch } from "@pilot/ui";
import { applyTheme, useTheme } from "@/components/preferences";
import { setLocale } from "@/lib/locale";
import { m } from "@/paraglide/messages";
import { getLocale, isLocale, locales } from "@/paraglide/runtime";
import type { SettingsPageProps } from "./navigation";

export default function General({ account }: SettingsPageProps) {
  const theme = useTheme();
  const system = account
    ? []
    : [{ value: "system", label: m["settings.system"]() }];
  const languages = new Intl.DisplayNames([getLocale()], { type: "language" });

  return (
    <>
      <SettingsSection aria-label={m["settings.appearance"]()}>
        <SettingsSelect
          defaultValue={account ? undefined : "system"}
          items={[
            ...system,
            { value: "light", label: m["preferences.themeLight"]() },
            { value: "dark", label: m["preferences.themeDark"]() },
          ]}
          onValueChange={(value) => {
            if (account && (value === "light" || value === "dark")) {
              applyTheme(value);
            }
          }}
          title={m["preferences.themeLabel"]()}
          value={account ? theme : undefined}
        />
        <SettingsSelect
          defaultValue={account ? undefined : "system"}
          items={[
            ...system,
            ...locales.map((value) => ({
              value,
              label: languages.of(value) ?? value,
            })),
          ]}
          onValueChange={(value) => {
            if (account && isLocale(value)) {
              void setLocale(value);
            }
          }}
          title={m["preferences.language"]()}
          value={account ? getLocale() : undefined}
        />
      </SettingsSection>
      {!account && (
        <SettingsSection aria-label={m["settings.chat"]()}>
          <SettingsSwitch
            control={{ defaultChecked: true }}
            description={m["settings.enterHint"]()}
            title={m["settings.enter"]()}
          />
          <SettingsSwitch
            description={m["settings.timeHint"]()}
            title={m["settings.time"]()}
          />
        </SettingsSection>
      )}
      {!account && (
        <p className="text-sub text-[12px]">{m["settings.preview"]()}</p>
      )}
    </>
  );
}
