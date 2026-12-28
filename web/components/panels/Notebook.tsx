"use client";

import { useEffect, useRef } from "react";
import { Panel, EmptyNote } from "@/components/ui/Panel";
import { Prose } from "@/components/ui/Prose";
import { AUTHOR_COLOR, AUTHOR_LABEL } from "@/lib/design";
import { type NotebookEntry, notebookEntries } from "@/lib/campaign-state";
import { useCampaign } from "@/lib/store";

function Entry({
  entry,
  live,
}: {
  entry: NotebookEntry;
  live: boolean;
}) {
  const color = AUTHOR_COLOR[entry.author] ?? "#94a3b8";

  return (
    <article className="rise-in border-l-2 pl-3" style={{ borderColor: `${color}66` }}>
      <div className="mb-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span
          className="shrink-0 text-[0.8125rem] font-medium"
          style={{ color }}
        >
          {AUTHOR_LABEL[entry.author] ?? entry.author}
        </span>
        {entry.heading ? (
          <h3 className="min-w-0 text-[0.875rem] font-medium leading-snug text-ink">
            {entry.heading}
          </h3>
        ) : null}
      </div>
      <div
        className={`flex max-w-[72ch] flex-col gap-2 text-[0.875rem] leading-[1.7] text-ink-dim ${
          live ? "caret" : ""
        }`}
      >
        <Prose text={entry.text} />
      </div>
    </article>
  );
}

export function Notebook() {
  const state = useCampaign((s) => s.state);
  const playing = useCampaign((s) => s.playing);
  const entries = notebookEntries(state);
  const scroller = useRef<HTMLDivElement | null>(null);
  const lastId = entries.length > 0 ? entries[entries.length - 1].entryId : null;
  const lastLen = entries.length > 0 ? entries[entries.length - 1].text.length : 0;

  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [lastId, lastLen, playing]);

  return (
    <Panel
      id="panel-notebook"
      title="Lab notebook"
      soloInTab
      className="lg:h-full lg:min-h-0"
    >
      {entries.length === 0 ? (
        <EmptyNote>
          Every agent writes here as it reasons. The notebook is append-only, so the
          record of a wrong turn survives the turn.
        </EmptyNote>
      ) : (
        <div
          ref={scroller}
          tabIndex={0}
          role="log"
          aria-label="Lab notebook entries"
          className="flex h-full flex-col gap-6 pr-2 lg:overflow-y-auto"
        >
          {entries.map((e) => (
            <Entry
              key={e.entryId}
              entry={e}
              live={playing && e.entryId === lastId}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}
