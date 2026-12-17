import type { Room, P } from "./page";
import { shapes, fit } from "../lib/shapes";
export function blank(): Room {
  return {
    code: "SOLO",
    names: ["My squad"],
    me: 0,
    first: 0,
    subs: 9,
    res: 5,
    teams: [[], []],
    picks: [],
    shapes: [0, 0],
  };
}
export function edit(s: Room, players: P[], action: string, d: any): Room {
  const a = s.teams[0].slice();
  let shape = s.shapes?.[0] ?? 0;
  if (action === "pick") {
    if (a.length >= 11 + s.subs + s.res || a.includes(d.id)) return s;
    a.push(d.id);
  } else if (action === "remove") {
    if (!a.includes(d.id)) return s;
    a.splice(a.indexOf(d.id), 1);
  } else if (action === "swap") {
    const i = a.indexOf(d.id),
      j = a.indexOf(d.other);
    if (i < 0 || j < 0) return s;
    [a[i], a[j]] = [a[j], a[i]];
  } else if (action === "lineup") {
    shape = d.shape;
    a.splice(0, a.length, ...d.order);
  } else if (action === "example" && !a.length) {
    const names = [
      "Vini Jr.",
      "Cristiano Ronaldo",
      "Lionel Messi",
      "Jude Bellingham",
      "Pedri",
      "Vitinha",
      "LB",
      "Virgil van Dijk",
      "CB",
      "Achraf Hakimi",
      "Thibaut Courtois",
    ];
    for (const n of names) {
      const id = players.findIndex(
        ([name, , pos, , , g], i) =>
          g === "M" && !a.includes(i) && (name === n || pos === n),
      );
      if (id < 0) throw Error("Test player missing");
      a.push(id);
    }
    return edit(s, players, "lineup", {
      shape,
      order: fit(a, shapes[shape][1].split(/[ /]/), (i) => players[i][2]),
    });
  }
  return { ...s, teams: [a, []], picks: a, shapes: [shape, 0] };
}
