import * as cheerio from "cheerio";
import TurndownService from "turndown";
import crypto from "node:crypto";

export const UA = "AgentReadyBot/1.0 (+https://agentready.local/bot; agent-ready markdown conversion; respects robots.txt)";
const AI_BOTS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "CCBot", "Applebot-Extended", "Meta-ExternalAgent"];

export type Logger = (agent: string, msg: string, level?: "info" | "ok" | "warn") => void;

export async function fetchText(url: string, timeoutMs = 12000): Promise<{ status: number; text: string; type: string; finalUrl: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" }, redirect: "follow", signal: ctrl.signal });
    const type = r.headers.get("content-type") || "";
    const buf = await r.arrayBuffer();
    const text = new TextDecoder("utf-8").decode(buf.slice(0, 4_000_000));
    return { status: r.status, text, type, finalUrl: r.url || url };
  } finally {
    clearTimeout(t);
  }
}

export function normalizeUrl(input: string) {
  let u = input.trim();
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  const parsed = new URL(u);
  parsed.hash = "";
  return parsed.toString();
}

// ---------- robots.txt ----------
type RobotsGroup = { agents: string[]; disallow: string[]; allow: string[] };
export function parseRobots(txt: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let cur: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) continue;
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], disallow: [], allow: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!cur) continue;
      if (key === "disallow") cur.disallow.push(val);
      if (key === "allow") cur.allow.push(val);
    }
  }
  return groups;
}
function groupFor(groups: RobotsGroup[], agent: string) {
  const a = agent.toLowerCase();
  return groups.find(g => g.agents.some(x => x !== "*" && a.includes(x))) || groups.find(g => g.agents.includes("*"));
}
export function robotsAllows(groups: RobotsGroup[], agent: string, path: string) {
  const g = groupFor(groups, agent);
  if (!g) return true;
  const longest = (rules: string[]) => rules.filter(r => r && path.startsWith(r.replace(/\*.*$/, ""))).reduce((m, r) => Math.max(m, r.length), -1);
  const d = longest(g.disallow), al = longest(g.allow);
  return d < 0 || al >= d;
}
export function aiBotPolicy(groups: RobotsGroup[]) {
  return AI_BOTS.map(bot => {
    const named = groups.some(g => g.agents.some(x => x === bot.toLowerCase()));
    return { bot, named, allowedRoot: robotsAllows(groups, bot, "/") };
  });
}

// ---------- extraction ----------
const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-", emDelimiter: "_" });
td.remove(["script", "style", "noscript", "iframe", "svg", "form", "button", "select", "input"] as any);
td.addRule("emptyLinks", { filter: (n: any) => n.nodeName === "A" && !n.textContent?.trim() && !n.querySelector?.("img"), replacement: () => "" });
td.addRule("figure", {
  filter: "figure",
  replacement: (content: string) => "\n\n" + content.trim() + "\n\n",
});

const NOISE = "script,style,noscript,iframe,svg,form,nav,header,footer,aside,[role=navigation],[role=banner],[role=contentinfo],[aria-hidden=true],.ad,.ads,.advert,.advertisement,[class*='advert'],[id*='google_ads'],[class*='sponsor'],.share,.social,[class*='share-'],[class*='newsletter'],[class*='related'],[class*='comments'],[class*='paywall'],[class*='subscribe'],[class*='cookie'],[class*='promo'],.breadcrumbs,[class*='breadcrumb']";
const CANDIDATES = ["[itemprop=articleBody]", ".article-body", ".story-body", ".entry-content", ".post-content", "article", "main", "[role=main]", "#content", ".content"];

export type Extracted = {
  url: string; title: string; description: string; author: string; published: string; modified: string; image: string;
  canonical: string; siteName: string; jsonLdTypes: string[]; markdown: string; images: { src: string; alt: string }[];
  htmlTokens: number; mdTokens: number; words: number; links: string[]; hasCanonical: boolean; hasDescription: boolean;
  jsonLd: any[];
};

function flattenLd(x: any, out: any[] = []) {
  if (!x) return out;
  if (Array.isArray(x)) x.forEach(i => flattenLd(i, out));
  else if (typeof x === "object") { out.push(x); if (x["@graph"]) flattenLd(x["@graph"], out); }
  return out;
}

