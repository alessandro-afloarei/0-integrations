// The suite's database. With DATABASE_URL naming a Postgres server (CI's service), the run makes a database of its own
// there, applies the shipped schema to it once and provides its URL; every worker connects to it, kept apart by data
// (each app's tenant and key prefix are its own, every id random); the run drops it, closing what still holds it, at the
// end. Without DATABASE_URL it provides '' and every app runs on memory, as an app's first try does.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { databaseUrl: string }
}

export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  const server = process.env.DATABASE_URL ?? '';
  project.provide('databaseUrl', '');
  if (server === '') return undefined;
  const name = `integrations_e2e_${randomUUID().replaceAll('-', '')}`;
  const admin = postgres(server, { max: 1 });
  await admin.unsafe(`create database ${name}`);
  const url = new URL(server);
  url.pathname = `/${name}`;
  const drop = async () => {
    await admin.unsafe(`drop database ${name} with (force)`);
    await admin.end();
  };
  const database = postgres(url.href, { max: 1 });
  try {
    await database.unsafe(readFileSync(fileURLToPath(import.meta.resolve('0-integrations/postgres.sql')), 'utf8'));
  } catch (error) {
    await drop();
    throw error;
  } finally {
    await database.end();
  }
  project.provide('databaseUrl', url.href);
  return drop;
}
