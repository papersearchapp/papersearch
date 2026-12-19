import { use } from "react";
import { Group, Row, SettingsPage, useModes } from "../components/settings";
import { AppearanceContext } from "../libs/appearance";

export default function Appearance() {
  const modes = useModes();
  const appearance = use(AppearanceContext);
  if (!appearance) {
    return null;
  }
  return (
    <SettingsPage>
      <Group>
        {(["auto", "light", "dark"] as const).map((mode) => (
          <Row
            first={mode === "auto"}
            key={mode}
            onPress={() => appearance.select(mode)}
            selected={mode === appearance.preference}
            title={modes[mode]}
          />
        ))}
      </Group>
    </SettingsPage>
  );
}
