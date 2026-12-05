import Database from "better-sqlite3";
import crypto from "node:crypto";
import type { User, Site, Page, Article } from "@shared/schema";

import fs from "node:fs";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? "/tmp/agentready" : ".");
fs.mkdirSync(DATA_DIR, { recursive: true });
const sqlite = new Database(path.join(DATA_DIR, "data.db"));
sqlite.pragma("journal_mode = WAL");

sqlite.exec(`
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, name TEXT NOT NULL, org TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'newsroom');
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sites (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, slug TEXT NOT NULL UNIQUE, edition TEXT NOT NULL, name TEXT NOT NULL, source_url TEXT NOT NULL, status TEXT NOT NULL, report TEXT NOT NULL DEFAULT '{}', log TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS pages (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL, slug TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, source_url TEXT NOT NULL, markdown TEXT NOT NULL, meta TEXT NOT NULL DEFAULT '{}');
CREATE TABLE IF NOT EXISTS articles (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, site_id INTEGER, topic TEXT NOT NULL, locality TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', notes TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', probe TEXT NOT NULL DEFAULT '{}', image TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL);
`);

// Seed the demo workspace on an empty database (fresh Vercel instance or new install).
// Never overwrites existing data.
(function seedIfEmpty() {
  const n = (sqlite.prepare("SELECT COUNT(*) AS n FROM users").get() as any).n;
  if (n > 0) return;
  const seedDir = [path.resolve("seed"), path.resolve(process.cwd(), "seed"), ...(typeof __dirname !== "undefined" ? [path.resolve(__dirname, "seed"), path.resolve(__dirname, "../seed")] : [])].find(d => fs.existsSync(path.join(d, "demo.json")));
  if (!seedDir) return;
  const base = process.env.PUBLIC_BASE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  const data = JSON.parse(fs.readFileSync(path.join(seedDir, "demo.json"), "utf8").split("__BASE__").join(base));
  const tx = sqlite.transaction(() => {
    for (const [table, rows] of Object.entries<any[]>(data)) {
      for (const row of rows) {
        const cols = Object.keys(row);
        sqlite.prepare(`INSERT INTO ${table} (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`).run(...cols.map(c => row[c]));
      }
    }
  });
  tx();
  const mediaSrc = path.join(seedDir, "media");
  const mediaDst = path.resolve(DATA_DIR, "media");
  fs.mkdirSync(mediaDst, { recursive: true });
  if (fs.existsSync(mediaSrc)) for (const f of fs.readdirSync(mediaSrc)) fs.copyFileSync(path.join(mediaSrc, f), path.join(mediaDst, f));
})();


const mapSite = (r: any): Site => r && ({ id: r.id, userId: r.user_id, slug: r.slug, edition: r.edition, name: r.name, sourceUrl: r.source_url, status: r.status, report: r.report, log: r.log, createdAt: r.created_at });
const mapPage = (r: any): Page => r && ({ id: r.id, siteId: r.site_id, slug: r.slug, kind: r.kind, title: r.title, sourceUrl: r.source_url, markdown: r.markdown, meta: r.meta });
const mapArticle = (r: any): Article => r && ({ id: r.id, userId: r.user_id, siteId: r.site_id, topic: r.topic, locality: r.locality, title: r.title, model: r.model, status: r.status, notes: r.notes, body: r.body, probe: r.probe, image: r.image, createdAt: r.created_at });

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const h = crypto.scryptSync(pw, salt, 32).toString("hex");
  return `${salt}:${h}`;
}
export function checkPassword(pw: string, stored: string) {
  const [salt, h] = stored.split(":");
  const test = crypto.scryptSync(pw, salt, 32).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(h, "hex"), Buffer.from(test, "hex"));
}

