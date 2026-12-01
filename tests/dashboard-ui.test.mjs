import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const podium = readFileSync(new URL("../components/podium-stage.tsx", import.meta.url), "utf8");
const analytics = readFileSync(new URL("../components/analytics-section.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("dashboard membagi 2 section penuh dengan podium minggu lalu dan analitik", () => {
  assert.match(page, /<PodiumStage/);
  assert.match(page, /<AnalyticsSection/);
  assert.match(podium, /id="podium"/);
  assert.match(podium, /Panggung Juara Minggu Lalu/);
  assert.match(podium, /CrownSvg/);
  assert.match(podium, /\{member\.rank\}\. \{member\.name\} \(\{member\.count\} pesan\)/);
  assert.match(podium, /Next/);
  assert.match(analytics, /id="analitik"/);
  assert.match(analytics, /SelectTrigger/);
  assert.match(analytics, /ChartContainer/);
  assert.match(analytics, /<Progress/);
});

test("dashboard memakai tema tirai merah menenangkan dengan aksesibilitas dan reduced motion", () => {
  assert.match(css, /\.theater-curtain/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /cursor: pointer/);
  assert.doesNotMatch(css, /backdrop-filter|glassmorphism/i);
});
