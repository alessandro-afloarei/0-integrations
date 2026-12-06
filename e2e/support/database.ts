// The suite's database. With INTEGRATIONS_TEST_DATABASE_URL naming a Postgres server (CI's service), the run makes a
// database of its own there, applies the shipped schema to it once and provides its URL; every worker connects to it,
// kept apart by data (each app's tenant and key prefix are its own, every id random); the run drops it, closing what still
// holds it, at the end. Without it the run provides '' and every app runs on memory, as an app's first try does. The
// variable is the suite's own, never DATABASE_URL, so a server set for another project is never touched.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import postgres from 'postgres';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { databaseUrl: string }
}

// Found by the package's own name, as an app finds it, on every run, so a run without a server proves it too. A global
// setup runs in Vitest's module runner, which has no `import.meta.resolve`.
const require = createRequire(import.meta.url);
const SCHEMA = `${readFileSync(require.resolve('0-integrations/postgres.sql'), 'utf8')}\n${readFileSync(require.resolve('0-integrations/postgres-002.sql'), 'utf8')}`;

export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  const server = process.env.INTEGRATIONS_TEST_DATABASE_URL ?? '';
  project.provide('databaseUrl', '');
  if (server === '') return undefined;
  const name = `integrations_e2e_${randomUUID().replaceAll('-', '')}`;
  const admin = postgres(server, { max: 1 });
  const drop = async () => {
    try {
      await admin.unsafe(`drop database if exists ${name} with (force)`);
    } finally {
      await admin.end();
    }
  };
  const url = new URL(server);
  url.pathname = `/${name}`;
  try {
    await admin.unsafe(`create database ${name}`);
    const database = postgres(url.href, { max: 1 });
    try {
      await database.unsafe(SCHEMA);
    } finally {
      await database.end();
    }
  } catch (error) {
    await drop();
    throw error;
  }
  project.provide('databaseUrl', url.href);
  return drop;
}
