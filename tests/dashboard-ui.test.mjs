import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const podium = readFileSync(new URL("../components/podium-stage.tsx", import.meta.url), "utf8");
const analytics = readFileSync(new URL("../components/analytics-section.tsx", import.meta.url), "utf8");
const chart = readFileSync(new URL("../components/weekly-comparison-chart.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("dashboard membagi 2 section penuh dengan podium minggu lalu dan analitik 2 minggu", () => {
  assert.match(page, /<PodiumStage/);
  assert.match(page, /<AnalyticsSection/);
  assert.match(podium, /id="podium"/);
  assert.match(podium, /Panggung Juara Minggu Lalu/);
  assert.match(podium, /CrownSvg/);
  assert.match(podium, /Final Ranking/);
  assert.match(podium, /overflow-y-auto/);
  assert.doesNotMatch(podium, /Jeda gerak/);
  assert.match(analytics, /id="analitik"/);
  assert.match(analytics, /SelectTrigger/);
  assert.match(analytics, /useTransition/);
  assert.match(analytics, /<WeeklyComparisonChart/);
  assert.match(chart, /ChartContainer/);
  assert.match(chart, /dataKey="previous"/);
  assert.match(analytics, /<Progress/);
  assert.match(analytics, /overflow-y-auto/);
  assert.doesNotMatch(analytics, /Real-time/);
});

test("dashboard memakai tirai blur seamless dengan aksesibilitas dan reduced motion", () => {
  assert.match(css, /\.theater-curtain-bg/);
  assert.match(css, /mask-image:/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /cursor: pointer/);
  assert.doesNotMatch(css, /backdrop-filter|glassmorphism/i);
});
