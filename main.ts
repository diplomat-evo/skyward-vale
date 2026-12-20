// Skyward Vale entry program (Node 22, standard library only).
//
// The game itself is the static site in game/: open game/index.html in a
// desktop browser and it plays offline, with no build step and no network.
// This program is the hand-in step for the bounty harness. It copies game/
// and screenshots/ next to this file into the output directory and writes
// dossier.json there with the vendored make.fun library, which summarises
// the screenshots and source for the judge.
//
// Local check outside the grader container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Gate caps for this bounty: source text, screenshot count and size, and the
// overall size of the game tree. Skyward Vale is far below every one of them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
copyTree("game");
copyTree("screenshots");

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log("Skyward Vale: game, screenshots and dossier.json written to " + outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    // The dossier builder refuses entries that break a cap or a format rule.
    // Surface its exact reason locally so it can be fixed before submitting.
    console.error("Skyward Vale: dossier refused: " + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
