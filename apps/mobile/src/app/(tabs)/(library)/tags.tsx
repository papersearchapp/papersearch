import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { FlatList, Pressable, Text } from "react-native";
import {
  EmptyLibrary,
  styles,
  usePalette,
} from "../../../components/documents";
import { useLibrary } from "../../../libs/library";
import { useMessages } from "../../../libs/locale";
import { tagParameter } from "../../../libs/tags";

export default function Tags() {
  const m = useMessages();
  const { library } = useLibrary();
  const p = usePalette();
  const tags = useMemo(
    () =>
      typeof library === "object"
        ? Array.from(library.groups, ([name, documents]) => ({
            name,
            count: documents.length,
          })).sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [library]
  );
  if (!tags.length) {
    return <EmptyLibrary empty={m.no_tags({})} />;
  }
  return (
    <FlatList
      alwaysBounceVertical={false}
      bounces={false}
      contentContainerStyle={{ padding: 16, gap: 10 }}
      contentInsetAdjustmentBehavior="automatic"
      data={tags}
      keyExtractor={(item) => item.name}
      overScrollMode="never"
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/tag",
              params: { tag: tagParameter(item.name) },
            })
          }
          style={({ pressed }) => [
            styles.row,
            {
              backgroundColor: pressed ? p.edge : p.surface,
              borderColor: p.edge,
            },
          ]}
        >
          <SymbolView
            name={{ ios: "tag", android: "sell" }}
            size={21}
            tintColor={p.ink}
          />
          <Text style={[styles.name, { flex: 1, color: p.ink }]}>
            {item.name}
          </Text>
          <Text
            style={{
              fontFamily: "Allo400",
              color: p.secondary,
              fontVariant: ["tabular-nums"],
            }}
          >
            {item.count}
          </Text>
          <SymbolView
            name={{ ios: "chevron.right", android: "chevron_right" }}
            size={15}
            tintColor={p.secondary}
          />
        </Pressable>
      )}
      style={{ backgroundColor: p.background }}
    />
  );
}
