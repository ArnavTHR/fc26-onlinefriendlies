"use client";
import { remap } from "../lib/roster";
import { Picker } from "./formation";
import Exporter from "./exporter";
import { useEffect, useState, useRef, useLayoutEffect } from "react";
import type { P, Room } from "./page";
import { shapes, fit } from "../lib/shapes";
import { Copy, Check } from "lucide-react";
// Project a regulation pitch onto the ground plane. Player labels stay upright.
function Field() {
  function point(x: number, y: number) {
    const depth = 0.69 / (1 - (0.31 * y) / 105);
    return [500 + (x - 34) * 14.25 * depth, 16 + ((568 * y) / 105) * depth]
      .map((v) => v.toFixed(2))
      .join(",");
  }
  const box = (x: number, y: number, w: number, h: number) =>
    [point(x, y), point(x + w, y), point(x + w, y + h), point(x, y + h)].join(
      " ",
    );
  const arc = (x: number, y: number, r: number, a: number, b: number) =>
    Array.from({ length: 65 }, (_, i) => {
      const angle = ((a + ((b - a) * i) / 64) * Math.PI) / 180;
      return point(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }).join(" ");
  return (
    <svg
      className="ground"
      viewBox="0 0 1000 600"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="turf" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#051317" />
          <stop offset="1" stopColor="#082d2f" />
        </linearGradient>
      </defs>
      <polygon fill="url(#turf)" points={box(0, 0, 68, 105)} />
      {Array.from({ length: 7 }, (_, i) => (
        <polygon
          key={i}
          points={box(0, 15 * i, 68, 7.5)}
          fill="#4cc9be"
          opacity=".05"
        />
      ))}
      <g fill="none" stroke="#6fc7c0" strokeOpacity=".54" strokeWidth="1.6">
        <polygon points={box(0, 0, 68, 105)} />
        <polyline points={point(0, 52.5) + " " + point(68, 52.5)} />
        <polyline points={arc(34, 52.5, 9.15, 0, 360)} />
        <polygon points={arc(34, 52.5, 0.42, 0, 360)} fill="#99f6e4" />
        {[0, 105].map((y) => (
          <g key={y}>
            <polygon points={box(13.84, y, 40.32, y ? -16.5 : 16.5)} />
            <polygon points={box(24.84, y, 18.32, y ? -5.5 : 5.5)} />
            <polygon
              points={box(30.34, y, 7.32, y ? 1.8 : -1.8)}
              fill="#2dd4bf22"
            />
            <polygon
              points={arc(34, y ? 94 : 11, 0.36, 0, 360)}
              fill="#99f6e4"
            />
            <polyline
              points={arc(34, y ? 94 : 11, 9.15, y ? -143 : 37, y ? -37 : 143)}
            />
            <polyline points={arc(0, y, 1.6, y ? -90 : 0, y ? 0 : 90)} />
            <polyline points={arc(68, y, 1.6, y ? 180 : 90, y ? 270 : 180)} />
          </g>
        ))}
      </g>
    </svg>
  );
}

export default function Board({
  room,
  players,
  attributes,
  busy,
  save,
}: {
  room: Room;
  players: P[];
  attributes: number[][];
  busy: boolean;
  save: (data: object) => void;
}) {
  const [pc, PC] = useState(false);
  const [base] = useState(room.teams[room.me]),
    [order, O] = useState(base),
    [shape, S] = useState(room.shapes?.[room.me] ?? 0),
    [chosen, C] = useState(-1),
    [list, L] = useState(false),
    [msg, M] = useState("");
  type Profile = [
    string[],
    string,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [profiles, setProfiles] = useState<Profile[]>([]),
    [failed, setFailed] = useState(false);
  const [focus, inspect] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/profiles.json?v=7", { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json() as Promise<Profile[]>;
      })
      .then(setProfiles)
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, []);
  const active = order[focus],
    person = players[active],
    bio = profiles[active];
  const positions = (id: number) => profiles[id]?.[0] ?? [players[id]?.[2]];
  const key = "v7-moves-" + room.code;
  const [checked, H] = useState<number[]>(() =>
    localStorage[key]
      ? JSON.parse(localStorage[key])
      : remap(JSON.parse(localStorage.getItem("moves-" + room.code) || "[]")),
  );
  const [name, pattern, code] = shapes[shape],
    lines = pattern.split("/").map((l) => l.split(" ")),
    slots = lines.flat();
  const board = useRef<HTMLDivElement>(null);
  const before = useRef(new Map<string, DOMRect>());
  function measure() {
    const rects = new Map<string, DOMRect>();
    board.current
      ?.querySelectorAll<HTMLElement>("[data-player]")
      .forEach((el) =>
        rects.set(el.dataset.player!, el.getBoundingClientRect()),
      );
    before.current = rects;
  }
  useLayoutEffect(() => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      board.current
        ?.querySelectorAll<HTMLElement>("[data-player]")
        .forEach((el) => {
          const start = before.current.get(el.dataset.player!);
          if (!start) return;
          const end = el.getBoundingClientRect(),
            dx = start.left - end.left,
            dy = start.top - end.top;
          if (Math.abs(dx) + Math.abs(dy) > 2)
            el.animate(
              [
                {
                  transform: "translate(" + dx + "px," + dy + "px)",
                  zIndex: 3,
                },
                { transform: "translate(0,0)", zIndex: 3 },
              ],
              { duration: 410, easing: "cubic-bezier(.2,.8,.25,1)" },
            );
        });
    }
    before.current.clear();
  }, [order, shape]);
  function swap(i: number) {
    if (chosen < 0) {
      inspect(i);
      return;
    }
    measure();
    const copy = [...order];
    copy[i] = order[chosen];
    copy[chosen] = order[i];
    O(copy);
    inspect(i);
    C(-1);
  }
  function role(i: number) {
    return (
      slots[i] ??
      (i < 11 + room.subs
        ? "Sub " + (i - 10)
        : "Reserve " + (i - 10 - room.subs))
    );
  }
  function player(i: number, r: string) {
    const p = players[order[i]];
    return (
      <button
        type="button"
        className={
          (p && focus === i ? "marked " : "") +
          (p && i < 11 && profiles.length && !positions(order[i]).includes(r)
            ? "offrole"
            : "")
        }
        aria-pressed={!!p && focus === i}
        disabled={!p}
        key={i}
        data-player={order[i]}
        onClick={() => swap(i)}
        title={p?.[0]}
      >
        <b>
          {r} {p && " · " + p[1]}
        </b>
        <span>{p ? p[0] : "Open"}</span>
        {p &&
          i < 11 &&
          !!profiles.length &&
          !positions(order[i]).includes(r) && <em>{p[2]} · out of position</em>}
      </button>
    );
  }
  const sorted = order
    .map((id, i) => ({ id, i, p: players[id] }))
    .sort((a, b) => a.p[3].localeCompare(b.p[3]));
  function csv() {
    const data = [
      [
        "Formation",
        "Slot",
        "Player",
        "Position",
        "OVR",
        "Club",
        "Nation",
        "Transferred",
      ],
      ...order.map((id, i) => {
        const [n, v, p, c, g] = players[id];
        return [
          name,
          role(i),
          n,
          p,
          v,
          c,
          g,
          checked.includes(id) ? "Yes" : "No",
        ];
      }),
    ];
    const url = URL.createObjectURL(
      new Blob(
        [
          "\uFEFF" +
            data
              .map((row) =>
                row
                  .map(
                    (s) =>
                      '"' +
                      String(s)
                        .replace(/^[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(","),
              )
              .join("\r\n"),
        ],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "FC26-" + room.code + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <div className="board" ref={board}>
      <div className="tabs">
        <button
          className={!pc && !list ? "active" : ""}
          onClick={() => {
            PC(false);
            L(false);
          }}
        >
          Formation
        </button>
        <button
          className={!pc && list ? "active" : ""}
          onClick={() => {
            PC(false);
            L(true);
          }}
        >
          Manual transfers · {order.filter((i) => checked.includes(i)).length}/
          {order.length}
        </button>
        <button className={pc ? "active" : ""} onClick={() => PC(true)}>
          PC export
        </button>
      </div>
      {pc ? (
        <Exporter room={room} players={players} order={order} shape={shape} />
      ) : !list ? (
        <>
          <div className="settings">
            <Picker
              index={shape}
              choose={(i) => {
                measure();
                S(i);
                M("");
                C(-1);
              }}
            />
            <button
              disabled={order.length < 11}
              onClick={() => {
                measure();
                O(fit(order, slots, (id) => players[id][2], positions));
                inspect(0);
                C(-1);
              }}
            >
              Auto-fit XI
            </button>
          </div>
          <p className="coach" role="status">
            {chosen < 0
              ? "Select a player to view their profile. Use Swap to change their place."
              : "Choose a teammate to swap with " +
                players[order[chosen]][0] +
                "."}
          </p>
          <div className="tactics">
            <div className="lineup">
              <div className="pitch perspective" key={shape}>
                <Field />
                {lines.map((row, k) => (
                  <div
                    className="line"
                    key={k}
                    style={{ width: 74 + (22 * k) / (lines.length - 1) + "%" }}
                  >
                    {row.map((r, j) =>
                      player(lines.slice(0, k).flat().length + j, r),
                    )}
                  </div>
                ))}
              </div>
              {order.length > 11 && (
                <div className="bench">
                  {order.slice(11).map((_, i) => player(i + 11, role(i + 11)))}
                </div>
              )}
            </div>
            {person ? (
              <section
                className="scout"
                aria-label="Player profile"
                key={active}
              >
                <div className="scoutHead">
                  <strong>{person[1]}</strong>
                  <div>
                    <h3>{person[0]}</h3>
                    <small>
                      {person[3]} · {person[4]}
                    </small>
                  </div>
                </div>
                <div className="roles">
                  {positions(active).map((pos, i) => (
                    <b key={pos} className={i ? "" : "natural"}>
                      {pos}
                    </b>
                  ))}
                  <small>
                    {room.free?.includes(active)
                      ? "Auto-filled"
                      : "Slot · " + role(focus)}
                  </small>
                </div>
                {bio &&
                  focus < 11 &&
                  !positions(active).includes(role(focus)) && (
                    <p className="positionWarn">
                      {role(focus)} is outside this player’s listed positions.
                    </p>
                  )}
                <button
                  type="button"
                  disabled={order.length < 2}
                  className="swapBtn"
                  onClick={() => C(chosen < 0 ? focus : -1)}
                >
                  {chosen < 0 ? "Swap player" : "Cancel swap"}
                </button>
                <div className="skills">
                  {(person[2] === "GK"
                    ? [
                        ["DIV", "Diving"],
                        ["HAN", "Handling"],
                        ["KIC", "Kicking"],
                        ["REF", "Reflexes"],
                        ["SPD", "Speed"],
                        ["POS", "Positioning"],
                      ]
                    : [
                        ["PAC", "Pace"],
                        ["SHO", "Shooting"],
                        ["PAS", "Passing"],
                        ["DRI", "Dribbling"],
                        ["DEF", "Defending"],
                        ["PHY", "Physical"],
                      ]
                  ).map(([short, fullName], i) => (
                    <div
                      key={i}
                      title={`${fullName}: ${attributes[active]?.[i] ?? "–"}`}
                    >
                      <b>{attributes[active]?.[i] ?? "–"}</b>
                      <i>
                        <em
                          style={{
                            height: (attributes[active]?.[i] ?? 0) + "%",
                          }}
                        />
                      </i>
                      <span>{short}</span>
                    </div>
                  ))}
                </div>
                {bio ? (
                  <dl>
                    {[
                      ["Foot", bio[1]],
                      ["Weak foot", bio[2] + " / 5"],
                      ["Skill moves", bio[3] + " / 5"],
                      ["Stamina", bio[7]],
                      ["Height", bio[4] + " cm"],
                      ["Weight", bio[5] + " kg"],
                      ["Age at rating", bio[6]],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>
                    {failed
                      ? "Extra details unavailable. Reopen to retry."
                      : "Loading positions…"}
                  </p>
                )}
              </section>
            ) : (
              <section className="scout">
                <h3>Player info</h3>
                <p>Add a player to see positions and attributes here.</p>
              </section>
            )}
          </div>
          {code && (
            <div className="preset">
              <div className="settings">
                <code>{code}</code>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(code);
                      M("Copied");
                    } catch {
                      M("Select code manually");
                    }
                  }}
                >
                  {msg === "Copied" ? <Check /> : <Copy />}
                  {msg || "Copy tactic code"}
                </button>
              </div>
              <p>
                In FC 26, open My Tactics → Import Tactic if available. This{" "}
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    shape < 4
                      ? "https://fifauteam.com/fc-26-custom-tactics-configurations/"
                      : shape < 8
                        ? "https://www.radiotimes.com/technology/gaming/fc-26-best-formations-custom-tactics/"
                        : "https://www.dexerto.com/wikis/ea-fc-26-guides-walkthrough-tips/best-formations-and-custom-tactics/"
                  }
                >
                  preset
                </a>{" "}
                includes tactics and roles for {name}. PC export uses the XI
                shown above.
              </p>
            </div>
          )}
        </>
      ) : (
        <>
          <p>
            Skip this checklist if you use PC export. For manual setup, open
            Club Transfers in FC 26, move each player and tick them off here.
            Checks only track progress on this device. The CSV is a reference
            sheet.
          </p>
          <button disabled={!order.length} className="short" onClick={csv}>
            Download team sheet CSV
          </button>
          {!order.length && <p>Your picks will appear here by club.</p>}
          {sorted.map(({ id, i, p }, j) => (
            <div key={id}>
              {p[3] !== sorted[j - 1]?.p[3] && <h3>{p[3]}</h3>}
              <label className="move">
                <input
                  type="checkbox"
                  checked={checked.includes(id)}
                  onChange={() => {
                    const v = checked.includes(id)
                      ? checked.filter((x) => x !== id)
                      : [...checked, id];
                    H(v);
                    localStorage.setItem(key, JSON.stringify(v));
                  }}
                />
                <span>
                  {p[0]} · {p[1]}
                </span>
                <b>{role(i)}</b>
              </label>
            </div>
          ))}
        </>
      )}
      {!pc && (
        <button
          className="primary save"
          disabled={busy}
          onClick={() => save({ base, shape, order })}
        >
          Save team sheet
        </button>
      )}
    </div>
  );
}
