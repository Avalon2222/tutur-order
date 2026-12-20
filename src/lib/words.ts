import type { Word } from "./types.ts";

/** Without word timings, spread the words evenly (only used for the highlight). */
export function spreadWords(text: string, duration = 0): Word[] {
  const parts = text.split(/\s+/).filter(Boolean);
  const per = duration > 0 ? duration / Math.max(1, parts.length) : 0.32;
  const round = (value: number) => Math.round(value * 100) / 100;
  return parts.map((part, i) => [round(i * per), round((i + 1) * per), part]);
}
