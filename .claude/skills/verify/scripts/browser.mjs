import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const { chromium } = createRequire(resolve(ROOT, "web/package.json"))("playwright");

// Any hostname but `localhost` makes the app behave as it does in public: it
// goes straight to the recorded campaigns and never probes for a backend.
export const BASE = process.env.BASE ?? `http://athanor.localhost:${process.env.PORT ?? 3111}`;

export function launch() {
  return chromium.launch({
    channel: "chromium",
    args: process.platform === "darwin" ? ["--use-angle=metal"] : ["--use-angle=swiftshader"],
  });
}

export async function openPage(browser, path, { width = 1440, height = 900 } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  const tab = await context.newPage();
  const errors = [];
  tab.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  tab.on("pageerror", (e) => errors.push(String(e)));
  tab.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  await tab.goto(BASE + path);
  return { tab, errors };
}

/** Let count-ups, entrances and the first WebGL frames finish. */
export const settle = (tab) => tab.waitForTimeout(2200);
