import { expect, test } from "bun:test";
import {
  indexTags,
  libraryTags,
  readTagParameter,
  tagParameter,
} from "../src/libs/tags";

test("tags preserve document order and match once by exact value", () => {
  const first = { tags: ["Tax", "Tax", "A/B & C"] };
  const second = { tags: ["tax", "Taxes"] };
  const third = { tags: ["Tax"] };
  const groups = indexTags([first, second, { tags: [] }, third]);
  expect(groups.get("Tax")).toEqual([first, third]);
  expect(groups.get("tax")).toEqual([second]);
  expect(groups.get("A/B & C")).toEqual([first]);
  expect(groups.has("Ta")).toBe(false);
});

test("tag routes preserve punctuation and Unicode through URL decoding", () => {
  const tag = "Tax & Finance / ~20% #Ü+";
  const parameter = tagParameter(tag);
  expect(decodeURIComponent(parameter)).toBe(parameter);
  expect(readTagParameter(parameter)).toBe(tag);
  expect(readTagParameter("~ZZ")).toBe("");
});
test("sample tags are local and disappear once real tags exist", () => {
  const docs = [
    { id: 1, tags: [] },
    { id: 2, tags: [] },
    { id: 3, tags: [] },
  ];
  const examples = ["A", "B"];
  expect(libraryTags([], examples).size).toBe(0);
  expect(
    libraryTags(docs, examples)
      .get("A")
      ?.map((doc) => doc.id)
  ).toEqual([1, 3]);
  expect(docs[0].tags).toEqual([]);
  expect([
    ...libraryTags([...docs, { id: 4, tags: ["Real"] }], examples).keys(),
  ]).toEqual(["Real"]);
});
