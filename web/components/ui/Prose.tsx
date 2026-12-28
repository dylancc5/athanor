import { Fragment, type ReactNode } from "react";

/** **bold** and `code`; anything unclosed prints as written. */
function inline(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part))
      return <strong key={i} className="font-medium text-ink">{part.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(part)) return <code key={i} className="num text-ink">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isRow = (line: string | undefined) => line?.trim().startsWith("|") ?? false;

/** The markdown the agents write: headings, lists, tables, bold and code. */
export function Prose({ text }: { text: string }) {
  const lines = text.split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (isRow(line)) {
      const rows: string[][] = [];
      const start = i;
      while (isRow(lines[i])) {
        if (!/^[\s|:-]+$/.test(lines[i])) rows.push(cells(lines[i]));
        i++;
      }
      i--;
      out.push(
        <div key={start} role="region" aria-label="Notebook table" tabIndex={0} className="overflow-x-auto">
          <table className="text-left text-[0.8125rem]">
            <tbody>
              {rows.map((r, j) => (
                <tr key={j} className="border-b border-rule/60">
                  {r.map((c, k) => {
                    const Cell = j === 0 ? "th" : "td";
                    return (
                      <Cell key={k} className={`py-1.5 pr-4 align-top font-normal ${j === 0 ? "text-ink" : ""}`}>
                        {inline(c)}
                      </Cell>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const heading = line.match(/^#+\s+(.*)/);
    if (heading) {
      out.push(<h4 key={i} className="pt-1.5 font-medium text-ink">{inline(heading[1].replace(/\*\*/g, ""))}</h4>);
      continue;
    }
    const item = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)/);
    if (item) {
      out.push(
        <div key={i} className="flex gap-2" style={{ paddingLeft: `${Math.min(item[1].length, 6) * 0.5}rem` }}>
          <span aria-hidden={item[2].length === 1} className="num shrink-0 text-ink-faint">
            {item[2].length === 1 ? "•" : item[2]}
          </span>
          <p className="min-w-0">{inline(item[3])}</p>
        </div>,
      );
      continue;
    }
    out.push(<p key={i}>{inline(line)}</p>);
  }
  return <>{out}</>;
}
