import { useTheme } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { ComponentProps, ReactNode } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMessages } from "../libs/locale";
export function useModes() {
  const m = useMessages();
  return {
    auto: m.automatic({}),
    light: m.light({}),
    dark: m.dark({}),
  };
}
const ios = Platform.OS === "ios";
export function Group({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: ios ? 20 : 24,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

export function Row({
  icon,
  title,
  value,
  onPress,
  first,
  selected,
  external,
}: {
  icon?: ComponentProps<typeof SymbolView>["name"];
  title: string;
  value?: string;
  onPress?: () => void;
  first?: boolean;
  selected?: boolean;
  external?: boolean;
}) {
  const { colors, dark } = useTheme();
  const muted = dark ? "#b0b0b6" : "#636369";
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityState={{ selected }}
      android_ripple={{ color: colors.border }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { opacity: pressed && ios ? 0.55 : 1 },
      ]}
    >
      {icon && <SymbolView name={icon} size={21} tintColor={colors.text} />}
      <View
        style={[
          styles.content,
          {
            borderTopWidth: first || !ios ? 0 : StyleSheet.hairlineWidth,
            borderColor: colors.border,
          },
        ]}
      >
        <Text
          style={{
            fontFamily: "Allo400",
            color: colors.text,
            fontSize: ios ? 17 : 16,
            flex: 1,
          }}
        >
          {title}
        </Text>
        {value && (
          <Text
            numberOfLines={2}
            style={{
              fontFamily: "Allo400",
              color: muted,
              fontSize: 15,
              maxWidth: "50%",
              textAlign: "right",
            }}
          >
            {value}
          </Text>
        )}
        {selected && (
          <SymbolView
            name={{ ios: "checkmark", android: "check" }}
            size={20}
            tintColor={colors.primary}
          />
        )}
        {onPress && selected === undefined && (
          <SymbolView
            name={
              external
                ? { ios: "arrow.up.right", android: "open_in_new" }
                : { ios: "chevron.right", android: "chevron_right" }
            }
            size={16}
            tintColor={muted}
          />
        )}
      </View>
    </Pressable>
  );
}

export function SettingsPage({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={["left", "right", "bottom"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {!ios && typeof colors.background === "string" && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 24,
            backgroundImage: `linear-gradient(to bottom, ${colors.background}, transparent)`,
          }}
        />
      )}
    </SafeAreaView>
  );
}

export function Info({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const { colors, dark } = useTheme();
  return (
    <View style={{ padding: 18, gap: 8 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 17, fontFamily: "Allo600", color: colors.text }}
      >
        {title}
      </Text>
      <Text
        selectable
        style={{
          fontFamily: "Allo400",
          fontSize: 16,
          lineHeight: 23,
          color: dark ? "#c5c5ca" : "#535358",
        }}
      >
        {children}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  list: { padding: 16, paddingTop: 24, paddingBottom: 48, gap: 26 },
  row: { flexDirection: "row", alignItems: "center", paddingLeft: 16, gap: 14 },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minHeight: ios ? 50 : 58,
    paddingRight: 16,
    paddingVertical: 12,
  },
});
