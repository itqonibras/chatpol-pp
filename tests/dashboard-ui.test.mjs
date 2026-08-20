import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("dashboard memprioritaskan compliance dengan struktur semantik", () => {
  assert.match(page, /<h1>Operasi Ketertiban Grup<\/h1>/);
  assert.match(page, /<h2 id="priority-title">\{stats\.enforced \? "Belum memenuhi" : "Periode observasi"\}<\/h2>/);
  assert.match(page, /<progress/);
  assert.match(page, /aria-label=\{`Progres \$\{member\.name\}/);
  assert.match(page, /<ul className="member-list"/);
  assert.match(page, /<ol className="ranking-list"/);
});

test("dashboard memakai token Material 3 terpusat dan tidak memakai efek dekoratif terlarang", () => {
  for (const token of [
    "--md-sys-color-primary",
    "--md-sys-color-primary-container",
    "--md-sys-color-surface-container-low",
    "--md-sys-color-surface-container-high",
    "--md-sys-color-on-surface-variant",
    "--md-sys-color-outline-variant",
    "--md-sys-color-error-container",
    "--md-sys-shape-corner-small",
    "--md-sys-typescale-headline-large-size",
  ]) assert.match(css, new RegExp(token));

  assert.doesNotMatch(css, /linear-gradient|radial-gradient|backdrop-filter|glassmorphism/i);
  assert.doesNotMatch(page, /className="(?:hero|total-card|avatar|privacy-strip)"/);
});

test("dashboard memiliki state interaksi, reduced motion, dan breakpoint adaptif", () => {
  assert.match(css, /:hover/);
  assert.match(css, /:active/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /max-width: 56rem/);
  assert.match(css, /max-width: 37\.5rem/);
});
