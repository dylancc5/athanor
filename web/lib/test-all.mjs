/** Every web test suite, at once. Prints a suite's output only when it fails. */
import { spawn } from "node:child_process";

const SUITES = {
  "campaign state": ["node", "lib/run-tests.mjs", "lib/campaign-state.test.ts"],
  tour: ["node", "lib/run-tests.mjs", "lib/tour.test.ts"],
  findings: ["node", "lib/run-tests.mjs", "lib/findings.test.ts"],
  "abstract 3D": ["sh", "components/three/abstract/__tests__/run-tests.sh"],
  "structure 3D": [
    "node",
    "--import",
    "./components/three/structure/__tests__/register.mjs",
    "--test",
    "components/three/structure/__tests__/components.test.ts",
    "components/three/structure/__tests__/structure-parse.test.ts",
  ],
};

const results = await Promise.all(
  Object.entries(SUITES).map(
    ([name, [cmd, ...args]]) =>
      new Promise((done) => {
        let output = "";
        const p = spawn(cmd, args);
        p.stdout.on("data", (d) => (output += d));
        p.stderr.on("data", (d) => (output += d));
        p.on("close", (code) => done({ name, code, output }));
      }),
  ),
);
for (const { name, code, output } of results) {
  if (code !== 0) console.log(output);
  console.log(`${code === 0 ? "pass" : "FAIL"}  ${name}`);
}
process.exit(results.every((r) => r.code === 0) ? 0 : 1);
