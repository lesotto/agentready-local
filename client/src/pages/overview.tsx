import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/App";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat, Tag } from "@/components/kit";
import { ArrowRight, Building2, Newspaper, PenLine } from "lucide-react";
import type { Article } from "@shared/schema";

type SiteRow = { id: number; slug: string; edition: string; name: string; sourceUrl: string; status: string; report: string; pageCount: number };

const EDITIONS = [
  { href: "/newsroom", icon: Newspaper, kicker: "Edition 1", title: "Newsroom converter", body: "Point it at a local paper. It reads robots.txt, maps the site, strips the boilerplate and writes one markdown file per story with bylines, dates, canonical links, JSON-LD and license terms, plus llms.txt for agents." },
  { href: "/studio", icon: PenLine, kicker: "Edition 2", title: "AI Studio, self-service CMS", body: "Before you write, ask ChatGPT, Claude, Gemini and Grok what residents will ask and what they get wrong. Then draft with any model from reporter notes, add a picture, verify facts and publish straight to an agent feed." },
  { href: "/business", icon: Building2, kicker: "Edition 3", title: "Small business, agent-ready", body: "Convert a local business site into markdown and a structured profile (hours, services, location, FAQs) that agents can quote. Newspapers resell it to their advertisers." },
];

export default function Overview() {
  const { user } = useAuth();
  const sites = useQuery<SiteRow[]>({ queryKey: ["/api/sites"] });
  const arts = useQuery<Article[]>({ queryKey: ["/api/articles"] });
  const ready = (sites.data || []).filter(s => s.status === "ready");
  const pages = ready.reduce((a, s) => a + s.pageCount, 0);
  const reports = ready.map(s => JSON.parse(s.report || "{}")).filter(r => r.after);
  const lift = reports.length ? Math.round(reports.reduce((a, r) => a + (r.after - r.before), 0) / reports.length) : 0;
  const tok = reports.length ? Math.round((reports.reduce((a, r) => a + (r.tokenReduction || 0), 0) / reports.length) * 100) : 0;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-wider text-muted-foreground">Good to see you, {user?.name.split(" ")[0]}</p>
        <h1 className="font-serif text-xl font-medium mt-1">Make {user?.org} readable by every AI agent</h1>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
        <Stat label="Agent-ready properties" value={sites.isLoading ? "…" : String(ready.length)} sub="newsroom, studio and business" testId="properties" />
        <Stat label="Markdown pages served" value={sites.isLoading ? "…" : String(pages)} sub="each with frontmatter and JSON-LD" testId="pages" />
        <Stat label="Avg readiness lift" value={reports.length ? `+${lift} pts` : "—"} sub="AgentReady score, before to after" testId="lift" />
        <Stat label="Token reduction" value={reports.length ? `${tok}%` : "—"} sub="HTML vs markdown, what agents pay for" testId="tokens" />
      </div>

      <section className="grid md:grid-cols-3 gap-5">
        {EDITIONS.map(e => (
          <Link key={e.href} href={e.href} className="group border border-border bg-card p-5 rounded-sm hover:border-foreground/40 transition-colors flex flex-col" data-testid={`card-edition-${e.href.slice(1)}`}>
            <div className="flex items-center justify-between"><span className="text-xs uppercase tracking-wider text-primary font-bold">{e.kicker}</span><e.icon className="h-4 w-4 text-muted-foreground" /></div>
            <h2 className="font-serif text-lg font-medium mt-2">{e.title}</h2>
            <p className="text-sm text-muted-foreground mt-2 flex-1">{e.body}</p>
            <span className="text-sm font-medium mt-4 inline-flex items-center gap-1 group-hover:gap-2 transition-all">Open <ArrowRight className="h-3.5 w-3.5" /></span>
          </Link>
        ))}
      </section>

      <section className="grid lg:grid-cols-2 gap-6">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Your properties</h2>
          {sites.isLoading ? <Skeleton className="h-24 mt-3" /> : !sites.data?.length ? (
            <div className="py-6 text-sm text-muted-foreground">Nothing converted yet. <Link href="/newsroom" className="text-primary underline">Convert your first site</Link>.</div>
          ) : (
            <ul className="divide-y divide-border">
              {sites.data.map(s => { const r = JSON.parse(s.report || "{}"); return (
                <li key={s.id} className="py-3 flex items-center gap-3 min-w-0" data-testid={`row-site-${s.id}`}>
                  <div className="min-w-0 flex-1"><div className="font-medium truncate">{s.name}</div><div className="text-xs text-muted-foreground truncate">{s.edition} · {s.pageCount} pages · {s.sourceUrl.replace(/^https?:\/\//, "")}</div></div>
                  {r.after ? <span className="font-mono text-xs">{r.before}→{r.after}</span> : null}
                  <Tag tone={s.status === "ready" ? "ok" : s.status === "failed" ? "warn" : "muted"}>{s.status}</Tag>
                </li>); })}
            </ul>
          )}
        </div>
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Studio articles</h2>
          {arts.isLoading ? <Skeleton className="h-24 mt-3" /> : !arts.data?.length ? (
            <div className="py-6 text-sm text-muted-foreground">No articles yet. <Link href="/studio" className="text-primary underline">Start one in AI Studio</Link>.</div>
          ) : (
            <ul className="divide-y divide-border">
              {arts.data.slice(0, 6).map(a => { const p = JSON.parse(a.probe || "{}"); return (
                <li key={a.id} className="py-3 flex items-center gap-3 min-w-0" data-testid={`row-article-${a.id}`}>
                  <div className="min-w-0 flex-1"><div className="font-medium truncate">{a.title || a.topic}</div><div className="text-xs text-muted-foreground truncate">{a.locality}{a.model ? ` · drafted with ${a.model}` : ""}{p.metrics ? ` · AEO opportunity ${p.metrics.opportunity}` : ""}</div></div>
                  <Tag tone={a.status === "published" ? "ok" : "muted"}>{a.status}</Tag>
                </li>); })}
            </ul>
          )}
          <Link href="/studio"><Button variant="outline" size="sm" className="mt-3" data-testid="button-new-article">New article</Button></Link>
        </div>
      </section>
    </div>
  );
}
