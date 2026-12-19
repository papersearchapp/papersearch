import { Effect, Result } from "effect";
import { router, useLocalSearchParams, useTheme } from "expo-router";
import { useState } from "react";
import { Alert, Button, Text, TextInput, View } from "react-native";
import { SettingsPage } from "../components/settings";
import { InsecureEndpoint } from "../error";
import { connect, endpoint } from "../libs/api";
import { useMessages } from "../libs/locale";
import { authenticate } from "../libs/session";

export default function Server() {
  const m = useMessages();
  const { colors } = useTheme();
  const { setup } = useLocalSearchParams();
  const [address, setAddress] = useState(setup === "new" ? "" : endpoint);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const changing = address.trim() !== endpoint;
  const field = {
    backgroundColor: colors.card,
    color: colors.text,
    padding: 16,
    borderRadius: 14,
    fontFamily: "Allo400",
    fontSize: 17,
  };
  async function submit() {
    setBusy(true);
    const result = await Effect.runPromise(
      Effect.result(
        changing
          ? connect(address)
          : authenticate(email, password, false).pipe(
              Effect.asVoid,
              Effect.timeout("12 seconds")
            )
      )
    );
    setBusy(false);
    if (Result.isSuccess(result)) {
      router.back();
      return;
    }
    if (result.failure instanceof InsecureEndpoint) {
      Alert.alert(m.invalid_address({}));
      return;
    }
    Alert.alert(changing ? m.server_unavailable({}) : m.credentials_error({}));
  }
  return (
    <SettingsPage>
      <View style={{ gap: 14 }}>
        <Text style={{ fontFamily: "Allo400", color: colors.text }}>
          {m.server_address({})}
        </Text>
        <TextInput
          accessibilityLabel={m.server_address({})}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          keyboardType="url"
          onChangeText={(value) => {
            setAddress(value);
            setPassword("");
          }}
          placeholder="https://papersearch.example.org"
          style={field}
          value={address}
        />
        {changing ? (
          <Text style={{ fontFamily: "Allo400", color: colors.text }}>
            {m.switch_info({})}
          </Text>
        ) : (
          <>
            <TextInput
              accessibilityLabel={m.email({})}
              autoCapitalize="none"
              autoComplete="email"
              editable={!busy}
              keyboardType="email-address"
              onChangeText={setEmail}
              placeholder={m.email({})}
              style={field}
              value={email}
            />
            <TextInput
              accessibilityLabel={m.password({})}
              autoComplete="current-password"
              editable={!busy}
              onChangeText={setPassword}
              placeholder={m.password({})}
              secureTextEntry
              style={field}
              value={password}
            />
          </>
        )}
        <Button
          disabled={busy || !(changing || (email.trim() && password))}
          onPress={submit}
          title={changing ? m.check_switch({}) : m.sign_in({})}
        />
      </View>
    </SettingsPage>
  );
}
