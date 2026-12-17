import { useEffect, useRef, useState } from "react";
import type { P, Room } from "./page";
// Peak amplitude for the single pick notification, from 0 (silent) to 1.
const BELL_VOLUME = 0.075;

export function usePickNotice(room: Room | null, players: P[]) {
  const [sound, S] = useState(true),
    [notice, N] = useState("");
  const audio = useRef<AudioContext | null>(null),
    seen = useRef({ code: "", length: 0 }),
    timer = useRef<number>(0);
  function unlock() {
    try {
      if (!audio.current && window.AudioContext)
        audio.current = new AudioContext();
      if (audio.current?.state === "suspended")
        void audio.current.resume().catch(() => {});
    } catch {}
  }
  useEffect(() => {
    S(localStorage.pickAudio !== "off");
    const init = () => {
      if (localStorage.pickAudio !== "off") unlock();
    };
    window.addEventListener("pointerdown", init);
    window.addEventListener("keydown", init);
    return () => {
      window.removeEventListener("pointerdown", init);
      window.removeEventListener("keydown", init);
      window.clearTimeout(timer.current);
      void audio.current?.close();
      audio.current = null;
    };
  }, []);
  function till(delay: number) {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.4),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    // Mechanical latch and two short, inharmonic coin impacts.
    for (let n = 0; n < data.length; n++) {
      const t = n / ctx.sampleRate;
      data[n] = (Math.random() - 0.5) * 0.21 * Math.exp(-95 * t);
      for (const [start, hz] of [
        [0.045, 2780],
        [0.119, 3410],
      ]) {
        const x = t - start;
        if (x < 0) continue;
        const phase = x * hz * 2 * Math.PI;
        data[n] +=
          0.045 *
          Math.exp(-27 * x) *
          (Math.sin(phase) +
            0.42 * Math.sin(phase * 1.47) +
            0.3 * Math.sin(phase * 2.18));
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start(ctx.currentTime + delay);
  }
  function ringBell() {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;

    // One soft bell strike with a rounded attack and fading metallic overtones.
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.78),
      ctx.sampleRate,
    );
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / ctx.sampleRate;
      const phase = 2 * Math.PI * 740 * t;
      const envelope = (1 - Math.exp(-t * 360)) * Math.exp(-t * 7.4);
      const tone =
        Math.sin(phase) +
        0.16 * Math.sin(phase * 2.71) * Math.exp(-t * 9) +
        0.045 * Math.sin(phase * 4.15) * Math.exp(-t * 19);
      const fade = Math.min(
        1,
        (samples.length - 1 - i) / (ctx.sampleRate * 0.04),
      );
      samples[i] = BELL_VOLUME * envelope * tone * fade;
    }
    const strike = ctx.createBufferSource();
    strike.buffer = buffer;
    strike.connect(ctx.destination);
    strike.start();
  }
  useEffect(() => {
    if (!room || room.code === "SOLO") {
      seen.current = { code: "", length: 0 };
      N("");
      return;
    }
    const count = room.picks.length,
      previous = seen.current;
    if (previous.code !== room.code) {
      N("");
      seen.current = { code: room.code, length: count };
      return;
    }
    if (count <= previous.length || !players.length) return;
    seen.current = { code: room.code, length: count };
    const paid = room.picks
      .slice(previous.length)
      .filter((id) => !room.free?.includes(id));
    const id = paid.at(-1);
    if (id === undefined) return;
    const by = room.teams[0].includes(id) ? 0 : 1,
      p = players[id];
    if (!p) return;
    N(
      (by === room.me ? "You" : room.names[by]) +
        (room.balance ? " bought " : " picked ") +
        p[0] +
        (room.balance ? " · −" + p[1] + " pts" : " · " + p[1] + " OVR"),
    );
    if (sound) {
      if (room.balance) paid.forEach((_, i) => till(i * 0.23));
      else ringBell();
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => N(""), 4200);
  }, [room, players, sound]);
  return {
    notice,
    sound,
    toggle: () => {
      if (!sound) {
        unlock();
        ringBell();
      }
      localStorage.pickAudio = sound ? "off" : "on";
      S(!sound);
    },
  };
}
