// Both providers use parameterized queries and a conditional write to avoid lost picks.
export const schema =
  "CREATE TABLE IF NOT EXISTS kickoff_rooms (code TEXT PRIMARY KEY, state TEXT NOT NULL)";

export function d1(db) {
  const run = (sql, ...values) =>
    db
      .prepare(sql)
      .bind(...values)
      .run();
  return {
    init: () => db.prepare(schema).run(),
    create: async (code, state) =>
      (
        await run(
          "INSERT OR IGNORE INTO kickoff_rooms (code,state) VALUES (?,?)",
          code,
          state,
        )
      ).meta.changes === 1,
    get: (code) =>
      db
        .prepare("SELECT state FROM kickoff_rooms WHERE code=?")
        .bind(code)
        .first("state"),
    async update(code, previous, next) {
      const result = await run(
        "UPDATE kickoff_rooms SET state=? WHERE code=? AND state=?",
        next,
        code,
        previous,
      );
      return result.meta.changes === 1;
    },
  };
}

export function postgres(pool) {
  return {
    init: () => pool.query(schema),
    create: async (code, state) =>
      (
        await pool.query(
          "INSERT INTO kickoff_rooms (code,state) VALUES ($1,$2) ON CONFLICT (code) DO NOTHING",
          [code, state],
        )
      ).rowCount === 1,
    async get(code) {
      return (
        await pool.query("SELECT state FROM kickoff_rooms WHERE code=$1", [
          code,
        ])
      ).rows[0]?.state;
    },
    async update(code, previous, next) {
      return (
        (
          await pool.query(
            "UPDATE kickoff_rooms SET state=$1 WHERE code=$2 AND state=$3",
            [next, code, previous],
          )
        ).rowCount === 1
      );
    },
  };
}
