import type { Paper } from "@papersearch/contracts";
import { FlashList, useRecyclingState } from "@shopify/flash-list";
import { Image } from "expo-image";
import { router, useTheme } from "expo-router";
import { SymbolView } from "expo-symbols";
import { memo } from "react";
import {
  ActivityIndicator,
  Button,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLibrary } from "../libs/library";
import { useMessages } from "../libs/locale";

export function usePalette() {
  const { colors, dark } = useTheme();
  return {
    ink: colors.text,
    secondary: dark ? "#b0b0b6" : "#636369",
    surface: colors.card,
    edge: colors.border,
    background: colors.background,
  };
}

const Tile = memo(function DocumentTile({ paper }: { paper: Paper }) {
  const { library } = useLibrary();
  const p = usePalette();
  const [ratio, setRatio] = useRecyclingState(
    paper.mime.startsWith("image/") ? 1 : 0.71,
    [paper.id]
  );
  const [failed, setFailed] = useRecyclingState(false, [paper.id, library]);
  if (typeof library !== "object") {
    return null;
  }
  const uri = `${library.baseUrl}/${paper.id}/thumbnail`;
  return (
    <View accessibilityLabel={paper.name} accessible style={styles.tile}>
      <View
        style={[
          styles.preview,
          {
            aspectRatio: ratio,
            backgroundColor: p.surface,
            borderColor: p.edge,
          },
        ]}
      >
        {paper.preview && !failed ? (
          <Image
            cachePolicy="memory"
            contentFit="contain"
            onError={() => setFailed(true)}
            onLoad={({ source }) => {
              if (source.width && source.height) {
                setRatio(
                  Math.max(0.52, Math.min(1.7, source.width / source.height))
                );
              }
            }}
            recyclingKey={uri}
            source={{ uri, headers: library.headers }}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <SymbolView
            name={{ ios: "doc.text", android: "description" }}
            size={36}
            tintColor={p.secondary}
          />
        )}
      </View>
      <Text
        ellipsizeMode="middle"
        numberOfLines={1}
        style={{
          color: p.ink,
          fontSize: 13,
          fontFamily: "Allo500",
          paddingHorizontal: 3,
        }}
      >
        {paper.name}
      </Text>
    </View>
  );
});
function renderTile({ item }: { item: Paper }) {
  return <Tile paper={item} />;
}
function documentKey(item: Paper) {
  return item.id;
}
export function Documents({ tag }: { tag?: string }) {
  const m = useMessages();
  const { library, refresh, refreshing } = useLibrary();
  const p = usePalette();
  const rows =
    typeof library === "object"
      ? tag === undefined
        ? library.documents
        : library.groups.get(tag)
      : undefined;
  if (!rows?.length) {
    return (
      <EmptyLibrary
        empty={tag === undefined ? m.no_documents({}) : m.no_tag_documents({})}
      />
    );
  }
  return (
    <FlashList
      contentContainerStyle={{
        paddingHorizontal: 9,
        paddingTop: 10,
        paddingBottom: 24,
      }}
      contentInsetAdjustmentBehavior="automatic"
      data={rows}
      keyExtractor={documentKey}
      masonry
      numColumns={2}
      onRefresh={refresh}
      refreshing={refreshing}
      renderItem={renderTile}
      style={{ backgroundColor: p.background }}
    />
  );
}

export function EmptyLibrary({ empty }: { empty: string }) {
  const m = useMessages();
  const { library, refresh } = useLibrary();
  const p = usePalette();
  const messages = {
    login: m.login_required({}),
    workspace: m.no_workspace({}),
    error: m.library_error({}),
  };
  return (
    <View style={[styles.empty, { backgroundColor: p.background }]}>
      {library === undefined ? (
        <ActivityIndicator color={p.secondary} />
      ) : (
        <>
          <SymbolView
            name={{ ios: "tray", android: "inbox" }}
            size={38}
            tintColor={p.secondary}
          />
          <Text
            style={{
              fontFamily: "Allo400",
              color: p.secondary,
              textAlign: "center",
              fontSize: 17,
            }}
          >
            {typeof library === "string" ? messages[library] : empty}
          </Text>
          {library === "login" ? (
            <Button
              onPress={() => router.push("/server")}
              title={m.sign_in({})}
            />
          ) : null}
          {library === "error" ? (
            <Button onPress={refresh} title={m.try_again({})} />
          ) : null}
        </>
      )}
    </View>
  );
}
export const styles = StyleSheet.create({
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 18,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 22,
    borderWidth: 1,
    padding: 15,
    boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
  },
  tile: { marginHorizontal: 5, marginBottom: 17, gap: 7 },
  preview: {
    width: "100%",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: "0 2px 6px rgba(0,0,0,0.10)",
  },
  name: { fontFamily: "Allo600", fontSize: 17, letterSpacing: -0.3 },
});
