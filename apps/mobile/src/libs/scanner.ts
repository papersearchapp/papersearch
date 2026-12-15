import { Effect } from "effect";
import * as Documents from "expo-document-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as Photos from "expo-image-picker";
import { CameraPermissionDenied } from "../error";
import { t, uploadDocument } from "./api";

export type Source = "camera" | "files" | "photos";

export const pick = Effect.fn("Scanner.pick")(function* (source: Source) {
  if (source === "files") {
    const result = yield* Effect.tryPromise(() =>
      Documents.getDocumentAsync({
        type: ["image/*", "application/pdf", "text/plain"],
        copyToCacheDirectory: true,
      })
    );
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
    !(yield* Effect.tryPromise(() => Photos.requestCameraPermissionsAsync()))
      .granted
  ) {
    return yield* Effect.fail(
      new CameraPermissionDenied({
        message: t(
          "Enable camera access in Settings.",
          "Erlaube den Kamerazugriff in den Einstellungen."
        ),
      })
    );
  }

  const result =
    source === "camera"
      ? yield* Effect.tryPromise(() => Photos.launchCameraAsync({ quality: 1 }))
      : yield* Effect.tryPromise(() =>
          Photos.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 1,
          })
        );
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

  const image = yield* Effect.tryPromise(() => context.renderAsync());
  const output = yield* Effect.tryPromise(() =>
    image.saveAsync({
      format: SaveFormat.JPEG,
      compress: 0.94,
    })
  );

  return {
    uri: output.uri,
    name: `Scan-${Date.now()}.jpg`,
    type: "image/jpeg",
  };
});

export const uploadScan = Effect.fn("Scanner.upload")(function* (
  source: Source,
  space: string,
  token: string,
  report: (fraction: number) => void
) {
  const file = yield* pick(source);
  if (!file) {
    return false;
  }

  const form = new FormData();
  form.append("file", file);
  report(0);
  yield* uploadDocument(`spaces/${space}/documents`, token, form, report);
  return true;
});