export function extract(html: string, url: string): Extracted {
  const $ = cheerio.load(html);
  const base = new URL(url);
  const meta = (sel: string) => ($(sel).attr("content") || "").trim();
  const ld: any[] = [];
  $("script[type='application/ld+json']").each((_, el) => {
    try { flattenLd(JSON.parse($(el).contents().text()), ld); } catch {}
  });
  const types = Array.from(new Set(ld.map(o => [].concat(o["@type"] || [])).flat().map(String)));
  const art = ld.find(o => /Article|NewsArticle|BlogPosting|Report/.test([].concat(o["@type"] || []).join(" ")));
  const ldAuthor = art?.author ? [].concat(art.author).map((a: any) => (typeof a === "string" ? a : a?.name)).filter(Boolean).join(", ") : "";

  const links: string[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    try {
      const u = new URL(href, base);
      if (u.host === base.host && /^https?:$/.test(u.protocol)) { u.hash = ""; links.push(u.toString()); }
    } catch {}
  });

  const siteNameRaw = meta("meta[property='og:site_name']");
  const og = meta("meta[property='og:title']").trim();
  const h1 = $("h1").first().text().replace(/\s+/g, " ").trim();
  const docTitle = $("title").text().replace(/\s+/g, " ").trim();
  let title = (og && og !== siteNameRaw ? og : "") || h1 || docTitle || og || url;
  const lastSeg = decodeURIComponent(base.pathname.split("/").filter(Boolean).slice(-1)[0] || "");
  if (lastSeg && (title === siteNameRaw || title === docTitle && !h1) && !title.toLowerCase().includes(lastSeg.replace(/-/g, " ").toLowerCase())) title = `${title} — ${lastSeg.replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase())}`;
  title = title.replace(/\s+/g, " ").trim();
  const description = meta("meta[name='description']") || meta("meta[property='og:description']");
  const canonicalRaw = $("link[rel='canonical']").attr("href") || "";
  const htmlTokens = Math.round(html.length / 4);

  $(NOISE).remove();
  let node: any = null;
  for (const sel of CANDIDATES) {
    const el = $(sel).first();
    if (el.length && el.text().replace(/\s+/g, " ").trim().length > 400) { node = el; break; }
  }
  if (!node) node = $("body");

  const images: { src: string; alt: string }[] = [];
  node.find("img").each((_: any, el: any) => {
    const src = $(el).attr("src") || $(el).attr("data-src") || ($(el).attr("srcset") || "").split(" ")[0];
    if (!src || src.startsWith("data:")) { $(el).remove(); return; }
    try {
      const abs = new URL(src, base).toString();
      $(el).attr("src", abs);
      const alt = ($(el).attr("alt") || "").trim();
      if (!images.find(i => i.src === abs)) images.push({ src: abs, alt });
    } catch { $(el).remove(); }
  });
  node.find("a[href]").each((_: any, el: any) => {
    try { $(el).attr("href", new URL($(el).attr("href") || "", base).toString()); } catch {}
  });

  let md = td.turndown($.html(node) || "");
  md = md.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+\n/g, "\n").trim();
  const words = md.split(/\s+/).filter(Boolean).length;

  return {
    url, title, description,
    author: ldAuthor || meta("meta[name='author']") || meta("meta[property='article:author']"),
    published: art?.datePublished || meta("meta[property='article:published_time']") || $("time[datetime]").first().attr("datetime") || "",
    modified: art?.dateModified || meta("meta[property='article:modified_time']") || "",
    image: meta("meta[property='og:image']"),
    canonical: canonicalRaw ? new URL(canonicalRaw, base).toString() : url,
    siteName: meta("meta[property='og:site_name']") || base.host.replace(/^www\./, ""),
    jsonLdTypes: types, jsonLd: ld, markdown: md, images, htmlTokens, mdTokens: Math.round(md.length / 4), words,
    links: Array.from(new Set(links)), hasCanonical: !!canonicalRaw, hasDescription: !!description,
  };
}

// ---------- link ranking ----------
const BIZ_WORDS = ["about", "service", "menu", "product", "contact", "hours", "location", "pricing", "price", "team", "faq", "book", "appointment", "shop", "careers", "reviews", "gallery", "specials"];
export function rankLinks(links: string[], home: string, edition: string, max: number) {
  const h = new URL(home);
  const scored = links
    .filter(l => { const u = new URL(l); return u.pathname !== "/" && u.pathname !== h.pathname && !/\.(jpg|jpeg|png|gif|pdf|zip|mp4|mp3|xml|rss|css|js)$/i.test(u.pathname) && !/(login|signin|subscribe|account|cart|checkout|privacy|terms|wp-admin|feed|tag\/|author\/|page\/\d)/i.test(u.pathname); })
    .map(l => {
      const u = new URL(l);
      const segs = u.pathname.split("/").filter(Boolean);
      const last = segs[segs.length - 1] || "";
      let s = 0;
      if (edition === "business") {
        if (BIZ_WORDS.some(w => u.pathname.toLowerCase().includes(w))) s += 10;
        s += Math.max(0, 4 - segs.length);
      } else {
        if (/\/20\d\d\/\d{1,2}\//.test(u.pathname) || /20\d\d-\d\d-\d\d/.test(u.pathname)) s += 8;
        if (last.split("-").length >= 4) s += 6;
        if (/article|story|news|local|\d{5,}/.test(u.pathname)) s += 3;
        if (segs.length === 1 && last.split("-").length < 3) s += 1; // section fronts
      }
      return { l, s };
    })
    .sort((a, b) => b.s - a.s);
  const out: string[] = [];
  for (const { l } of scored) { if (!out.includes(l)) out.push(l); if (out.length >= max) break; }
  return out;
}

export function slugify(s: string, max = 70) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max) || "page";
}
export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

