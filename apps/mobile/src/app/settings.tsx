import { Effect, Result } from "effect";
import { router, useFocusEffect } from "expo-router";
import { use, useCallback, useState } from "react";
import { Alert, Linking } from "react-native";
import { Group, Row, SettingsPage, useModes } from "../components/settings";
import { endpoint, probe } from "../libs/api";
import { AppearanceContext } from "../libs/appearance";
import { getMessages, useMessages } from "../libs/locale";
import { loadWorkspaces, selectWorkspace } from "../libs/session";

const repository = "https://github.com/papersearchapp/papersearch";
function open(action: Promise<unknown>) {
  action.catch(() => Alert.alert(getMessages().link_error({})));
}

function Workspaces() {
  const m = useMessages();
  const [profile, setProfile] =
    useState<Effect.Success<typeof loadWorkspaces>>();
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setExpanded(false);
      setProfile(undefined);
      setFailed(false);
      const controller = new AbortController();
      Effect.runPromise(
        Effect.result(loadWorkspaces.pipe(Effect.timeout("8 seconds"))),
        { signal: controller.signal }
      )
        .then((result) => {
          if (Result.isSuccess(result)) {
            setProfile(result.success);
          } else {
            setFailed(true);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setFailed(true);
          }
        });
      return () => controller.abort();
    }, [])
  );
  function choose(space: NonNullable<typeof profile>["spaces"][number]) {
    if (!profile) {
      return;
    }
    if (
      Result.isFailure(Effect.runSync(Effect.result(selectWorkspace(space.id))))
    ) {
      Alert.alert(m.workspace_save_failed({}));
      return;
    }
    setProfile({ ...profile, current: space });
    setExpanded(false);
  }
  let value = profile?.current?.name ?? m.none({});
  if (profile === undefined) {
    value = failed ? m.unavailable({}) : "…";
  }
  if (profile === null) {
    value = m.sign_in({});
  }
  return (
    <Group>
      <Row
        first
        icon={{ ios: "person.2", android: "group" }}
        onPress={() =>
          profile ? setExpanded(!expanded) : router.push("/server")
        }
        title={m.workspace({})}
        value={value}
      />
      {expanded &&
        profile?.spaces.map((space) => (
          <Row
            key={space.id}
            onPress={() => choose(space)}
            selected={space.id === profile.current?.id}
            title={space.name}
          />
        ))}
    </Group>
  );
}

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
  const modes = useModes();
  const appearance = use(AppearanceContext);
  const [refresh, setRefresh] = useState(0);
  if (!appearance) {
    return null;
  }
  return (
    <SettingsPage>
      <Workspaces />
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
          onPress={() => router.push("/server")}
          title={m.server({})}
          value={new URL(endpoint).host}
        />
        <Latency key={refresh} retry={() => setRefresh(refresh + 1)} />
        <Row
          icon={{ ios: "plus", android: "add" }}
          onPress={() => router.push("/server?setup=new")}
          title={m.connect_another_server({})}
        />
      </Group>
      <Group>
        <Row
          external
          first
          icon={{ ios: "bubble.left", android: "feedback" }}
          onPress={() => open(Linking.openURL(`${repository}/issues/new`))}
          title={m.share_feedback({})}
        />
        <Row
          icon={{ ios: "books.vertical", android: "menu_book" }}
          onPress={() => router.push("/libraries")}
          title={m.libraries({})}
        />
        <Row
          external
          icon={{
            ios: "chevron.left.forwardslash.chevron.right",
            android: "code",
          }}
          onPress={() => open(Linking.openURL(repository))}
          title="GitHub"
        />
      </Group>
    </SettingsPage>
  );
}
