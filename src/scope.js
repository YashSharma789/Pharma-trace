// A participant sees current custody, incoming offers and its own past transfers.
export function workspace(s, actor) {
  const role = s.orgs.find((o) => o.account === actor)?.role ?? -1;
  if (role === 0) return s;
  const empty = { ...s, orgs: [], packs: [], batches: [], events: [], alerts: [] };
  if (role < 1) return empty;
  const mine = new Set(s.batches.filter((b) => b.actor === actor).map((b) => b.batch));
  const packs = s.packs.filter(
    (p) => mine.has(p.batch) || p.holder === actor || p.pending === actor,
  );
  const visible = new Set(packs.map((p) => p.batch));
  const batches = s.batches
    .filter((b) => visible.has(b.batch))
    .map((b) => ({ ...b, count: packs.filter((p) => p.batch === b.batch).length }));
  const events = s.events.filter(
    (e) =>
      mine.has(e.batch) ||
      [e.account, e.actor, e.sender, e.recipient].includes(actor) ||
      (visible.has(e.batch) && ['Registered', 'Recalled'].includes(e.type)),
  );
  const related = new Set([
    actor,
    ...packs.flatMap((p) => [p.holder, p.pending]),
    ...events.flatMap((e) => [e.actor, e.sender, e.recipient]),
  ]);
  const orgs = s.orgs.filter((o) => related.has(o.account) || o.role === role + 1);
  return { ...empty, packs, batches, events, orgs };
}
