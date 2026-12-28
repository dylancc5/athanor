/**
 * Screenshots of the landing card and the dashboard, both campaigns, three
 * screen sizes, plus an axe scan of each.
 *
 *   node .claude/skills/verify/scripts/shots.mjs <label>
 *
 * Writes .verify/<label>/*.png and .verify/<label>/report.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT, launch, openPage, settle } from "./browser.mjs";

const label = process.argv[2] ?? "shots";
const out = resolve(ROOT, ".verify", label);
mkdirSync(out, { recursive: true });

const axe = readFileSync(resolve(ROOT, "web/node_modules/axe-core/axe.min.js"), "utf8");
const SIZES = { phone: [390, 844], laptop: [1440, 900], wide: [1920, 1080] };
const CAMPAIGNS = ["mof-deep", "li-conductor"];
const PAGES = { landing: "", dashboard: "&intro=0" };

const browser = await launch();
const jobs = Object.entries(SIZES).map(async ([size, [width, height]]) => {
  const rows = [];
  for (const campaign of CAMPAIGNS) {
    for (const [page, query] of Object.entries(PAGES)) {
      const { tab, errors } = await openPage(browser, `/?campaign=${campaign}${query}`, { width, height });
      await tab.waitForSelector(page === "landing" ? '[role="dialog"]' : "#panel-hypotheses");
      if (page === "dashboard") await tab.keyboard.press("End");
      await settle(tab);
      const name = `${page}-${campaign}-${size}`;
      await tab.screenshot({ path: resolve(out, `${name}.png`) });
      await tab.addScriptTag({ content: axe });
      const violations = await tab.evaluate(async () => {
        const r = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] });
        return r.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
          example: v.nodes[0]?.html.slice(0, 160),
        }));
      });
      const overflow = await tab.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      rows.push({ name, violations, overflow, errors });
      await tab.context().close();
    }
  }
  return rows;
});
const report = (await Promise.all(jobs)).flat();
await browser.close();

writeFileSync(resolve(out, "report.json"), JSON.stringify(report, null, 2));
for (const r of report) {
  const v = r.violations.map((x) => `${x.id}×${x.nodes}`).join(", ") || "none";
  console.log(`${r.name.padEnd(34)} axe: ${v} | overflow ${r.overflow}px | console errors ${r.errors.length}`);
}
