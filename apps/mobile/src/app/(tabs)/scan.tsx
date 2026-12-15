import { Effect } from "effect";
import { BlurView } from "expo-blur";
import { router } from "expo-router";
import { Camera, FolderOpen, Images } from "lucide-react-native";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Progress } from "../../components/progress";
import { Expired } from "../../error";
import { t } from "../../libs/api";
import type { Source } from "../../libs/scanner";
import { uploadScan } from "../../libs/scanner";
import { useWorkspace } from "../../libs/workspace";
import { styles } from "../../styles";
export default function Scan() {
  const {
    token,
    space,
    refresh,
    notice,
    noticeText,
    forget,
    dark,
    ink,
    bg,
    muted,
  } = useWorkspace();
  const [transfer, report] = useState<number | null>(null);
  const [busy, wait] = useState(false);
  const upload = Effect.fn("Scanner.submit")(
    function* (source: Source) {
      if (!(token && space)) {
        return;
      }

      wait(true);
      notice("");
      const uploaded = yield* uploadScan(source, space.id, token, report);
      if (uploaded) {
        refresh();
        router.navigate("/");
      }
    },
    Effect.catch((error) =>
      Effect.sync(() => {
        Alert.alert(
          "papersearch",
          error instanceof Error
            ? error.message
            : t("Upload failed", "Upload fehlgeschlagen")
        );
        if (error instanceof Expired) {
          forget();
        }
      })
    ),
    Effect.ensuring(
      Effect.sync(() => {
        report(null);
        wait(false);
      })
    )
  );

  function action(source: Source, label: string) {
    const main = source === "camera",
      Icon = main ? Camera : source === "files" ? FolderOpen : Images;
    const color = main ? (dark ? "#21110b" : "white") : ink;
    return (
      <Pressable
        accessibilityRole="button"
        disabled={busy || !space}
        onPress={() => Effect.runFork(upload(source))}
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
  const uploading = t("Uploading", "Übertragung");
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <View style={[styles.body, { justifyContent: "center" }]}>
        <Text style={title}>
          {t("Scan or import", "Scannen oder importieren")}
        </Text>
        <Text style={{ color: muted }}>{noticeText || space?.name}</Text>
        {transfer !== null && (
          <View style={{ gap: 6, paddingHorizontal: 20, paddingVertical: 10 }}>
            <Text style={{ color: ink }}>
              {transfer === 1
                ? t("Saving", "Wird gespeichert")
                : `${uploading} ${Math.floor(transfer * 100)}%`}
            </Text>
            <Progress dark={dark} fraction={transfer} label={uploading} />
          </View>
        )}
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
              bottom: 28,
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
    </SafeAreaView>
  );
}
