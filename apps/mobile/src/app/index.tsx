import { Effect } from "effect";
import { router, useFocusEffect } from "expo-router";
import { use, useCallback, useState } from "react";

import { Group, Row, SettingsPage, useModes } from "../components/settings";
import { endpoint, probe } from "../libs/api";
import { AppearanceContext } from "../libs/appearance";
import { useMessages } from "../libs/locale";
import { SignOutContext } from "../libs/session";

function Latency({ retry }: { retry: () => void }) {
  const m = useMessages();
  const [latency, setLatency] = useState("…");

  useFocusEffect(
    useCallback(() => {
      const active = new AbortController();

      setLatency("…");
      Effect.runPromise(probe(endpoint), { signal: active.signal })
        .then(({ latency: ms }) => setLatency(`${ms} ms`))
        .catch(() => {
          if (!active.signal.aborted) {
            setLatency(m.offline({}));
          }
        });
      return () => active.abort();
    }, [m.offline])
  );
  return (
    <Row
      icon={{ ios: "waveform.path.ecg", android: "speed" }}
      onPress={retry}
      title={m.latency({})}
      value={latency}
    />
  );
}
export default function Settings() {
  const m = useMessages();
  const signOut = use(SignOutContext);
  const modes = useModes();
  const appearance = use(AppearanceContext);
  const [refresh, setRefresh] = useState(0);
  if (!appearance) {
    return null;
  }
  return (
    <SettingsPage>
      <Group>
        <Row
          first
          icon={{ ios: "circle.lefthalf.filled", android: "contrast" }}
          onPress={() => router.push("/appearance")}
          title={m.appearance({})}
          value={modes[appearance.preference]}
        />
        <Row
          icon={{ ios: "bell", android: "notifications" }}
          onPress={() => router.push("/notifications")}
          title={m.notifications({})}
        />
        <Row
          icon={{ ios: "lock", android: "lock" }}
          onPress={() => router.push("/privacy")}
          title={m.privacy({})}
        />
      </Group>
      <Group>
        <Row
          first
          icon={{ ios: "server.rack", android: "dns" }}
          title={m.server({})}
          value={new URL(endpoint).host}
        />
        <Latency key={refresh} retry={() => setRefresh(refresh + 1)} />
      </Group>
      <Group>
        <Row
          first
          icon={{ ios: "books.vertical", android: "menu_book" }}
          onPress={() => router.push("/libraries")}
          title={m.libraries({})}
        />
        <Row
          icon={{
            ios: "rectangle.portrait.and.arrow.right",
            android: "logout",
          }}
          onPress={signOut}
          title={m.sign_out({})}
        />
      </Group>
    </SettingsPage>
  );
}
