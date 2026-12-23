// Worker separado de transcodificação. Na VPS roda pelo PM2 (processo grave-ganhe-worker).
import path from "node:path";
import pg from "pg";
import { runPending } from "./transcode.mjs";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL não configurada");
  process.exit(1);
}
const storageRoot = process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
const query = async (sql, params = []) => (await pool.query(sql, params)).rows;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

console.log("[worker] iniciado. Pasta de vídeos:", storageRoot);
// Jobs interrompidos por reinício voltam para a fila (até 3 tentativas).
for (;;) {
  try {
    await query("UPDATE video_jobs SET status = 'queued' WHERE status = 'processing' AND attempts < 3");
    await query("UPDATE video_jobs SET status = 'failed', error_message = 'Excedeu o número de tentativas' WHERE status = 'processing'");
    break;
  } catch (e) {
    console.error("[worker] aguardando banco de dados…", e.message);
    await sleep(5000);
  }
}
while (!stopping) {
  try {
    await runPending(query, storageRoot);
  } catch (e) {
    console.error("[worker] erro", e.message);
  }
  await sleep(5000);
}
await pool.end();
