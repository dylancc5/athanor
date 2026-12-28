"use client";

import type { ReactNode } from "react";

/** A titled section of the reading pane. The tour finds it by `id`. */
export function Panel({
  title,
  note,
  right,
  soloInTab = false,
  children,
  className = "",
  bodyClassName = "",
  id,
}: {
  title: string;
  note?: ReactNode;
  right?: ReactNode;
  /** the tab already names it, so the heading is for screen readers only */
  soloInTab?: boolean;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`flex flex-col gap-3 ${className || "shrink-0"}`}>
      <header className={soloInTab && !right ? "sr-only" : "flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2"}>
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 id={`${id}-title`} className="shrink-0 text-[1rem] font-medium text-ink">
            {title}
          </h2>
          {note ? <span className="label min-w-0">{note}</span> : null}
        </div>
        {right}
      </header>
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="max-w-[60ch] py-6 text-[0.875rem] leading-relaxed text-ink-faint">{children}</p>;
}
