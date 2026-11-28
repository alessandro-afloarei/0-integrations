import { readdirSync } from 'node:fs';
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
