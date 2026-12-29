export type Round = { remaining: string[]; played: string[]; failed: string[]; history: string[] };

function shuffle(list: string[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function restore(ids: string[], saved?: Partial<Round>): Round {
  const missing = new Set(ids);
  const valid = (list?: string[]) => (Array.isArray(list) ? list.filter((id) => ids.includes(id)) : []);
  const take = (list?: string[]) => valid(list).filter((id) => missing.delete(id));
  const played = take(saved?.played),
    failed = take(saved?.failed),
    remaining = take(saved?.remaining);
  if (!saved) return { played, failed, remaining: shuffle([...missing]), history: [] };
  for (const id of missing) remaining.splice(Math.floor(Math.random() * (remaining.length + 1)), 0, id);
  return { played, failed, remaining, history: valid(saved?.history).slice(-100) };
}

export function next(q: Round, ids: string[], last?: string) {
  if (!q.remaining.length && q.played.length) {
    q.remaining = shuffle([...new Set(ids)]);
    q.failed = [];
    q.played = [];
    if (q.remaining.length > 1 && q.remaining[0] === last) {
      const j = 1 + Math.floor(Math.random() * (q.remaining.length - 1));
      [q.remaining[0], q.remaining[j]] = [q.remaining[j], q.remaining[0]];
    }
  }
  return q.remaining[0];
}

export function started(q: Round, id: string, back = false) {
  q.remaining = q.remaining.filter((x) => x !== id);
  q.failed = q.failed.filter((x) => x !== id);
  if (!q.played.includes(id)) q.played.push(id);
  if (back && q.history.at(-2) === id) q.history.pop();
  if (q.history.at(-1) !== id) q.history.push(id);
  q.history = q.history.slice(-100);
}

export function failed(q: Round, id: string) {
  q.remaining = q.remaining.filter((x) => x !== id);
  if (!q.played.includes(id) && !q.failed.includes(id)) q.failed.push(id);
}
