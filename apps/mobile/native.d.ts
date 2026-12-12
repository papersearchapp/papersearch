// React Native resolves URI parts through its native networking module.
interface FormData {
  // biome-ignore lint/style/useConsistentMethodSignatures: declaration merging overload for React Native
  append(key: string, value: { uri: string; name: string; type: string }): void;
}
