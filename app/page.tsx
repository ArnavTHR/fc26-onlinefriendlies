"use client";
import { upgrade, remap } from "../lib/roster";
import { useState as state, useEffect, useRef, useMemo } from "react";
import { MatchBall } from "./matchball";
import { usePickNotice } from "./notify";
const stats = ["PAC", "SHO", "PAS", "DRI", "DEF", "PHY"];
const keeper = ["DIV", "HAN", "KIC", "REF", "SPD", "POS"];
const statNames = [
  "Pace",
  "Shooting",
  "Passing",
  "Dribbling",
  "Defending",
  "Physicality",
];
const keeperNames = [
  "Diving",
  "Handling",
  "Kicking",
  "Reflexes",
  "Speed",
  "Positioning",
];
import {
  Volume2,
  VolumeX,
  CircleHelp,
  Plus,
  ArrowRight,
  Star,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  ArrowDown,
  ArrowUp,
  X,
  Users,
  LogOut,
  DoorOpen,
  SlidersHorizontal,
} from "lucide-react";
import { blank, edit } from "./solo";
import Board from "./board";
export type P = [
  string,
  number,
  string,
  string,
  string,
  string,
  string,
  string,
];
export type Room = {
  shapes?: number[];
  budget?: number;
  balance?: number[];
  free?: number[];
  turn?: number;
  code: string;
  names: string[];
  first: number;
  me: number;
  subs: number;
  res: number;
  picks: number[];
  teams: number[][];
};
const norm = (v: string) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("ø", "o");
const groups = ["GK", "CB LB RB", "CM CAM CDM LM RM", "ST LW RW"];
const group = (pos: string) =>
  groups.findIndex((g) => g.split(" ").includes(pos));
