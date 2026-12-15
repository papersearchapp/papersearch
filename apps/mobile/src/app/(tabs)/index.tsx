import type { Paper } from "@papersearch/contracts";
import { documentProgress } from "@papersearch/contracts";
import { Effect } from "effect";
import {
  ChevronDown,
  Ellipsis,
  FileText,
  LogOut,
  ScanLine,
} from "lucide-react-native";

import { Alert, FlatList, Image, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Progress } from "../../components/progress";
import { de, endpoint, request, t } from "../../libs/api";
import { useWorkspace } from "../../libs/workspace";
import { styles } from "../../styles";
export default function Documents() {
  const {
    token,
    space,
    profile,
    active,
    choose,
    items,
    set,
    refresh,
    refreshing,
    problem,
    forget,
    noticeText,
    ink,
    muted,
    dark,
    bg,
  } = useWorkspace();

  if (!token) {
    return null;
  }
  function actions(item: Paper) {
    if (!(space && token)) {
      return;
    }
    const base = `spaces/${space.id}/documents/${item.id}`;
    const perform = (operation: string) =>
      Effect.runFork(
        request(`${base}/${operation}`, token, {}).pipe(
          Effect.match({ onSuccess: refresh, onFailure: problem })
        )
      );
    const cancel = { text: t("Cancel", "Abbrechen"), style: "cancel" as const };
    const remove = t("Delete", "Löschen");
    Alert.alert(item.name, undefined, [
      {
        text: t("Reclassify", "Neu klassifizieren"),
        onPress: () => perform("retry?mode=metadata"),
      },
      {
        text: remove,
        style: "destructive",
        onPress: () =>
          Alert.alert(
            t("Delete document?", "Dokument löschen?"),
            t(
              `“${item.name}” and its original file will be permanently deleted for everyone in this workspace.`,
              `„${item.name}“ wird einschließlich der Originaldatei für alle im Arbeitsbereich endgültig gelöscht.`
            ),
            [
              cancel,
              {
                text: remove,
                style: "destructive",
                onPress: () => perform("delete"),
              },
            ]
          ),
      },
      cancel,
    ]);
  }

  const title = {
    color: ink,
    fontSize: 32,
    fontWeight: "700" as const,
    letterSpacing: -1.3,
  };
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
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: bg }}
    >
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
            onPress={() => forget(token)}
          >
            <LogOut color={ink} size={21} />
          </Pressable>
        </View>
        <Text style={title}>
          {t("Recent documents", "Zuletzt verarbeitet")}
        </Text>
        {noticeText ? <Text style={{ color: muted }}>{noticeText}</Text> : null}
        <FlatList
          contentContainerStyle={{ paddingBottom: 30 }}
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
                "Open Scan to capture a page or import a file.",
                "Öffne „Scannen“, um eine Seite aufzunehmen oder eine Datei zu importieren."
              )}
            </Text>
          }
          onRefresh={refresh}
          refreshing={refreshing}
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
                {!progress && (
                  <Pressable
                    accessibilityLabel={t(
                      `Actions for ${item.name}`,
                      `Aktionen für ${item.name}`
                    )}
                    accessibilityRole="button"
                    onPress={() => actions(item)}
                    style={{ padding: 11 }}
                  >
                    <Ellipsis color={ink} size={22} />
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      </View>
    </SafeAreaView>
  );
}
