import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { draft } from "./server/room.js";
import { d1 } from "./server/storage.js";
import { shapes, fit } from "./lib/shapes.js";
import { count } from "./lib/count.js";

const read = (name) =>
  JSON.parse(readFileSync("public/" + name + ".json", "utf8"));
const ids = read("player-ids"),
  players = read("players");
assert.equal(count, players.length);
assert.equal(ids.length, count);
assert.equal(new Set(ids).size, count);
assert.equal(players[ids.indexOf(158023)][0], "Lionel Messi");
for (const [, layout] of shapes) {
  const roles = layout.split(/[ /]/);
  assert.equal(roles.length, 11);
  const order = fit(
    Array.from({ length: 18 }, (_, i) => i),
    roles,
    (i) => roles[10 - i],
  );
  assert.deepEqual(
    order.slice(0, 11).map((i) => roles[10 - i]),
    roles,
  );
  assert.deepEqual(order.slice(11), [11, 12, 13, 14, 15, 16, 17]);
}
console.log("Roster and formation checks passed.");
export async function testRoom(store) {
  await store.init();
  const keys = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  let code;
  async function send(i, action, data = {}) {
    const req = new Request("https://example.org/api/draft", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        roster: 7,
        action,
        token: keys[i],
        name: "Manager " + i,
        code,
        subs: 9,
        res: 5,
        ...data,
      }),
    });
    const response = await (await draft(req, store)).json();
    assert.equal(response.tokens, undefined);
    return response;
  }
  assert.equal(count, 18511);
  assert(players.every((p) => p[5] === "M"));
  assert((await send(0, "create", { roster: 6 })).error);
  for (const points of [false, true]) {
    code = points ? "ABCD0901" : "ABCD0902";
    await store.create(
      code,
      JSON.stringify({
        code,
        names: ["A", "B"],
        tokens: keys.slice(0, 2),
        first: 0,
        teams: [
          [2, 3],
          [1, 4],
        ],
        picks: [2, 1, 3, 4],
        subs: 7,
        res: 0,
        ...(points
          ? { balance: [318, 319], budget: 500, free: [], turn: 0 }
          : {}),
      }),
    );
    const migrated = await send(0, "sync");
    assert.deepEqual(migrated.teams, [[], [1, 2]]);
    assert.equal(players[2][0], "Ousmane Dembélé");
    if (points) assert.deepEqual(migrated.balance, [500, 319]);
    assert.equal(migrated.turn, 0);
    assert.deepEqual((await send(1, "sync")).teams, migrated.teams);
    const next = await send(0, "pick", { id: 0 });
    assert.equal(next.turn, points ? 1 : 0);
    assert((await send(next.turn, "pick", { id: count })).error);
  }
  code = (await send(0, "create")).code;
  assert.match(code, /^[0-9A-F]{8}$/);
  assert((await send(0, "pick", { id: 0 })).error);
  const { first } = await send(1, "join");
  assert([0, 1].includes(first));
  assert((await send(2, "join")).error);
  assert((await send(1 - first, "pick", { id: 0 })).error);
  const race = await Promise.all([
    send(first, "pick", { id: 0 }),
    send(first, "pick", { id: 0 }),
  ]);
  assert.equal(race.filter((r) => r.error).length, 1);
  assert((await send(1 - first, "pick", { id: 0 })).error);
  for (let i = 1; i < 50; i++)
    assert.equal(
      (await send((first + i) % 2, "pick", { id: i })).picks.length,
      i + 1,
    );
  assert((await send(first, "pick", { id: 50 })).error);
  const final = await send(first, "sync");
  const base = final.teams[first],
    order = base.slice().reverse();
  assert(
    (
      await send(first, "lineup", {
        base,
        shape: 1,
        order: final.teams[1 - first],
      })
    ).error,
  );
  assert.deepEqual(
    (await send(first, "lineup", { base, shape: 1, order })).teams[first],
    order,
  );
  assert.deepEqual((await send(1 - first, "sync")).teams[first], order);
  assert.equal(await store.update(code, "stale state", "bad write"), false);
  console.log(
    "50 picks, duplicate prevention, turn enforcement and lineup checks passed.",
  );
  code = (await send(0, "create", { budget: 150, subs: 9, res: 0 })).code;
  const a = (await send(1, "join")).first,
    b = 1 - a;
  const at = (rating, used = []) =>
    players.findIndex((p, i) => p[1] === rating && !used.includes(i));
  await send(a, "pick", { id: 1 });
  await send(b, "pick", { id: at(50) });
  const exhausted = await send(a, "pick", { id: at(59) });
  assert.equal(exhausted.balance[a], 0);
  assert.equal(exhausted.teams[a].length, 20);
  assert.equal(exhausted.turn, b);
  const consecutive = await send(b, "pick", { id: at(50, exhausted.picks) });
  assert.equal(consecutive.turn, b);
  const end = await send(b, "pick", { id: at(50, consecutive.picks) });
  assert.equal(end.turn, -1);
  assert.equal(end.free.length, 35);
  for (const budget of [-1, 0, 1.1, "500"]) {
    assert((await send(0, "create", { budget, res: 0 })).error);
  }
  assert((await send(0, "create", { budget: 500, res: 1 })).error);
  for (const budget of [500, 91, 1, 145, 2500]) {
    code = (await send(0, "create", { budget, subs: 7, res: 0 })).code;
    let state = await send(1, "join");
    if (budget === 1) assert.equal(state.free.length, 36);
    if (budget === 500) {
      const first = state.turn;
      state = await send(first, "pick", { id: 1, cost: 0 });
      assert.equal(state.balance[first], 409);
      assert((await send(first, "pick", { id: 2 })).error);
    }
    if (budget === 145) {
      const first = state.turn;
      state = await send(first, "pick", { id: 1 });
      state = await send(state.turn, "pick", { id: 0 });
      assert.equal(state.balance[first], 54);
      assert((await send(first, "pick", { id: 2 })).error);
    }
    while (state.turn !== -1) {
      const side = state.turn;
      const id = players.findIndex(
        (p, i) => !state.picks.includes(i) && p[1] <= state.balance[side],
      );
      assert(id >= 0);
      state = await send(side, "pick", { id });
      assert(!state.error);
    }
    assert.equal(state.picks.length, 36);
    assert.equal(new Set(state.picks).size, 36);
    assert(state.free.every((i) => players[i][1] < 70));
    for (let i = 0; i < 2; i++) {
      assert.equal(state.teams[i].length, 18);
      assert.equal(
        state.balance[i],
        budget -
          state.teams[i].reduce(
            (n, id) => n + (state.free.includes(id) ? 0 : players[id][1]),
            0,
          ),
      );
    }
    assert((await send(0, "pick", { id: 100 })).error);
    assert.deepEqual((await send(1, "sync")).teams, state.teams);
  }
  console.log(
    "Points, overspending, exhausted balances, automatic picks and reconnect passed.",
  );
}
// Simulate the D1 interface with a temporary in-memory SQLite database.
const sql = new DatabaseSync(":memory:");
const adapter = {
  prepare(query) {
    const stmt = sql.prepare(query);
    const bind = (...args) => ({
      run: () => ({ meta: stmt.run(...args) }),
      first: (key) => stmt.get(...args)?.[key],
    });
    return { bind, run: () => bind().run() };
  },
};
await testRoom(d1(adapter));
const store = d1(adapter);
assert.equal(shapes.length, 29);
const codes = new Set();
await Promise.all(
  Array.from({ length: 100 }, async (_, index) => {
    const keys = [crypto.randomUUID(), crypto.randomUUID()];
    const send = async (manager, action, code, id) =>
      (
        await draft(
          new Request("https://example.org/api/draft", {
            method: "POST",
            body: JSON.stringify({
              roster: 7,
              token: keys[manager],
              action,
              code,
              id,
              name: "Tester " + manager,
              subs: 7,
              res: 0,
            }),
          }),
          store,
        )
      ).json();
    const { code } = await send(0, "create");
    assert(!codes.has(code));
    codes.add(code);
    const { first } = await send(1, "join", code);
    assert([0, 1].includes(first));
    await send(first, "pick", code, index);
    assert.deepEqual((await send(1 - first, "sync", code)).picks, [index]);
  }),
);
console.log("100 isolated rooms passed");
sql.close();
const attributes = read("attributes");
assert.equal(attributes.length, count);
assert(
  attributes.every(
    (row) =>
      row.length === 6 &&
      row.every((n) => Number.isInteger(n) && n >= 0 && n <= 99),
  ),
);
assert.deepEqual(attributes[ids.indexOf(209331)], [89, 88, 86, 90, 45, 76]);
console.log("All six attributes validated across the player pool.");

import { prices, roles, roleIndex } from "./lib/prices.js";
const profiles = read("profiles");
assert.equal(profiles.length, players.length);
assert.deepEqual(profiles[ids.indexOf(209331)][0], ["RM", "RW"]);
players.forEach((p, i) => {
  assert.equal(p[1], prices[i]);
  assert.equal(p[2], roles[roleIndex.charCodeAt(i) - 65]);
  assert.equal(p[2], profiles[i][0][0]);
});
console.log("All positions, server prices and profile IDs aligned.");
