// Soil drawn as type, the same as `Strata`, except that a few grains shift every so often, so the ground seems to settle.
import { useEffect, useMemo, useRef } from "react";
import { strata } from "../primitives";
import { SPECKS, useLive } from "./Drift";

export function LiveStrata({ rows, from, to, className = "", paused = false }: { rows: number; from?: number; to?: number; className?: string; paused?: boolean }) {
  const ref = useRef<HTMLPreElement>(null);
  // One string per row, so each row is its own text node and a change re-lays one line, not the whole ground.
  const lines = useMemo(() => strata(rows, 240, from, to).split("\n").map((line) => line + "\n"), [rows, from, to]);
  const { live } = useLive(ref);
  useEffect(() => {
    const pre = ref.current;
    if (!live || !pre || paused) return;
    let timer = 0;
    const settle = () => {
      const nodes = pre.childNodes, wide = Math.min(240, Math.ceil(pre.clientWidth / (pre.scrollWidth / 240 || 9))), tall = Math.min(nodes.length, Math.ceil(pre.clientHeight / 13));
      const changed = new Map<number, string[]>();
      // At most twelve grains a turn. Each one steps to the next character of the ramp, or steps back to where it began.
      for (let i = 0, n = 6 + Math.floor(Math.random() * 7); i < n; i++) {
        const r = Math.floor(Math.random() * tall), c = Math.floor(Math.random() * wide);
        const row = changed.get(r) ?? [...(nodes[r].nodeValue ?? "")], was = lines[r][c], level = SPECKS.indexOf(was);
        row[c] = row[c] !== was ? was : SPECKS[Math.max(0, Math.min(SPECKS.length - 1, level + (Math.random() < .5 ? 1 : -1)))];
        changed.set(r, row);
      }
      for (const [r, row] of changed) nodes[r].nodeValue = row.join("");
      timer = window.setTimeout(settle, 300 + Math.random() * 200);
    };
    timer = window.setTimeout(settle, 300);
    return () => clearTimeout(timer);
  }, [live, lines, paused]);
  return <pre ref={ref} className={`strata ${className}`} aria-hidden="true">{lines}</pre>;
}
