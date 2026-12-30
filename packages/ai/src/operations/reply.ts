import { Effect, Schema } from "effect";
import type { LanguageModel } from "effect/ai";
import { ChatMessage } from "..";
import { ChatUnavailable, InvalidChatMessage } from "../error";

export const reply = (model: LanguageModel.LanguageModel) =>
  Effect.fn("Chat.reply")(function* (
    message: string,
    history: readonly ChatMessage[] = []
  ) {
    const prompt = yield* Schema.decodeUnknownEffect(Schema.Array(ChatMessage))(
      [...history, { role: "user", content: message }]
    ).pipe(Effect.mapError(() => new InvalidChatMessage()));

    const response = yield* model
      .generateText({ prompt })
      .pipe(Effect.mapError(() => new ChatUnavailable()));

    if (!response.text.trim()) {
      return yield* new ChatUnavailable();
    }

    return response.text;
  });
