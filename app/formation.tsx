import { useState } from "react";
import { shapes } from "../lib/shapes";
import { ChevronLeft, ChevronRight, ChevronDown, Check } from "lucide-react";

function Diagram({ index, small = false }: { index: number; small?: boolean }) {
  const rows = shapes[index][1].split("/").reverse();
  return (
    <svg viewBox="0 0 330 194" aria-hidden="true" className="diagram">
      <g fill="none" stroke="currentColor" strokeWidth={small ? 2.5 : 1}>
        <rect x="4" y="4" width="322" height="186" rx="2" />
        <path d="M165 4V190M4 43H50V151H4M4 73H20V121H4M326 43H280V151H326M326 73H310V121H326M50 79Q66 97 50 115M280 79Q264 97 280 115" />
        <circle cx="165" cy="97" r="25" />
        <circle cx="165" cy="97" r="2" />
      </g>
      {rows.map((r, i) => {
        const line = r.split(" ");
        return line.map((role, j) => {
          const x = i === 0 ? 26 : 77 + (210 * (i - 1)) / (rows.length - 2),
            y =
              97 +
              (j - (line.length - 1) / 2) * Math.min(82, 162 / line.length);
          return (
            <g key={i + "-" + j}>
              <circle
                cx={x}
                cy={y}
                r={small ? 10 : 9}
                fill="#65eba9"
                opacity=".11"
              />
              <circle
                cx={x}
                cy={y}
                r={small ? 8 : 5}
                fill={i ? "#65eba9" : "#fafbf9"}
              />
              {!small && (
                <text
                  x={x}
                  y={y + 17}
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="700"
                  fill="#b2bcb4"
                >
                  {role}
                </text>
              )}
            </g>
          );
        });
      })}
    </svg>
  );
}
export function Preview({
  index,
  onChange,
}: {
  index: number;
  onChange?: (n: number) => void;
}) {
  return (
    <div className="preview">
      <Diagram index={index} />
      <div>
        {onChange && (
          <button
            aria-label="Previous formation"
            onClick={() =>
              onChange((index + shapes.length - 1) % shapes.length)
            }
          >
            <ChevronLeft />
          </button>
        )}
        <span>{shapes[index][0]}</span>
        {onChange && (
          <button
            aria-label="Next formation"
            onClick={() => onChange((index + 1) % shapes.length)}
          >
            <ChevronRight />
          </button>
        )}
      </div>
    </div>
  );
}
export function Picker({
  index,
  choose,
}: {
  index: number;
  choose: (i: number) => void;
}) {
  const [open, toggle] = useState(false),
    [filter, F] = useState("");
  const list = shapes
    .map(([name], i) => ({ name, i }))
    .filter((x) => x.name.startsWith(filter))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="picker">
      <button
        className="selector"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {shapes[index][0]}
        <ChevronDown />
      </button>
      {open && (
        <section className="catalog">
          <div className="bands">
            {["", "3", "4", "5"].map((n) => (
              <button
                key={n}
                className={n === filter ? "active" : ""}
                onClick={() => F(n)}
              >
                {n ? n + " back" : "All 29"}
              </button>
            ))}
          </div>
          <div className="minis" key={filter}>
            {list.map(({ name, i }) => (
              <button
                key={i}
                aria-pressed={i === index}
                onClick={() => {
                  choose(i);
                  toggle(false);
                }}
              >
                <Diagram small index={i} />
                {name}
                {i === index && <Check />}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
