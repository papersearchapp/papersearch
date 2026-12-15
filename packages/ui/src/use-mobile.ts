import { useSyncExternalStore } from "react";

const mobile = "(width < 48rem)";

function subscribe(update: () => void) {
  const query = window.matchMedia(mobile);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

export function useIsMobile() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mobile).matches,
    () => false
  );
}
