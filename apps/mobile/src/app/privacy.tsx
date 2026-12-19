import { Group, Info, SettingsPage } from "../components/settings";
import { endpoint } from "../libs/api";
import { useMessages } from "../libs/locale";

export default function Privacy() {
  const m = useMessages();
  return (
    <SettingsPage>
      <Group>
        <Info title={m.processing({})}>
          {m.processing_info({})}
          {"\n\n"}
          {new URL(endpoint).host}
        </Info>
      </Group>
      <Group>
        <Info title={m.workspace_access({})}>{m.workspace_info({})}</Info>
      </Group>
      <Group>
        <Info title={m.on_device({})}>{m.device_info({})}</Info>
      </Group>
      <Group>
        <Info title={m.public_feedback({})}>{m.feedback_info({})}</Info>
      </Group>
    </SettingsPage>
  );
}
