import { Stack, useTheme } from "expo-router";
import { Platform } from "react-native";
import { LibraryContext, useLibraryState } from "../../../libs/library";
import { useMessages } from "../../../libs/locale";

export default function LibraryLayout() {
  const m = useMessages();
  const state = useLibraryState();
  const { colors } = useTheme();
  return (
    <LibraryContext value={state}>
      <Stack
        screenOptions={{
          headerTitleAlign: "center",
          scrollEdgeEffects: { top: "soft" },
          headerStyle: {
            backgroundColor:
              Platform.OS === "ios" ? "transparent" : colors.background,
          },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerTransparent: Platform.OS === "ios",
          headerBlurEffect:
            Platform.OS === "ios" &&
            Number.parseInt(String(Platform.Version), 10) < 26
              ? "systemChromeMaterial"
              : undefined,
        }}
      >
        <Stack.Screen name="index" options={{ title: m.documents({}) }} />
        <Stack.Screen name="tags" options={{ title: m.tags({}) }} />
        <Stack.Screen name="tag" options={{ title: m.documents({}) }} />
      </Stack>
    </LibraryContext>
  );
}
