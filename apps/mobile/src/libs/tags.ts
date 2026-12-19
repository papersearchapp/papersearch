export function indexTags<T extends { readonly tags: readonly string[] }>(
  documents: readonly T[]
) {
  const groups = new Map<string, T[]>();
  for (const document of documents) {
    for (const tag of new Set(document.tags)) {
      const group = groups.get(tag);
      if (group) {
        group.push(document);
      } else {
        groups.set(tag, [document]);
      }
    }
  }
  return groups;
}

// Expo Go can decode a deep link before the router splits query parameters.
export function tagParameter(tag: string) {
  return encodeURIComponent(tag).replaceAll("~", "%7E").replaceAll("%", "~");
}

export function readTagParameter(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }
  try {
    return decodeURIComponent(value.replaceAll("~", "%"));
  } catch {
    return "";
  }
}

export function libraryTags<T extends { readonly tags: readonly string[] }>(
  documents: readonly T[],
  examples: readonly string[]
) {
  const groups = indexTags(documents);
  if (groups.size || !documents.length || !examples.length) {
    return groups;
  }
  return indexTags(
    documents.map((document, index) => ({
      ...document,
      tags: [examples[index % examples.length]],
    }))
  );
}
