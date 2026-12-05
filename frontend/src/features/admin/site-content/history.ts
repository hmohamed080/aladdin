/** Undo and redo of the draft. Changes with the same key in quick succession (typing in one field) are one step. */
export type History<T> = { past: T[]; present: T; future: T[]; key: string | null; at: number };

const LIMIT = 100;
const SAME_STEP_MS = 800;

export const historyOf = <T>(present: T): History<T> => ({ past: [], present, future: [], key: null, at: 0 });

export function record<T>(h: History<T>, next: T, key: string | null, now: number): History<T> {
  if (next === h.present) return h;
  const merge = key !== null && key === h.key && now - h.at < SAME_STEP_MS;
  return { past: merge ? h.past : [...h.past, h.present].slice(-LIMIT), present: next, future: [], key, at: now };
}

export function undo<T>(h: History<T>): History<T> {
  const previous = h.past[h.past.length - 1];
  return previous === undefined ? h : { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future], key: null, at: 0 };
}

export function redo<T>(h: History<T>): History<T> {
  const [next, ...rest] = h.future;
  return next === undefined ? h : { past: [...h.past, h.present], present: next, future: rest, key: null, at: 0 };
}
