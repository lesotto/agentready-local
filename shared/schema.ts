import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// Users of the self-service product (newsrooms, small businesses, consortium admins)
export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  org: text("org").notNull(),
  plan: text("plan").notNull().default("newsroom"),
});

// A converted property: a newspaper site, a small-business site, or a CMS outlet feed
export const sites = sqliteTable("sites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  slug: text("slug").notNull().unique(),
  edition: text("edition").notNull(), // newsroom | studio | business
  name: text("name").notNull(),
  sourceUrl: text("source_url").notNull(),
  status: text("status").notNull(),
  report: text("report").notNull().default("{}"), // JSON readiness report
  log: text("log").notNull().default("[]"), // JSON agent activity log
  createdAt: text("created_at").notNull(),
});

export const pages = sqliteTable("pages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siteId: integer("site_id").notNull(),
  slug: text("slug").notNull(),
  kind: text("kind").notNull(), // article | section | page | profile | ai-article
  title: text("title").notNull(),
  sourceUrl: text("source_url").notNull(),
  markdown: text("markdown").notNull(),
  meta: text("meta").notNull().default("{}"),
});

export const articles = sqliteTable("articles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  siteId: integer("site_id"),
  topic: text("topic").notNull(),
  locality: text("locality").notNull(),
  title: text("title").notNull().default(""),
  model: text("model").notNull().default(""),
  status: text("status").notNull().default("draft"), // draft | published
  notes: text("notes").notNull().default(""),
  body: text("body").notNull().default(""),
  probe: text("probe").notNull().default("{}"),
  image: text("image").notNull().default("{}"),
  createdAt: text("created_at").notNull(),
});

export type User = typeof users.$inferSelect;
export type Site = typeof sites.$inferSelect;
export type Page = typeof pages.$inferSelect;
export type Article = typeof articles.$inferSelect;

export type LogEntry = { t: string; agent: string; msg: string; level?: "info" | "ok" | "warn" };
