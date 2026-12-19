import { Effect, Schema } from "effect";

const project = "papersearchapp/papersearch";
export const repository = `https://github.com/${project}`;
const metadata = Schema.Struct({ stargazers_count: Schema.Int });

const readStars = Effect.fn("readStars")(function* () {
  const response = yield* Effect.tryPromise((signal) =>
    fetch(`https://api.github.com/repos/${project}`, { signal })
  );
  if (!response.ok) {
    return;
  }
  const data = yield* Effect.tryPromise(() => response.json());
  const repo = yield* Schema.decodeUnknownEffect(metadata)(data);
  return repo.stargazers_count;
});

// Keep the repository link usable during offline builds or API rate limits.
export const stars = Effect.runPromise(
  readStars().pipe(
    Effect.timeout("3 seconds"),
    Effect.orElseSucceed(() => undefined)
  )
);
