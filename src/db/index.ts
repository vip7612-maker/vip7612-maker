import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const url = process.env.TURSO_CONNECTION_URL || "file:local.db";
const authToken = process.env.TURSO_AUTH_TOKEN;

// 로컬 db 파일인 경우(file:로 시작하는 경우) authToken이 없어도 되며, 클라우드 Turso일 때는 필요합니다.
const client = createClient({
  url,
  authToken: url.startsWith("file:") ? undefined : authToken,
});

export const db = drizzle(client, { schema });
