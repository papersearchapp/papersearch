import { useInfiniteQuery } from "@tanstack/react-query";
import { listDocuments, pageSize } from "@/lib/documents/list";
import { unwrap } from "@/lib/result";

export type DocumentEntry = readonly [id: string, title: string, added: string];

export interface Space {
  documents?: readonly [DocumentEntry, ...DocumentEntry[]];
  id: string;
  name: string;
}

const mockCount = 50_000;

export function mockPage(
  space: Space,
  search: string,
  seeds: NonNullable<Space["documents"]>,
  cursor: number
) {
  const items: DocumentEntry[] = [];
  let next = cursor;

  while (next < mockCount && items.length < pageSize) {
    const index = next;
    next += 1;
    const seed = seeds[index % seeds.length] ?? seeds[0];
    const original = index < seeds.length;
    const id = original ? seed[0] : `${space.id}-${index}`;
    const title = original ? seed[1] : `${seed[1]} · ${index + 1}`;

    if (!title.toLowerCase().includes(search)) {
      continue;
    }

    const added = original
      ? seed[2]
      : new Date(Date.UTC(2026, 10, 19 - Math.floor(index / 50)))
          .toISOString()
          .slice(0, 10);

    items.push([id, title, added]);
  }

  return { items, next: next < mockCount ? next : undefined };
}

export function useDocuments(space: Space, search: string, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: [
      space.documents ? "mock-documents" : "documents",
      space.id,
      search,
    ],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      if (space.documents) {
        return mockPage(space, search, space.documents, pageParam);
      }

      const page = unwrap(
        await listDocuments({
          data: { spaceId: space.id, offset: pageParam, search },
          signal,
        })
      );

      const items = page.items.map<DocumentEntry>(
        ({ id, title, createdAt }) => [
          id,
          title,
          createdAt.toISOString().slice(0, 10),
        ]
      );

      return { items, next: page.next };
    },
    getNextPageParam: (page) => page.next,
    staleTime: 30_000,
    gcTime: 30_000,
    retry: false,
  });
}
