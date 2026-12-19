import { Stack, useLocalSearchParams } from "expo-router";
import { Documents } from "../../../components/documents";
import { readTagParameter } from "../../../libs/tags";
export default function TaggedDocuments() {
  const tag = readTagParameter(useLocalSearchParams().tag);
  return (
    <>
      <Stack.Screen options={{ title: tag }} />
      <Documents tag={tag} />
    </>
  );
}
