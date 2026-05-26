import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const voiceRecords = sqliteTable("voice_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  transcript: text("transcript").notNull(),
  summary: text("summary").notNull(),
  emailStatus: text("email_status").notNull(), // 'sent', 'failed', 'pending'
  emailError: text("email_error"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export type VoiceRecord = typeof voiceRecords.$inferSelect;
export type NewVoiceRecord = typeof voiceRecords.$inferInsert;
