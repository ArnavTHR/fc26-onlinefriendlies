import { upgrade } from "../lib/roster.js";
import { restoreDraft, nextClassic } from "../lib/budget.js";
import { purchase, settle } from "../lib/budget.js";
import { shapes } from "../lib/shapes.js";
import { count } from "../lib/count.js";
async function draft(req, db) {
  const reply = (x) =>
    Response.json(x, { headers: { "Cache-Control": "no-store" } });
  const error = (error2) => reply({ error: error2 });
  if (req.method !== "POST") return error("Use POST");
  const {
    roster,
    action,
    token,
    code,
    name,
    subs,
    res,
    budget,
    id,
    other,
    shape,
    order,
    base,
  } = await req.json();
  if (roster !== 7)
    return error("The roster changed. Refresh this page to continue.");
  if (typeof token !== "string" || !/^[a-f0-9-]{36}$/.test(token))
    return error("Invalid session");
  const clean = String(name || "")
    .trim()
    .slice(0, 20);
  if (["create", "join"].includes(action) && !clean)
    return error("Enter your name");
  if (action === "create") {
    if (
      !Number.isInteger(subs) ||
      !Number.isInteger(res) ||
      subs < 0 ||
      subs > 12 ||
      res < 0 ||
      res > 12
    )
      return error("Use 0\u201312 substitutes and reserves");
    if (
      budget != null &&
      (!Number.isSafeInteger(budget) || budget < 1 || res !== 0)
    )
      return error("Use positive whole points and zero reserves");
    for (let attempt = 0; attempt < 5; attempt++) {
      const key = crypto.randomUUID().slice(0, 8).toUpperCase();
      const state = {
        roster: 7,
        ...(budget == null
          ? {}
          : { budget, balance: [budget, budget], free: [], turn: -1 }),
        code: key,
        names: [clean],
        tokens: [token],
        subs,
        res,
        first: -1,
        picks: [],
        teams: [[], []],
      };
      if (!(await db.create(key, JSON.stringify(state)))) continue;
      return reply({ ...state, tokens: void 0, me: 0 });
    }
    return error("Please retry creating the room.");
  }
  if (!/^[A-F0-9]{8}$/.test(code))
    return error("Check the 8-character room code");
  const raw = await db.get(code);
  if (!raw) return error("Room not found. Check the code.");
  const s = JSON.parse(raw);
  let me = s.tokens.indexOf(token),
    changed = false;
  if (s.roster !== 7) {
    upgrade(s);
    restoreDraft(s, shapes);
    changed = true;
  }
  if (action === "join" && me < 0) {
    if (s.names.length === 2)
      return error("Room full. Reopen it in the original browser.");
    s.tokens.push(token);
    s.names.push(clean);
    s.first = crypto.getRandomValues(new Uint8Array(1))[0] % 2;
    me = 1;
    if (s.balance) settle(s, s.first, shapes);
    changed = true;
  }
  if (me < 0) return error("Join the room first");
  const team = s.teams[me];
  if (action === "pick") {
    if (
      s.first < 0 ||
      s.picks.length >= 2 * (11 + s.subs + s.res) ||
      (s.turn ?? (s.first + s.picks.length) % 2) !== me
    )
      return error("It\u2019s not your turn");
    if (!Number.isInteger(id) || id < 0 || id >= count || s.picks.includes(id))
      return error("Player unavailable");
    if (s.balance) {
      if (!purchase(s, me, id, shapes))
        return error("Not enough points for this player.");
    } else {
      team.push(id);
      s.picks.push(id);
      nextClassic(s, me);
    }
    changed = true;
  }
  if (action === "lineup") {
    if (
      !Number.isInteger(shape) ||
      !shapes[shape] ||
      !Array.isArray(order) ||
      order.length !== team.length ||
      new Set(order).size !== team.length ||
      order.some((x) => !team.includes(x))
    )
      return error("Invalid squad. Reopen the formation board.");
    if (JSON.stringify(team) !== JSON.stringify(base))
      return error("Your squad changed. Reopen the formation board.");
    s.shapes ??= [0, 0];
    s.shapes[me] = shape;
    s.teams[me] = order;
    changed = true;
  }
  if (action === "swap") {
    const a = team.indexOf(id),
      b = team.indexOf(other);
    if (a < 0 || b < 0) return error("Select two of your players");
    team[a] = other;
    team[b] = id;
    changed = true;
  }
  if (changed) {
    const result = await db.update(code, raw, JSON.stringify(s));
    if (!result) return error("Room changed. Please retry.");
  }
  return reply({ ...s, tokens: void 0, me });
}
let ready;
async function serve(request, db) {
  if (
    request.method !== "POST" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return Response.json({ error: "Send JSON by POST." }, { status: 400 });
  try {
    ready ??= db.init();
    await ready;
    return await draft(request, db);
  } catch (error) {
    ready = void 0;
    return Response.json(
      { error: "Draft unavailable. Check database setup or retry." },
      { status: 503 },
    );
  }
}
export { draft, serve };
