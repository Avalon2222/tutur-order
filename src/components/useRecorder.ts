"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";

export const MAX_SECONDS = 45;

export type Recording = { blob: Blob; url: string; duration: number; peaks: number[]; speech: string; mime: string };

type SpeechResultList = { length: number; [index: number]: { isFinal: boolean; 0: { transcript: string } } };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: SpeechResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function speechCtor(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
  return w.SpeechRecognition || w.webkitSpeechRecognition;
}

export function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

export function canRecognise(): boolean {
  return Boolean(speechCtor());
}

function pickMime(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const type of options) if (MediaRecorder.isTypeSupported?.(type)) return type;
  return "";
}

/**
 * Records a voice note with MediaRecorder and, when asked, runs the browser's own
 * speech recognition at the same time (used when AI mode is off). Levels feed the
 * live waveform.
 */
export function useRecorder() {
  const [state, setState] = useState<"idle" | "starting" | "recording" | "error">("idle");
  const [error, setError] = useState<"denied" | "missing" | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [liveText, setLiveText] = useState("");
  const parts = useRef<{
    recorder?: MediaRecorder;
    stream?: MediaStream;
    context?: AudioContext;
    chunks: Blob[];
    started: number;
    peaks: number[];
    speech?: SpeechRecognitionLike;
    finalText: string;
    interim: string;
    timer?: number;
    raf?: number;
    resolve?: (r: Recording | null) => void;
    cancelled: boolean;
  }>({ chunks: [], started: 0, peaks: [], finalText: "", interim: "", cancelled: false });

  const cleanup = useCallback(() => {
    const p = parts.current;
    if (p.timer) window.clearInterval(p.timer);
    if (p.raf) cancelAnimationFrame(p.raf);
    p.stream?.getTracks().forEach((track) => track.stop());
    p.context?.close().catch(() => undefined);
    try {
      p.speech?.abort();
    } catch {
      /* already stopped */
    }
    p.speech = undefined;
    p.stream = undefined;
    p.context = undefined;
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const stop = useCallback((): Promise<Recording | null> => {
    const p = parts.current;
    if (!p.recorder || p.recorder.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      p.resolve = resolve;
      try {
        p.speech?.stop();
      } catch {
        /* ignore */
      }
      // give the recogniser a moment to deliver its last words
      window.setTimeout(() => p.recorder?.state !== "inactive" && p.recorder?.stop(), 350);
    });
  }, []);

  const start = useCallback(
    async (lang: Lang, withSpeech: boolean) => {
      if (!canRecord()) {
        setError("missing");
        setState("error");
        return false;
      }
      setError(null);
      setState("starting");
      setLiveText("");
      setLevels([]);
      setElapsed(0);
      const p = parts.current;
      p.chunks = [];
      p.peaks = [];
      p.finalText = "";
      p.interim = "";
      p.cancelled = false;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      } catch {
        setError("denied");
        setState("error");
        return false;
      }
      p.stream = stream;
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined);
      p.recorder = recorder;
      recorder.ondataavailable = (event) => event.data.size && p.chunks.push(event.data);
      recorder.onstop = () => {
        const duration = (Date.now() - p.started) / 1000;
        const type = recorder.mimeType || mime || "audio/webm";
        const blob = new Blob(p.chunks, { type });
        const speech = `${p.finalText} ${p.interim}`.replace(/\s+/g, " ").trim();
        const bars = 40;
        const peaks: number[] = [];
        const step = Math.max(1, p.peaks.length / bars);
        for (let i = 0; i < bars; i++) {
          const slice = p.peaks.slice(Math.floor(i * step), Math.floor((i + 1) * step));
          peaks.push(slice.length ? Math.max(...slice) : 0.1);
        }
        const max = Math.max(0.05, ...peaks);
        cleanup();
        setState("idle");
        const result = p.cancelled ? null : { blob, url: URL.createObjectURL(blob), duration, peaks: peaks.map((v) => Math.round((v / max) * 100) / 100), speech, mime: type };
        p.resolve?.(result);
        p.resolve = undefined;
      };

      try {
        const context = new AudioContext();
        const source = context.createMediaStreamSource(stream);
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        p.context = context;
        const data = new Uint8Array(analyser.fftSize);
        let last = 0;
        const tick = (time: number) => {
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (const value of data) sum += ((value - 128) / 128) ** 2;
          const level = Math.min(1, Math.sqrt(sum / data.length) * 4);
          if (time - last > 70) {
            last = time;
            p.peaks.push(level);
            setLevels((prev) => [...prev.slice(-47), level]);
          }
          p.raf = requestAnimationFrame(tick);
        };
        p.raf = requestAnimationFrame(tick);
      } catch {
        /* the waveform is decoration */
      }

      const Speech = withSpeech ? speechCtor() : undefined;
      if (Speech) {
        try {
          const speech = new Speech();
          speech.lang = lang === "en" ? "en-US" : "id-ID";
          speech.continuous = true;
          speech.interimResults = true;
          speech.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const result = event.results[i]!;
              if (result.isFinal) p.finalText = `${p.finalText} ${result[0].transcript}`.trim();
              else interim += ` ${result[0].transcript}`;
            }
            p.interim = interim.trim();
            setLiveText(`${p.finalText} ${p.interim}`.trim());
          };
          speech.onerror = () => undefined;
          speech.onend = () => {
            // Chrome stops after a pause; keep listening while recording
            if (p.recorder?.state === "recording" && p.speech === speech) {
              try {
                speech.start();
              } catch {
                /* ignore */
              }
            }
          };
          speech.start();
          p.speech = speech;
        } catch {
          p.speech = undefined;
        }
      }

      recorder.start(250);
      p.started = Date.now();
      setState("recording");
      p.timer = window.setInterval(() => {
        const seconds = (Date.now() - p.started) / 1000;
        setElapsed(seconds);
        if (seconds >= MAX_SECONDS) void stop();
      }, 200);
      return true;
    },
    [cleanup, stop],
  );

  const cancel = useCallback(() => {
    const p = parts.current;
    p.cancelled = true;
    if (p.recorder && p.recorder.state !== "inactive") p.recorder.stop();
    else cleanup();
    setState("idle");
  }, [cleanup]);

  return { state, error, elapsed, levels, liveText, start, stop, cancel };
}
