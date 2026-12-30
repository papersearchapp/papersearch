import { Effect, Result } from "effect";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useLayoutEffect, useState } from "react";
import {
  Alert,
  Appearance,
  Platform,
  StatusBar,
  useColorScheme,
} from "react-native";
import Allo400 from "../../assets/fonts/Allo400.ttf";
import Allo500 from "../../assets/fonts/Allo500.ttf";
import Allo600 from "../../assets/fonts/Allo600.ttf";
import Allo700 from "../../assets/fonts/Allo700.ttf";
import Allo800 from "../../assets/fonts/Allo800.ttf";
import { Onboarding } from "../components/onboarding";
import type { AppearancePreference } from "../libs/appearance";
import {
  AppearanceContext,
  readPreference,
  savePreference,
} from "../libs/appearance";
import { useMessages } from "../libs/locale";
import { endSession, restoreSession, SignOutContext } from "../libs/session";

export default function RootLayout() {
  const m = useMessages();
  const [preference, setPreference] = useState(() =>
    Effect.runSync(readPreference)
  );
  const [loaded, error] = useFonts({
    Allo400,
    Allo500,
    Allo600,
    Allo700,
    Allo800,
  });
  const [ready, setReady] = useState(false);

  const scheme = useColorScheme();
  const dark = (preference === "auto" ? scheme : preference) === "dark";

  useLayoutEffect(() => {
    Appearance.setColorScheme(preference);
  }, [preference]);

  async function signOut() {
    const result = await Effect.runPromise(
      Effect.result(
        Effect.gen(function* () {
          const token = yield* restoreSession;

          yield* endSession(token ?? undefined);
        })
      )
    );

    if (Result.isFailure(result)) {
      Alert.alert(
        result.failure._tag === "SessionCleanupFailed"
          ? result.failure.message
          : m.session_cleanup_failed({})
      );
    }

    setReady(false);
  }

  function select(next: AppearancePreference) {
    setPreference(next);
    const saved = Effect.runSync(Effect.result(savePreference(next)));
    if (Result.isFailure(saved)) {
      Alert.alert(m.appearance_save_failed({}));
    }
  }

  if (!(loaded || error)) {
    return null;
  }
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = loaded
    ? {
        ...base,
        fonts: {
          regular: { fontFamily: "Allo400", fontWeight: "normal" },
          medium: { fontFamily: "Allo600", fontWeight: "normal" },
          bold: { fontFamily: "Allo700", fontWeight: "normal" },
          heavy: { fontFamily: "Allo800", fontWeight: "normal" },
        } as const,
      }
    : base;
  const ios = Platform.OS === "ios";
  return (
    <AppearanceContext value={{ preference, select }}>
      <ThemeProvider value={theme}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        {ready ? (
          <SignOutContext value={signOut}>
            <Stack
              screenOptions={{
                headerTransparent: ios,
                headerTitleAlign: "center",
                headerTintColor: theme.colors.text,
                headerShadowVisible: false,
                headerStyle: {
                  backgroundColor: ios
                    ? "transparent"
                    : theme.colors.background,
                },
                scrollEdgeEffects: { top: "soft" },
                headerBlurEffect:
                  ios && Number.parseInt(String(Platform.Version), 10) < 26
                    ? "systemChromeMaterial"
                    : undefined,
                headerBackButtonDisplayMode: "minimal",
              }}
            >
              <Stack.Screen
                name="index"
                options={{
                  title: m.settings({}),
                }}
              />

              <Stack.Screen name="privacy" options={{ title: m.privacy({}) }} />
              <Stack.Screen
                name="notifications"
                options={{ title: m.notifications({}) }}
              />
              <Stack.Screen
                name="appearance"
                options={{ title: m.appearance({}) }}
              />
              <Stack.Screen
                name="libraries"
                options={{ title: m.libraries({}) }}
              />
            </Stack>
          </SignOutContext>
        ) : (
          <Onboarding onFinish={() => setReady(true)} />
        )}
      </ThemeProvider>
    </AppearanceContext>
  );
}
