import { pgTable, serial, real, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const patientsTable = pgTable("patients", {
  id: serial("id").primaryKey(),
  heart_rate: real("heart_rate").notNull(),
  temperature: real("temperature").notNull(),
  bp: real("bp").notNull(),
  resp_rate: real("resp_rate").notNull(),
  spo2: real("spo2").notNull(),
  lactate: real("lactate"),
  wbc: real("wbc"),
  risk_score: real("risk_score").notNull(),
  risk_level: text("risk_level").notNull(),
  explanation: text("explanation").notNull(),
  shock_index: real("shock_index").notNull(),
  timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPatientSchema = createInsertSchema(patientsTable).omit({ id: true, timestamp: true });
export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type Patient = typeof patientsTable.$inferSelect;
