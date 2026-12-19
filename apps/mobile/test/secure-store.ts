import { mock } from "bun:test";

export const getItem = mock((_key: string): string | null => null);
export const setItem = mock((_key: string, _value: string) => undefined);
export const remove = mock(() => Promise.resolve());

mock.module("expo-secure-store", () => ({
  deleteItemAsync: remove,
  getItem,
  setItem,
}));
