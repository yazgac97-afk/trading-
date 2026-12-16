// Training modes. Reference = the game exactly as on the original site; Coach = hints, explanations and
// adaptive difficulty; Custom = every parameter open. Results from different modes are stored under different
// labels so they are never mixed in best/average statistics.
import { createContext, useCallback, useContext, useRef } from 'react';
import { logAttempt, newSession, type Attempt, type Mode } from './attempts';
import { markActive } from './persist';
import type { B } from '../catalog';

export type { Mode };
export const MODES: { id: Mode; name: B; desc: B }[] = [
  { id: 'reference', name: ['Reference', 'Referans'], desc: ['Original settings, scoring and timing as on the source site. Results comparable with the original.', 'Kaynak sitedeki orijinal ayarlar, puanlama ve süre. Sonuçlar orijinal ile karşılaştırılabilir.'] },
  { id: 'coach', name: ['Coach', 'Koç'], desc: ['Enhancement: hints, the fastest method after each answer, mistake correction and adaptive difficulty. Clock pauses while you read.', 'Geliştirme: ipuçları, her cevaptan sonra en hızlı yöntem, hata düzeltme ve uyarlanabilir zorluk. Okurken saat durur.'] },
  { id: 'custom', name: ['Custom', 'Özel'], desc: ['Enhancement: set question count, time limits, ranges, scoring and feedback yourself, and save configurations.', 'Geliştirme: soru sayısı, süre limitleri, aralıklar, puanlama ve geri bildirimi kendiniz ayarlayın, ayarları kaydedin.'] },
];
export const modeTag = (m: Mode) => (m === 'coach' ? 'Coach' : m === 'custom' ? 'Custom' : '');
/** History label with the mode in front (reference labels stay as they always were). */
export const withMode = (m: Mode, label: string) => (m === 'reference' ? label : `${modeTag(m)} · ${label}`);

export const ModeCtx = createContext<{ mode: Mode; gameId: string }>({ mode: 'reference', gameId: '' });
export const useMode = () => useContext(ModeCtx).mode;

/** Logger for one run: every call records one answered question with its response time. */
export function useAttemptLog(gameId?: string) {
  const ctx = useContext(ModeCtx);
  const sid = useRef(newSession());
  const g = gameId || ctx.gameId;
  const started = useRef(false);
  return useCallback((a: Omit<Attempt, 'ts' | 'g' | 'm' | 's'>) => {
    if (!started.current) { started.current = true; markActive({ s: sid.current, g, m: ctx.mode, ts: Date.now() }); }
    logAttempt({ ...a, ts: Date.now(), g, m: ctx.mode, s: sid.current });
  }, [g, ctx.mode]);
}
