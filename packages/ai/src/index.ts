import { Context, Effect, Layer, Schema } from "effect";
import { LanguageModel } from "effect/ai";

import { OpenRouterLive } from "./openrouter";
import { reply } from "./operations/reply";

export { ChatUnavailable, InvalidChatMessage } from "./error";

export const ChatMessage = Schema.Struct({
  role: Schema.Literals(["user", "assistant"]),
  content: Schema.String.check(Schema.isPattern(/\S/u)),
});

export type ChatMessage = typeof ChatMessage.Type;

export class Chat extends Context.Service<Chat>()("pilot/Chat", {
  make: Effect.gen(function* () {
    const model = yield* LanguageModel.LanguageModel;

    return { reply: reply(model) };
  }),
}) {
  static readonly layer = Layer.effect(this, this.make);
}

export const ChatLive = Chat.layer;
export const OpenRouterChatLive = ChatLive.pipe(Layer.provide(OpenRouterLive));
