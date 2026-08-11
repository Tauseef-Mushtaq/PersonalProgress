/**
 * Converts a caught error into a message safe to show a user.
 *
 * Our own thrown Errors (validation messages, "Item not found.", etc.)
 * are hand-written and safe to surface as-is. Anything that looks like it
 * leaked from Postgres/PostgREST internals (table/column names, SQL
 * keywords, constraint names) falls back to a generic message instead —
 * the original error is still logged server-side for debugging.
 */
const RAW_DB_ERROR_PATTERN =
  /relation|column|syntax error|constraint|violates|postgres|pg_|duplicate key|permission denied for/i;

export function toSafeMessage(err: unknown, fallback: string): string {
  console.error(err);

  if (err instanceof Error && !RAW_DB_ERROR_PATTERN.test(err.message)) {
    return err.message;
  }

  return fallback;
}
