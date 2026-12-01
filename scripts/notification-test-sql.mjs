import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
// Compile a true PostgreSQL test into TEMP objects ONLY. Never install the proposal in Production.
const migration = await readFile("supabase/migrations/20261130074541_member_notifications.sql", "utf8");
const tests = await readFile("supabase/tests/member_notifications.sql", "utf8");
const sources = `
create temp table participants(id uuid primary key,is_active boolean not null,display_name text);
create temp table board_posts(id bigint primary key,author_id uuid,title text,post_type text,deleted_at timestamptz,created_at timestamptz default clock_timestamp());
create temp table board_post_comments(id bigint primary key,post_id bigint,author_id uuid,content text,deleted_at timestamptz,created_at timestamptz default clock_timestamp());
create temp table comments(id bigint primary key,quarter text,participant_id uuid,content text,created_at timestamptz default clock_timestamp());
create temp table polls(id bigint primary key,title text,slug text,is_hidden boolean,created_at timestamptz default clock_timestamp());
`;
let shadow = migration.replaceAll("public.", "pg_temp.").replace(/^begin;|^commit;|^notify pgrst.*$/gm, "");
shadow = shadow.replaceAll("create table pg_temp.", "create temp table pg_temp.");
const sql = "begin;\nset local statement_timeout='30s';\n" + sources + shadow + tests + "\nrollback;";
if (/\b(?:insert into|update|delete from|create table|alter table|create trigger)[^;]*\bpublic\./i.test(sql)) throw Error("Persistent source modification refused");
await mkdir(".verification/notifications", { recursive: true });
const output = path.resolve(".verification/notifications/temporary-database-test.sql");
await writeFile(output, sql);
console.log(output);