export const storage = {
  createUser(u: { email: string; password: string; name: string; org: string; plan?: string }): User {
    const r = sqlite.prepare("INSERT INTO users (email,password,name,org,plan) VALUES (?,?,?,?,?) RETURNING *").get(u.email.toLowerCase(), hashPassword(u.password), u.name, u.org, u.plan || "newsroom");
    return r as User;
  },
  getUserByEmail(email: string): User | undefined {
    return sqlite.prepare("SELECT * FROM users WHERE email=?").get(email.toLowerCase()) as any;
  },
  getUser(id: number): User | undefined {
    return sqlite.prepare("SELECT * FROM users WHERE id=?").get(id) as any;
  },
  createSession(userId: number) {
    const token = crypto.randomBytes(24).toString("hex");
    sqlite.prepare("INSERT INTO sessions (token,user_id) VALUES (?,?)").run(token, userId);
    return token;
  },
  userForToken(token: string): User | undefined {
    const s = sqlite.prepare("SELECT user_id FROM sessions WHERE token=?").get(token) as any;
    return s ? this.getUser(s.user_id) : undefined;
  },
  deleteSession(token: string) { sqlite.prepare("DELETE FROM sessions WHERE token=?").run(token); },

  createSite(s: Omit<Site, "id">): Site {
    return mapSite(sqlite.prepare("INSERT INTO sites (user_id,slug,edition,name,source_url,status,report,log,created_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING *").get(s.userId, s.slug, s.edition, s.name, s.sourceUrl, s.status, s.report, s.log, s.createdAt));
  },
  updateSite(id: number, patch: Partial<Pick<Site, "status" | "report" | "log" | "name">>) {
    const cur = this.getSite(id);
    if (!cur) return;
    const n = { ...cur, ...patch };
    sqlite.prepare("UPDATE sites SET status=?, report=?, log=?, name=? WHERE id=?").run(n.status, n.report, n.log, n.name, id);
  },
  getSite(id: number): Site | undefined { return mapSite(sqlite.prepare("SELECT * FROM sites WHERE id=?").get(id)); },
  getSiteBySlug(slug: string): Site | undefined { return mapSite(sqlite.prepare("SELECT * FROM sites WHERE slug=?").get(slug)); },
  listSites(userId: number): Site[] { return sqlite.prepare("SELECT * FROM sites WHERE user_id=? ORDER BY id DESC").all(userId).map(mapSite); },
  listAllSites(): Site[] { return sqlite.prepare("SELECT * FROM sites ORDER BY id DESC").all().map(mapSite); },
  deleteSite(id: number) { sqlite.prepare("DELETE FROM pages WHERE site_id=?").run(id); sqlite.prepare("DELETE FROM sites WHERE id=?").run(id); },

  addPage(p: Omit<Page, "id">): Page {
    return mapPage(sqlite.prepare("INSERT INTO pages (site_id,slug,kind,title,source_url,markdown,meta) VALUES (?,?,?,?,?,?,?) RETURNING *").get(p.siteId, p.slug, p.kind, p.title, p.sourceUrl, p.markdown, p.meta));
  },
  upsertPage(p: Omit<Page, "id">): Page {
    const ex = sqlite.prepare("SELECT id FROM pages WHERE site_id=? AND slug=?").get(p.siteId, p.slug) as any;
    if (ex) {
      sqlite.prepare("UPDATE pages SET kind=?, title=?, source_url=?, markdown=?, meta=? WHERE id=?").run(p.kind, p.title, p.sourceUrl, p.markdown, p.meta, ex.id);
      return mapPage(sqlite.prepare("SELECT * FROM pages WHERE id=?").get(ex.id));
    }
    return this.addPage(p);
  },
  listPages(siteId: number): Page[] { return sqlite.prepare("SELECT * FROM pages WHERE site_id=? ORDER BY id").all(siteId).map(mapPage); },
  getPage(siteId: number, slug: string): Page | undefined { return mapPage(sqlite.prepare("SELECT * FROM pages WHERE site_id=? AND slug=?").get(siteId, slug)); },

  createArticle(a: Omit<Article, "id">): Article {
    return mapArticle(sqlite.prepare("INSERT INTO articles (user_id,site_id,topic,locality,title,model,status,notes,body,probe,image,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *").get(a.userId, a.siteId, a.topic, a.locality, a.title, a.model, a.status, a.notes, a.body, a.probe, a.image, a.createdAt));
  },
  updateArticle(id: number, patch: Partial<Article>) {
    const cur = this.getArticle(id);
    if (!cur) return undefined;
    const n = { ...cur, ...patch };
    sqlite.prepare("UPDATE articles SET site_id=?, topic=?, locality=?, title=?, model=?, status=?, notes=?, body=?, probe=?, image=? WHERE id=?").run(n.siteId, n.topic, n.locality, n.title, n.model, n.status, n.notes, n.body, n.probe, n.image, id);
    return this.getArticle(id);
  },
  getArticle(id: number): Article | undefined { return mapArticle(sqlite.prepare("SELECT * FROM articles WHERE id=?").get(id)); },
  listArticles(userId: number): Article[] { return sqlite.prepare("SELECT * FROM articles WHERE user_id=? ORDER BY id DESC").all(userId).map(mapArticle); },
};
