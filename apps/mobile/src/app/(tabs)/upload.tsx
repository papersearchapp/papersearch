import { router } from "expo-router";
import { Button, View } from "react-native";
import { useMessages } from "../../libs/locale";

export default function UploadScreen() {
  const m = useMessages();
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Button onPress={() => router.push("/settings")} title={m.settings({})} />
    </View>
  );
}
