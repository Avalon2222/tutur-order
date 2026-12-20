import { samples } from "@/data/samples";
import type { Extraction, Order, Sample, Word } from "@/lib/types";

export type Msg = {
  id: string;
  from: "customer" | "shop";
  kind: "vn" | "text";
  at: string;
  audio?: string;
  duration?: number;
  peaks?: number[];
  text?: string;
  /** For the visitor's own recordings. */
  blob?: Blob;
  speech?: string;
};

export type Chat = {
  id: string;
  name: string;
  color: string;
  initials: string;
  persona: { id: string; en: string };
  sample?: Sample;
  messages: Msg[];
};

export type Stage = "listen" | "understand" | "ticket" | "done";
export type TranscriptSource = "whisper" | "saved" | "browser" | "typed";

export type Job = {
  run: number;
  chatId: string;
  msgId: string;
  stage: Stage;
  audio?: string;
  duration: number;
  peaks?: number[];
  /** Waiting for the audio to finish before moving on. */
  waitAudio: boolean;
  transcript?: string;
  words?: Word[];
  source?: TranscriptSource;
  sttMs?: number;
  sttModel?: string;
  extraction?: Extraction;
  engine?: "ai" | "quick";
  nluMs?: number;
  nluModel?: string;
  order?: Order;
  problem?: "no_speech";
};

export function initialChats(): Chat[] {
  const fromSamples: Chat[] = samples.map((sample) => ({
    id: sample.id,
    name: sample.name,
    color: sample.color,
    initials: sample.initials,
    persona: sample.persona,
    sample,
    messages: [{ id: `${sample.id}-vn`, from: "customer", kind: "vn", at: sample.receivedAt, audio: sample.audio, duration: sample.duration, peaks: sample.peaks }],
  }));
  return [{ id: "you", name: "", color: "#2ee59d", initials: "", persona: { id: "", en: "" }, messages: [] }, ...fromSamples];
}

export const STORAGE_KEY = "tutur:v1";

export type Saved = { orders: Order[]; seq: number; processed: Record<string, string>; replies: Record<string, string[]> };
