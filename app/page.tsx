"use client";

import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { generateContent } from "@/app/actions/aiactions";

type ChatHistoryEntry = {
  id: string;
  prompt: string;
  response: string;
};

function isChatHistoryEntry(value: unknown): value is ChatHistoryEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "prompt" in value &&
    typeof value.prompt === "string" &&
    "response" in value &&
    typeof value.response === "string"
  );
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [submittedPrompt, setSubmittedPrompt] = useState("");
  const [response, setResponse] = useState("");
  const [history, setHistory] = useState<ChatHistoryEntry[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const savedHistory = window.localStorage.getItem("prompt-response-history");
      if (savedHistory) {
        try {
          const parsed: unknown = JSON.parse(savedHistory);
          if (!Array.isArray(parsed)) throw new Error("Invalid chat history.");

          const chats = parsed.filter(isChatHistoryEntry);
          setHistory(chats);
          if (chats[0]) {
            setSelectedChatId(chats[0].id);
            setSubmittedPrompt(chats[0].prompt);
            setResponse(chats[0].response);
          }
        } catch {
          setError("Saved chat history could not be loaded.");
        }
        return;
      }

      const savedInteraction = window.localStorage.getItem("prompt-response");
      if (!savedInteraction) return;

      try {
        const saved: unknown = JSON.parse(savedInteraction);
        if (
          typeof saved === "object" &&
          saved !== null &&
          "prompt" in saved &&
          typeof saved.prompt === "string" &&
          "response" in saved &&
          typeof saved.response === "string"
        ) {
          const migratedChat = {
            id: `chat-${Date.now()}`,
            prompt: saved.prompt,
            response: saved.response,
          };
          setHistory([migratedChat]);
          setSelectedChatId(migratedChat.id);
          setSubmittedPrompt(migratedChat.prompt);
          setResponse(migratedChat.response);
          window.localStorage.setItem(
            "prompt-response-history",
            JSON.stringify([migratedChat]),
          );
        }
      } catch {
        setError("Saved response could not be loaded.");
      }
    }, 0);

    return () => window.clearTimeout(timeout);
  }, []);

  function startNewChat() {
    if (isSubmitting) return;
    setSelectedChatId(null);
    setSubmittedPrompt("");
    setResponse("");
    setPrompt("");
    setError("");
  }

  function selectChat(chat: ChatHistoryEntry) {
    if (isSubmitting) return;
    setSelectedChatId(chat.id);
    setSubmittedPrompt(chat.prompt);
    setResponse(chat.response);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedPrompt = prompt.trim();
    if (!submittedPrompt || isSubmitting) return;

    setSubmittedPrompt(submittedPrompt);
    setIsSubmitting(true);
    setError("");
    setResponse("");

    try {
      const result = await generateContent(submittedPrompt);
      const newChat = {
        id: crypto.randomUUID(),
        prompt: submittedPrompt,
        response: result,
      };
      const updatedHistory = [newChat, ...history];
      setHistory(updatedHistory);
      setSelectedChatId(newChat.id);
      setResponse(result);
      window.localStorage.setItem(
        "prompt-response-history",
        JSON.stringify(updatedHistory),
      );
      setPrompt("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to send your request.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="chat-page flex min-h-screen flex-col px-4 pb-28 pt-4 md:pl-72 md:pr-0 md:pt-8">
      <aside className="chat-sidebar mb-6 flex w-full flex-col border-b p-4 md:fixed md:inset-y-0 md:left-0 md:mb-0 md:w-72 md:border-b-0 md:border-r md:p-5">
        <div className="mb-6 flex items-center gap-3">
          <Image
            src="/icon.svg"
            alt=""
            width={40}
            height={40}
            priority
            className="shrink-0 rounded-xl"
          />
          <span className="text-base font-semibold tracking-wide">
            AI Assistant
          </span>
        </div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold tracking-wide">Previous chats</h2>
          <button
            type="button"
            onClick={startNewChat}
            disabled={isSubmitting}
            className="chat-new-button rounded-lg border px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            New chat
          </button>
        </div>
        {history.length === 0 ? (
          <p className="chat-history-empty text-sm">Your chats will appear here.</p>
        ) : (
          <nav
            aria-label="Previous chats"
            className="chat-history-list flex gap-2 overflow-x-auto pb-2 md:flex-1 md:flex-col md:overflow-x-hidden md:overflow-y-auto"
          >
            {history.map((chat) => (
              <button
                key={chat.id}
                type="button"
                onClick={() => selectChat(chat)}
                disabled={isSubmitting}
                aria-current={selectedChatId === chat.id ? "page" : undefined}
                title={chat.prompt}
                className={`chat-history-item min-w-48 rounded-xl border p-3 text-left transition md:min-w-0 ${
                  selectedChatId === chat.id ? "is-active" : ""
                }`}
              >
                <span className="block truncate text-sm font-medium">
                  {chat.prompt}
                </span>
              </button>
            ))}
          </nav>
        )}
      </aside>

      <section className="mx-auto w-full max-w-3xl flex-1" aria-live="polite">
        {submittedPrompt && (
          <div className="mb-4 flex justify-end">
            <p className="chat-user-message max-w-[85%] whitespace-pre-wrap rounded-xl p-4 text-white">
              {submittedPrompt}
            </p>
          </div>
        )}
        {isSubmitting && <p className="chat-status">Sending your request...</p>}
        {response && (
          <div className="chat-response w-full break-words whitespace-pre-wrap rounded-xl p-5">
            {response}
          </div>
        )}
        {error && <p className="chat-error">{error}</p>}
      </section>

      <form
        onSubmit={handleSubmit}
        className="chat-composer input-area fixed bottom-0 left-4 right-4 z-20 flex items-center gap-3 border-t p-4"
      >
        <input
          type="text"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Type your message..."
          aria-label="Your message"
          className="chat-input min-w-0 flex-1 rounded-xl border px-4 py-3 outline-none transition"
        />
        <button
          type="submit"
          disabled={isSubmitting || !prompt.trim()}
          className="chat-submit cursor-pointer rounded-xl px-5 py-3 font-medium text-white"
        >
          {isSubmitting ? "Sending..." : "Submit"}
        </button>
      </form>
    </main>
  );
}
