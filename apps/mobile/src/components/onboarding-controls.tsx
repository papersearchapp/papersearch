import { useTheme } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { TextInputProps } from "react-native";
import { Pressable, Text, TextInput } from "react-native";

export interface ActionProps {
  disabled?: boolean;
  label: string;
  onPress: () => void;
}

export function GlassButton({ label, disabled, onPress }: ActionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? "#06255a" : "#083575",
        borderRadius: 30,
        padding: 17,
        opacity: disabled ? 0.65 : 1,
      })}
    >
      <Text
        style={{
          color: "white",
          fontFamily: "Allo600",
          fontSize: 18,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Input(props: TextInputProps) {
  const { dark, colors } = useTheme();
  return (
    <TextInput
      {...props}
      style={{
        width: "100%",
        color: colors.text,
        backgroundColor: dark ? "#172a46" : "#ffffffeb",
        padding: 16,
        borderRadius: 18,
        fontSize: 17,
        fontFamily: "Allo400",
      }}
    />
  );
}

export function BackButton({ label, disabled, onPress }: ActionProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={{
        width: 46,
        height: 46,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 23,
        backgroundColor: "#8baee627",
      }}
    >
      <SymbolView
        name={{ ios: "chevron.left", android: "arrow_back" }}
        size={22}
        tintColor={colors.text}
      />
    </Pressable>
  );
}
