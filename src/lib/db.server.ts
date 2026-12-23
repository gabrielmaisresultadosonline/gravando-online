// Acesso ao PostgreSQL. Na VPS usa DATABASE_URL (pg). Na prévia de desenvolvimento, sem
// DATABASE_URL, usa um PostgreSQL embutido (PGlite) gravado fora do projeto.
import path from "node:path";

export type QueryFn = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

interface Driver {
  kind: "pg" | "pglite";
  query: QueryFn;
  exec: (sql: string) => Promise<void>;
  tx: <T>(fn: (q: QueryFn) => Promise<T>) => Promise<T>;
}

const migrationFiles = import.meta.glob("../../db/migrations/*.sql", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

async function createDriver(): Promise<Driver> {
  const url = process.env["DATABASE_URL"];
  if (url) {
    const pg = (await import("pg")).default;
    pg.types.setTypeParser(20, (v: string) => Number(v));
    pg.types.setTypeParser(1700, (v: string) => Number(v));
    const pool = new pg.Pool({ connectionString: url, max: 10 });
    pool.on("error", (err: Error) => console.error("[db] erro no pool", err.message));
    return {
      kind: "pg",
      query: async <T>(sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows as T[],
      exec: async (sql) => {
        await pool.query(sql);
      },
      tx: async (fn) => {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const q: QueryFn = async <T>(sql: string, params: unknown[] = []) =>
            (await client.query(sql, params)).rows as T[];
          const out = await fn(q);
          await client.query("COMMIT");
          return out;
        } catch (e) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw e;
        } finally {
          client.release();
        }
      },
    };
  }
  if (import.meta.env.DEV) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { devDataDir } = await import("./storage.server");
    const fs = await import("node:fs/promises");
    await fs.mkdir(devDataDir(), { recursive: true });
    const db = new PGlite(path.join(devDataDir(), "pglite"));
    await db.waitReady;
    return {
      kind: "pglite",
      query: async <T>(sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows as T[],
      exec: async (sql) => {
        await db.exec(sql);
      },
      tx: async (fn) =>
        db.transaction(async (t) => {
          const q: QueryFn = async <T>(sql: string, params: unknown[] = []) =>
            (await t.query(sql, params)).rows as T[];
          return fn(q);
        }),
    };
  }
  throw new Error("DATABASE_URL não configurada");
}

async function migrate(d: Driver): Promise<void> {
  await d.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const done = new Set((await d.query<{ name: string }>("SELECT name FROM schema_migrations")).map((r) => r.name));
  const names = Object.keys(migrationFiles).sort();
  for (const file of names) {
    const name = path.basename(file);
    if (done.has(name)) continue;
    const sql = migrationFiles[file];
    if (!sql) continue;
    if (d.kind === "pg") {
      await d.exec(`BEGIN;\n${sql}\n;INSERT INTO schema_migrations (name) VALUES ('${name}');\nCOMMIT;`);
    } else {
      await d.exec(sql);
      await d.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
    }
    console.log(`[db] migration aplicada: ${name}`);
  }
}

const g = globalThis as { __ggDb?: Promise<Driver> };

function driver(): Promise<Driver> {
  if (!g.__ggDb) {
    g.__ggDb = (async () => {
      const d = await createDriver();
      await migrate(d);
      return d;
    })();
    g.__ggDb.catch(() => {
      delete g.__ggDb;
    });
  }
  return g.__ggDb;
}

export const query: QueryFn = async <T>(sql: string, params: unknown[] = []) =>
  (await driver()).query<T>(sql, params);

export async function queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (q: QueryFn) => Promise<T>): Promise<T> {
  return (await driver()).tx(fn);
}

export async function dbKind(): Promise<"pg" | "pglite"> {
  return (await driver()).kind;
}
