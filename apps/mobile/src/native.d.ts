// React Native resolves URI parts through its native networking module.
interface FormData {
  // biome-ignore lint/style/useConsistentMethodSignatures: declaration merging overload for React Native
  append(key: string, value: { uri: string; name: string; type: string }): void;
}

declare module "*.svg" {
  const asset: number;
  export default asset;
}

declare module "*.ttf" {
  const asset: number;
  export default asset;
}

declare module "*.webp" {
  const asset: number;
  export default asset;
}
