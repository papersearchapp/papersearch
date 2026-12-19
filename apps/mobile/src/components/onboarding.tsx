import { Effect, Result } from "effect";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useTheme } from "expo-router";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  useAnimatedValue,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import mascot from "../../assets/mascot.svg";
import darkBackground from "../../assets/onboarding-dark.webp";
import lightBackground from "../../assets/onboarding-light.webp";
import { AuthenticationFailed, InsecureEndpoint } from "../error";
import { connect, defaultEndpoint, endpoint, probe } from "../libs/api";
import { useMessages } from "../libs/locale";
import { authenticate } from "../libs/session";

import { BackButton, GlassButton, Input } from "./onboarding-controls";

type Screen =
  "welcome" | "choice" | "login" | "server" | "customLogin" | "payments";

async function feedback(complete = false) {
  try {
    if (Platform.OS === "android") {
      await Haptics.performAndroidHapticsAsync(
        complete
          ? Haptics.AndroidHaptics.Confirm
          : Haptics.AndroidHaptics.Clock_Tick
      );
    } else if (complete) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      await Haptics.selectionAsync();
    }
  } catch {
    // Navigation must still work on devices without haptic support.
  }
}

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const m = useMessages();
  const signIn = m.sign_in({});
  const ownServer = m.own_server({});
  const { dark } = useTheme();
  const [screen, setScreen] = useState<Screen>("welcome");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const login = screen === "login" || screen === "customLogin";
  const welcome = screen === "welcome";
  const color = dark ? "#f6f9ff" : "#0b2141";
  const ink = dark ? "#ffffff" : "#000000";
  const previous: Record<Screen, Screen> = {
    welcome: "welcome",
    choice: "welcome",
    login: "choice",
    server: "choice",
    customLogin: "server",
    payments: "choice",
  };
  const titles = {
    welcome: m.welcome({}),
    choice: m.get_started({}),
    server: ownServer,
    login: signIn,
    customLogin: signIn,
    payments: m.payments({}),
  };
  const descriptions = {
    welcome: m.welcome_info({}),
    choice: m.choice_info({}),
    server: m.server_info({}),
    login: defaultEndpoint,
    customLogin: address,
    payments: m.payments_info({}),
  };

  const progress = useAnimatedValue(1);
  const [offset, setOffset] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion, () =>
      setReduceMotion(true)
    );
    return () => listener.remove();
  }, []);

  function finish() {
    void feedback(true);
    onFinish();
  }

  function navigate(next: Screen) {
    void feedback();
    if (!reduceMotion) {
      setOffset(next === previous[screen] ? -28 : 28);
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
    setPassword("");
    setScreen(next);
  }
  useEffect(() => {
    if (welcome) {
      return;
    }
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!busy) {
        navigate(previous[screen]);
      }
      return true;
    });
    return () => listener.remove();
  });

  async function checkServer() {
    setBusy(true);
    const result = await Effect.runPromise(
      Effect.result(probe(address).pipe(Effect.timeout("12 seconds")))
    );
    setBusy(false);
    if (Result.isFailure(result)) {
      Alert.alert(
        result.failure instanceof InsecureEndpoint
          ? m.invalid_address({})
          : m.connection_error({})
      );
      return;
    }
    setAddress(result.success.origin);
    navigate("customLogin");
  }

  async function submit() {
    setBusy(true);
    const result = await Effect.runPromise(
      Effect.result(
        Effect.gen(function* () {
          const target = screen === "customLogin" ? address : defaultEndpoint;
          if (target !== endpoint) {
            yield* connect(target);
          }
          return yield* authenticate(email, password, false);
        }).pipe(Effect.timeout("12 seconds"))
      )
    );
    setBusy(false);
    if (Result.isFailure(result) || !result.success) {
      Alert.alert(
        Result.isFailure(result) &&
          result.failure instanceof AuthenticationFailed
          ? result.failure.message
          : m.login_error({})
      );
      return;
    }
    if (screen === "customLogin") {
      finish();
      return;
    }
    navigate("payments");
  }

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: dark ? "#080f1c" : "#ffffff",
      }}
    >
      <Image
        accessible={false}
        contentFit="fill"
        pointerEvents="none"
        source={dark ? darkBackground : lightBackground}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.header}>
        <View accessibilityLabel="Papersearch" accessible style={styles.brand}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={[styles.wordmark, { color: ink }]}
          >
            Papersearch
          </Text>
          <Image
            accessible={false}
            source={mascot}
            style={{ width: 15, height: 15 }}
            tintColor={ink}
          />
        </View>
        {!welcome && (
          <View style={styles.back}>
            <BackButton
              disabled={busy}
              label={m.back({})}
              onPress={() => navigate(previous[screen])}
            />
          </View>
        )}
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <Animated.ScrollView
          alwaysBounceVertical={false}
          bounces={false}
          contentContainerStyle={styles.page}
          key={screen}
          keyboardShouldPersistTaps="handled"
          overScrollMode="never"
          style={
            reduceMotion
              ? undefined
              : {
                  opacity: progress,
                  transform: [
                    {
                      translateX: progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [offset, 0],
                      }),
                    },
                  ],
                }
          }
        >
          <View style={styles.hero}>
            <Text
              accessibilityRole="header"
              adjustsFontSizeToFit
              numberOfLines={1}
              style={[styles.title, { color, fontSize: welcome ? 48 : 36 }]}
            >
              {titles[screen]}
            </Text>
            <Text style={[styles.body, { color }]}>{descriptions[screen]}</Text>
            {screen === "server" && (
              <Input
                accessibilityLabel={m.server_address({})}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
                keyboardType="url"
                onChangeText={setAddress}
                placeholder="https://papersearch.example.org"
                value={address}
              />
            )}
            {login && (
              <>
                <Input
                  accessibilityLabel={m.email({})}
                  autoCapitalize="none"
                  autoComplete="email"
                  autoCorrect={false}
                  editable={!busy}
                  keyboardType="email-address"
                  onChangeText={setEmail}
                  placeholder={m.email({})}
                  value={email}
                />
                <Input
                  accessibilityLabel={m.password({})}
                  autoComplete="current-password"
                  editable={!busy}
                  onChangeText={setPassword}
                  placeholder={m.password({})}
                  secureTextEntry
                  value={password}
                />
              </>
            )}
          </View>
          <View style={{ gap: 14 }}>
            {welcome && (
              <GlassButton
                label={m.continue_action({})}
                onPress={() => navigate("choice")}
              />
            )}
            {screen === "choice" && (
              <>
                <GlassButton label={signIn} onPress={() => navigate("login")} />
                <GlassButton
                  label={ownServer}
                  onPress={() => navigate("server")}
                />
              </>
            )}
            {screen === "server" && (
              <GlassButton
                disabled={busy || !address.trim()}
                label={busy ? m.checking({}) : m.connect({})}
                onPress={checkServer}
              />
            )}
            {login && (
              <GlassButton
                disabled={busy || !email.trim() || !password}
                label={busy ? m.signing_in({}) : signIn}
                onPress={submit}
              />
            )}
            {screen === "payments" && (
              <GlassButton label={m.open_library({})} onPress={finish} />
            )}
          </View>
        </Animated.ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    height: 60,
  },
  brand: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  wordmark: {
    fontFamily: Platform.OS === "ios" ? "Helvetica Neue" : "sans-serif",
    fontSize: 21,
    letterSpacing: -0.84,
  },
  page: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  back: {
    position: "absolute",
    left: 24,
    top: 7,
  },
  hero: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 14,
    paddingVertical: 36,
  },
  title: { fontFamily: "Allo800", letterSpacing: -1.8, textAlign: "center" },
  body: {
    fontFamily: "Allo400",
    fontSize: 18,
    lineHeight: 26,
    textAlign: "center",
    maxWidth: 330,
    marginBottom: 14,
  },
});
