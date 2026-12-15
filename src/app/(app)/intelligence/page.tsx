"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Send,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Database,
  RotateCcw,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";

const EXAMPLE_QUESTIONS = [
  "How much electricity did my restaurant consume last month?",
  "Has my electricity consumption increased?",
  "How can I reduce my water consumption?",
  "What is contributing to my carbon footprint?",
  "How much waste did I generate last month?",
  "What can I do to reduce LPG consumption?",
  "What sustainability actions should I prioritize?",
];

interface DataSourceCitation {
  source: string;
  record_id: string;
  metric: string;
  period: string;
  value: number;
  unit: string;
}

interface ChatMetadata {
  data_sources?: DataSourceCitation[];
  needs_more_data?: boolean;
  missing_data_fields?: string[];
  suggested_follow_up?: string;
  recommendation_id?: string | null;
  duplicate_recommendation_skipped?: boolean;
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: ChatMetadata | null;
  createdAt: string;
}

export default function IntelligencePage() {
  const { showToast } = useToast();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    setError(null);
    try {
      const res = await fetch("/api/chat", { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Failed to load conversation history.");
      }
      const data = await res.json();
      setConversationId(data.conversationId || null);
      setMessages(data.messages || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load chat history."
      );
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  async function submitQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSending(true);
    setInput("");

    const optimisticUserMsg: ChatMessageItem = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          conversationId: conversationId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        // Revert optimistic user message so history remains accurate
        setMessages((prev) =>
          prev.filter((m) => m.id !== optimisticUserMsg.id)
        );
        setInput(trimmed);
        throw new Error(data.error || "Ask EcoPilot failed to respond.");
      }

      setConversationId(data.conversationId);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMsg.id),
        data.userMessage,
        data.assistantMessage,
      ]);

      if (data.persistedRecommendation) {
        showToast({
          type: "success",
          message: `New recommendation saved to Actions: "${data.persistedRecommendation.actionTitle}"`,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to get a response from Ask EcoPilot.";
      setError(msg);
      showToast({ type: "error", message: msg });
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitQuestion(input);
  }

  function startNewConversation() {
    setConversationId(null);
    setMessages([]);
    setError(null);
  }

  return (
    <div className="flex h-[calc(100vh-5rem)] flex-col gap-4 lg:h-[calc(100vh-3rem)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Intelligence — Ask EcoPilot
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ask data-grounded questions about consumption trends, carbon
            drivers, and practical sustainability actions.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={startNewConversation}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            New Conversation
          </button>
        )}
      </div>

      {/* Chat Container */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
          {loadingHistory ? (
            <div className="flex h-full items-center justify-center text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-600" />
              Loading conversation...
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                Ask EcoPilot about your restaurant&apos;s sustainability data
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Responses are grounded in your stored monthly records and
                backend carbon calculations. Actionable recommendations are
                automatically saved to Actions.
              </p>

              <div className="mt-6 text-left">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Suggested Questions
                </p>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitQuestion(q)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              const meta = msg.metadata;

              return (
                <div
                  key={msg.id}
                  className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {!isUser && meta && (
                      <div className="mt-3 space-y-2.5 border-t border-slate-200/80 pt-2.5 text-xs">
                        {meta.needs_more_data && (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                            <span className="font-semibold">
                              More data needed:
                            </span>{" "}
                            {meta.missing_data_fields &&
                            meta.missing_data_fields.length > 0
                              ? meta.missing_data_fields.join(", ")
                              : "Additional monthly measurements required."}
                          </div>
                        )}

                        {meta.data_sources && meta.data_sources.length > 0 && (
                          <div>
                            <p className="mb-1 flex items-center gap-1 font-semibold text-slate-600">
                              <Database className="h-3 w-3" />
                              Verified Data Sources
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {meta.data_sources.map((ds, idx) => (
                                <span
                                  key={`${ds.record_id}-${ds.metric}-${idx}`}
                                  className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                                >
                                  {ds.period} · {ds.metric}:{" "}
                                  {ds.value.toLocaleString("en-IN")} {ds.unit}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {meta.recommendation_id && (
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900">
                            <span className="flex items-center gap-1.5 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              Recommendation saved to Actions
                            </span>
                            <Link
                              href="/actions"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                            >
                              View Actions
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        )}

                        {meta.suggested_follow_up && (
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              void submitQuestion(meta.suggested_follow_up!)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
                          >
                            Follow up: {meta.suggested_follow_up}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                Analyzing your restaurant records with EcoPilot...
              </div>
            </div>
          )}
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mx-4 mb-2 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Quick suggestions bar when conversation already started */}
        {messages.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-t border-slate-100 bg-slate-50/70 px-4 py-2">
            {EXAMPLE_QUESTIONS.slice(0, 4).map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void submitQuestion(q)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:text-emerald-800 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask EcoPilot about your electricity, water, LPG, waste, or carbon footprint..."
            disabled={sending}
            aria-label="Ask EcoPilot question"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
