/** Holds the screen until the first campaign is ready, so nothing jumps. */
export function Splash() {
  return (
    <div role="status" className="flex h-dvh items-center justify-center bg-ground">
      <span className="font-mono text-[1rem] tracking-[0.24em] text-ink-dim">ATHANOR</span>
    </div>
  );
}
