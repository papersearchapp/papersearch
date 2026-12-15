import { View } from "react-native";
export function Progress({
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
