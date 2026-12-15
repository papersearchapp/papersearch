import { Effect } from "effect";
import { ScanLine } from "lucide-react-native";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "../libs/api";
import { authenticate } from "../libs/session";
import { useWorkspace } from "../libs/workspace";
import { styles } from "../styles";
export default function Login() {
  const { ink, bg, muted, session, notice, noticeText, problem } =
    useWorkspace();
  const [email, mail] = useState(""),
    [password, secret] = useState("");
  const [busy, wait] = useState(false);
  const [signup, register] = useState(false);
  const login = Effect.fn("Mobile.login")(
    function* () {
      wait(true);
      notice("");
      const token = yield* authenticate(email, password, signup);
      if (token) {
        register(false);
        session(token);
      } else {
        notice(t("Please sign in again.", "Bitte melde dich erneut an."));
      }
      secret("");
    },
    Effect.catch((error) => Effect.sync(() => problem(error))),
    Effect.ensuring(Effect.sync(() => wait(false)))
  );

  const signin = t("Sign in", "Anmelden"),
    create = t("Create account", "Konto erstellen");
  const title = {
    color: ink,
    fontSize: 32,
    fontWeight: "700" as const,
    letterSpacing: -1.3,
  };
  const field = [styles.input, { color: ink, borderColor: muted }];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.login}
          keyboardShouldPersistTaps="handled"
        >
          <ScanLine color="#ed592b" size={46} />
          <Text style={title}>papersearch</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={mail}
            placeholder={t("Email address", "E-Mail-Adresse")}
            placeholderTextColor={muted}
            style={field}
            value={email}
          />
          <TextInput
            autoComplete={signup ? "new-password" : "current-password"}
            onChangeText={secret}
            placeholder={t(
              "Password · 12+ characters",
              "Passwort · mind. 12 Zeichen"
            )}
            placeholderTextColor={muted}
            secureTextEntry
            style={field}
            value={password}
          />
          {noticeText ? (
            <Text style={{ color: muted }}>{noticeText}</Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => Effect.runFork(login())}
            style={[styles.submit, { backgroundColor: ink }]}
          >
            <Text style={{ color: bg, fontWeight: "600" }}>
              {signup ? create : signin}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              notice("");
              register(!signup);
            }}
            style={styles.submit}
          >
            <Text style={{ color: ink }}>{signup ? signin : create}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
