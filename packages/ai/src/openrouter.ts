import { Config, Effect, Layer, Redacted, Schema, Stream } from "effect";
import { AiError, LanguageModel } from "effect/ai";

const completion = Schema.Struct({
  choices: Schema.Array(
    Schema.Struct({
      message: Schema.Struct({ content: Schema.String }),
    })
  ),
});

const unavailable = () =>
  AiError.make({
    module: "OpenRouter",
    method: "generateText",
    reason: new AiError.UnknownError({}),
  });

export const OpenRouterLive = Layer.effect(
  LanguageModel.LanguageModel,
  Effect.gen(function* () {
    const key = yield* Config.Redacted("OPENROUTER_API_KEY");
    const name = yield* Config.String("OPENROUTER_MODEL");

    if (!(name.trim() && Redacted.value(key).trim())) {
      return yield* unavailable();
    }

    return yield* LanguageModel.make({
      generateText: Effect.fn("OpenRouter.generateText")(function* ({
        prompt,
      }) {
        const messages = prompt.content.map(({ role, content }) => ({
          role,
          content:
            typeof content === "string"
              ? content
              : content
                  .filter((part) => part.type === "text")
                  .map((part) => part.text)
                  .join(""),
        }));

        const response = yield* Effect.tryPromise({
          try: (signal) =>
            fetch("https://openrouter.ai/api/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${Redacted.value(key).trim()}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: name.trim(),
                messages,
                max_tokens: 2048,
              }),
              signal,
            }),
          catch: unavailable,
        });

        if (!response.ok) {
          return yield* unavailable();
        }

        const body = yield* Effect.tryPromise({
          try: () => response.json(),
          catch: unavailable,
        });

        const result = yield* Schema.decodeUnknownEffect(completion)(body).pipe(
          Effect.mapError(unavailable)
        );

        return [
          {
            type: "text" as const,
            text: result.choices[0]?.message.content ?? "",
          },
        ];
      }),
      streamText: () => Stream.fail(unavailable()),
    });
  })
);
