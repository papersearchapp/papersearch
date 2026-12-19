import {
  Button,
  Host,
  SecureField,
  Text,
  TextField,
  useNativeState,
} from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  autocorrectionDisabled,
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled,
  font,
  frame,
  glassEffect,
  keyboardType,
  labelStyle,
  padding,
  textContentType,
  textFieldStyle,
  textInputAutocapitalization,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import {
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from "expo-glass-effect";
import type { TextInputProps } from "react-native";
import type { ActionProps } from "./onboarding-controls";

const glass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function GlassButton({
  label,
  disabled: inactive,
  onPress,
}: ActionProps) {
  return (
    <Host matchContents={{ vertical: true }} style={{ width: "100%" }}>
      <Button
        modifiers={[
          buttonStyle(glass ? "glassProminent" : "borderedProminent"),
          controlSize("large"),
          tint("#083575"),
          disabled(!!inactive),
        ]}
        onPress={onPress}
      >
        <Text
          modifiers={[
            font({ family: "Allo600", size: 18, textStyle: "body" }),
            frame({ maxWidth: Number.POSITIVE_INFINITY, minHeight: 28 }),
          ]}
        >
          {label}
        </Text>
      </Button>
    </Host>
  );
}

export function Input(props: TextInputProps) {
  const text = useNativeState(props.value ?? "");
  const Field = props.secureTextEntry ? SecureField : TextField;
  const url = props.keyboardType === "url";
  return (
    <Host matchContents={{ vertical: true }} style={{ width: "100%" }}>
      <Field
        modifiers={[
          font({ family: "Allo400", size: 17, textStyle: "body" }),
          accessibilityLabel(props.accessibilityLabel ?? ""),
          textInputAutocapitalization("never"),
          autocorrectionDisabled(),
          keyboardType(
            url ? "url" : props.secureTextEntry ? "default" : "email-address"
          ),
          textContentType(
            url ? "URL" : props.secureTextEntry ? "password" : "username"
          ),
          textFieldStyle(glass ? "plain" : "roundedBorder"),
          ...(glass
            ? [
                padding({ horizontal: 18, vertical: 16 }),
                glassEffect({
                  glass: { variant: "regular" },
                  shape: "capsule",
                }),
              ]
            : []),
          disabled(props.editable === false),
        ]}
        onTextChange={props.onChangeText}
        placeholder={props.placeholder}
        text={text}
      />
    </Host>
  );
}

export function BackButton({
  label,
  disabled: inactive,
  onPress,
}: ActionProps) {
  return (
    <Host style={{ width: 46, height: 46 }}>
      <Button
        label={label}
        modifiers={[
          labelStyle("iconOnly"),
          buttonBorderShape("circle"),
          buttonStyle(glass ? "glass" : "bordered"),
          controlSize("large"),
          disabled(!!inactive),
        ]}
        onPress={onPress}
        systemImage="chevron.left"
      />
    </Host>
  );
}
