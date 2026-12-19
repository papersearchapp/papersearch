import { dependencies } from "../../package.json";
import { Group, Row, SettingsPage } from "../components/settings";

export default function Libraries() {
  return (
    <SettingsPage>
      <Group>
        {Object.entries(dependencies).map(([name, version], index) => (
          <Row first={index === 0} key={name} title={name} value={version} />
        ))}
      </Group>
    </SettingsPage>
  );
}
