import pg from "pg";
import fs from "node:fs";

const url = process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:54329/gym";
const c = new pg.Client({ connectionString: url });
await c.connect();
await c.query(fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
await c.end();
console.log("ok");
