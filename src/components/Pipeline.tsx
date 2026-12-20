"use client";

import { Fragment } from "react";
import { seconds } from "@/lib/format";
import type { Strings } from "@/lib/i18n";
import type { Lang, Mark, MarkKind } from "@/lib/types";
import { SparkIcon } from "./icons";
import type { Job } from "./model";

const ORDER: MarkKind[] = ["item", "qty", "fix", "note", "address", "time", "payment", "name"];

function Highlighted({ text, marks }: { text: string; marks: Mark[] }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  let index = 0;
  const sorted = [...marks].sort((a, b) => a.span[0] - b.span[0] || b.span[1] - a.span[1]);
  for (const mark of sorted) {
    const [start, end] = mark.span;
    if (start < at || end <= start) continue;
    if (start > at) out.push(<Fragment key={`t${at}`}>{text.slice(at, start)}</Fragment>);
    out.push(
      <mark key={`m${start}`} className={`hl hl-${mark.kind}`} style={{ animationDelay: `${index * 70}ms` }}>
        {text.slice(start, end)}
      </mark>,
    );
    index++;
    at = end;
  }
  if (at < text.length) out.push(<Fragment key={`t${at}`}>{text.slice(at)}</Fragment>);
  return <>{out}</>;
}

export function Pipeline({ t, job, time, playing, onSkip, onReplay }: { t: Strings; lang?: Lang; job: Job | null; time: number; playing: boolean; onSkip: () => void; onReplay: () => void }) {
  const stage = job?.stage;
  const stepState = (step: number) => {
    if (!job) return "todo";
    const current = stage === "listen" ? 0 : stage === "understand" ? 1 : 2;
    if (stage === "done") return "done";
    return step < current ? "done" : step === current ? "now" : "todo";
  };
  const steps = [
    { title: t.stepListen, sub: t.stepListenSub, ms: job?.sttMs },
    { title: t.stepUnderstand, sub: t.stepUnderstandSub, ms: stage !== "listen" ? job?.nluMs : undefined },
    { title: t.stepTicket, sub: t.stepTicketSub },
  ];
  const sourceLabel = job?.source === "whisper" ? `${t.liveWhisper}${job.sttModel ? ` · ${job.sttModel}` : ""}` : job?.source === "browser" ? t.browserStt : job?.source === "typed" ? t.typed : t.savedTranscript;
  const kinds = job?.extraction ? ORDER.filter((kind) => job.extraction!.marks.some((m) => m.kind === kind)) : [];
  const peaks = job?.peaks || [];
  const progress = job && job.duration ? Math.min(1, (Number.isFinite(time) ? time : job.duration) / job.duration) : 1;

  return (
    <div className="pipe" aria-live="polite">
      <div className="pipe-head">
        <h2>
          <SparkIcon /> {t.pipeTitle}
        </h2>
        {job && (stage === "done" || stage === "ticket") && (
          <button type="button" className="link-btn" onClick={onReplay}>
            ↺ {t.replay}
          </button>
        )}
      </div>

      <ol className="steps">
        {steps.map((step, i) => (
          <li key={step.title} className={`step step-${stepState(i)}`}>
            <span className="step-dot">{stepState(i) === "done" ? "✓" : i + 1}</span>
            <span className="step-text">
              <b>{step.title}</b>
              <small>{step.ms !== undefined && step.ms >= 40 && stepState(i) === "done" ? t.timing(step.ms) : step.sub}</small>
            </span>
          </li>
        ))}
      </ol>

      {!job && (
        <div className="pipe-idle">
          <div className="idle-orb" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${i * 120}ms` }} />
            ))}
          </div>
          <p>{t.pipeIdle}</p>
        </div>
      )}

      {job && job.audio && peaks.length > 0 && (
        <div className={`bigwave ${stage === "listen" && playing ? "is-playing" : ""}`}>
          <div className="bigwave-bars">
            {peaks.map((p, i) => (
              <i key={i} className={i / peaks.length < progress ? "on" : ""} style={{ height: `${Math.max(10, Math.round(p * 100))}%` }} />
            ))}
            <span className="playhead" style={{ left: `${progress * 100}%` }} />
          </div>
          <div className="bigwave-meta">
            <span>
              {seconds(Number.isFinite(time) ? time : job.duration)} / {seconds(job.duration)}
            </span>
            {stage === "listen" && playing && (
              <button type="button" className="link-btn" onClick={onSkip}>
                {t.skip} ⏭
              </button>
            )}
          </div>
        </div>
      )}

      {job && (
        <div className="transcript">
          <div className="transcript-head">
            <span>{t.transcript}</span>
            {job.transcript ? <span className="tag">{sourceLabel}</span> : <span className="tag tag-wait">{t.processing}</span>}
          </div>
          <p className="transcript-text">
            {!job.transcript && !job.problem && (
              <span className="shimmer">
                <i />
                <i />
                <i />
              </span>
            )}
            {job.problem && <span className="muted">{t.noSpeech}</span>}
            {job.transcript && !job.extraction &&
              (job.words || []).map((word, i) => (
                <span key={i} className={`w ${word[0] <= time ? "said" : ""} ${word[0] <= time && word[1] > time ? "now" : ""}`} style={!Number.isFinite(time) ? { animationDelay: `${Math.min(i * 28, 1400)}ms` } : undefined}>
                  {word[2]}{" "}
                </span>
              ))}
            {job.transcript && job.extraction && <Highlighted text={job.transcript} marks={job.extraction.marks} />}
          </p>
          {job.extraction && (
            <div className="legend">
              <span className="legend-title">{t.legend}:</span>
              {kinds.map((kind) => (
                <span key={kind} className={`legend-chip hl-${kind}`}>
                  {t.marks[kind]}
                </span>
              ))}
              <span className={`engine engine-${job.engine}`}>
                {job.engine === "ai" ? `✦ ${t.engineAi}${job.nluModel ? ` · ${job.nluModel.replace(/^.*\//, "")}` : ""}` : `⚙ ${t.engineQuick}`}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
