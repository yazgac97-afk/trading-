const KEY = "tradergym.sessions.v1";

export function loadSessions() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function recordSession(game, score, meta = {}) {
  const sessions = loadSessions();
  sessions.push({ game, score, meta, ts: Date.now() });
  localStorage.setItem(KEY, JSON.stringify(sessions));
  window.dispatchEvent(new Event("tradergym-stats"));
  return sessions;
}

export function clearSessions() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("tradergym-stats"));
}

export function summarize(sessions) {
  const byGame = {};
  for (const s of sessions) {
    if (!byGame[s.game]) byGame[s.game] = { n: 0, total: 0, best: -Infinity };
    const g = byGame[s.game];
    g.n += 1;
    g.total += s.score;
    g.best = Math.max(g.best, s.score);
  }
  return byGame;
}
