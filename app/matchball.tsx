import { useEffect, useRef } from "react";

type Vec = [number, number, number];
const unit = ([x, y, z]: Vec): Vec => {
  const n = Math.hypot(x, y, z);
  return [x / n, y / n, z / n];
};
const mix = (a: Vec, b: Vec, t: number): Vec =>
  unit([
    a[0] * (1 - t) + b[0] * t,
    a[1] * (1 - t) + b[1] * t,
    a[2] * (1 - t) + b[2] * t,
  ]);
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
// Truncate the edges of an icosahedron to build twelve pentagons and twenty hexagons.
function panels() {
  const points: Vec[] = [];
  const phi = (1 + Math.sqrt(5)) / 2;
  for (const i of [-1, 1])
    for (const j of [-phi, phi])
      points.push(unit([0, i, j]), unit([i, j, 0]), unit([j, 0, i]));
  const faces: Vec[][] = [];
  const near = (a: Vec, b: Vec) => dot(a, b) > 0.4 && dot(a, b) < 0.5;
  for (const [i, a] of points.entries()) {
    const ring = points.filter((p) => near(a, p));
    const u = cross(a, ring[0]),
      v = cross(a, u);
    const angle = (b: Vec) => Math.atan2(dot(b, v), dot(b, u));
    ring.sort((b, c) => angle(b) - angle(c));
    faces.push(ring.map((p) => mix(a, p, 1 / 3)));
    ring.forEach((b, j) => {
      const c = ring[(j + 1) % 5];
      if (points.indexOf(b) > i && points.indexOf(c) > i)
        faces.push([
          mix(a, b, 1 / 3),
          mix(b, a, 1 / 3),
          mix(b, c, 1 / 3),
          mix(c, b, 1 / 3),
          mix(c, a, 1 / 3),
          mix(a, c, 1 / 3),
        ]);
    });
  }
  return faces.map((vertices) => {
    const center = unit(
      vertices.reduce<Vec>(
        (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]],
        [0, 0, 0],
      ),
    );
    function outline(scale: number) {
      const line: Vec[] = [];
      vertices.forEach((a, i) => {
        for (let j = 0; j < 8; j++)
          line.push(
            mix(
              center,
              mix(a, vertices[(i + 1) % vertices.length], j / 8),
              scale,
            ),
          );
      });
      return line;
    }
    return {
      center,
      dark: vertices.length === 5,
      edge: outline(1),
      inside: outline(0.935),
      stripe: outline(0.82),
      core: outline(0.77),
    };
  });
}

export function MatchBall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const faces = panels();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const art = el.parentElement!;
    const kick = el.parentElement!;
    const size = 720,
      r = 352;
    el.width = el.height = size;
    ctx.translate(size / 2, size / 2);
    const disc = new Path2D();
    disc.arc(0, 0, r, 0, Math.PI * 2);
    const light = ctx.createRadialGradient(-140, -210, 0, -100, -150, 480);
    light.addColorStop(0, "#ffffff47");
    light.addColorStop(0.3, "#ffffff00");
    light.addColorStop(0.59, "#08111c20");
    light.addColorStop(0.92, "#020a18b8");
    light.addColorStop(1, "#020711dc");
    const rim = ctx.createRadialGradient(0, 0, 302, 0, 0, r);
    rim.addColorStop(0, "#55dfff00");
    rim.addColorStop(0.8, "#55dfff33");
    rim.addColorStop(1, "#55dfffca");
    let angle = 0.16,
      tilt = 0.34,
      tx = 0.16,
      ty = 0.34,
      frame = 0,
      last = 0,
      jump = 0;
    function draw() {
      const ca = Math.cos(angle),
        sa = Math.sin(angle),
        ct = Math.cos(tilt),
        st = Math.sin(tilt);
      function project([x, y, z]: Vec): Vec {
        const X = ca * x + sa * z,
          Z = ca * z - sa * x,
          Y = ct * y - st * Z,
          depth = st * y + ct * Z;
        const scale = depth < 0 ? r / Math.max(0.1, Math.hypot(X, Y)) : r;
        return [X * scale, Y * scale, depth];
      }
      const g = ctx!;
      g.clearRect(-360, -360, 720, 720);
      g.save();
      g.clip(disc);
      g.fillStyle = "#182029";
      g.fill(disc);
      function paint(points: Vec[], fill: string, stroke?: string, width = 1) {
        g.beginPath();
        for (const point of points) {
          const [x, y] = project(point);
          g.lineTo(x, y);
        }
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        if (stroke) {
          g.strokeStyle = stroke;
          g.lineWidth = width;
          g.stroke();
        }
      }
      for (const f of faces) {
        if (project(f.center)[2] < -0.45) continue;
        const color = f.dark ? "#10141a" : "#f2f5ed";
        paint(f.edge, color, "#141d21", 3.5);
        paint(f.inside, color, f.dark ? "#3a4145" : "#cdd2cf", 1.6);
        if (f.dark) {
          paint(f.stripe, "#50dfff");
          paint(f.core, "#10141a");
        } else {
          for (let k = 0; k < 6; k += 2) {
            const a = f.stripe[k * 8],
              b = f.stripe[(k * 8 + 8) % 48];
            paint(
              [a, b, mix(b, f.center, 0.27), mix(a, f.center, 0.1)],
              "#181e27",
            );
            paint(
              [
                mix(a, f.center, 0.15),
                mix(b, f.center, 0.32),
                mix(b, f.center, 0.45),
              ],
              "#40baff",
            );
          }
        }
      }
      g.fillStyle = light;
      g.fill(disc);
      g.fillStyle = rim;
      g.fill(disc);
      g.restore();
    }
    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const ease = 1 - Math.exp(-dt * 8);
      jump = Math.max(0, jump - dt * 1.55);
      angle += (tx - angle) * ease;
      tilt += (ty - tilt) * ease;
      el.style.transform =
        "translateY(" + -Math.sin(Math.PI * jump) * 9 + "%) rotate(-15deg)";
      draw();
      frame =
        Math.abs(tx - angle) + Math.abs(ty - tilt) + jump > 0.002
          ? requestAnimationFrame(tick)
          : 0;
    }
    function play() {
      if (!frame && !reduce.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function move(e: PointerEvent) {
      if (reduce.matches || e.pointerType === "touch") return;
      const rect = art.getBoundingClientRect();
      tx = base + ((e.clientX - rect.left) / rect.width) * 0.65 - 0.33;
      ty = 0.34 + ((e.clientY - rect.top) / rect.height - 0.5) * 0.45;
      play();
    }
    let base = tx;
    function leave() {
      tx = base;
      ty = 0.34;
      play();
    }
    function shoot() {
      if (reduce.matches) return;
      jump = 1;
      base += Math.PI * 2;
      tx = base;
      play();
    }
    draw();
    if (!reduce.matches) {
      angle = -1.35;
      play();
    }
    art.addEventListener("pointermove", move);
    art.addEventListener("pointerleave", leave);
    kick.addEventListener("click", shoot);
    return () => {
      cancelAnimationFrame(frame);
      art.removeEventListener("pointermove", move);
      art.removeEventListener("pointerleave", leave);
      kick.removeEventListener("click", shoot);
    };
  }, []);
  return (
    <div className="ball-scene">
      <button
        type="button"
        className="ball-control"
        aria-label="Spin the football"
        title="Spin the football"
      >
        <canvas ref={canvas} />
      </button>
    </div>
  );
}
