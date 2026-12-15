import { Stack } from "expo-router";
import { ActivityIndicator } from "react-native";
import { SessionContext, useSession } from "../libs/workspace";
export default function RootLayout() {
  const state = useSession();
  if (state.token === undefined) {
    return <ActivityIndicator />;
  }
  return (
    <SessionContext.Provider value={state}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!state.token}>
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!state.token}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </SessionContext.Provider>
  );
}
