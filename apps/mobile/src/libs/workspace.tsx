import type { Home, Paper } from "@papersearch/contracts";
import { documentProgress, home, listing } from "@papersearch/contracts";
import { Effect, Fiber, Schema } from "effect";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import { Expired, MissingSessionProvider } from "../error";
import { request, t } from "./api";
import { endSession, restoreSession } from "./session";

function useSession() {
  const dark = useColorScheme() === "dark",
    ink = dark ? "#faf7f5" : "#231912",
    muted = dark ? "#c5bdb9" : "#6c6059",
    bg = dark ? "#171413" : "#faf7f4";
  const [token, session] = useState<string | null>();
  const [profile, user] = useState<Home>();
  const [active, choose] = useState(0);
  const space = profile?.spaces[active];
  const [items, set] = useState<readonly Paper[]>([]);
  const [reload, bump] = useState(0);
  const [noticeText, notice] = useState("");
  const [refreshing, markRefreshing] = useState(false);
  const refresh = () => {
    markRefreshing(true);
    bump((v) => v + 1);
  };
  const forget = useCallback((revoke?: string) => {
    // Keep login disabled until deletion finishes, so it cannot erase a new token.
    session(undefined);
    markRefreshing(false);
    notice("");
    user(undefined);
    set([]);
    choose(0);
    Effect.runFork(
      endSession(revoke).pipe(
        Effect.match({
          onSuccess: () => session(null),
          onFailure: (error) => {
            notice(error.message);
            session(null);
          },
        })
      )
    );
  }, []);
  const problem = useCallback(
    (e: unknown) => {
      if (e instanceof Expired) {
        forget();
        return;
      }
      notice(
        e instanceof Error ? e.message : t("Try again", "Erneut versuchen")
      );
    },
    [forget]
  );

  useEffect(() => {
    const fiber = Effect.runFork(
      restoreSession.pipe(
        Effect.match({
          onSuccess: session,
          onFailure: () => {
            notice(
              t(
                "Could not read the saved session.",
                "Die gespeicherte Sitzung konnte nicht gelesen werden."
              )
            );
            session(null);
          },
        })
      )
    );
    return () => {
      Effect.runFork(Fiber.interrupt(fiber));
    };
  }, []);

  useEffect(() => {
    if (!token || reload < 0) {
      return;
    }

    const auth = token;
    const sync = Effect.gen(function* () {
      const result = yield* request("home", auth);
      const data = yield* Schema.decodeUnknownEffect(home)(result.data);
      user(data);

      const workspace = data.spaces[active];
      if (!workspace) {
        choose(0);
        return 12_000;
      }

      const response = yield* request(`spaces/${workspace.id}/documents`, auth);
      const rows = yield* Schema.decodeUnknownEffect(listing)(response.data);
      set(rows);
      notice("");

      return rows.some((item) => documentProgress(item)) ? 1500 : 12_000;
    });

    const poll = sync.pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          problem(error);
          return 12_000;
        })
      ),
      Effect.tap(() => Effect.sync(() => markRefreshing(false))),
      Effect.flatMap((delay) => Effect.sleep(delay)),
      Effect.forever
    );

    const fiber = Effect.runFork(poll);
    return () => {
      Effect.runFork(Fiber.interrupt(fiber));
    };
  }, [token, active, reload, problem]);
  return {
    refreshing,
    token,
    session,
    profile,
    space,
    active,
    choose,
    items,
    set,
    notice,
    noticeText,
    refresh,
    forget,
    problem,
    dark,
    ink,
    muted,
    bg,
  };
}
export const SessionContext = createContext<ReturnType<
  typeof useSession
> | null>(null);
export function useWorkspace() {
  const state = useContext(SessionContext);
  if (!state) {
    throw new MissingSessionProvider();
  }
  return state;
}
export { useSession };
