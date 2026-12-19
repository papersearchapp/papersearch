import { Alert, Linking } from "react-native";
import { Group, Info, Row, SettingsPage } from "../components/settings";
import { useMessages } from "../libs/locale";

export default function Notifications() {
  const m = useMessages();
  return (
    <SettingsPage>
      <Group>
        <Info title={m.notification_permissions({})}>
          {m.notification_help({})}
        </Info>
        <Row
          external
          onPress={() =>
            Linking.openSettings().catch(() =>
              Alert.alert(m.settings_open_failed({}))
            )
          }
          title={m.open_settings({})}
        />
      </Group>
    </SettingsPage>
  );
}
