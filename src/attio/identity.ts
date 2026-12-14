import { z } from 'zod';

const uuid = z.guid();

export function sameId(actual: string, requested: string | null): boolean {
  return actual === requested || (requested !== null && uuid.safeParse(actual).success && actual.toLowerCase() === requested.toLowerCase());
}

// Attio accepts a slug or UUID but returns just one of the two on a task.
export function taskObjectMatches(actual: string, requested: string): boolean {
  return sameId(actual, requested) || uuid.safeParse(actual).success !== uuid.safeParse(requested).success;
}
