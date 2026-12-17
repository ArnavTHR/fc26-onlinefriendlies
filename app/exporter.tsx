"use client";
import { makeExport, picker, saveCopy } from "../lib/save-download";
import { useState, useEffect } from "react";
import { squadFile } from "../lib/squadfile";
import type { P, Room } from "./page";
import { shapes } from "../lib/shapes";
import { Download } from "lucide-react";

type Source = {
  bytes: Uint8Array;
  ids: number[];
  options: ReturnType<typeof squadFile>["options"];
};
export default function Exporter({
  players,
  room,
  order,
  shape,
}: {
  players: P[];
  room: Room;
  order: number[];
  shape: number;
}) {
  const [source, set] = useState<Source>(),
    [both, B] = useState(false),
    [match, M] = useState(true),
    [clubs, C] = useState([0, 0]),
    [error, E] = useState(""),
    [note, N] = useState(""),
    [working, W] = useState(false);
  const [output, O] = useState<ReturnType<typeof makeExport>>(),
    [urls, U] = useState<string[]>([]),
    [status, report] = useState("");
  useEffect(() => {
    if (!output) return;
    const links = [
      URL.createObjectURL(output.raw),
      URL.createObjectURL(output.zip),
    ];
    U(links);
    return () => links.forEach((link) => URL.revokeObjectURL(link));
  }, [output]);
  async function save() {
    if (!output) return;
    W(true);
    report("Choose a folder in the Save As window.");
    try {
      await saveCopy(output);
      report(
        "Saved and verified " + output.name + " in the folder you selected.",
      );
    } catch (e) {
      const err = e as Error;
      report(
        err.name === "AbortError"
          ? "Save cancelled. Your file is still ready."
          : (err.name === "Error"
              ? err.message
              : "The browser could not finish Save As.") +
              " Try the ZIP link below.",
      );
    } finally {
      W(false);
    }
  }
  const opponent = 1 - room.me;
  const lists = both ? [order, room.teams[opponent]] : [order];
  const full = 11 + room.subs + room.res;
  const revision = JSON.stringify([
    lists,
    shape,
    both ? (room.shapes?.[opponent] ?? 0) : null,
  ]);
  const [prepared, stampRevision] = useState("");
  useEffect(() => {
    if (output && prepared !== revision) {
      clear();
      E(
        "The other manager changed their squad. Prepare a new copy to include their changes.",
      );
    }
  }, [revision, prepared, output]);
  function clear() {
    E("");
    N("");
    O(undefined);
    U([]);
    report("");
  }
  async function load(file?: File) {
    clear();
    set(undefined);
    C([0, 0]);
    if (!file) return;
    W(true);
    try {
      if (file.size > 40000000 || !/^Squads/i.test(file.name))
        throw Error("Choose a PC file named Squads followed by digits.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      const options = squadFile(bytes).options;
      const ids = (await (
        await fetch("/player-ids.json?v=7")
      ).json()) as number[];
      if (ids.length !== players.length)
        throw Error("Player index unavailable. Please reload.");
      set({ bytes, ids, options });
    } catch (e) {
      E((e as Error).message);
    } finally {
      W(false);
    }
  }
  function download() {
    clear();
    if (!source) return;
    try {
      const db = squadFile(source.bytes);
      const chosen = [shape, room.shapes?.[opponent] ?? 0];
      const drafts = lists.map((list, i) => {
        const roles =
          shapes[i === 0 ? shape : (room.shapes?.[opponent] ?? 0)][1].split(
            /[ /]/,
          );
        return list.map((j, k) => ({
          id: source.ids[j],
          name: players[j][0],
          ovr: players[j][1],
          role: roles[k] || players[j][2],
        }));
      });
      const results = drafts.map((draft, i) =>
        db.apply(clubs[i], draft, match, chosen[i], room.subs),
      );
      const data = db.finish(),
        check = squadFile(data);
      drafts.forEach((draft, i) => {
        check.verify(clubs[i], draft, chosen[i]);
        const roster = new Set(check.roster(clubs[i]));
        if (
          !draft.every(
            (p) => roster.has(p.id) && (!match || check.rating(p.id) === p.ovr),
          )
        )
          throw Error(
            "The final roster check failed. Choose a different club.",
          );
      });
      const stamp = new Date().toISOString().replace(/\D/g, "");
      stampRevision(revision);
      O(makeExport(data, "Squads" + stamp));
      N(
        results
          .map(
            (r, i) =>
              r.name +
              " · " +
              shapes[chosen[i]][0] +
              " · " +
              drafts[i].length +
              " picks, " +
              r.extras +
              " extra club players",
          )
          .join(" / "),
      );
    } catch (e) {
      E((e as Error).message);
    }
  }
  return (
    <section className="exporter">
      <h3>Export to FC 26 on Windows</h3>
      <p>
        <b>Experimental · Offline Kick-Off</b> Try this on a backup. Game
        loading and Online Friendlies compatibility are unverified. Your file
        stays in this browser.
      </p>
      <ol>
        <li>Save a separate squad in FC 26. Close the game.</li>
        <li>
          Press Win + R and open{" "}
          <code>%LOCALAPPDATA%\EA SPORTS FC 26\settings</code>
        </li>
        <li>
          Choose your newest <b>Squads…</b> file below.
        </li>
      </ol>
      <input
        aria-label="FC 26 PC Squads file"
        type="file"
        disabled={working}
        onChange={(e) => load(e.target.files?.[0])}
      />
      {room.code !== "SOLO" && (
        <label className="move">
          <input
            type="checkbox"
            checked={both}
            disabled={!room.names[opponent]}
            onChange={(e) => {
              clear();
              B(e.target.checked);
            }}
          />
          Include both managers in one save
        </label>
      )}
      <label className="move">
        <input
          type="checkbox"
          checked={match}
          onChange={(e) => {
            clear();
            M(e.target.checked);
          }}
        />
        Use draft OVRs instead of save ratings
      </label>
      <p>
        OVR edits change the stored rating only. Attributes stay the same, so
        the game may recalculate ratings.
      </p>
      {lists.map((list, i) => {
        const formation = shapes[i ? (room.shapes?.[opponent] ?? 0) : shape];
        const roles = formation[1].split(/[ /]/);

        const options = source?.options.filter(
          (o) => o.size >= list.length && o.gender === 0,
        );
        return (
          <div key={i}>
            <h3>
              {room.names[i ? opponent : room.me]}{" "}
              <span>
                {list.length} / {full} picks
              </span>
            </h3>
            {list.length < 11 ? (
              <p>Draft at least 11 players to export.</p>
            ) : (
              source && (
                <select
                  aria-label={"Destination club " + (i + 1)}
                  value={clubs[i]}
                  onChange={(e) => {
                    clear();
                    C(clubs.map((c, j) => (i === j ? +e.target.value : c)));
                  }}
                >
                  <option value={0}>
                    Choose a club with {list.length}+ slots
                  </option>
                  {options?.map((o) => (
                    <option
                      key={o.id}
                      value={o.id}
                      disabled={both && clubs[1 - i] === o.id}
                    >
                      {o.name} · #{o.id} · {o.size} players
                    </option>
                  ))}
                </select>
              )
            )}
            {list.length >= 11 && (
              <details className="verifyXI">
                <summary>{formation[0]} · Review starting XI</summary>
                {list.slice(0, 11).map((id, j) => (
                  <div key={id}>
                    <b>{roles[j]}</b>
                    <span>{players[id][0]}</span>
                    <span>{players[id][1]}</span>
                  </div>
                ))}
              </details>
            )}
          </div>
        );
      })}
      <p>
        The file uses the selected formation and the XI shown above.{" "}
        {both && (
          <>
            For both teams, have your friend save their lineup before you
            prepare the file.
          </>
        )}{" "}
        Extra players stay at the club. Displaced players swap clubs in this
        copy. Loan records stay unchanged.
      </p>
      {!output && (
        <button
          className="primary"
          disabled={
            !source ||
            working ||
            lists.some(
              (l, i) =>
                !clubs[i] ||
                l.length < 11 ||
                new Set(l.map((j) => players[j][5])).size > 1,
            )
          }
          onClick={download}
        >
          <Download />
          Prepare Squads file
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {output && (
        <div className="saveBox">
          <strong>
            Ready to save · {(output.raw.size / 1048576).toFixed(1)} MB
          </strong>
          <p>{note}</p>
          <p>
            Formation, XI and squad order checked against the generated file.
          </p>
          <code>{output.name}</code>
          {picker() && (
            <button className="primary" disabled={working} onClick={save}>
              Save As…
            </button>
          )}
          {urls.length === 2 && (
            <div className="saveLinks">
              <a
                href={urls[0]}
                download={output.name}
                onClick={() =>
                  report(
                    "Check Ctrl + J for " +
                      output.name +
                      ". If it is missing, try the ZIP link.",
                  )
                }
              >
                Download file
              </a>
              <a
                href={urls[1]}
                download={output.name + ".zip"}
                onClick={() =>
                  report(
                    "Press Ctrl + J to find the ZIP. Extract the Squads file before copying it to FC 26.",
                  )
                }
              >
                Download ZIP
              </a>
            </div>
          )}
          <p role="status">
            {status ||
              "Choose a save option. If downloads are blocked in a preview, open this site in a separate browser tab."}
          </p>
          <button className="short" disabled={working} onClick={clear}>
            Start over
          </button>
        </div>
      )}
      <p>
        If you saved elsewhere, copy the extracted Squads file into the settings
        folder alongside the original. Keep the filename without an extension.
        Reopen FC 26, load the new squad under Profile → Load Squads and check
        it in Kick-Off. If loading fails, remove only the new copy and reload
        the original.
      </p>
    </section>
  );
}
