import { shapes, templateIds } from "./shapes";
// Local PC squad file adapter. Format references:
// github.com/Alexy-Lin/FC26-Squads-Editor and github.com/ViniMacacari/eafc-db-kit
// Preserve record counts, native indexes, trailing game data and unchanged tables.
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let v = i << 24;
  for (let j = 0; j < 8; j++) v = (v << 1) ^ (v < 0 ? 0x04c11db7 : 0);
  return v;
});
function requireFile(
  ok: unknown,
  reason = "Unsupported squad file. Use a fresh FC 26 PC Squads save.",
): asserts ok {
  if (!ok) throw new Error(reason);
}
const slots =
  "MVLC zWHI SfCW Ncmk Povf wjrR RaOP OhyJ WCfU FJbC qhEx ZaUj UTxV HYBP xckU SfAa PmFc MlJq EyUf bxkp hozK yrvw fySi gxCc iVHj xODp cHyr jMiF bXPw ocLy ILuX HQyJ WJDv FCTp LaCu EZGA VgjC GjzQ SAKJ NDOL fyAg AFka BwJM KrFy cnUF DkET CtBV Juxb VNUO uOEg mdlt deBn".split(
    " ",
  );
const duties = "hPku FVzk WiRV xcde LfBw WLKn fBiX TxVD".split(" ");
const special = new Set([78, 111, 383, 2028, 2092, 2136, 2240, 2255]);
type Field = { start: number; size: number };
export type Pick = { id: number; name: string; ovr: number; role: string };
export function squadFile(input: Uint8Array) {
  const bytes = new Uint8Array(input),
    v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u = (p: number) => v.getUint32(p, true),
    h = (p: number) => v.getUint16(p, true);
  const str = (p: number, n: number) =>
    new TextDecoder().decode(bytes.subarray(p, p + n)).split("\0")[0];
  function crc(a: number, b: number) {
    let c = -1;
    for (let j = a; j < b; j++) c = (c << 8) ^ crcTable[(c >>> 24) ^ bytes[j]];
    return c >>> 0;
  }
  const db = 1178;
  requireFile(
    bytes.length > db + 30 &&
      bytes.length < 40000000 &&
      str(0, 8) === "FBCHUNKS" &&
      str(1126, 16) === "SaveType_Squads" &&
      u(db) === 0x08004244 &&
      bytes[db + 4] === 0,
  );
  const end = db + u(db + 8),
    count = u(db + 16),
    base = db + 28 + 8 * count;
  requireFile(
    end <= bytes.length &&
      count < 500 &&
      count > 10 &&
      crc(db, db + 20) === u(db + 20) &&
      crc(db + 24, base - 4) === u(base - 4),
  );
  const dirs = new Map<string, number>();
  for (let i = db + 24; i < base - 4; i += 8)
    dirs.set(str(i, 4), base + u(i + 4));
  const changed = new Map<number, number>();
  function table(key: string) {
    const a = dirs.get(key)!;
    requireFile(a >= base && a + 36 < end);
    const z = Math.min(end, ...[...dirs.values()].filter((o) => o > a)) - 4;
    const len = u(a + 4),
      fields = bytes[a + 24],
      offset = a + 36 + 16 * fields,
      rows = h(a + 18);
    requireFile(
      rows <= h(a + 16) &&
        len > 0 &&
        offset + len * rows <= z &&
        u(a + 32) === crc(a, a + 32) &&
        crc(a + 36, z) === u(z),
      "Unsupported or damaged table " +
        key +
        ". Try a fresh in-game squad save.",
    );
    const fs = new Map<string, Field>();
    for (let j = a + 36; j < offset; j += 16)
      fs.set(str(j + 8, 4), { start: u(j + 4), size: u(j + 12) });
    function addr(i: number, k: string) {
      const f = fs.get(k);
      requireFile(
        i >= 0 && i < rows && f && f.size > 0 && f.start + f.size <= len * 8,
      );
      return {
        p: offset + len * i + (f.start >> 3),
        s: f.start % 8,
        b: f.size,
      };
    }
    function get(i: number, k: string) {
      const { p, s, b } = addr(i, k);
      requireFile(b + s <= 31);
      return (u(p) >>> s) & ((1 << b) - 1);
    }
    function put(i: number, k: string, n: number) {
      const { p, s, b } = addr(i, k);
      requireFile(Number.isInteger(n) && n >= 0 && b + s <= 31 && n < 2 ** b);
      if (n === get(i, k)) return;
      v.setUint32(p, (u(p) & ~(((1 << b) - 1) << s)) | (n << s), true);
      changed.set(a, z);
    }
    function raw(i: number, k: string, value?: Uint8Array) {
      const { p, s, b } = addr(i, k);
      requireFile(s === 0 && b % 8 === 0);
      if (value) {
        requireFile(value.length === b / 8);
        bytes.set(value, p);
        changed.set(a, z);
      }
      return bytes.slice(p, p + b / 8);
    }
    function label(i: number) {
      const { p, b } = addr(i, "AUsv");
      return str(p, b / 8);
    }
    return {
      get,
      put,
      raw,
      label,
      rows: Array.from({ length: rows }, (_, i) => i),
    };
  }
  const teams = table("lyxL"),
    links = table("RrqT"),
    sheets = table("AGmV"),
    plans = table("ONtg"),
    players = table("CZUM"),
    leagues = table("qdZF");
  const index = (t: typeof teams, k: string, low = 1) =>
    new Map(t.rows.map((r) => [t.get(r, k) + low, r]));
  const team = index(teams, "mCXg"),
    sheet = index(sheets, "mCXg"),
    player = index(players, "ykFq", 0);
  const league = new Map(
    leagues.rows.map((r) => [
      leagues.get(r, "mCXg") + 1,
      leagues.get(r, "aQrQ") + 1,
    ]),
  );
  const club = (r: number) => links.get(r, "mCXg") + 1;
  const normal = (id: number) =>
    league.has(id) && !special.has(league.get(id)!) && id !== 111596;
  const members = new Map<number, number[]>();
  for (const r of links.rows) {
    const id = club(r);
    if (!members.has(id)) members.set(id, []);
    members.get(id)!.push(r);
  }
  const roster = (id: number) =>
    members.get(id)!.map((r) => links.get(r, "ykFq"));
  const options = [...team]
    .filter(
      ([id]) =>
        normal(id) &&
        league.get(id) !== 382 &&
        sheet.has(id) &&
        members.has(id),
    )
    .map(([id, r]) => ({
      id,
      name: teams.label(r),
      gender: teams.get(r, "EveZ"),
      size: members.get(id)!.length,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const forms = table("mDGw");
  const position =
    "ZzVx CEZz nNch cGsr aCho BBlW ksMI fvcy TMpL sPtx FuLD".split(" ");
  const role = "zNhB itIV dxGV kFjd ClfN DRSl MZIF VhxR vJyM mdLk qaaV".split(
    " ",
  );
  const xy =
    "XjPa Eozk yMyn NPOx pFxE mytG wKsR PJwT TzCW Iwmo usnj RnDB ZBMA CCIK gWJN fdNX DahS MhRc uBQf lCgp jIiE cLmS".split(
      " ",
    );
  const roleByNumber =
    "GK _ _ RB CB CB CB LB _ CDM CDM CDM RM CM CM CM LM CAM CAM CAM _ _ _ RW ST ST ST LW".split(
      " ",
    );
  function layout(id: number, shape: number, picks: Pick[], write: boolean) {
    const tid = templateIds[shape];
    const source = forms.rows.find(
      (r) => forms.get(r, "mCXg") === 1 && forms.get(r, "oHkj") === tid,
    );
    const dest = forms.rows.find((r) => forms.get(r, "mCXg") === id + 2);
    const candidates = plans.rows.filter(
      (r) => plans.get(r, "mCXg") === id + 1,
    );
    const plan =
      candidates.find((r) => plans.get(r, "AwZu") % 5 === 2) ?? candidates[0];
    requireFile(
      source !== undefined && dest !== undefined && plan !== undefined,
      "This club or save lacks a native formation record. Try another club or squad update.",
    );
    const roles = shapes[shape][1].split(/[ /]/);
    const lineup: number[] = [],
      numbers: number[] = [];
    // Native rows run from right to left within a position group. The pitch
    // is shown from the manager’s perspective with the left side first.
    for (let i = 0; i < 11; i++) {
      const num = forms.get(source, position[i]) + (i ? 1 : 0);
      const j = roles.lastIndexOf(roleByNumber[num]);
      requireFile(
        j >= 0,
        "The saved template differs from " +
          shapes[shape][0] +
          ". Export stopped.",
      );
      roles[j] = "";
      lineup.push(picks[j].id);
      numbers.push(num);
    }
    function integer(tbl: typeof forms, r: number, k: string, value: number) {
      if (write) tbl.put(r, k, value);
      requireFile(
        tbl.get(r, k) === value,
        "Formation data mismatch. Export stopped.",
      );
    }
    function copy(tbl: typeof forms, r: number, k: string) {
      const src = forms.raw(source!, k);
      const actual = tbl.raw(r, k, write ? src : undefined);
      requireFile(
        src.every((b, i) => actual[i] === b),
        "Formation coordinate mismatch.",
      );
    }
    for (const k of ["LGsF", "XsCF", "yYmh", "Gtld"]) copy(forms, dest, k);
    integer(forms, dest, "QraJ", forms.get(source, "QraJ"));
    integer(forms, dest, "eDrl", tid + 1);
    integer(plans, plan, "CeOS", 1);
    for (const k of ["nFPu", "jMjY", ...role]) {
      const v = forms.get(source, k);
      integer(forms, dest, k, v);
      integer(plans, plan, k, v);
    }
    for (const k of xy) {
      copy(forms, dest, k);
      copy(plans, plan, k);
    }
    for (let i = 0; i < 11; i++) {
      integer(forms, dest, position[i], numbers[i] - (i ? 1 : 0));
      integer(plans, plan, position[i], numbers[i] + 1);
      integer(plans, plan, slots[i], lineup[i] + 1);
    }
    return { lineup, numbers };
  }
  function verify(id: number, picks: Pick[], shape: number) {
    const { lineup, numbers } = layout(id, shape, picks, false);
    const row = sheet.get(id)!;
    const linksByPlayer = new Map(
      members.get(id)!.map((r) => [links.get(r, "ykFq"), r]),
    );
    const expected = lineup.concat(picks.slice(11).map((p) => p.id));
    for (const [i, pid] of expected.entries()) {
      requireFile(
        sheets.get(row, slots[i]) === pid + 1,
        "Player order check failed.",
      );
      if (i < 11)
        requireFile(
          links.get(linksByPlayer.get(pid)!, "vjla") === numbers[i],
          "Position check failed.",
        );
    }
  }
  function apply(
    id: number,
    picks: Pick[],
    match: boolean,
    shape: number,
    subs = 9,
  ) {
    const target = options.find((o) => o.id === id),
      n = picks.length;
    requireFile(
      target && n >= 11 && n <= target.size,
      "Choose a club with enough slots for the full draft.",
    );
    const ids = picks.map((p) => p.id),
      want = new Set(ids);
    requireFile(want.size === n, "Duplicate player in draft.");
    const source = new Map<number, number[]>();
    for (const r of links.rows) {
      const pid = links.get(r, "ykFq");
      if (want.has(pid) && normal(club(r)))
        source.set(pid, [...(source.get(pid) || []), r]);
    }
    // Edited saves may retain secondary club links. Resolve these only if
    // one active default sheet uniquely identifies the player.
    const issues: string[] = [];
    for (const p of picks) {
      const record = player.get(p.id);
      if (record === undefined) {
        issues.push(p.name + " is missing from this save");
        continue;
      }
      if (players.get(record, "EveZ") !== target.gender) {
        issues.push(p.name + " cannot join this club category");
        continue;
      }
      const rows = source.get(p.id) ?? [];
      if (!rows.length) {
        issues.push(p.name + " has no eligible club link in this save");
        continue;
      }
      if (rows.length === 1) continue;
      const listed = rows.filter((r) => {
        const row = sheet.get(club(r));
        return (
          row !== undefined &&
          slots.some((k) => sheets.get(row, k) - 1 === p.id)
        );
      });
      if (listed.length === 1) source.set(p.id, listed);
      else
        issues.push(
          p.name +
            " has conflicting club links (" +
            rows.map((r) => teams.label(team.get(club(r))!)).join(", ") +
            ") and no unique team-sheet match",
        );
    }
    requireFile(
      !issues.length,
      issues.join(". ") + ". Try a fresh squad save. No file was written.",
    );
    const old = roster(id),
      row = sheet.get(id)!,
      order = slots.map((k) => sheets.get(row, k) - 1).filter((i) => i > 0);
    requireFile(
      new Set(old).size === old.length &&
        order.length >= 11 &&
        order.length <= old.length &&
        new Set(order).size === old.length &&
        order.every((i) => old.includes(i)),
      "This club has a nonstandard team sheet. Choose another club.",
    );
    order.push(...old.filter((pid) => !order.includes(pid)));
    const outside = ids.filter((i) => !old.includes(i));
    const displaced = order
      .filter((i) => !want.has(i))
      .slice(0, outside.length);
    const extras = order.filter((i) => !want.has(i) && !displaced.includes(i));
    const moves = new Map<number, Map<number, number>>();
    function map(t: number, from: number, to: number) {
      if (!moves.has(t)) moves.set(t, new Map());
      moves.get(t)!.set(from, to);
    }
    const pref = (pid: number) => players.get(player.get(pid)!, "wZQU");
    for (const pid of outside) {
      const r = source.get(pid)![0],
        pos = pref(pid);
      let i = displaced.findIndex((x) => pref(x) === pos);
      if (i < 0)
        i = displaced.findIndex((x) => (pref(x) === 0) === (pos === 0));
      const other = displaced.splice(Math.max(0, i), 1)[0];
      map(club(r), pid, other);
    }
    const { lineup, numbers } = layout(id, shape, picks, true);
    const linkById = new Map(
      members.get(id)!.map((r) => [links.get(r, "ykFq"), r]),
    );
    for (const [i, pid] of order.entries())
      links.put(
        linkById.get(pid)!,
        "vjla",
        i < 11 ? numbers[i] : i < 11 + subs ? 28 : 29,
      );
    const next = [...lineup, ...ids.slice(11), ...extras];
    order.forEach((pid, i) => map(id, pid, next[i]));
    for (const [t, changes] of moves) {
      for (const r of members.get(t)!) {
        const oldId = links.get(r, "ykFq");
        if (changes.has(oldId)) links.put(r, "ykFq", changes.get(oldId)!);
      }
      function refs(tbl: typeof teams, r: number, keys: string[]) {
        for (const k of keys) {
          const replace = changes.get(tbl.get(r, k) - 1);
          if (replace !== undefined) tbl.put(r, k, replace + 1);
        }
      }
      if (sheet.has(t))
        refs(sheets, sheet.get(t)!, [
          ...slots,
          ...duties,
          "aNgZ",
          "aoQg",
          "bveC",
          "cTCk",
          "sdHe",
          "ohUP",
        ]);
      if (team.has(t)) refs(teams, team.get(t)!, duties);
      for (const r of plans.rows)
        if (plans.get(r, "mCXg") - 1 === t) refs(plans, r, slots.slice(0, 11));
      requireFile(
        new Set(roster(t)).size === members.get(t)!.length,
        "Conflicting club membership. Try another club.",
      );
    }
    for (let i = 0; i < next.length; i++)
      sheets.put(row, slots[i], next[i] + 1);
    for (let i = next.length; i < slots.length; i++)
      sheets.put(row, slots[i], 0);
    verify(id, picks, shape);
    if (match)
      for (const p of picks) players.put(player.get(p.id)!, "UERs", p.ovr - 1);
    requireFile(
      next.every(
        (pid, i) =>
          sheets.get(row, slots[i]) - 1 === pid && roster(id).includes(pid),
      ),
    );
    return { name: target.name, moved: outside.length, extras: extras.length };
  }
  function finish() {
    for (const [a, z] of changed) v.setUint32(z, crc(a + 36, z), true);
    const stop = bytes.indexOf(0, 18);
    if (stop >= 23 && stop < 118) {
      bytes.fill(0, 18, stop);
      bytes.set(new TextEncoder().encode("Draft"), 18);
    }
    bytes.fill(0, 1142, 1150);
    return bytes;
  }
  return {
    options,
    apply,
    verify,
    finish,
    roster,
    rating: (pid: number) => players.get(player.get(pid)!, "UERs") + 1,
  };
}
