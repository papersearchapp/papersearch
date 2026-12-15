import { Tabs } from "expo-router";
import { Files, ScanLine } from "lucide-react-native";
import { t } from "../../libs/api";
import { useWorkspace } from "../../libs/workspace";
export default function TabsLayout() {
  const { bg, muted, dark } = useWorkspace();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: bg },
        tabBarInactiveTintColor: muted,
        tabBarActiveTintColor: dark ? "#ff805a" : "#b7370f",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("Documents", "Dokumente"),
          tabBarIcon: ({ color }) => <Files color={color} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: t("Scan", "Scannen"),
          tabBarIcon: ({ color }) => <ScanLine color={color} />,
        }}
      />
    </Tabs>
  );
}
