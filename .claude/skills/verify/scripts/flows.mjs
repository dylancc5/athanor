/**
 * Drives the site the way a visitor does and fails on the first thing that
 * does not happen. Both campaigns run side by side.
 *
 *   node .claude/skills/verify/scripts/flows.mjs [landing|timeline|tour|viewer|tabs|switch]
 *
 * Evidence: .verify/flows/<campaign>-<step>.png
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT, launch, openPage, settle } from "./browser.mjs";

const out = resolve(ROOT, ".verify/flows");
mkdirSync(out, { recursive: true });
const only = process.argv[2];

const button = (tab, name) => tab.getByRole("button", { name, exact: true });
const slider = (tab) => tab.getByRole("slider", { name: "Campaign timeline" });

const FLOWS = {
  async landing(tab, shot, c) {
    await tab.goto(`${tab.url().split("/?")[0]}/${c.id === "mof-deep" ? "" : `?campaign=${c.id}`}`);
    await tab.getByRole("heading", { name: c.headline }).waitFor();
    assert.equal(await tab.getByRole("img", { name: /eV/ }).count(), c.rows);
    assert.equal(await tab.getByRole("dialog").getByText(/run was scripted/).isVisible(), c.scripted);
    await settle(tab);
    const shift = await tab.evaluate(
      () =>
        new Promise((done) => {
          let total = 0;
          new PerformanceObserver((l) => {
            for (const e of l.getEntries()) if (!e.hadRecentInput) total += e.value;
          }).observe({ type: "layout-shift", buffered: true });
          setTimeout(() => done(total), 300);
        }),
    );
    assert.ok(shift < 0.02, `the page jumps while loading (layout shift ${shift.toFixed(3)})`);
    await shot("landing");
    await button(tab, "Explore the run").click();
    await tab.getByRole("dialog").waitFor({ state: "detached" });
    assert.equal(await slider(tab).inputValue(), String(c.events));
  },

  async timeline(tab, shot, c) {
    await slider(tab).fill("0");
    await tab.getByText("No hypothesis yet.").waitFor();
    await button(tab, "Play").click();
    await tab.locator("article").first().waitFor({ timeout: 15_000 });
    await shot("timeline-playing");
    await button(tab, "Pause").click();
    const at = Number(await slider(tab).inputValue());
    assert.ok(at > 0 && at < c.events, `paused at ${at}`);
    await tab.locator("article").first().click({ position: { x: 1, y: 1 } });
    await tab.keyboard.press("End");
    assert.equal(await tab.getByText(c.verdict, { exact: true }).count(), c.hypotheses);
  },

  async tabs(tab, shot, c) {
    for (const [name, proof] of [
      ["Evidence", tab.getByRole("table")],
      ["Notebook", tab.getByRole("log")],
      ["Lab proposal", tab.getByRole("heading", { name: "Synthesis route" })],
      ["Run details", tab.getByText("Objectives")],
      ["Hypotheses", tab.locator("article").first()],
    ]) {
      await tab.getByRole("tab", { name, exact: true }).click();
      await proof.waitFor();
      await tab.waitForTimeout(1800);
      const overlaps = await tab.evaluate(() => {
        const boxes = [...document.querySelectorAll("#reading > section")].map((s) => {
          const top = s.getBoundingClientRect().top;
          return { id: s.id, top, bottom: top + Math.max(s.scrollHeight, s.offsetHeight) };
        });
        return boxes.slice(1).filter((b, i) => b.top < boxes[i].bottom).map((b) => b.id);
      });
      assert.deepEqual(overlaps, [], `${name}: sections overlap`);
      await shot(`tab-${name.toLowerCase().replace(" ", "-")}`);
      const raw = await tab.locator("#reading").innerText();
      assert.doesNotMatch(raw, /\*\*|^#+ /m, `${name}: raw markdown on screen`);
      if (name === "Lab proposal") await tab.pdf({ path: resolve(out, `${c.id}-proposal.pdf`) });
    }
    if (c.id === "mof-deep") {
      await tab.getByRole("tab", { name: "Evidence" }).click();
      const head = await tab.getByRole("columnheader", { name: /adsorption/i }).first().innerText();
      assert.match(head, /eV/, "binding energies are in eV");
    }
  },

  async viewer(tab, shot, c) {
    await tab.getByRole("tab", { name: "Structure" }).waitFor();
    const views = await tab.getByRole("tablist", { name: "3D views" }).getByRole("tab").all();
    assert.equal(views.length, c.views);
    for (const v of views) {
      const name = await v.innerText();
      await v.click();
      assert.equal(await v.getAttribute("aria-selected"), "true");
      await tab.waitForTimeout(1200);
      assert.equal(await tab.getByText(/fills in as the campaign|Loading the structure/).count(), 0, `${name} is empty`);
      await shot(`view-${name.toLowerCase()}`);
    }
  },

  async tour(tab, shot, c) {
    // Shorten how long each caption is held; every event still plays.
    await tab.evaluate(() => {
      window.__athanorDwell = new Proxy({}, { get: () => 350 });
    });
    for (let i = 0; i < 2; i++) await tab.getByRole("button", { name: /Replay speed/ }).click();
    await button(tab, "Guided tour").click();
    const seen = new Set();
    const end = Date.now() + 70_000;
    for (;;) {
      const t = await tab.evaluate(() => window.__athanorTour);
      const title = t.caption?.split(" — ")[0];
      if (title && !seen.has(title)) {
        seen.add(title);
        if (title === c.verdictCaption) await shot("tour-verdict");
      }
      if (t.state === "done" && t.step === t.steps - 1) break;
      assert.ok(Date.now() < end, `tour stuck at step ${t.step}, event ${t.cursor}`);
      await tab.waitForTimeout(100);
    }
    assert.ok(seen.has(c.verdictCaption), [...seen].join(" / "));
    await shot("tour-end");
    await button(tab, "Exit").click();
  },

  async switch(tab, shot, c) {
    const other = c.id === "mof-deep" ? "li-conductor" : "mof-deep";
    await tab.getByRole("combobox", { name: "Campaign" }).selectOption(other);
    await tab.waitForFunction((n) => document.querySelector('[aria-label="Campaign timeline"]').max === n, String(CAMPAIGNS[other].events));
    await shot("switched");
  },
};

const CAMPAIGNS = {
  "mof-deep": {
    headline: /rejected the answer/, rows: 2, scripted: false, events: 6575, hypotheses: 3,
    verdict: "Inconclusive", verdictCaption: "It declines to call it", views: 5,
  },
  "li-conductor": {
    headline: /The physics said no/, rows: 4, scripted: true, events: 44, hypotheses: 1,
    verdict: "Refuted", verdictCaption: "The system refutes its own idea", views: 4,
  },
};

const browser = await launch();
const results = await Promise.all(
  Object.entries(CAMPAIGNS).flatMap(([id, expected]) =>
    Object.entries(FLOWS)
      .filter(([name]) => !only || name === only)
      .map(async ([name, flow]) => {
        const { tab, errors } = await openPage(browser, `/?campaign=${id}&intro=0`);
        try {
          await tab.waitForFunction((n) => document.querySelector('[aria-label="Campaign timeline"]')?.max === n, String(expected.events));
          await tab.keyboard.press("End");
          await flow(tab, (s) => tab.screenshot({ path: resolve(out, `${id}-${s}.png`) }), { id, ...expected });
          assert.deepEqual(errors, [], "console errors");
          return `pass  ${id} ${name}`;
        } catch (e) {
          await tab.screenshot({ path: resolve(out, `${id}-${name}-FAILED.png`) }).catch(() => {});
          return `FAIL  ${id} ${name}: ${String(e.message).split("\n").slice(0, 4).join(" ")}`;
        }
      }),
  ),
);
await browser.close();
console.log(results.join("\n"));
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
