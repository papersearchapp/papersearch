import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import type { Space } from "../sidebar/use-documents";
import { Composer } from "./composer";
import type { Part } from "./prompt-parts";
import { ReferenceChip } from "./prompt-parts";
import type { Reference } from "./reference-picker";

interface Conversation extends Reference {
  questions: { id: string; parts: Part[] }[];
}

const historyBySpace = new Map<string, Conversation[]>();

export function Chat({
  space,
  accountId,
  chatId,
}: {
  space: Space;
  accountId: string;
  chatId?: string;
}) {
  const navigate = useNavigate();
  const key = JSON.stringify([accountId, space.id]);
  const conversation = historyBySpace
    .get(key)
    ?.find((item) => item.id === chatId);
  const [questions, setQuestions] = useState<Conversation["questions"]>(
    conversation?.questions ?? []
  );
  const log = useRef<HTMLDivElement>(null);

  if (chatId && !conversation) {
    return (
      <section className="mx-auto grid max-w-xl gap-3 px-6 py-16">
        <p>{m["chat.unavailable"]()}</p>
        <Link
          className="text-sub underline"
          to={space.documents ? "/mockup" : "/"}
        >
          {m["chat.newChat"]()}
        </Link>
      </section>
    );
  }

  function send(parts: Part[]) {
    const id = crypto.randomUUID();

    const nextQuestions = [...questions, { id, parts }];
    const previous = historyBySpace.get(key) ?? [];

    if (chatId) {
      historyBySpace.set(
        key,
        previous.map((chat) =>
          chat.id === chatId ? { ...chat, questions: nextQuestions } : chat
        )
      );
    } else {
      const name = parts
        .map((part) => part.text + (part.token?.name ?? ""))
        .join(" ")
        .trim()
        .slice(0, 100);

      historyBySpace.set(
        key,
        [{ id, name, questions: nextQuestions }, ...previous].slice(0, 100)
      );

      navigate({
        to: space.documents ? "/mockup/chat/$chatId" : "/chat/$chatId",
        params: { chatId: id },
      });
    }

    setQuestions(nextQuestions);
    requestAnimationFrame(() =>
      log.current?.scrollTo({ top: log.current.scrollHeight })
    );
  }

  return (
    <section className="mx-auto flex h-dvh max-w-3xl flex-col gap-3 px-4 pb-4 sm:px-8 sm:pb-7">
      {questions.length === 0 ? (
        <h1 className="flex min-h-0 flex-1 items-center justify-center overflow-auto text-center text-2xl font-semibold tracking-tight sm:text-3xl">
          {m["chat.title"]()}
        </h1>
      ) : (
        <div
          className="min-h-0 flex-1 space-y-6 overflow-y-auto py-6 text-[15px] leading-relaxed"
          ref={log}
          role="log"
        >
          {questions.map(({ parts: sent, id }) => (
            <div className="space-y-5" key={id}>
              <p className="bg-hover ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-2 wrap-anywhere whitespace-pre-wrap">
                {sent.map((part) => (
                  <span key={part.token?.id ?? "end"}>
                    {part.text}
                    {part.token && <ReferenceChip token={part.token} />}
                  </span>
                ))}
              </p>
              <p>{m["chat.reply"]()}</p>
            </div>
          ))}
        </div>
      )}
      <Composer
        chats={(historyBySpace.get(key) ?? []).filter(
          (item) => item.id !== chatId
        )}
        onSend={send}
        space={space}
      />
    </section>
  );
}
