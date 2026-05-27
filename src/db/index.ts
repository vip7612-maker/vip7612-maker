import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

let url = process.env.TURSO_CONNECTION_URL || "file:local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

// Vercel 서버리스 람다 환경에서는 현재 작업 디렉토리에 쓰기 권한이 없으므로 쓰기 가능한 /tmp 경로로 SQLite 파일 경로 우회
if (process.env.VERCEL && url.startsWith("file:") && !url.includes("/tmp/")) {
  url = "file:/tmp/local.db";
}

// 로컬 db 파일인 경우(file:로 시작하는 경우) authToken이 없어도 되며, 클라우드 Turso일 때는 필요합니다.
const client = createClient({
  url,
  authToken: url.startsWith("file:") ? undefined : authToken,
});

// Vercel /tmp/local.db 등 로컬 SQLite를 이용하는 경우, 테이블이 누락되지 않도록 초기 DDL 쿼리 수행
if (url.startsWith("file:")) {
  client.execute(`
    CREATE TABLE IF NOT EXISTS voice_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transcript TEXT NOT NULL,
      summary TEXT NOT NULL,
      email_status TEXT NOT NULL,
      email_error TEXT,
      created_at INTEGER NOT NULL
    );
  `).catch(err => {
    console.error("[DB Init] SQLite voice_records table auto-creation failed:", err.message);
  });
}

export const db = drizzle(client, { schema });
