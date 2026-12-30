import { Group, Info, SettingsPage } from "../components/settings";
import { endpoint } from "../libs/api";
import { useMessages } from "../libs/locale";

export default function Privacy() {
  const m = useMessages();
  return (
    <SettingsPage>
      <Group>
        <Info title={m.server({})}>{new URL(endpoint).host}</Info>
      </Group>
      <Group>
        <Info title={m.on_device({})}>{m.device_info({})}</Info>
      </Group>
    </SettingsPage>
  );
}