export default function Page() {
  const [players, set] = state<P[]>([]),
    [room, R] = state<Room | null>(null),
    [modal, M] = state(""),
    [pointsMode, setPointsMode] = state(false),
    [affordable, setAffordable] = state(true),
    [err, E] = state(""),
    [busy, B] = state(false),
    [stars, S] = state<number[]>([]),
    [fav, F] = state(false),
    [q, Q] = state(""),
    [pos, P] = state(""),
    [min, N] = state(0),
    [pg, A] = state(0),
    [desc, D] = state(true),
    [code, C] = state(""),
    [copied, K] = state(false),
    [selected, L] = state(-1),
    [swap, W] = state(-1),
    [side, T] = state(0),
    [resume, H] = state(""),
    [failed, Z] = state(false);
  const [attributes, attrs] = state<number[][]>([]),
    [metric, sort] = state(-1),
    [codeCopied, setCodeCopied] = state(false);
  const { notice, sound, toggle } = usePickNotice(room, players);
  const token = useRef(""),
    seq = useRef(0);
  const solo = room?.code === "SOLO";
  function openSolo() {
    seq.current++;
    B(false);
    T(0);
    W(-1);
    M("");
    E("");
    Q("");
    A(0);

    P("");
    N(0);
    F(false);
    const saved = JSON.parse(localStorage.soloV7 || "null");
    const legacy = JSON.parse(localStorage.soloV1 || "null");
    R(saved ?? (legacy ? upgrade(legacy) : blank()));
    history.replaceState(null, "", "/?solo=1");
  }
  function updateSolo(next: Room) {
    R(next);
    E("");
    M("");
    W(-1);
    try {
      localStorage.setItem("soloV7", JSON.stringify(next));
    } catch {
      E("Browser storage unavailable. Changes may not persist.");
    }
  }
  async function send(action: string, data: any = {}) {
    if (room?.code === "SOLO") {
      updateSolo(edit(room, players, action, data));
      if (action === "pick" && q) {
        Q("");
        A(0);
      }
      return;
    }
    const n = ++seq.current;
    if (action !== "sync") B(true);
    try {
      const res = await fetch("/api/draft", {
        signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roster: 7,
          action,
          token: token.current,
          code: room?.code,
          ...data,
        }),
      });
      const s = (await res.json()) as Room & { error?: string };
      if (n !== seq.current) return;
      if (s.error) {
        if (
          action === "join" &&
          data.name === "Manager" &&
          data.code === localStorage.lastRoom &&
          s.error.startsWith("Room not found")
        ) {
          localStorage.removeItem("lastRoom");
          H("");
          return;
        }
        E(s.error);
        return;
      }
      R(s);
      E("");
      localStorage.lastRoom = s.code;
      H(s.code);
      if (action !== "sync") {
        M("");
        W(-1);
        if (action !== "swap") {
          Q("");
          A(0);
        }
      }
      if (action === "join" || action === "create") {
        history.replaceState(null, "", location.pathname);
        T(s.me);
      }
    } catch {
      if (n === seq.current)
        E("Connection interrupted. Check your network and retry.");
    } finally {
      if (action !== "sync") B(false);
    }
  }
  useEffect(() => {
    fetch("/attributes.json?v=7")
      .then((r) => r.json() as Promise<number[][]>)
      .then(attrs)
      .catch(() => {});
    fetch("/players.json?v=7")
      .then((r) => r.json() as Promise<P[]>)
      .then(set)
      .catch(() => Z(true));
    token.current = localStorage.draftKey ||= crypto.randomUUID();
    S(
      localStorage.shortlistV7
        ? JSON.parse(localStorage.shortlistV7)
        : remap(JSON.parse(localStorage.shortlist || "[]")),
    );
    const key = new URLSearchParams(location.search).get("room")?.toUpperCase();
    H(localStorage.lastRoom || "");
    if (!key && new URLSearchParams(location.search).has("solo")) openSolo();
    else if (key && key !== localStorage.lastRoom) {
      C(key);
      M("Join room");
    } else if (localStorage.lastRoom)
      send("join", { code: localStorage.lastRoom, name: "Manager" });
  }, []);
  const total = room ? 11 + room.subs + room.res : 25,
    done = !!room && room.picks.length >= total * (solo ? 1 : 2),
    ready = room && room.first !== -1,
    turn = solo
      ? 0
      : ready
        ? (room.turn ?? (room.first + room.picks.length) % 2)
        : -1,
    mine = room && turn === room.me && !done;
  useEffect(() => {
    if (!room || solo || busy) return;
    let active = true,
      t: number,
      polling = false;
    const poll = async () => {
      if (!active || polling) return;
      polling = true;
      clearTimeout(t);
      await send("sync");
      polling = false;
      if (active) t = window.setTimeout(poll, done ? 6000 : 1500);
    };
    const focus = () => {
      if (!document.hidden) void poll();
    };
    document.addEventListener("visibilitychange", focus);
    t = window.setTimeout(poll, done ? 6000 : 1500);
    return () => {
      active = false;
      clearTimeout(t);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [room?.code, busy, done]);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") M("");
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  function copy() {
    navigator.clipboard
      .writeText(location.origin + "/?room=" + room!.code)
      .then(() => {
        K(true);
        setTimeout(() => K(false), 1800);
      })
      .catch(() => E("Share the room code manually."));
  }
  const left = room?.balance?.[room.me];
  const taken = new Set(room?.picks),
    query = norm(q.trim());
  const catalog = useMemo(
    () =>
      players.map(([name, , r, club, n, , l], id) => ({
        id,
        search: norm([name, club, n, l].join(" ")),
      })),
    [players],
  );
  const available = useMemo(() => {
    const list = catalog
      .filter(({ id, search }) => {
        const [, r, p] = players[id];
        return (
          (!fav || stars.includes(id)) &&
          (!pos || pos === p || pos === String(group(p))) &&
          r >= min &&
          (!query || search.includes(query))
        );
      })
      .map((x) => x.id);
    if (metric >= 0 && attributes.length)
      return list.sort(
        (a, b) =>
          (attributes[a][metric] - attributes[b][metric]) * (desc ? -1 : 1) ||
          a - b,
      );
    return desc ? list : list.reverse();
  }, [players, catalog, fav, stars, pos, min, query, desc, metric, attributes]);
  const limit =
    affordable &&
    left !== undefined &&
    !done &&
    room!.teams[room!.me].length < total;
  const ids = available.filter(
    (i) => !taken.has(i) && (!limit || players[i][1] <= left!),
  );
  const page = Math.min(pg, Math.max(0, Math.ceil(ids.length / 25) - 1));
  function select(value: string, fn: (v: string) => void, options: string[][]) {
    return (
      <label className="select">
        <select
          aria-label={options[0][1]}
          value={value}
          onChange={(e) => {
            fn(e.target.value);
            A(0);
          }}
        >
          {options.map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </label>
    );
  }
  const p = players[selected];
  const gk = pos === "0" || pos === "GK";
  function turnPage(next: number) {
    A(next);
    document.getElementById("ratings")?.scrollIntoView({ block: "start" });
  }
  function by(i: number) {
    sort(i);
    D(i === metric ? !desc : true);
    A(0);
  }
  function column(i: number, label: string, title: string) {
    return (
      <button
        key={i}
        title={title}
        aria-label={"Sort by " + title}
        disabled={i >= 0 && !attributes.length}
        className={
          (i < 0 ? "overall" : "stat") + (i === metric ? " sorted" : "")
        }
        onClick={() => by(i)}
      >
        {label}
        {metric === i && (desc ? <ArrowDown /> : <ArrowUp />)}
      </button>
    );
  }
  const last = room?.picks.filter((i) => !room.free?.includes(i)).at(-1);

  return (
    <>
      <header>
        <nav>
          <MatchBall />
          <strong>FC 26</strong>
          <span className="tag">DRAFT</span>
          {!room && (
            <div className="quick">
              <a href="#ratings">Player stats</a>
              <button onClick={openSolo}>Squad builder</button>
              {resume && (
                <button
                  className="resume"
                  onClick={() =>
                    send("join", { code: resume, name: "Manager" })
                  }
                >
                  Resume {resume}
                </button>
              )}
            </div>
          )}
          <div className="space" />
          <button
            className="speaker"
            onClick={toggle}
            aria-label={sound ? "Mute pick alerts" : "Enable pick alerts"}
            title={sound ? "Mute pick alerts" : "Enable pick alerts"}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button className="help" onClick={() => M("How to play")}>
            <CircleHelp size={18} />
            How to play
          </button>
          {room && (
            <button
              className="help"
              onClick={() => {
                if (!solo) return M("Exit room?");
                R(null);

                P("");
                N(0);
                Q("");
                A(0);
                W(-1);
                F(false);
                history.replaceState(null, "", "/");
              }}
            >
              <LogOut size={17} />
              Exit
            </button>
          )}
        </nav>
      </header>
      {!room && (
        <section className="matchday">
          <svg
            className="arcs"
            viewBox="0 0 1440 180"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="arc">
                <stop stopColor="#05383e" stopOpacity="0" />
                <stop offset=".36" stopColor="#0d7a82" />
                <stop offset=".64" stopColor="#14b8a6" />
                <stop offset="1" stopColor="#5eead4" />
              </linearGradient>
            </defs>
            {Array.from({ length: 22 }, (_, i) => (
              <path
                key={i}
                d={`M 220 ${202 + i * 4} Q ${616 + i * 10} ${236 - i * 15} 915 ${-92 + i * 3} T 1550 ${112 + i * 8}`}
              />
            ))}
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={`M 640 ${-145 + i * 8} Q 1070 ${438 - i * 10} 1490 ${18 + i * 4}`}
              />
            ))}
          </svg>
          <div className="match-wrap">
            <div>
              <h1>Player stats</h1>
              <p>
                EA SPORTS FC 26 <span>·</span>{" "}
                {players.length
                  ? players.length.toLocaleString("en-US") + " players"
                  : "Player ratings"}
              </p>
            </div>
            <div className="match-actions">
              <button
                className="primary"
                onClick={() => {
                  E("");
                  M("Create room");
                }}
              >
                Create room <ArrowRight />
              </button>
              <button
                className="outline"
                onClick={() => {
                  E("");
                  M("Join room");
                }}
              >
                Join room
              </button>
            </div>
          </div>
        </section>
      )}
      <main>
        {notice && (
          <div className="toast" role="status" key={notice}>
            <Check />
            {notice}
          </div>
        )}
        {err && !modal && <p role="alert">{err}</p>}
        {room && (
          <section className="hero live">
            <div className="heroText">
              <div className="eyebrow">
                {solo ? (
                  "SOLO MODE"
                ) : room ? (
                  <button
                    className="roomcode"
                    title="Copy room code"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(room.code);
                        setCodeCopied(true);
                        setTimeout(() => setCodeCopied(false), 1800);
                      } catch {
                        E("Copy the eight characters shown beside Room.");
                      }
                    }}
                  >
                    Room <b>{room.code}</b>
                    {codeCopied ? <Check /> : <Copy />}
                  </button>
                ) : (
                  "FC 26  /  HEAD TO HEAD"
                )}
              </div>
              <h1 key={room.picks.length + "-" + room.first}>
                {solo
                  ? "Squad builder"
                  : !room
                    ? "Draft room"
                    : done
                      ? "Draft complete"
                      : !ready
                        ? "Waiting for a friend"
                        : mine
                          ? "Your pick"
                          : room.names[turn] + "’s pick"}
              </h1>
              <p>
                {solo
                  ? room.picks.length +
                    " / " +
                    total +
                    " players · " +
                    (room.picks.length < 11
                      ? "Pick 11 to test PC export."
                      : "Ready to export from Team sheet.")
                  : !room
                    ? "Take turns picking players with a friend, or build your own XI."
                    : !ready
                      ? "Share the code above or send an invite link."
                      : done
                        ? total + " players per squad"
                        : "Pick " +
                          (room.picks.length + 1) +
                          " of " +
                          2 * total +
                          " · " +
                          room.names.join(" vs ")}
              </p>
              <div className="actions">
                {room ? (
                  <>
                    <button
                      className="primary"
                      disabled={!players.length}
                      onClick={() => M("Team sheet")}
                    >
                      <Users />
                      Team sheet
                    </button>{" "}
                    {solo ? (
                      <>
                        {!room.picks.length ? (
                          <button
                            className="outline"
                            disabled={!players.length}
                            onClick={() => send("example")}
                          >
                            Load test XI
                          </button>
                        ) : (
                          <button
                            className="outline"
                            onClick={() => M("Clear solo squad?")}
                          >
                            Clear squad
                          </button>
                        )}
                        <button
                          className="outline"
                          onClick={() => M("Squad size")}
                        >
                          Squad size
                        </button>
                      </>
                    ) : (
                      <>
                        <button className="outline" onClick={copy}>
                          {copied ? <Check /> : <Copy />}
                          {copied ? "Link copied" : "Copy invite link"}
                        </button>
                        <button
                          className="outline"
                          onClick={() => M("Pick history")}
                        >
                          Pick history
                        </button>
                        <button className="outline" onClick={openSolo}>
                          Build solo
                        </button>
                      </>
                    )}
                  </>
                ) : null}
              </div>
            </div>
          </section>
        )}
        {room?.balance && (
          <div className="wallet" aria-label="Points remaining">
            {room.balance.map((v, i) => {
              const filled = room.teams[i].filter((id) =>
                room.free?.includes(id),
              ).length;
              return (
                <div key={i} className={i === turn ? "spending" : ""}>
                  <strong>
                    {i === room.me ? "You" : room.names[i] || "Friend"}
                  </strong>
                  <b key={v}>
                    {v} <small>/ {room.budget} pts</small>
                  </b>
                  <progress max={room.budget} value={v} />
                  <small>
                    {room.teams[i].length}/{total} players
                    {filled ? " · " + filled + " auto-filled" : ""}
                  </small>
                </div>
              );
            })}
          </div>
        )}
        <div className={room ? "grid" : "grid lobby"}>
          <section className="pool" id="ratings">
            <div className="title">
              {room ? (
                <>
                  <h2>Available players</h2>
                  <small>{ids.length.toLocaleString("en-US")}</small>
                </>
              ) : (
                <div
                  className="categories"
                  role="group"
                  aria-label="Position groups"
                >
                  {[
                    "All players",
                    "Goalkeepers",
                    "Defenders",
                    "Midfielders",
                    "Forwards",
                  ].map((label, i) => {
                    const value = i ? String(i - 1) : "";
                    return (
                      <button
                        key={label}
                        aria-pressed={
                          pos === value || (i > 0 && group(pos) === i - 1)
                        }
                        onClick={() => {
                          P(value);
                          A(0);
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="space" />
              <button
                aria-label={fav ? "Show all players" : "Shortlist"}
                className={"short " + (fav ? "on" : "")}
                onClick={() => {
                  F(!fav);
                  A(0);
                }}
              >
                <Star size={17} fill={fav ? "currentColor" : "none"} />
                Shortlist {stars.length > 0 && "(" + stars.length + ")"}
              </button>
            </div>
            {left !== undefined &&
              !done &&
              room!.teams[room!.me].length < total && (
                <label className="afford">
                  <input
                    type="checkbox"
                    checked={affordable}
                    onChange={(e) => {
                      setAffordable(e.target.checked);
                      A(0);
                    }}
                  />
                  Show only affordable players · {left} pts left
                </label>
              )}
            <div className="filters">
              <label className="search">
                <Search size={19} />
                <input
                  aria-label="Search players"
                  value={q}
                  placeholder="Search by player, club or nation"
                  onChange={(e) => {
                    Q(e.target.value);
                    A(0);
                  }}
                />
                {q && (
                  <button onClick={() => Q("")}>
                    <X size={16} />
                  </button>
                )}
              </label>
              {select(pos, P, [
                ["", "All positions"],
                ["0", "Goalkeepers"],
                ["1", "Defenders"],
                ["2", "Midfielders"],
                ["3", "Forwards"],
                ...groups
                  .join(" ")
                  .split(" ")
                  .map((a) => [a, a]),
              ])}

              {select(
                String(min),
                (v) => N(+v),
                [0, 90, 85, 80, 75, 70, 60].map((v) => [
                  String(v),
                  v ? v + "+ OVR" : "All ratings",
                ]),
              )}
            </div>
            <div
              className="table"
              key={[pg, pos, min, metric, desc, fav].join("-")}
            >
              <div className="row head">
                <span className="rank" title="Overall ranking">
                  Rank
                </span>
                <span>Player</span>
                <span className="roleHead">Pos</span>
                {column(-1, "OVR", "Overall")}
                {(gk ? keeper : stats).map((x, i) =>
                  column(i, x, gk ? keeperNames[i] : statNames[i]),
                )}
                <span />
                {room && <span />}
              </div>
              {ids.slice(page * 25, page * 25 + 25).map((i, rowIndex) => {
                const [name, r, pos, club, n, , , flag] = players[i],
                  star = stars.includes(i);
                return (
                  <div
                    className="row"
                    key={i}
                    style={{
                      animationDelay: Math.min(rowIndex, 8) * 18 + "ms",
                    }}
                  >
                    <span className="rank">{i + 1}</span>
                    <button
                      className="name"
                      onClick={() => {
                        L(i);
                        M("Player details");
                      }}
                    >
                      <img src={"/flags/" + flag + ".svg"} title={n} alt={n} />
                      <span>
                        {name}
                        <small>{club}</small>
                      </span>
                    </button>
                    <span className={"pos c" + group(pos)}>{pos}</span>
                    <b className={"rating " + (r < 80 ? "low" : "")}>{r}</b>
                    {stats.map((label, j) => (
                      <span
                        className={"stat " + (metric === j ? "current" : "")}
                        title={(pos === "GK" ? keeperNames : statNames)[j]}
                        key={j}
                      >
                        {pos === "GK" && !gk && (
                          <small className="keeperLabel">{keeper[j]}</small>
                        )}
                        {attributes[i]?.[j] ?? "–"}
                      </span>
                    ))}
                    <button
                      className={"star " + (star ? "gold" : "")}
                      aria-label={"Shortlist " + name}
                      aria-pressed={star}
                      onClick={() => {
                        const a = star
                          ? stars.filter((x) => x !== i)
                          : [...stars, i];
                        S(a);
                        localStorage.shortlistV7 = JSON.stringify(a);
                      }}
                    >
                      <Star fill={star ? "currentColor" : "none"} />
                    </button>
                    {room && (
                      <button
                        className="pick"
                        disabled={
                          !mine || busy || (left !== undefined && left < r)
                        }
                        onClick={() => {
                          if (solo) return send("pick", { id: i });
                          L(i);
                          M("Confirm pick");
                        }}
                      >
                        {solo
                          ? "Add"
                          : left !== undefined
                            ? r + " pts"
                            : "Pick"}
                      </button>
                    )}
                  </div>
                );
              })}
              {!ids.length && (
                <p className="empty">
                  {failed
                    ? "Roster unavailable. Reload the page."
                    : !players.length
                      ? "Loading players…"
                      : fav && !stars.length
                        ? "Star players to add them to your shortlist."
                        : "No matching players."}
                </p>
              )}
              <footer>
                <button disabled={!page} onClick={() => turnPage(page - 1)}>
                  <ChevronLeft />
                  Previous
                </button>
                {ids.length ? page + 1 : 0} / {Math.ceil(ids.length / 25)}
                <button
                  disabled={(page + 1) * 25 >= ids.length}
                  onClick={() => turnPage(page + 1)}
                >
                  Next
                  <ChevronRight />
                </button>
              </footer>
            </div>
          </section>
          {room && players.length > 0 && (
            <aside>
              <div className="title">
                <Users />
                <h2>{solo ? "My squad" : "Squads"}</h2>
              </div>
              {solo ? (
                <button className="short" onClick={() => M("Team sheet")}>
                  Formation &amp; PC export
                </button>
              ) : (
                <div className="tabs">
                  {[room.me, 1 - room.me].map((i) => (
                    <button
                      key={i}
                      className={side === i ? "active" : ""}
                      onClick={() => {
                        T(i);
                        W(-1);
                      }}
                    >
                      {room.names[i] || "Friend"} {i === room.me ? "(you)" : ""}{" "}
                      · {room.teams[i].length}
                    </button>
                  ))}
                </div>
              )}
              {!solo && last !== undefined && (
                <div className="latest">
                  <span>Last pick</span>
                  <b>{players[last][0]}</b> ·{" "}
                  {room.names[room.teams[0].includes(last) ? 0 : 1]}
                </div>
              )}
              {side === room.me && (
                <p>
                  {swap < 0
                    ? "Select two players to swap their places."
                    : "Choose a second player to swap."}
                </p>
              )}
              {["Starting XI", "Substitutes", "Reserves"].map((label, k) => {
                const a = [0, 11, 11 + room.subs][k],
                  b = [11, 11 + room.subs, total][k],
                  list = room.teams[side].slice(a, b);
                return (
                  b > a && (
                    <div key={k}>
                      <h3>
                        {label}{" "}
                        <span>
                          {list.length} / {b - a}
                        </span>
                      </h3>
                      {list.map((id) => (
                        <div className="memberLine" key={id}>
                          <button
                            disabled={side !== room.me || busy}
                            className={
                              "member " + (swap === id ? "active" : "")
                            }
                            onClick={() =>
                              swap === id
                                ? W(-1)
                                : swap < 0
                                  ? W(id)
                                  : send("swap", { id: swap, other: id })
                            }
                          >
                            <span className={"pos c" + group(players[id][2])}>
                              {players[id][2]}
                            </span>
                            {players[id][0]}
                            {room.free?.includes(id) && (
                              <small className="freeTag">Auto</small>
                            )}
                            <b>{players[id][1]}</b>
                          </button>
                          {solo && (
                            <button
                              aria-label={"Remove " + players[id][0]}
                              onClick={() => send("remove", { id })}
                            >
                              <X size={15} />
                            </button>
                          )}
                        </div>
                      ))}
                      {!list.length && <p>No picks yet</p>}
                    </div>
                  )
                );
              })}
            </aside>
          )}
        </div>
        <p className="credit">
          FC 26 base ratings ·{" "}
          <a href="https://github.com/SofiTal/fc26-player-analytics/blob/main/data/raw/EAFC26-Men.csv">
            Men
          </a>{" "}
          ·{" "}
          <a href="https://github.com/ismailoksuz/EAFC26-DataHub">
            Additional players
          </a>{" "}
          · Unofficial draft tool
        </p>
      </main>
      {modal && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M("");
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            className={"dialog " + (modal === "Team sheet" ? "wide" : "")}
          >
            <div className="title">
              <h2>{modal}</h2>
              <button aria-label="Close" onClick={() => M("")}>
                <X />
              </button>
            </div>
            {modal === "Team sheet" && room && players.length > 0 && (
              <Board
                attributes={attributes}
                room={room}
                players={players}
                busy={busy}
                save={(data) => send("lineup", data)}
              />
            )}
            {err && <p role="alert">{err}</p>}
            {["Create room", "Join room"].includes(modal) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  send(modal === "Create room" ? "create" : "join", {
                    name: f.get("name"),
                    subs: Number(f.get("subs")),
                    res: Number(f.get("res")),
                    budget: f.has("budget")
                      ? Number(f.get("budget"))
                      : undefined,
                    code: code.trim().toUpperCase(),
                  });
                }}
              >
                <label>
                  Your name
                  <input
                    name="name"
                    required
                    maxLength={20}
                    autoFocus
                    placeholder="Manager name"
                  />
                </label>
                {modal === "Join room" ? (
                  <label>
                    Room code
                    <input
                      required
                      value={code}
                      onChange={(e) =>
                        C(e.target.value.toUpperCase().replace(/[\s-]/g, ""))
                      }
                      placeholder="8-character code"
                    />
                  </label>
                ) : (
                  <>
                    <div className="tabs draftMode" aria-label="Draft mode">
                      {["Classic", "Points"].map((name, i) => (
                        <button
                          type="button"
                          key={name}
                          aria-pressed={pointsMode === !!i}
                          className={pointsMode === !!i ? "active" : ""}
                          onClick={() => setPointsMode(!!i)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    {pointsMode ? (
                      <div key="budget">
                        <div className="pair">
                          <label>
                            Points per manager
                            <input
                              type="number"
                              name="budget"
                              min="1"
                              required
                              defaultValue="500"
                            />
                          </label>
                          <label>
                            Substitutes
                            <input
                              type="number"
                              min="0"
                              max="12"
                              required
                              name="subs"
                              defaultValue="9"
                            />
                          </label>
                        </div>
                        <p>
                          Each player costs their OVR. When you can’t afford
                          anyone left, random players below 70 OVR fill your XI
                          and bench for free. No reserves.
                        </p>
                      </div>
                    ) : (
                      <div key="classic">
                        <p>
                          11 starters per side. Match the bench size shown in
                          your game. Reserves are extra picks outside the
                          matchday squad.
                        </p>
                        <div className="sizes">
                          {[
                            [7, 0],
                            [9, 0],
                            [7, 7],
                            [9, 5],
                          ].map(([b, r]) => (
                            <button
                              type="button"
                              key={b + "-" + r}
                              onClick={(e) => {
                                const f = e.currentTarget.form!;
                                (
                                  f.elements.namedItem(
                                    "subs",
                                  ) as HTMLInputElement
                                ).value = String(b);
                                (
                                  f.elements.namedItem(
                                    "res",
                                  ) as HTMLInputElement
                                ).value = String(r);
                              }}
                            >
                              11 + {b} + {r}
                            </button>
                          ))}
                        </div>
                        <div className="pair">
                          {["Substitutes", "Reserves"].map((x, i) => (
                            <label key={x}>
                              {x}
                              <input
                                name={i ? "res" : "subs"}
                                type="number"
                                min="0"
                                max="12"
                                defaultValue={i ? 5 : 9}
                                required
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
                <button disabled={busy} className="primary">
                  {modal}
                  <ArrowRight />
                </button>
              </form>
            )}
            {modal === "How to play" && (
              <>
                <h3>Solo</h3>
                <p>
                  Build solo saves your squad on this device. Add your own picks
                  or load a test XI with Messi and Ronaldo. Use Team sheet to
                  choose a formation, swap players and export.
                </p>
                <h3>1v1 draft</h3>
                <p>
                  1. Create a room and share your room code or invite link. Keep
                  using the same browser to retain your seat.
                </p>
                <p>
                  2. When both managers join, one is randomly selected to pick
                  first. Take turns picking one available player. Confirmed
                  picks are final. In Points mode, each manager starts with the
                  same budget. Each pick costs its OVR. If no remaining player
                  fits your budget, the rest of your squad is filled at random
                  below 70 OVR.
                </p>
                <p>
                  3. Your first 11 picks start. The rest fill your bench and
                  reserves. Select two players in your squad to swap them
                  anytime.
                </p>
                <p>
                  Stars save a private shortlist on this device. Ratings use a
                  fixed FC 26 snapshot and may differ from live updates.
                </p>
              </>
            )}
            {modal === "Clear solo squad?" && room && (
              <>
                <p>
                  Remove all players from your solo squad? Your 1v1 rooms will
                  stay unchanged.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    updateSolo({ ...room, teams: [[], []], picks: [] });
                    localStorage.setItem("v7-moves-SOLO", "[]");
                  }}
                >
                  Clear squad
                </button>
              </>
            )}
            {modal === "Squad size" && room && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    subs = Number(f.get("subs")),
                    res = Number(f.get("res"));
                  if (11 + subs + res < room.picks.length)
                    return E("Remove players first to fit the smaller squad.");
                  updateSolo({ ...room, subs, res });
                }}
              >
                <p>
                  11 starters plus your choice of bench and reserves. You can
                  export as soon as you have 11 players.
                </p>
                <label>
                  Substitutes
                  <input
                    type="number"
                    required
                    name="subs"
                    min="0"
                    max="12"
                    defaultValue={room.subs}
                  />
                </label>
                <label>
                  Reserves
                  <input
                    type="number"
                    required
                    name="res"
                    min="0"
                    max="12"
                    defaultValue={room.res}
                  />
                </label>
                <button className="primary">Save size</button>
              </form>
            )}
            {modal === "Exit room?" && (
              <>
                <p>
                  Save the room code {room?.code} to return from this browser.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    seq.current++;
                    R(null);
                    M("");
                    E("");
                    C("");
                    W(-1);
                    localStorage.removeItem("lastRoom");
                    history.replaceState(null, "", "/");
                  }}
                >
                  Exit room
                </button>
              </>
            )}
            {modal === "Pick history" && room && (
              <>
                {!room.picks.length && <p>No picks yet</p>}
                {room.picks.map((id, i) => (
                  <p key={id}>
                    {i + 1}. {room.names[room.teams[0].includes(id) ? 0 : 1]} ·{" "}
                    <b>{players[id]?.[0]}</b>
                    {room.balance &&
                      (room.free?.includes(id)
                        ? " · Auto-filled"
                        : " · −" + players[id]?.[1] + " pts")}
                  </p>
                ))}
              </>
            )}
            {["Player details", "Confirm pick"].includes(modal) && p && (
              <>
                <h3>
                  {p[0]} <span>{p[1]} OVR</span>
                </h3>
                <p>
                  {p[2]} · {p[4]}
                </p>
                <p>
                  {p[3]} · {p[6]}
                </p>
                <div className="fullstats">
                  {(p[2] === "GK" ? keeper : stats).map((x, i) => (
                    <span key={x}>
                      <b>{attributes[selected]?.[i] ?? "–"}</b>
                      <i className="meter">
                        <i
                          style={{
                            height: (attributes[selected]?.[i] ?? 0) + "%",
                            animationDelay: i * 42 + "ms",
                          }}
                        />
                      </i>
                      <em>{x}</em>
                    </span>
                  ))}
                </div>
                {room &&
                  (taken.has(selected) ? (
                    <p>Already drafted</p>
                  ) : mine && left !== undefined && left < p[1] ? (
                    <p>Need {p[1] - left} more points.</p>
                  ) : mine ? (
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => send("pick", { id: selected })}
                    >
                      {left === undefined
                        ? "Confirm pick"
                        : "Buy for " +
                          p[1] +
                          " pts · " +
                          (left - p[1]) +
                          " left"}{" "}
                      <Check />
                    </button>
                  ) : (
                    <p>
                      {done ? "Draft complete" : "Wait for your turn to pick."}
                    </p>
                  ))}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
