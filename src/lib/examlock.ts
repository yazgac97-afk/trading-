// Exam protection, enforced where AI context and actions are produced (not by a prompt):
// while a Reference-mode run is in progress the AI gets no context and may take no action.
export interface ActiveRun { g: string; m: string; ts: number; s?: string }
export function activeReferenceRun(): ActiveRun | null {
  try {
    const a = JSON.parse(localStorage.getItem('spreaddesk.v1.active') || 'null') as ActiveRun | null;
    if (a && a.m === 'reference' && Date.now() - a.ts < 3 * 3600_000) return a;
  } catch { /* none */ }
  return null;
}
export const examLocked = () => activeReferenceRun() !== null;
