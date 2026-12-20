"use client";

import { useEffect, useRef, useState } from "react";
import { seconds } from "@/lib/format";
import type { Strings } from "@/lib/i18n";
import type { Lang, Order } from "@/lib/types";
import { CheckIcon, DoubleCheck, KeyboardIcon, MicIcon, PauseIcon, PlayIcon, SendIcon, SparkIcon } from "./icons";
import type { Chat, Job, Msg } from "./model";
import { MAX_SECONDS, useRecorder } from "./useRecorder";

type Props = {
  t: Strings;
  lang: Lang;
  ai: boolean | null;
  chats: Chat[];
  activeChat: string;
  onChat: (id: string) => void;
  playing: string | null;
  time: number;
  onPlay: (msg: Msg) => void;
  onProcess: (chat: Chat, msg: Msg) => void;
  job: Job | null;
  processed: Record<string, string>;
  orders: Order[];
  replies: Record<string, string[]>;
  recorder: ReturnType<typeof useRecorder>;
  onRecord: () => void;
  onStopRecord: () => void;
  onCancelRecord: () => void;
  onText: (text: string) => void;
};

/** WhatsApp *bold* and line breaks, nothing else. */
function WaText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <span key={i}>
          {line.split(/(\*[^*\n]+\*)/g).map((part, k) => (part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <b key={k}>{part.slice(1, -1)}</b> : <span key={k}>{part}</span>))}
          {i < lines.length - 1 && <br />}
        </span>
      ))}
    </>
  );
}

function Wave({ peaks, progress, live }: { peaks: number[]; progress: number; live?: boolean }) {
  return (
    <span className={`wave ${live ? "wave-live" : ""}`}>
      {peaks.map((p, i) => (
        <i key={i} className={i / peaks.length < progress ? "on" : ""} style={{ height: `${Math.max(12, Math.round(p * 100))}%` }} />
      ))}
    </span>
  );
}

function Avatar({ chat, size = 34, label }: { chat: Chat; size?: number; label: string }) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: chat.id === "you" ? "linear-gradient(135deg,#5af5b4,#16a571)" : chat.color }} aria-hidden="true">
      {chat.id === "you" ? <MicIcon size={Math.round(size * 0.5)} /> : label}
    </span>
  );
}

