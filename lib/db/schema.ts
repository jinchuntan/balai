import {
  pgTable,
  text,
  timestamp,
  jsonb,
  uuid,
  boolean,
} from "drizzle-orm/pg-core";

export const rooms = pgTable("rooms", {
  id: uuid("id").defaultRandom().primaryKey(),
  scenario: text("scenario").notNull(),
  status: text("status").notNull().default("idle"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  ts: timestamp("ts").defaultNow().notNull(),
  actor: text("actor").notNull(),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull().default({}),
  prevHash: text("prev_hash").notNull(),
  hash: text("hash").notNull(),
});

export const approvals = pgTable("approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id")
    .notNull()
    .references(() => rooms.id),
  residentName: text("resident_name").notNull(),
  amount: text("amount").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("pending"),
  decidedBy: text("decided_by"),
  decidedAt: timestamp("decided_at"),
});