function yamlStr(v: any) { return JSON.stringify(v ?? ""); }

export function frontmatter(fields: Record<string, any>) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) {
      if (!v.length) continue;
      lines.push(`${k}:`);
      v.forEach(i => lines.push(typeof i === "object" ? `  - ${Object.entries(i).map(([a, b]) => `${a}: ${yamlStr(b)}`).join("\n    ")}` : `  - ${yamlStr(i)}`));
    } else lines.push(`${k}: ${typeof v === "number" || typeof v === "boolean" ? v : yamlStr(v)}`);
  }
  lines.push("---", "");
  return lines.join("\n");
}

export function classify(e: Extracted, edition: string, isHome: boolean) {
  if (isHome) return edition === "business" ? "home" : "front";
  if (e.jsonLdTypes.some(t => /Article/.test(t)) || (e.words > 300 && e.published)) return "article";
  if (edition === "business") return "page";
  return e.words > 350 ? "article" : "section";
}

// ---------- readiness scoring ----------
export type Criterion = { key: string; label: string; weight: number; before: number; after: number; note: string };
export function scoreReadiness(opts: {
  llmsTxtFound: boolean; robotsFound: boolean; aiPolicy: { bot: string; named: boolean; allowedRoot: boolean }[];
  pages: Extracted[]; altFixed: number; edition: string;
}): { before: number; after: number; criteria: Criterion[]; tokenReduction: number } {
  const n = Math.max(1, opts.pages.length);
  const pct = (f: (p: Extracted) => boolean) => opts.pages.filter(f).length / n;
  const imgs = opts.pages.flatMap(p => p.images);
  const altCov = imgs.length ? imgs.filter(i => i.alt).length / imgs.length : 1;
  const altAfter = imgs.length ? Math.min(1, (imgs.filter(i => i.alt).length + opts.altFixed) / imgs.length) : 1;
  const html = opts.pages.reduce((a, p) => a + p.htmlTokens, 0);
  const md = opts.pages.reduce((a, p) => a + p.mdTokens, 0);
  const ratio = html ? md / html : 1;
  const tokenReduction = html ? 1 - ratio : 0;
  const namedPolicy = opts.aiPolicy.some(b => b.named);
  const sdType = opts.edition === "business" ? /LocalBusiness|Organization|Restaurant|Store|Service|Product/ : /Article/;
  const crit: Criterion[] = [
    { key: "llms", label: "llms.txt index for agents", weight: 15, before: opts.llmsTxtFound ? 1 : 0, after: 1, note: opts.llmsTxtFound ? "Site already publishes /llms.txt" : "No /llms.txt found; AgentReady generates one" },
    { key: "md", label: "Clean markdown per page", weight: 20, before: Math.max(0, Math.min(1, (0.25 - ratio) / 0.2)) * 0.5, after: 1, note: `HTML is ${Math.round(tokenReduction * 100)}% boilerplate by token count` },
    { key: "sd", label: opts.edition === "business" ? "LocalBusiness structured data" : "Article structured data (JSON-LD)", weight: 15, before: pct(p => p.jsonLdTypes.some(t => sdType.test(t))), after: 1, note: "Frontmatter + JSON-LD emitted for every converted page" },
    { key: "byline", label: opts.edition === "business" ? "Name, address, hours machine-readable" : "Bylines and dates machine-readable", weight: 10, before: opts.edition === "business" ? pct(p => p.jsonLdTypes.length > 0) : pct(p => !!p.author && !!p.published), after: opts.edition === "business" ? 0.9 : Math.max(0.85, pct(p => !!p.author && !!p.published)), note: "Normalized into YAML frontmatter" },
    { key: "canon", label: "Canonical URLs for citation", weight: 10, before: pct(p => p.hasCanonical), after: 1, note: "Every markdown file carries canonical + source hash" },
    { key: "desc", label: "Summaries agents can quote", weight: 10, before: pct(p => p.hasDescription), after: 1, note: "Missing descriptions filled from lead paragraph" },
    { key: "alt", label: "Image alt text coverage", weight: 10, before: altCov, after: altAfter, note: `${imgs.length} images found, ${imgs.filter(i => !i.alt).length} missing alt${opts.altFixed ? `, ${opts.altFixed} written by AI` : ""}` },
    { key: "policy", label: "Declared AI-agent access and license terms", weight: 10, before: namedPolicy ? 0.6 : 0, after: 1, note: namedPolicy ? "robots.txt names AI crawlers; no license terms published" : "No AI-specific policy; AgentReady publishes license terms in llms.txt" },
  ];
  const sum = (k: "before" | "after") => Math.round(crit.reduce((a, c) => a + c.weight * c[k], 0));
  return { before: sum("before"), after: sum("after"), criteria: crit, tokenReduction };
}
