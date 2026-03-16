import { pgTable, text, serial, date, decimal, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const billingEntriesTable = pgTable("billing_entries", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  matterNumber: text("matter_number").notNull(),
  clientName: text("client_name").notNull(),
  hours: decimal("hours", { precision: 5, scale: 2 }).notNull(),
  summary: text("summary").notNull(),
  source: text("source").notNull().default("manual"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertBillingEntrySchema = createInsertSchema(billingEntriesTable).omit({ id: true, createdAt: true });
export type InsertBillingEntry = z.infer<typeof insertBillingEntrySchema>;
export type BillingEntry = typeof billingEntriesTable.$inferSelect;
