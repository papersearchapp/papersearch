import { expect, test } from "bun:test";
import { Effect, Layer, Stream } from "effect";
import { LanguageModel } from "effect/ai";
import { Chat, ChatLive, ChatUnavailable, InvalidChatMessage } from "../src";

const model = Layer.effect(
  LanguageModel.LanguageModel,
  LanguageModel.make({
    generateText: ({ prompt }) =>
      Effect.succeed([
        {
          type: "text",
          text: prompt.content.map((message) => message.role).join(","),
        },
      ]),
    streamText: () => Stream.empty,
  })
);

const chat = ChatLive.pipe(Layer.provide(model));

test("appends the current message after the conversation", async () => {
  const reply = await Effect.runPromise(
    Effect.gen(function* () {
      const service = yield* Chat;

      return yield* service.reply("And tomorrow?", [
        { role: "user", content: "When is lunch?" },
        { role: "assistant", content: "At noon." },
      ]);
    }).pipe(Effect.provide(chat))
  );

  expect(reply).toBe("user,assistant,user");
});

test("rejects blank messages", async () => {
  const error = await Effect.runPromise(
    Effect.gen(function* () {
      const service = yield* Chat;

      return yield* Effect.flip(service.reply("  "));
    }).pipe(Effect.provide(chat))
  );

  expect(error).toBeInstanceOf(InvalidChatMessage);
});

test("fails when the model returns no text", async () => {
  const empty = Layer.effect(
    LanguageModel.LanguageModel,
    LanguageModel.make({
      generateText: () => Effect.succeed([]),
      streamText: () => Stream.empty,
    })
  );

  const error = await Effect.runPromise(
    Effect.gen(function* () {
      const service = yield* Chat;

      return yield* Effect.flip(service.reply("Hello"));
    }).pipe(Effect.provide(ChatLive.pipe(Layer.provide(empty))))
  );

  expect(error).toBeInstanceOf(ChatUnavailable);
});
