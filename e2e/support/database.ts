import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import postgres from 'postgres';
import type { TestProject } from 'vitest/node';
import type { Query } from '0-integrations/postgres';

declare module 'vitest' {
  export interface ProvidedContext { databaseUrl: string }
}

const require = createRequire(import.meta.url);
const SCHEMA = ['postgres.sql', 'postgres-002.sql', 'postgres-003.sql', 'postgres-004.sql', 'postgres-005.sql', 'postgres-006.sql', 'postgres-007.sql', 'postgres-008.sql', 'postgres-009.sql', 'postgres-010.sql', 'postgres-011.sql']
  .map(file => readFileSync(require.resolve(`0-integrations/${file}`), 'utf8')).join('\n');

export const queryOf = (sql: postgres.Sql | postgres.TransactionSql): Query => (text, params) => sql.unsafe(text, params);

export default async function setup(project: TestProject): Promise<(() => Promise<void>) | undefined> {
  const server = process.env.INTEGRATIONS_TEST_DATABASE_URL ?? '';
  project.provide('databaseUrl', '');
  if (server === '') return undefined;
  const { url, drop } = await testDatabase(server);
  project.provide('databaseUrl', url);
  return drop;
}

export async function testDatabase(server: string) {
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
  return { url: url.href, drop };
}
