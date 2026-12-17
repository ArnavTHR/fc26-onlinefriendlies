const shapes = [
  ["4-3-3 Attack", "LW ST RW/CAM/CM CM/LB CB CB RB/GK", "ERdC?K8%vCBG"],
  ["4-4-2 Flat", "ST ST/LM CM CM RM/LB CB CB RB/GK", "U4t4rYkcfRk"],
  ["4-2-3-1 Wide", "ST/LM CAM RM/CDM CDM/LB CB CB RB/GK", "LYjrB3tT1Hfo"],
  ["5-4-1 Flat", "ST/LM CM CM RM/LB CB CB CB RB/GK", "%8oC5C7UZRi"],
  ["4-2-1-3", "LW ST RW/CAM/CDM CDM/LB CB CB RB/GK", "BZdBinRRLHdR"],
  ["4-1-2-1-2 Narrow", "ST ST/CAM/CM CM/CDM/LB CB CB RB/GK", "pwCtqtBxznF5"],
  ["5-2-1-2", "ST ST/CAM/CM CM/LB CB CB CB RB/GK", "hs6DE6JnsjB"],
  ["3-4-2-1", "ST/CAM CAM/LM CM CM RM/CB CB CB/GK", "f46F?txvpfzc"],
  ["4-4-1-1 Midfield", "ST/CAM/LM CM CM RM/LB CB CB RB/GK", "7JV$CB7BF3nM"],
  ["4-2-2-2", "ST ST/CAM CAM/CDM CDM/LB CB CB RB/GK", "zgM9UdP79xPT"],
  ["3-1-4-2", "ST ST/LM CM CM RM/CDM/CB CB CB/GK", ""],
  ["3-4-1-2", "ST ST/CAM/LM CM CM RM/CB CB CB/GK", ""],
  ["3-4-3 Flat", "LW ST RW/LM CM CM RM/CB CB CB/GK", ""],
  ["3-5-2", "ST ST/CAM/LM CDM CDM RM/CB CB CB/GK", ""],
  ["4-1-2-1-2 Wide", "ST ST/CAM/LM RM/CDM/LB CB CB RB/GK", ""],
  ["4-1-3-2", "ST ST/LM CM RM/CDM/LB CB CB RB/GK", ""],
  ["4-1-4-1", "ST/LM CM CM RM/CDM/LB CB CB RB/GK", ""],
  ["4-2-3-1 Narrow", "ST/CAM CAM CAM/CDM CDM/LB CB CB RB/GK", ""],
  ["4-2-4", "LW ST ST RW/CM CM/LB CB CB RB/GK", ""],
  ["4-3-1-2", "ST ST/CAM/CM CM CM/LB CB CB RB/GK", ""],
  ["4-3-2-1", "ST/CAM CAM/CM CM CM/LB CB CB RB/GK", ""],
  ["4-3-3 Flat", "LW ST RW/CM CM CM/LB CB CB RB/GK", ""],
  ["4-3-3 Holding", "LW ST RW/CM CM/CDM/LB CB CB RB/GK", ""],
  ["4-3-3 Defend", "LW ST RW/CM/CDM CDM/LB CB CB RB/GK", ""],
  ["4-4-2 Holding", "ST ST/LM CDM CDM RM/LB CB CB RB/GK", ""],
  ["4-5-1 Attack", "ST/CAM CAM/LM CM RM/LB CB CB RB/GK", ""],
  ["4-5-1 Flat", "ST/LM CM CM CM RM/LB CB CB RB/GK", ""],
  ["5-2-3", "LW ST RW/CM CM/LB CB CB CB RB/GK", ""],
  ["5-3-2 Holding", "ST ST/CM CM/CDM/LB CB CB CB RB/GK", ""],
];
const templateIds = [
  11, 16, 4, 33, 36, 15, 29, 24, 18, 13, 22, 23, 25, 27, 14, 1, 2, 3, 5, 6, 7,
  8, 9, 10, 17, 21, 20, 30, 31,
];
function fit(ids, slots, pos, alternatives = () => []) {
  const cache = /* @__PURE__ */ new Map();
  function solve(mask, index) {
    if (index === 11) return { score: 0, order: [] };
    if (cache.has(mask)) return cache.get(mask);
    let best = { score: -Infinity, order: [] };
    const role = slots[index];
    ids.slice(0, 11).forEach((id, i) => {
      if (mask & (1 << i)) return;
      const p = pos(id);
      const cost =
        p === role
          ? 100
          : alternatives(id).includes(role)
            ? 88
            : p === "GK" || role === "GK"
              ? -200
              : [
                    "LW LM",
                    "RW RM",
                    "CM CDM CAM",
                    "LB CB RB",
                    "LW RW ST",
                    "LM RM",
                    "LB LM",
                    "RB RM",
                    "CDM CB",
                  ].some(
                    (g) =>
                      g.split(" ").includes(p) && g.split(" ").includes(role),
                  )
                ? 20
                : 0;
      const rest = solve(mask | (1 << i), index + 1);
      if (cost + rest.score > best.score)
        best = { score: cost + rest.score, order: [id, ...rest.order] };
    });
    cache.set(mask, best);
    return best;
  }
  return ids.length < 11 ? ids : [...solve(0, 0).order, ...ids.slice(11)];
}
export { fit, shapes, templateIds };
