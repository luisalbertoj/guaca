#!/usr/bin/env node
// Generates resources/css/theme.css (Tailwind v4 theme) and resources/js/colors.ts from
// design/tokens.json, the single source of truth. Run with `npm run theme`; CI fails when the committed file is stale (`npm run theme:check`).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(here, '../../../design/tokens.json');
const cssPath = resolve(here, '../resources/css/theme.css');
const colorsPath = resolve(here, '../resources/js/colors.ts');

const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'));
const [light, dark] = tokens.color.themes.map((theme) => theme.id);

const byTheme = (list, theme) => list.map((token) => `    --${token.name}: ${token.value[theme]};`);

const lines = [
    '/* Generated from design/tokens.json by `npm run theme`. Do not edit by hand. */',
    '',
    ':root {',
    ...byTheme(tokens.color.tokens, light),
    ...byTheme(tokens.shadow.tokens, light),
    ...tokens.trazo.tokens.map((token) => `    --${token.name}: ${token.value};`),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '    :root {',
    ...byTheme(tokens.color.tokens, dark).map((line) => `    ${line}`),
    ...byTheme(tokens.shadow.tokens, dark).map((line) => `    ${line}`),
    '    }',
    '}',
    '',
    '@theme inline {',
    ...tokens.color.tokens.map((token) => `    --color-${token.name}: var(--${token.name});`),
    // Fixed light tones for text that never changes with the theme, such as on emerald.
    ...tokens.color.tokens.map((token) => `    --color-${light}-${token.name}: ${token.value[light]};`),
    ...tokens.shadow.tokens.map((token) => `    --shadow-${token.name}: var(--${token.name});`),
    ...Object.entries(tokens.type.families).map(([name, family]) => `    --font-${name}: ${family};`),
    ...tokens.spacing.tokens.map((token) => `    --spacing-${token.name}: ${token.value};`),
    ...tokens.medidas.tokens.map((token) => `    --spacing-${token.name}: ${token.value};`),
    ...tokens.radius.tokens.map((token) => `    --radius-${token.name}: ${token.value};`),
    '}',
];

// One utility per type style (`tipo-monto-xl`), since a style also fixes its family and weight.
for (const group of tokens.type.groups) {
    for (const style of group.styles) {
        lines.push(
            '',
            `@utility tipo-${style.name} {`,
            `    font-family: var(--font-${group.family});`,
            `    font-size: ${style.fontSize};`,
            `    line-height: ${style.lineHeight};`,
            `    font-weight: ${style.fontWeight};`,
            ...(style.letterSpacing ? [`    letter-spacing: ${style.letterSpacing};`] : []),
            ...(style.textTransform ? [`    text-transform: ${style.textTransform};`] : []),
            '}',
        );
    }
}

const colors = [
    '// Generated from design/tokens.json by `npm run theme`. Do not edit by hand.',
    '// For the few places that need a color outside CSS, such as the progress bar. Light theme.',
    'export const colors = {',
    ...tokens.color.tokens.map((token) => `    '${token.name}': '${token.value[light]}',`),
    '} as const;',
];

const outputs = [
    [cssPath, 'resources/css/theme.css', `${lines.join('\n')}\n`],
    [colorsPath, 'resources/js/colors.ts', `${colors.join('\n')}\n`],
];

if (process.argv.includes('--check')) {
    const stale = outputs.filter(([path, , output]) => readFileSync(path, 'utf8') !== output);
    for (const [, name] of stale) console.error(`${name} is stale: run \`npm run theme\`.`);
    if (stale.length > 0) process.exit(1);
    console.log('Theme files are up to date.');
} else {
    for (const [path, name, output] of outputs) {
        writeFileSync(path, output);
        console.log(`Wrote ${name}`);
    }
}
