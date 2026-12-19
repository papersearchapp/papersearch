import { router, Stack, useTheme } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable } from "react-native";
import { Documents } from "../../../components/documents";
import { useMessages } from "../../../libs/locale";

function Control({ settings = false }: { settings?: boolean }) {
  const m = useMessages();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={settings ? m.settings({}) : m.tags({})}
      accessibilityRole="button"
      onPress={() => router.push(settings ? "/settings" : "/tags")}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <SymbolView
        name={
          settings
            ? { ios: "gearshape", android: "settings" }
            : { ios: "list.bullet", android: "format_list_bulleted" }
        }
        size={22}
        tintColor={colors.text}
      />
    </Pressable>
  );
}
export default function LibraryScreen() {
  return (
    <>
      <Stack.Screen
        options={{
          headerLeft: () => <Control />,
          headerRight: () => <Control settings />,
        }}
      />
      <Documents />
    </>
  );
}
