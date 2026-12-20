"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { samples, transcriptOf } from "@/data/samples";
import { spreadWords } from "@/lib/words";
import { wibClock } from "@/lib/format";
import { strings, STUDIO_URL } from "@/lib/i18n";
import { buildOrder, confirmationText } from "@/lib/order";
import { quickExtract } from "@/lib/parse";
import type { ExtractReply, Lang, Order, OrderStatus, TranscribeReply } from "@/lib/types";
import { Board } from "./Board";
import { Hero, How, Why, Cta, Footer } from "./Sections";
import { Header } from "./Header";
import { initialChats, STORAGE_KEY } from "./model";
import type { Chat, Job, Msg, Saved } from "./model";
import { Phone } from "./Phone";
import { Pipeline } from "./Pipeline";
import { Ticket } from "./Ticket";
import { useRecorder } from "./useRecorder";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function Studio() {
  const [lang, setLang] = useState<Lang>("id");
  const [ai, setAi] = useState<boolean | null>(null);
  const [chats, setChats] = useState<Chat[]>(initialChats);
  const [activeChat, setActiveChat] = useState("ratna");
  const [job, setJob] = useState<Job | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [processed, setProcessed] = useState<Record<string, string>>({});
  const [replies, setReplies] = useState<Record<string, string[]>>({});
  const [seq, setSeq] = useState(1);
  const seqRef = useRef(1);
  const [playing, setPlaying] = useState<string | null>(null);
  const [time, setTime] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const runRef = useRef(0);
  const jobRef = useRef<Job | null>(null);
  const audioDone = useRef<(() => void) | null>(null);
  const recorder = useRecorder();
  const t = strings[lang];

  jobRef.current = job;

  /* ---------- boot: language, AI status, saved orders ---------- */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("lang");
    if (wanted === "en" || wanted === "id") setLang(wanted);
    else if (!wanted && navigator.language && !navigator.language.toLowerCase().startsWith("id") && !navigator.language.toLowerCase().startsWith("jv")) setLang("en");
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Saved | null;
      if (saved && Array.isArray(saved.orders)) {
        setOrders(saved.orders.filter((o) => o && typeof o.id === "string"));
        setSeq(Number(saved.seq) || saved.orders.length + 1);
        seqRef.current = Number(saved.seq) || saved.orders.length + 1;
        setProcessed(saved.processed || {});
        setReplies(saved.replies || {});
      }
    } catch {
      /* start fresh */
    }
    setLoaded(true);
    fetch("/api/status", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { ai?: boolean }) => setAi(Boolean(data.ai)))
      .catch(() => setAi(false));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const saved: Saved = { orders, seq, processed, replies };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* storage full or blocked */
    }
  }, [orders, seq, processed, replies, loaded]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const switchLang = useCallback((next: Lang) => {
    setLang(next);
    const url = new URL(window.location.href);
    url.searchParams.set("lang", next);
    window.history.replaceState(null, "", url);
  }, []);

  /* ---------- one shared audio player ---------- */
  useEffect(() => {
    const el = new Audio();
    el.preload = "auto";
    audio.current = el;
    let raf = 0;
    const loop = () => {
      setTime(el.currentTime);
      raf = requestAnimationFrame(loop);
    };
    const onPlay = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const onStop = () => {
      cancelAnimationFrame(raf);
      setTime(el.currentTime);
    };
    const onEnded = () => {
      onStop();
      setPlaying(null);
      audioDone.current?.();
      audioDone.current = null;
    };
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onStop);
    el.addEventListener("ended", onEnded);
    return () => {
      cancelAnimationFrame(raf);
      el.pause();
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onStop);
      el.removeEventListener("ended", onEnded);
    };
  }, []);

  const play = useCallback((msg: Msg, from = 0) => {
    const el = audio.current;
    if (!el || !msg.audio) return;
    if (playing === msg.id && !el.paused) {
      el.pause();
      setPlaying(null);
      return;
    }
    if (!el.src.endsWith(msg.audio)) el.src = msg.audio;
    el.currentTime = from;
    el.playbackRate = 1;
    setPlaying(msg.id);
    void el.play().catch(() => setPlaying(null));
  }, [playing]);

  const skipAudio = useCallback(() => {
    const el = audio.current;
    if (el && !el.paused) {
      el.pause();
      if (Number.isFinite(el.duration)) el.currentTime = el.duration;
    }
    setPlaying(null);
    audioDone.current?.();
    audioDone.current = null;
  }, []);

  /* ---------- the pipeline ---------- */
  const update = useCallback((run: number, patch: Partial<Job>) => {
    setJob((current) => (current && current.run === run ? { ...current, ...patch } : current));
  }, []);

  const process = useCallback(
    async (chat: Chat, msg: Msg) => {
      const run = ++runRef.current;
      const sample = chat.sample;
      const isVoice = msg.kind === "vn";
      const duration = msg.duration || 0;
      const start: Job = { run, chatId: chat.id, msgId: msg.id, stage: "listen", audio: msg.audio, duration, peaks: msg.peaks, waitAudio: Boolean(sample && isVoice) };
      setJob(start);
      setActiveChat(chat.id);
      const narrow = window.matchMedia("(max-width: 820px)").matches;
      if (narrow) window.setTimeout(() => document.querySelector(".pipe")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);

      // 1. listen: play the voice note (samples) while the transcript is made
      const audioFinished = new Promise<void>((resolve) => {
        if (!(sample && isVoice)) return resolve();
        audioDone.current = resolve;
        const el = audio.current;
        if (el && msg.audio) {
          el.pause();
          el.src = msg.audio;
          el.currentTime = 0;
          el.playbackRate = 1;
          setPlaying(msg.id);
          el.play().catch(() => {
            setPlaying(null);
            resolve();
          });
        } else resolve();
      });

      const sttStarted = performance.now();
      let transcript = "";
      let words = msg.kind === "text" ? spreadWords(msg.text || "") : [];
      let source: Job["source"] = msg.kind === "text" ? "typed" : "saved";
      let sttModel: string | undefined;
      if (msg.kind === "text") transcript = msg.text || "";
      else {
        const blob = msg.blob ?? (ai && msg.audio ? await fetch(msg.audio).then((r) => r.blob()).catch(() => undefined) : undefined);
        if (ai && blob) {
          try {
            const form = new FormData();
            form.append("audio", blob, `vn.${blob.type.includes("mp4") ? "m4a" : blob.type.includes("mpeg") ? "mp3" : "webm"}`);
            const reply = (await fetch("/api/transcribe", { method: "POST", body: form }).then((r) => r.json())) as TranscribeReply;
            if (reply.mode === "ai" && reply.text) {
              transcript = reply.text;
              words = reply.words;
              source = "whisper";
              sttModel = reply.model;
            }
          } catch {
            /* fall back below */
          }
        }
        if (!transcript && sample) {
          transcript = transcriptOf(sample);
          words = sample.words;
          source = "saved";
        }
        if (!transcript && msg.speech) {
          transcript = msg.speech;
          words = spreadWords(msg.speech, duration);
          source = "browser";
        }
      }
      if (runRef.current !== run) return;
      const sttMs = Math.round(performance.now() - sttStarted);
      if (!transcript.trim()) {
        update(run, { problem: "no_speech", stage: "listen", waitAudio: false });
        return;
      }
      update(run, { transcript, words, source, sttMs, sttModel });
      await audioFinished;
      if (runRef.current !== run) return;
      if (!(sample && isVoice)) await sleep(Math.min(1600, 250 + words.length * 35));
      if (runRef.current !== run) return;

      // 2. understand
      update(run, { stage: "understand", waitAudio: false });
      const nluStarted = performance.now();
      let extraction = quickExtract(transcript);
      let engine: "ai" | "quick" = "quick";
      let nluModel: string | undefined;
      if (ai) {
        try {
          const reply = (await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: transcript }) }).then((r) => r.json())) as ExtractReply;
          if (reply.mode === "ai" && (reply.extraction.lines.length > 0 || extraction.lines.length === 0)) {
            extraction = reply.extraction;
            engine = "ai";
            nluModel = reply.model;
          }
        } catch {
          /* quick mode result stays */
        }
      }
      const nluMs = Math.round(performance.now() - nluStarted);
      if (runRef.current !== run) return;
      update(run, { extraction, engine, nluMs, nluModel });
      await sleep(1100);
      if (runRef.current !== run) return;

      // 3. ticket
      const now = Date.now();
      const current = seqRef.current;
      seqRef.current = current + 1;
      setSeq(current + 1);
      const order = buildOrder({
          extraction,
          customer: sample
            ? { name: sample.name, phone: sample.phone, color: sample.color, known: true, savedAddress: sample.savedAddress }
            : { name: extraction.name || "", phone: "—", color: "#2ee59d", known: false },
          transcript,
          durationSec: duration,
          mode: engine,
          source: chat.id,
          now,
          seq: current,
        });
      update(run, { stage: "ticket", order });
      if (narrow) window.setTimeout(() => document.querySelector(".ticket-col")?.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
      setOrders((list) => [order, ...list.filter((o) => o.source !== chat.id || chat.id === "you")].slice(0, 30));
      setProcessed((map) => ({ ...map, [msg.id]: order.id }));
      await sleep(900 + order.lines.length * 120);
      if (runRef.current !== run) return;
      update(run, { stage: "done" });
    },
    [ai, update],
  );

  const confirmOrder = useCallback(
    (order: Order) => {
      const text = confirmationText(order, lang, Date.now());
      setReplies((map) => ({ ...map, [order.id]: [text] }));
      setOrders((list) => list.map((o) => (o.id === order.id && o.status === "new" ? { ...o, status: "confirmed" } : o)));
      const sample = samples.find((s) => s.id === order.source);
      if (sample) {
        window.setTimeout(() => {
          setReplies((map) => (map[order.id]?.length === 1 ? { ...map, [order.id]: [...map[order.id]!, sample.lang === "en" ? t.replyThanksEn : t.replyThanks] } : map));
        }, 1600);
      }
    },
    [lang, t.replyThanks, t.replyThanksEn],
  );

  const advance = useCallback((id: string) => {
    const next: Record<OrderStatus, OrderStatus> = { new: "confirmed", confirmed: "packed", packed: "sent", sent: "sent" };
    setOrders((list) => list.map((o) => (o.id === id ? { ...o, status: next[o.status] } : o)));
  }, []);

  const resetDemo = useCallback(() => {
    runRef.current++;
    audio.current?.pause();
    setPlaying(null);
    setJob(null);
    setOrders([]);
    setProcessed({});
    setReplies({});
    setSeq(1);
    seqRef.current = 1;
    setChats(initialChats());
    setActiveChat("ratna");
  }, []);

  /* ---------- the visitor's own voice note or text ---------- */
  const addOwn = useCallback(
    (msg: Msg) => {
      let chat: Chat | undefined;
      setChats((list) =>
        list.map((c) => {
          if (c.id !== "you") return c;
          chat = { ...c, messages: [...c.messages, msg] };
          return chat;
        }),
      );
      setActiveChat("you");
      window.setTimeout(() => {
        const base = initialChats()[0]!;
        void process(chat ?? { ...base, messages: [msg] }, msg);
      }, 60);
    },
    [process],
  );

  const startRecording = useCallback(async () => {
    audio.current?.pause();
    setPlaying(null);
    setActiveChat("you");
    await recorder.start(lang, !ai);
  }, [ai, lang, recorder]);

  const finishRecording = useCallback(async () => {
    const result = await recorder.stop();
    if (!result) return;
    if (result.duration < 1.2) {
      setJob({ run: ++runRef.current, chatId: "you", msgId: "short", stage: "listen", duration: 0, waitAudio: false, problem: "no_speech" });
      return;
    }
    addOwn({ id: `you-${Date.now()}`, from: "customer", kind: "vn", at: wibClock(Date.now()), audio: result.url, duration: result.duration, peaks: result.peaks, blob: result.blob, speech: result.speech });
  }, [addOwn, recorder]);

  const sendText = useCallback(
    (text: string) => {
      const clean = text.trim().slice(0, 600);
      if (clean.length < 3) return;
      addOwn({ id: `you-${Date.now()}`, from: "customer", kind: "text", at: wibClock(Date.now()), text: clean });
    },
    [addOwn],
  );

  const playDemo = useCallback(() => {
    const chat = chats.find((c) => c.id === "ratna")!;
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => void process(chat, chat.messages[0]!), 500);
  }, [chats, process]);

  const tryVoice = useCallback(() => {
    setActiveChat("you");
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const currentOrder = useMemo(() => {
    if (job?.order) return orders.find((o) => o.id === job.order!.id) ?? job.order;
    return undefined;
  }, [job, orders]);

  const jobTime = job && playing === job.msgId ? time : job?.waitAudio === false || job?.stage !== "listen" ? Number.POSITIVE_INFINITY : 0;

  return (
    <>
      <div className="concept">
        <span className="concept-tag">{t.conceptTag}</span>
        <span className="concept-text">{t.conceptText}</span>
        <a href={STUDIO_URL} target="_blank" rel="noopener">
          {t.conceptCta} <b>ADFA STONES →</b>
        </a>
      </div>
      <Header t={t} lang={lang} ai={ai} onLang={switchLang} />
      <main>
        <Hero t={t} onPlay={playDemo} onRecord={tryVoice} />
        <section id="demo" className="stage-wrap" aria-label="Demo">
          <div className="stage">
            <Phone
              t={t}
              lang={lang}
              ai={ai}
              chats={chats}
              activeChat={activeChat}
              onChat={setActiveChat}
              playing={playing}
              time={time}
              onPlay={play}
              onProcess={(chat, msg) => void process(chat, msg)}
              job={job}
              processed={processed}
              orders={orders}
              replies={replies}
              recorder={recorder}
              onRecord={() => void startRecording()}
              onStopRecord={() => void finishRecording()}
              onCancelRecord={recorder.cancel}
              onText={sendText}
            />
            <Pipeline t={t} lang={lang} job={job} time={jobTime} playing={Boolean(job && playing === job.msgId)} onSkip={skipAudio} onReplay={() => job && chats.find((c) => c.id === job.chatId) && void process(chats.find((c) => c.id === job.chatId)!, chats.find((c) => c.id === job.chatId)!.messages.find((m) => m.id === job.msgId)!)} />
            <Ticket t={t} lang={lang} order={job?.stage === "ticket" || job?.stage === "done" ? currentOrder : undefined} building={job?.stage === "ticket"} confirmed={Boolean(currentOrder && replies[currentOrder.id])} onConfirm={confirmOrder} />
          </div>
        </section>
        <Board t={t} lang={lang} orders={orders} onAdvance={advance} onReset={resetDemo} />
        <How t={t} />
        <Why t={t} />
        <Cta t={t} />
      </main>
      <Footer t={t} />
    </>
  );
}
