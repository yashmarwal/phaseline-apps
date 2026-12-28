// Local Postgres for development and tests. Production uses DATABASE_URL (Supabase).
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";

const dir = new URL("../.data/pg", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const port = Number(process.env.DEV_DB_PORT || 54329);
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });

if (!fs.existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
await pg.start();
try { await pg.createDatabase("gym"); } catch { /* already exists */ }
console.log(`dev db ready on ${port}`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
