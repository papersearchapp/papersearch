import type { Home, Paper } from "@papersearch/contracts";
import { documentProgress, home, listing } from "@papersearch/contracts";
import { registerRootComponent } from "expo";
import { BlurView } from "expo-blur";
import * as Documents from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Photos from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import {
  Camera,
  ChevronDown,
  FileText,
  FolderOpen,
  Images,
  LogOut,
  ScanLine,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { de, Expired, endpoint, key, request, t, uploadDocument } from "./api";

type Source = "camera" | "files" | "photos";
async function pick(source: Source) {
  if (source === "files") {
    const result = await Documents.getDocumentAsync({
      type: ["image/*", "application/pdf", "text/plain"],
      copyToCacheDirectory: true,
    });
    if (result.canceled) {
      return;
    }
    const asset = result.assets[0];
    return {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? "application/octet-stream",
    };
  }
  if (
    source === "camera" &&
    !(await Photos.requestCameraPermissionsAsync()).granted
  ) {
    throw new Error(
      t(
        "Enable camera access in Settings.",
        "Erlaube den Kamerazugriff in den Einstellungen."
      )
    );
  }
  const result =
    source === "camera"
      ? await Photos.launchCameraAsync({ quality: 1 })
      : await Photos.launchImageLibraryAsync({
          mediaTypes: ["images"],
          quality: 1,
        });
  if (result.canceled) {
    return;
  }
  const asset = result.assets[0];
  if (
    source === "photos" &&
    asset.mimeType &&
    ["image/jpeg", "image/png", "image/webp"].includes(asset.mimeType)
  ) {
    return {
      uri: asset.uri,
      name: asset.fileName ?? "Photo",
      type: asset.mimeType,
    };
  }
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 3600) {
    context.resize(
      asset.width > asset.height ? { width: 3600 } : { height: 3600 }
    );
  }
  const output = await (await context.renderAsync()).saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.94,
  });
  return {
    uri: output.uri,
    name: `Scan-${Date.now()}.jpg`,
    type: "image/jpeg",
  };
}
function App() {
  return (
    <SafeAreaProvider>
      <Screen />
    </SafeAreaProvider>
  );
}
function Progress({
  fraction,
  label,
  dark,
}: {
  fraction: number;
  label: string;
  dark: boolean;
}) {
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.floor(fraction * 100),
        text: label,
      }}
      style={{
        height: 5,
        borderRadius: 6,
        backgroundColor: dark ? "#403732" : "#e6dfda",
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${fraction * 100}%`,
          height: 5,
          backgroundColor: dark ? "#ff805a" : "#b7370f",
        }}
      />
    </View>
  );
}
function Screen() {
  const dark = useColorScheme() === "dark",
    ink = dark ? "#faf7f5" : "#231912",
    muted = dark ? "#c5bdb9" : "#6c6059",
    bg = dark ? "#171413" : "#faf7f4";
  const inset = useSafeAreaInsets();
  const [token, session] = useState<string | null>();
  const [email, mail] = useState(""),
    [password, secret] = useState("");
  const [profile, user] = useState<Home>();
  const [active, choose] = useState(0);
  const space = profile?.spaces[active];
  const [items, set] = useState<Paper[]>([]);
  const [transfer, report] = useState<number | null>(null);
  const [busy, wait] = useState(false);
  const [reload, bump] = useState(0);
  const [signup, register] = useState(false);
  const [error, notice] = useState("");
  const refresh = () => bump((v) => v + 1);
  const forget = useCallback(async () => {
    session(null);
    user(undefined);
    set([]);
    choose(0);
    await SecureStore.deleteItemAsync(key);
  }, []);
  const problem = useCallback(
    (e: unknown) => {
      if (e instanceof Expired) {
        forget();
        return;
      }
      notice(
        e instanceof Error ? e.message : t("Try again", "Erneut versuchen")
      );
    },
    [forget]
  );
  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then(session)
      .catch(() => session(null));
  }, []);
  useEffect(() => {
    if (!token || reload < 0) {
      return;
    }
    let valid = true;
    let timer: ReturnType<typeof setTimeout>;
    async function sync() {
      const data = home.parse((await request("home", auth)).data);
      if (!valid) {
        return;
      }
      user(data);
      const workspace = data.spaces[active];
      if (!workspace) {
        choose(0);
        return;
      }
      const rows = listing.parse(
        (await request(`spaces/${workspace.id}/documents`, auth)).data
      );
      if (valid) {
        set(rows);
        notice("");
        return rows.some((item) => documentProgress(item)) ? 1500 : 12_000;
      }
    }
    const auth = token;
    async function poll() {
      let delay = 12_000;
      try {
        delay = (await sync()) ?? 12_000;
      } catch (e) {
        if (valid) {
          problem(e);
        }
      }
      if (valid) {
        timer = setTimeout(poll, delay);
      }
    }
    poll();
    return () => {
      valid = false;
      clearTimeout(timer);
    };
  }, [token, active, reload, problem]);
  async function login() {
    wait(true);
    notice("");
    try {
      const result = await request(
        signup ? "auth/sign-up/email" : "auth/sign-in/email",
        "",
        {
          email: email.trim(),
          password,
          ...(signup ? { name: email.split("@")[0] } : {}),
        }
      );
      if (result.token) {
        register(false);
        session(result.token);
      } else {
        notice(t("Please sign in again.", "Bitte melde dich erneut an."));
      }
      secret("");
    } catch (e) {
      problem(e);
    } finally {
      wait(false);
    }
  }
  async function upload(source: Source) {
    if (!(token && space)) {
      return;
    }
    wait(true);
    notice("");
    try {
      const file = await pick(source);
      if (!file) {
        return;
      }
      const form = new FormData();
      form.append("file", file);
      report(0);
      await uploadDocument(`spaces/${space.id}/documents`, token, form, report);
      refresh();
    } catch (e) {
      Alert.alert(
        "papersearch",
        e instanceof Error
          ? e.message
          : t("Upload failed", "Upload fehlgeschlagen")
      );
      if (e instanceof Expired) {
        await forget();
      }
    } finally {
      report(null);
      wait(false);
    }
  }
  const signin = t("Sign in", "Anmelden"),
    create = t("Create account", "Konto erstellen");
  function action(source: Source, label: string) {
    const main = source === "camera",
      Icon = main ? Camera : source === "files" ? FolderOpen : Images;
    const color = main ? (dark ? "#21110b" : "white") : ink;
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy || !space}
        onPress={() => upload(source)}
        style={({ pressed }) => [
          styles.action,
          {
            opacity: pressed ? 0.55 : 1,
            backgroundColor: main ? ink : "transparent",
          },
        ]}
      >
        <Icon color={color} size={24} />
        <Text style={{ color, fontSize: 12, fontWeight: "600" }}>{label}</Text>
      </Pressable>
    );
  }
  const title = {
    color: ink,
    fontSize: 32,
    fontWeight: "700" as const,
    letterSpacing: -1.3,
  };
  const field = [styles.input, { color: ink, borderColor: muted }];
  const statuses = {
    reading: t("Reading text", "Text wird gelesen"),
    indexing: t("Building search index", "Suchindex wird erstellt"),
    classifying: t("Analyzing content", "Inhalt wird analysiert"),
    saving: t("Saving", "Wird gespeichert"),
    ready: t("Ready", "Bereit"),
    failed: t("Failed", "Fehlgeschlagen"),
    partial: t("Partial", "Teilweise"),
    queued: t("Queued", "Wartet"),
    uploading: t("Uploading", "Übertragung"),
    running: t("Processing", "Verarbeitung"),
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      {token === undefined ? (
        <ActivityIndicator />
      ) : token ? (
        <View style={styles.body}>
          <View style={styles.row}>
            <Pressable
              onPress={() => {
                if (profile && profile.spaces.length > 1) {
                  set([]);
                  choose((active + 1) % profile.spaces.length);
                }
              }}
              style={styles.inline}
            >
              <ScanLine color="#eb592b" />
              <Text
                numberOfLines={1}
                style={{ color: ink, fontWeight: "600", maxWidth: 210 }}
              >
                {space?.name === "Personal"
                  ? t("Personal", "Privat")
                  : space?.name}
              </Text>
              {profile && profile.spaces.length > 1 ? (
                <ChevronDown color={ink} size={16} />
              ) : null}
            </Pressable>
            <Pressable
              accessibilityLabel={t("Sign out", "Abmelden")}
              accessibilityRole="button"
              hitSlop={14}
              onPress={() =>
                request("auth/sign-out", token, {})
                  .catch(() => undefined)
                  .finally(forget)
              }
            >
              <LogOut color={ink} size={21} />
            </Pressable>
          </View>
          <Text style={title}>
            {t("Recent documents", "Zuletzt verarbeitet")}
          </Text>
          {error ? <Text style={{ color: muted }}>{error}</Text> : null}
          {transfer !== null && (
            <View
              style={{ gap: 6, paddingHorizontal: 20, paddingVertical: 10 }}
            >
              <Text style={{ color: ink }}>
                {transfer === 1
                  ? statuses.saving
                  : `${statuses.uploading} ${Math.floor(transfer * 100)}%`}
              </Text>
              <Progress
                dark={dark}
                fraction={transfer}
                label={statuses.uploading}
              />
            </View>
          )}
          <FlatList
            contentContainerStyle={{ paddingBottom: 175 }}
            data={items}
            keyExtractor={(item) => item.id}
            ListEmptyComponent={
              <Text
                style={{
                  color: muted,
                  marginVertical: 60,
                  textAlign: "center",
                }}
              >
                {t(
                  "Scan a page or import a file below.",
                  "Scanne eine Seite oder importiere eine Datei."
                )}
              </Text>
            }
            onRefresh={refresh}
            refreshing={busy}
            renderItem={({ item }) => {
              const progress = documentProgress(item);
              const label = statuses[progress?.stage ?? item.status];
              return (
                <View style={styles.entry}>
                  {item.preview ? (
                    <Image
                      resizeMode="cover"
                      source={{
                        uri: `${endpoint}/api/spaces/${space?.id}/documents/${item.id}/thumbnail`,
                        headers: { Authorization: `Bearer ${token}` },
                        cache: "reload",
                      }}
                      style={styles.thumb}
                    />
                  ) : (
                    <FileText color={muted} size={42} />
                  )}
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text
                      numberOfLines={2}
                      style={{ color: ink, fontWeight: "600", fontSize: 16 }}
                    >
                      {item.name}
                    </Text>
                    <Text style={{ color: muted }}>
                      {new Date(item.created).toLocaleDateString(
                        de ? "de-DE" : "en-US"
                      )}{" "}
                      · {label}
                    </Text>
                    {progress && (
                      <Progress
                        dark={dark}
                        fraction={progress.completed / progress.total}
                        label={label}
                      />
                    )}
                  </View>
                </View>
              );
            }}
          />
          <View
            pointerEvents="none"
            style={[
              styles.glow,
              { backgroundColor: dark ? "#983e29" : "#ff956e" },
            ]}
          />
          <BlurView
            intensity={78}
            style={[
              styles.dock,
              {
                bottom: Math.max(14, 32 - inset.bottom),
                backgroundColor: dark ? "#311711bb" : "#fff7ee99",
              },
            ]}
            tint={dark ? "dark" : "light"}
          >
            {action("files", t("Files", "Dateien"))}
            {action("photos", t("Photos", "Fotos"))}
            {action("camera", t("Scan", "Scannen"))}
          </BlurView>
        </View>
      ) : (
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
            {error ? <Text style={{ color: muted }}>{error}</Text> : null}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={login}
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
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 22, gap: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: "#93857755",
  },
  thumb: { width: 62, height: 82, borderRadius: 6, backgroundColor: "#eee" },
  glow: {
    position: "absolute",
    bottom: -103,
    left: -30,
    right: -30,
    height: 205,
    borderRadius: 100,
    opacity: 0.65,
  },
  dock: {
    position: "absolute",
    left: 22,
    right: 22,
    padding: 7,
    borderWidth: 1,
    borderColor: "#ffffff88",
    borderRadius: 50,
    flexDirection: "row",
    overflow: "hidden",
  },
  action: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 74,
    borderRadius: 38,
  },
  login: { padding: 30, flexGrow: 1, justifyContent: "center", gap: 16 },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
  },
  submit: { alignItems: "center", padding: 16, borderRadius: 28 },
});
registerRootComponent(App);
