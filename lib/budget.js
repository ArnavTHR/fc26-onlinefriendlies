import { prices, roles, roleIndex } from "./prices.js";
const byRole = new Map(roles.map((role) => [role, []]));
const cheap = [];
for (let i = 0; i < prices.length; i++) {
  if (prices[i] >= 70) continue;
  cheap.push(i);
  byRole.get(roles[roleIndex.charCodeAt(i) - 65]).push(i);
}
const roleOf = (id) => roles[roleIndex.charCodeAt(id) - 65];
function randomFree(pool, used) {
  const free = pool.filter((id) => !used.has(id));
  return free[crypto.getRandomValues(new Uint32Array(1))[0] % free.length];
}
// Complete exhausted squads in the same atomic room update as the purchase.
export function settle(s, preferred, shapes) {
  const size = 11 + s.subs,
    used = new Set(s.picks);
  for (const side of [preferred, 1 - preferred]) {
    const team = s.teams[side];
    if (
      team.length >= size ||
      prices.some((cost, id) => cost <= s.balance[side] && !used.has(id))
    )
      continue;
    const missing = shapes[s.shapes?.[side] ?? 0][1].split(/[ /]/);
    for (const id of team.slice(0, 11)) {
      const index = missing.indexOf(roleOf(id));
      if (index >= 0) missing.splice(index, 1);
    }
    if (missing.includes("GK"))
      missing.unshift(...missing.splice(missing.indexOf("GK"), 1));
    while (team.length < size) {
      const role = team.length < 11 ? missing.shift() : null;
      const id =
        randomFree(byRole.get(role) ?? cheap, used) ?? randomFree(cheap, used);
      used.add(id);
      team.push(id);
      s.picks.push(id);
      s.free.push(id);
    }
  }
  s.turn =
    [preferred, 1 - preferred].find((i) => s.teams[i].length < size) ?? -1;
}
export function purchase(s, me, id, shapes) {
  if (prices[id] > s.balance[me]) return false;
  s.balance[me] -= prices[id];
  s.teams[me].push(id);
  s.picks.push(id);
  settle(s, 1 - me, shapes);
  return true;
}

export function restoreDraft(s, shapes) {
  if (s.first < 0) return;
  const [a, b] = s.teams.map((t) => t.length);
  const preferred = a === b ? s.first : a < b ? 0 : 1;
  if (s.balance) {
    s.balance = s.teams.map(
      (team) =>
        s.budget -
        team.reduce(
          (sum, id) => sum + (s.free.includes(id) ? 0 : prices[id]),
          0,
        ),
    );
    settle(s, preferred, shapes);
  } else s.turn = preferred;
}
export function nextClassic(s, me) {
  const [a, b] = s.teams.map((t) => t.length);
  s.turn = a === b ? 1 - me : a < b ? 0 : 1;
}
