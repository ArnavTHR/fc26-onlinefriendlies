import pg from "pg";
import { serve } from "../server/room.js";
import { postgres } from "../server/storage.js";

let pool;
export default {
  async fetch(request) {
    const connectionString =
      process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!connectionString)
      return Response.json(
        {
          error: "Connect a Postgres database and set DATABASE_URL on Vercel.",
        },
        { status: 503 },
      );
    pool ??= new pg.Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 10000,
    });
    return serve(request, postgres(pool));
  },
};
