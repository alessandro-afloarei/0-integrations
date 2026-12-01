import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import catalogue from '0-integrations/catalogue.json' with { type: 'json' };

test('the suite imports the built package by its own name', () => {
  expect(import.meta.resolve('0-integrations/client')).toMatch(/\/dist\/client\.js$/u);
});

test('catalogue.json lists every built entry', () => {
  const folder = fileURLToPath(new URL('.', import.meta.resolve('0-integrations/catalogue/linear')));
  const built = readdirSync(folder).filter(file => file.endsWith('.js')).map(file => file.slice(0, -'.js'.length));
  expect(catalogue.map(entry => entry.id).sort()).toEqual(built.sort());
});

test('the built screen imports no module, directly or through what it imports: no node: module and no package reaches a browser', () => {
  const imported = (file: URL): string[] => [...readFileSync(file, 'utf8').matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]([^'"]+)['"]/gu)]
    .flatMap(([, specifier = '']) => (specifier.startsWith('.') ? imported(new URL(specifier, file)) : [specifier]));
  const screen = new URL(import.meta.resolve('0-integrations/screen'));
  expect([screen.pathname.endsWith('/dist/screen.js'), imported(screen)]).toEqual([true, []]);
});

test('the built React screen is a client module: its first line is the directive, ahead of every import', () => {
  const screen = new URL(import.meta.resolve('0-integrations/react'));
  expect([screen.pathname.endsWith('/dist/react.js'), readFileSync(screen, 'utf8').split('\n')[0]]).toEqual([true, "'use client';"]);
});
