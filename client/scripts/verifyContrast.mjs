import fs from 'node:fs';
import path from 'node:path';

const tokensPath = path.resolve(
  import.meta.dirname,
  '../src/styles/tokens.css'
);
const css = fs.readFileSync(tokensPath, 'utf8');

function relativeLuminance(hex) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const [r, g, b] = [0, 2, 4]
    .map((idx) => parseInt(full.slice(idx, idx + 2), 16) / 255)
    .map((v) =>
      v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA, hexB) {
  const [l1, l2] = [relativeLuminance(hexA), relativeLuminance(hexB)].sort(
    (a, b) => b - a
  );
  return Number(((l1 + 0.05) / (l2 + 0.05)).toFixed(2));
}

function resolveTokens(blockText) {
  const raw = {};
  for (const [, name, value] of blockText.matchAll(
    /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi
  )) {
    raw[name] = value.trim();
  }
  const resolveValue = (value, depth = 0) => {
    if (!value || depth > 10) return value;
    const match = value.match(/^var\((--[a-z0-9-]+)\)$/i);
    if (!match) return value;
    return resolveValue(raw[match[1]], depth + 1);
  };
  const resolved = {};
  for (const key of Object.keys(raw)) {
    resolved[key] = resolveValue(raw[key]);
  }
  return resolved;
}

const rootBlock = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1];
const darkBlock = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/)?.[1];
const paperLightBlock = css.match(/\.ql-landing-paper\s*\{([\s\S]*?)\n\}/)?.[1];
const paperDarkBlock = css.match(
  /:root\[data-theme='dark'\]\s+\.ql-landing-paper\s*\{([\s\S]*?)\n\}/
)?.[1];
if (!rootBlock || !darkBlock || !paperLightBlock || !paperDarkBlock) {
  throw new Error('Could not parse theme blocks from tokens.css');
}

const lightTokens = resolveTokens(rootBlock);
const darkTokens = resolveTokens(`${rootBlock}\n${darkBlock}`);
const paperLightTokens = resolveTokens(`${rootBlock}\n${paperLightBlock}`);
const paperDarkTokens = resolveTokens(`${rootBlock}\n${darkBlock}\n${paperDarkBlock}`);

const PAIRS = [
  ['--text', '--bg', 4.5, 'Primary text on canvas'],
  ['--text', '--surface', 4.5, 'Primary text on surface'],
  ['--text', '--surface-raised', 4.5, 'Primary text on raised surface'],
  ['--text', '--surface-hover', 4.5, 'Primary text on hover surface'],
  ['--text-muted', '--bg', 4.5, 'Muted text on canvas'],
  ['--text-muted', '--surface', 4.5, 'Muted text on surface'],
  ['--text-muted', '--surface-raised', 4.5, 'Muted text on raised surface'],
  ['--text-subtle', '--bg', 4.5, 'Subtle text on canvas'],
  ['--text-subtle', '--surface', 4.5, 'Subtle text on surface'],
  ['--text-subtle', '--surface-raised', 4.5, 'Subtle text on raised surface'],
  ['--accent', '--bg', 4.5, 'Accent text/link on canvas'],
  ['--accent', '--surface', 4.5, 'Accent text/link on surface'],
  ['--accent', '--surface-raised', 4.5, 'Accent text/link on raised'],
  ['--accent-contrast', '--accent', 4.5, 'Primary button text on accent'],
  ['--accent-contrast', '--accent-hover', 4.5, 'Primary button text on accent hover'],
  ['--danger', '--bg', 4.5, 'Error text on canvas'],
  ['--danger', '--surface', 4.5, 'Error text on surface'],
  ['--danger-contrast', '--danger', 4.5, 'Danger button text'],
  ['--focus-ring', '--bg', 3.0, 'Focus ring on canvas'],
  ['--focus-ring', '--surface', 3.0, 'Focus ring on surface'],
  ['--focus-ring', '--surface-raised', 3.0, 'Focus ring on raised'],
  ['--border-strong', '--bg', 3.0, 'Input border on canvas'],
  ['--border-strong', '--surface', 3.0, 'Input border on surface'],
  ['--status-queued-fg', '--status-queued-bg', 4.5, 'Queued badge text'],
  ['--status-queued-border', '--surface', 3.0, 'Queued border/accent on surface'],
  ['--status-active-fg', '--status-active-bg', 4.5, 'Active badge text'],
  ['--status-active-border', '--surface', 3.0, 'Active border/accent on surface'],
  ['--status-completed-fg', '--status-completed-bg', 4.5, 'Completed badge text'],
  ['--status-completed-border', '--surface', 3.0, 'Completed border/accent on surface'],
  ['--status-dead-fg', '--status-dead-bg', 4.5, 'Dead badge text'],
  ['--status-dead-border', '--surface', 3.0, 'Dead border/accent on surface'],
  ['--status-neutral-fg', '--status-neutral-bg', 4.5, 'Reserved neutral badge text'],
  ['--status-neutral-border', '--surface', 3.0, 'Reserved neutral border on surface'],
  ['--info-fg', '--info-bg', 4.5, 'Info alert text'],
  ['--info-border', '--surface', 3.0, 'Info border on surface'],
];

let failures = 0;

console.log('| Pair | Role | Min | Light | Dark | Status |');
console.log('|---|---|---:|---:|---:|---|');

for (const [fg, bg, min, role] of PAIRS) {
  const lightRatio = contrastRatio(lightTokens[fg], lightTokens[bg]);
  const darkRatio = contrastRatio(darkTokens[fg], darkTokens[bg]);
  const paperLightRatio = contrastRatio(paperLightTokens[fg], paperLightTokens[bg]);
  const paperDarkRatio = contrastRatio(paperDarkTokens[fg], paperDarkTokens[bg]);
  const ok =
    lightRatio >= min &&
    darkRatio >= min &&
    paperLightRatio >= min &&
    paperDarkRatio >= min;
  if (!ok) failures += 1;
  console.log(
    `| \`${fg}\` on \`${bg}\` | ${role} | ${min.toFixed(1)}:1 | ${lightRatio}:1 (paper ${paperLightRatio}:1) | ${darkRatio}:1 (paper ${paperDarkRatio}:1) | ${ok ? 'PASS' : 'FAIL'} |`
  );
}

if (failures > 0) {
  console.error(`\nContrast audit failed with ${failures} failing token pair(s).`);
  process.exit(1);
}

console.log(`\nContrast audit passed: ${PAIRS.length} pairs x 4 theme variants verified.`);
