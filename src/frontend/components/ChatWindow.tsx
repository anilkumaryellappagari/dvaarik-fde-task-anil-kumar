"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneForwarded,
  RotateCcw,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  LANGUAGE_COPY,
  getToolBadge,
  stripMarkdownForSpeech,
  type AppLanguage,
} from "@/frontend/lib/ui-helpers";
import { SiteVisitPreviewCard } from "@/frontend/components/SiteVisitPreviewCard";
import type { SiteVisit, ToolExecutionResult } from "@/shared/types";

interface MessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  bookedVisit?: SiteVisit;
  isError?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type VoiceLang = AppLanguage;

function buildWelcomeMessage(lang: VoiceLang): MessageItem {
  return {
    id: `welcome_${lang}`,
    role: "assistant",
    content: LANGUAGE_COPY[lang].welcome,
  };
}

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "sess_default";
  const key = "sunrise_homes_session_id";
  const existing = window.localStorage.getItem(key);
  if (existing) return existing;
  const fresh = `sess_${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(key, fresh);
  return fresh;
}

interface ChatWindowProps {
  externalPrompt: string | null;
  onExternalPromptConsumed: () => void;
}

export function ChatWindow({
  externalPrompt,
  onExternalPromptConsumed,
}: ChatWindowProps) {
  const [sessionId, setSessionId] = useState<string>("sess_init");
  const [voiceLang, setVoiceLang] = useState<VoiceLang>("en-IN");
  const [messages, setMessages] = useState<MessageItem[]>([
    buildWelcomeMessage("en-IN"),
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [handedOver, setHandedOver] = useState(false);

  // Voice features (browser Web Speech API)
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSessionId(getOrCreateSessionId());
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      setVoiceSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (externalPrompt) {
      void sendMessage(externalPrompt);
      onExternalPromptConsumed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt]);

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = stripMarkdownForSpeech(text);
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = voiceLang;
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userMsg: MessageItem = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: text, language: voiceLang }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Unable to reach AI front desk");
      }

      if (data.handedOver) setHandedOver(true);

      const results = (data.toolResults ?? []) as ToolExecutionResult[];
      const visitResult = results.find(
        (r) => r.toolName === "book_site_visit" && r.ok && r.data
      );

      const botMsg: MessageItem = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: data.reply,
        toolsUsed: data.toolsUsed,
        bookedVisit: visitResult?.data as SiteVisit | undefined,
      };
      setMessages((prev) => [...prev, botMsg]);

      if (speakReplies && data.reply) {
        speakText(data.reply);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? `Error: ${err.message}`
              : "Something went wrong. Please check your LLM API key in .env.local.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function resetChat() {
    const fresh = `sess_${Math.random().toString(36).slice(2, 10)}`;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("sunrise_homes_session_id", fresh);
      window.speechSynthesis?.cancel();
    }
    setSessionId(fresh);
    setHandedOver(false);
    setMessages([buildWelcomeMessage(voiceLang)]);
  }

  function handleLanguageChange(nextLang: VoiceLang) {
    setVoiceLang(nextLang);
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id.startsWith("welcome")) {
        return [buildWelcomeMessage(nextLang)];
      }
      return prev;
    });
  }

  const copy = LANGUAGE_COPY[voiceLang];

  return (
    <section className="flex h-[calc(100dvh-7.5rem)] min-h-[540px] flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.22)] backdrop-blur-xl lg:h-[calc(100dvh-6.5rem)]">
      {/* Modern obsidian gradient chat header */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden bg-gradient-to-r from-[#0b1220] via-[#12263a] to-[#0f4c5c] px-4 py-3.5 text-white">
        <div className="pointer-events-none absolute right-0 top-0 h-20 w-40 rounded-full bg-teal-400/20 blur-2xl" />

        <div className="relative flex items-center gap-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-sky-500 text-slate-950 shadow-lg shadow-teal-500/25">
            <Bot className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3 items-center justify-center">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-[#0b1220] bg-emerald-400" />
            </span>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-white">
              <span>Sunrise AI Receptionist</span>
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            </p>
            <p className="text-[11px] text-slate-300">
              Online · Session <span className="font-mono text-teal-200">{sessionId}</span>
            </p>
          </div>
        </div>

        <div className="relative flex items-center gap-1.5">
          <select
            aria-label="Chat and voice language"
            value={voiceLang}
            onChange={(e) => handleLanguageChange(e.target.value as VoiceLang)}
            className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white outline-none backdrop-blur-md transition hover:bg-white/20 focus:border-teal-300"
          >
            <option value="en-IN" className="bg-slate-900 text-white">
              EN (India)
            </option>
            <option value="te-IN" className="bg-slate-900 text-white">
              తెలుగు (TE)
            </option>
            <option value="hi-IN" className="bg-slate-900 text-white">
              हिंदी (HI)
            </option>
          </select>

          <button
            type="button"
            onClick={() => {
              setSpeakReplies((s) => {
                if (s && typeof window !== "undefined") {
                  window.speechSynthesis?.cancel();
                }
                return !s;
              });
            }}
            title={speakReplies ? "Mute AI voice replies" : "Read AI replies aloud"}
            className={`rounded-xl border p-1.5 backdrop-blur-md transition ${
              speakReplies
                ? "border-teal-300/60 bg-teal-400 text-slate-950 shadow-sm shadow-teal-400/30"
                : "border-white/15 bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white"
            }`}
          >
            {speakReplies ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={resetChat}
            title="Start new session"
            className="rounded-xl border border-white/15 bg-white/10 p-1.5 text-slate-200 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {handedOver && (
        <div className="flex items-center gap-2 border-b border-rose-200 bg-gradient-to-r from-rose-50 to-orange-50 px-4 py-2 text-xs text-rose-800">
          <PhoneForwarded className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            This chat has been escalated to a <strong>human sales advisor</strong>.
            Check the <strong>Admin</strong> page for the handover ticket.
          </span>
        </div>
      )}

      {/* Messages canvas */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-slate-50/70 via-white to-slate-50/40 px-4 py-5 sm:px-5">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-end gap-2.5 ${
                isUser ? "justify-end" : "justify-start"
              }`}
            >
              {!isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-teal-700 text-teal-200 shadow-sm">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div className={`max-w-[85%] space-y-1.5 ${isUser ? "items-end" : ""}`}>
                <div
                  className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? "rounded-br-sm bg-gradient-to-br from-teal-600 via-teal-600 to-sky-600 text-white shadow-md shadow-teal-600/20"
                      : msg.isError
                      ? "rounded-bl-sm border border-rose-200 bg-rose-50 text-rose-800 shadow-sm"
                      : "rounded-bl-sm border border-slate-200/80 bg-white text-slate-800 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.08)]"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pl-1">
                    {Array.from(new Set(msg.toolsUsed)).map((t) => {
                      const badge = getToolBadge(t);
                      return (
                        <span
                          key={t}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${badge.tone}`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {badge.label}
                        </span>
                      );
                    })}
                  </div>
                )}

                {msg.bookedVisit && <SiteVisitPreviewCard visit={msg.bookedVisit} />}
              </div>

              {isUser && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm shadow-amber-500/20">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-end gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-teal-700 text-teal-200 shadow-sm">
              <Bot className="h-4 w-4" />
            </div>
            <div className="rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 animate-bounce rounded-full bg-teal-500" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-sky-500 [animation-delay:0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber-500 [animation-delay:0.3s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Modern quick prompt chips */}
      {messages.length <= 2 && (
        <div className="flex gap-2 overflow-x-auto border-t border-slate-100 bg-white/90 px-4 py-2.5">
          {copy.quickPrompts.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void sendMessage(q)}
              className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Floating pill composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="border-t border-slate-100 bg-white p-3 sm:p-3.5"
      >
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-1.5 transition focus-within:border-teal-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-500/10">
          {voiceSupported && (
            <button
              type="button"
              onClick={toggleListening}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              title={`Speak (${voiceLang})`}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                listening
                  ? "animate-pulse bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-md shadow-rose-500/30"
                  : "bg-white text-slate-700 shadow-sm ring-1 ring-slate-200/80 hover:text-teal-600"
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? copy.listening : copy.placeholder}
            className="h-9 flex-1 bg-transparent px-2 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />

          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-sky-600 text-white shadow-md shadow-teal-600/25 transition hover:from-teal-500 hover:to-sky-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </section>
  );
}
