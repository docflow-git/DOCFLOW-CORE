/**
 * The first row of a query answer. TypeORM answers an INSERT/SELECT as `rows`, but an UPDATE/DELETE with RETURNING as
 * `[rows, rowCount]`: destructuring `const [row] = await ds.query("UPDATE ... RETURNING ...")` then gives the whole array.
 * Use this for any UPDATE/DELETE ... RETURNING.
 */
export function firstRow<T = Record<string, any>>(result: unknown): T | undefined {
  const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : result;
  return Array.isArray(rows) ? (rows[0] as T | undefined) : undefined;
}