export function Phone(props: Props) {
  const { t, lang, chats, activeChat, onChat, playing, time, onPlay, onProcess, job, processed, orders, replies, recorder } = props;
  const chat = chats.find((c) => c.id === activeChat) ?? chats[0]!;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const recording = recorder.state === "recording" || recorder.state === "starting";
  const name = (c: Chat) => (c.id === "you" ? t.you : c.name);

  const orderFor = (msg: Msg) => {
    const id = processed[msg.id];
    return id ? orders.find((o) => o.id === id) : undefined;
  };

  const messageCount = chat.messages.length + chat.messages.reduce((n, m) => n + (replies[processed[m.id] || ""]?.length || 0), 0);
  useEffect(() => {
    const el = body.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messageCount, activeChat, recording, job?.stage]);

  return (
    <div className="phone-col">
      <div className="chatlist" role="tablist" aria-label={t.inbox}>
        {chats.map((c) => {
          const done = c.messages.some((m) => processed[m.id]);
          return (
            <button key={c.id} type="button" role="tab" aria-selected={c.id === activeChat} className={`chatlist-item ${c.id === activeChat ? "active" : ""}`} onClick={() => onChat(c.id)}>
              <Avatar chat={c} size={30} label={c.initials} />
              <span className="chatlist-text">
                <b>{name(c)}</b>
                <small>{c.id === "you" ? t.youPersona : c.persona[lang]}</small>
              </span>
              {done ? (
                <span className="chatlist-done" title={t.processed}>
                  <CheckIcon size={11} />
                </span>
              ) : c.id !== "you" ? (
                <span className="chatlist-badge">1</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="phone" aria-label="WhatsApp">
        <div className="phone-notch" aria-hidden="true" />
        <div className="wa-top">
          <Avatar chat={chat} size={36} label={chat.initials} />
          <div className="wa-top-text">
            <b>{name(chat)}</b>
            <small>{recording ? t.recording : chat.id === "you" ? t.youPersona : chat.persona[lang]}</small>
          </div>
          <span className="wa-biz" title={t.bizSub}>
            {t.bizName}
          </span>
        </div>

        <div className="wa-body" ref={body}>
          <div className="wa-day">{t.today}</div>
          {chat.id === "you" && chat.messages.length === 0 && !recording && (
            <div className="wa-hint">
              <b>{t.youPersona}</b>
              <span>{t.sayHint}</span>
              <ul>
                {t.tryLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <small>{t.limitNote}</small>
            </div>
          )}
          {chat.messages.map((msg) => {
            const order = orderFor(msg);
            const active = job?.msgId === msg.id;
            const busy = active && job && job.stage !== "done" && job.stage !== "ticket" && !job.problem;
            const isPlaying = playing === msg.id;
            const progress = isPlaying && msg.duration ? time / msg.duration : active && job && job.stage !== "listen" ? 1 : 0;
            const shopReplies = order ? replies[order.id] || [] : [];
            return (
              <div key={msg.id} className="wa-group">
                <div className={`bubble bubble-in ${msg.kind === "vn" ? "bubble-vn" : ""}`}>
                  {msg.kind === "vn" ? (
                    <div className="vn">
                      <button type="button" className="vn-play" onClick={() => onPlay(msg)} aria-label={isPlaying ? "Pause" : "Play"}>
                        {isPlaying ? <PauseIcon /> : <PlayIcon />}
                      </button>
                      <div className="vn-main">
                        <Wave peaks={msg.peaks || []} progress={progress} />
                        <span className="vn-meta">
                          <span>{seconds(isPlaying ? time : msg.duration || 0)}</span>
                          <span>{msg.at}</span>
                        </span>
                      </div>
                      <Avatar chat={chat} size={30} label={chat.initials} />
                    </div>
                  ) : (
                    <p className="bubble-text">
                      {msg.text}
                      <span className="bubble-time">{msg.at}</span>
                    </p>
                  )}
                </div>
                <div className="vn-action">
                  {order && !busy ? (
                    <span className="chip chip-done">
                      <CheckIcon size={12} /> {t.processed} · {order.code}
                    </span>
                  ) : busy ? (
                    <span className="chip chip-busy">
                      <span className="spinner" /> {t.processing}
                    </span>
                  ) : (
                    <button type="button" className="chip chip-go" onClick={() => onProcess(chat, msg)}>
                      <SparkIcon size={13} /> {t.process}
                    </button>
                  )}
                </div>
                {shopReplies.map((text, i) => (
                  <div key={i} className={`bubble ${i === 0 ? "bubble-out" : "bubble-in"} pop`}>
                    <p className="bubble-text">
                      <WaText text={text} />
                      <span className="bubble-time">
                        {msg.at} {i === 0 && <DoubleCheck />}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            );
          })}
          {recording && (
            <div className="bubble bubble-in rec-live">
              <div className="rec-head">
                <span className="rec-dot" /> {t.recording} {seconds(recorder.elapsed)} / {seconds(MAX_SECONDS)}
              </div>
              <Wave peaks={recorder.levels.length ? recorder.levels : [0.1]} progress={1} live />
              {recorder.liveText && <p className="rec-text">“{recorder.liveText}”</p>}
            </div>
          )}
          {chat.id === "you" && job?.chatId === "you" && job.problem && <p className="wa-warn">{t.noSpeech}</p>}
          {recorder.error && chat.id === "you" && <p className="wa-warn">{recorder.error === "denied" ? t.micDenied : t.micMissing}</p>}
        </div>

        <div className="wa-compose">
          {recording ? (
            <>
              <button type="button" className="compose-btn ghost" onClick={props.onCancelRecord}>
                {t.cancelRec}
              </button>
              <div className="compose-rec">
                <span className="rec-dot" /> {seconds(recorder.elapsed)}
              </div>
              <button type="button" className="compose-mic stop" onClick={props.onStopRecord} aria-label={t.stopRec}>
                <SendIcon />
              </button>
            </>
          ) : typing ? (
            <form
              className="compose-form"
              onSubmit={(event) => {
                event.preventDefault();
                props.onText(draft);
                setDraft("");
                setTyping(false);
              }}
            >
              <button type="button" className="compose-btn ghost icon" onClick={() => setTyping(false)} aria-label={t.holdToRecord}>
                <MicIcon size={18} />
              </button>
              <textarea value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={t.typePlaceholder} rows={2} maxLength={600} aria-label={t.typeInstead} />
              <button type="submit" className="compose-mic" disabled={draft.trim().length < 3} aria-label={t.sendText}>
                <SendIcon />
              </button>
            </form>
          ) : (
            <>
              <button type="button" className="compose-btn ghost icon" onClick={() => (onChat("you"), setTyping(true))} aria-label={t.typeInstead} title={t.typeInstead}>
                <KeyboardIcon />
              </button>
              <button type="button" className="compose-field" onClick={() => (onChat("you"), setTyping(true))}>
                {t.typeInstead}
              </button>
              <button type="button" className="compose-mic" onClick={props.onRecord} aria-label={t.holdToRecord} title={t.holdToRecord}>
                <MicIcon />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
