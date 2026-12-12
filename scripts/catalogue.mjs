// Writes dist/catalogue.json: every compiled entry as plain data, with its tier.
import { globSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const entries = [];
for (const file of globSync('dist/catalogue/*.js').sort()) {
  const id = basename(file, '.js');
  const entry = Object.values(await import(pathToFileURL(file).href)).find(value => value?.id === id);
  if (entry === undefined) throw new Error(`${file} exports no entry whose id is '${id}'`);
  // Replays cover individual calls on the provider pages. They never promote a whole entry.
  entries.push({ ...entry, tier: 'declared' });
}
writeFileSync('dist/catalogue.json', JSON.stringify(entries));
