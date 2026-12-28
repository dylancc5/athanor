/** Small, boring formatters. Scientific instruments do not round carelessly. */

export function fmtValue(value: number, unit?: string): string {
  const abs = Math.abs(value);
  let s: string;
  if (value === 0) s = "0";
  else if (abs >= 1000 || abs < 1e-3) s = value.toExponential(2);
  else if (abs >= 100) s = value.toFixed(1);
  else if (abs >= 1) s = value.toFixed(3);
  else s = value.toFixed(4);
  s = s.replace(/-/g, "\u2212");
  return unit ? `${s} ${unit}` : s;
}

export function fmtNumber(value: number): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function fmtDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 60) return `${m}m ${s.toString().padStart(2, "0")}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${(m % 60).toString().padStart(2, "0")}m`;
}

export function fmtCpuHours(hours: number): string {
  if (hours >= 1000) return `${Math.round(hours / 100) / 10}k`;
  if (hours >= 10) return Math.round(hours).toLocaleString("en-US");
  return hours.toFixed(1);
}

export function fmtClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const OP_TEXT: Record<string, string> = {
  "<": "<",
  "<=": "≤",
  ">": ">",
  ">=": "≥",
  "==": "=",
  in: "in",
  not_in: "not in",
};

export function fmtConstraint(
  property: string,
  op: string,
  value: number | string | string[],
): string {
  const v = Array.isArray(value) ? value.join(", ") : String(value);
  return `${property} ${OP_TEXT[op] ?? op} ${v}`;
}

/** "co2_adsorption_energy" → "CO₂ adsorption energy" */
export function titleCase(key: string): string {
  const s = key.replace(/_/g, " ").replace(/\bco2\b/i, "CO₂");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const UNITS: Record<string, string> = { dimensionless: "", A: "Å", "m^2/g": "m²/g" };
export const prettyUnit = (unit: string): string => UNITS[unit] ?? unit;

/** "Al(F)(aromatic dicarboxylate) [cm503311x_alf400K]" → "Al(F) alf400K" */
export function shortName(name: string): string {
  const m = name.match(/^(.+?)\([^()]*\s[^()]*\)\s*\[(?:[^\]]*_)?([^\]_]+)\]$/);
  return m ? `${m[1]} ${m[2]}` : name;
}

/** First sentence of a passage, without stopping at the point in "0.5". */
export function leadSentence(text: string): string {
  const m = text.trim().match(/^[\s\S]*?[.!?](?=\s+[A-Z(\u201c"]|$)/);
  return (m ? m[0] : text).trim();
}
