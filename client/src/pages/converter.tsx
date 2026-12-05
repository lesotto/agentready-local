import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, apiUrl, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { CopyLink, Markdown, ScoreBar, Stat, Tag } from "@/components/kit";
import { Loader2, ShieldCheck, ShieldAlert, Trash2, FileText, Bot } from "lucide-react";
import type { Page, LogEntry } from "@shared/schema";

type SiteRow = { id: number; slug: string; edition: string; name: string; sourceUrl: string; status: string; report: string; pageCount: number };
type SiteDetail = SiteRow & { log: string; pages: Page[] };

const COPY = {
  newsroom: { title: "Newsroom converter", lede: "Turn a local newspaper site into an agent-ready markdown edition: one clean file per story plus llms.txt, a full-text bundle and a license-bearing manifest.", placeholder: "coloradosun.com", examples: ["coloradosun.com", "denverite.com", "boulderreportinglab.org"] },
  business: { title: "Small business, agent-ready", lede: "Convert a local business website into markdown plus a structured profile (hours, services, location, FAQs) agents can quote when residents ask for a recommendation.", placeholder: "yourbusiness.com", examples: ["tatteredcover.com", "cherrycricket.com", "denverbiscuitco.com"] },
} as const;

export default function Converter({ edition }: { edition: "newsroom" | "business" }) {
  const c = COPY[edition];
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [max, setMax] = useState(edition === "business" ? 6 : 10);
  const [aiAlt, setAiAlt] = useState(true);
  const [sel, setSel] = useState<number | null>(null);
  const sites = useQuery<SiteRow[]>({ queryKey: ["/api/sites"] });
  const mine = (sites.data || []).filter(s => s.edition === edition);
  useEffect(() => { if (sel == null && mine.length) setSel(mine[0].id); }, [mine.length]);

  const run = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/sites/convert", { url, edition, maxPages: max, aiAlt })).json(),
    onSuccess: (s: SiteRow) => { setSel(s.id); setUrl(""); queryClient.invalidateQueries({ queryKey: ["/api/sites"] }); },
    onError: (e: any) => toast({ title: "Could not start", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-8">
      <aside className="space-y-6 min-w-0">
        <div>
          <h1 className="font-serif text-xl font-medium">{c.title}</h1>
          <p className="text-sm text-muted-foreground mt-1.5">{c.lede}</p>
        </div>
        <form className="space-y-4 border border-border bg-card p-4 rounded-sm" onSubmit={e => { e.preventDefault(); if (url.trim()) run.mutate(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="url">Website address</Label>
            <Input id="url" value={url} onChange={e => setUrl(e.target.value)} placeholder={c.placeholder} data-testid="input-url" />
            <div className="flex flex-wrap gap-1.5 pt-1">{c.examples.map(x => <button type="button" key={x} onClick={() => setUrl(x)} className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2" data-testid={`button-example-${x}`}>{x}</button>)}</div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-sm"><Label>Pages to convert</Label><span className="font-mono text-xs">{max}</span></div>
            <Slider min={3} max={20} step={1} value={[max]} onValueChange={v => setMax(v[0])} data-testid="slider-pages" />
            <p className="text-xs text-muted-foreground">Preview limit. Production runs convert the full archive and re-sync on publish.</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="alt" className="text-sm">AI alt text for images</Label>
            <Switch id="alt" checked={aiAlt} onCheckedChange={setAiAlt} data-testid="switch-alt" />
          </div>
          <Button type="submit" className="w-full" disabled={run.isPending || !url.trim()} data-testid="button-convert">
            {run.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Make it agent-ready
          </Button>
        </form>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Converted</h2>
          {sites.isLoading ? <Skeleton className="h-16 mt-2" /> : !mine.length ? <p className="text-sm text-muted-foreground py-3">None yet.</p> : (
            <ul className="divide-y divide-border">
              {mine.map(s => (
                <li key={s.id}>
                  <button onClick={() => setSel(s.id)} className={`w-full text-left py-2.5 px-2 -mx-2 rounded-sm flex items-center gap-2 min-w-0 ${sel === s.id ? "bg-accent" : "hover:bg-accent/60"}`} data-testid={`button-site-${s.id}`}>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-medium truncate">{s.name}</span><span className="block text-xs text-muted-foreground truncate">{s.sourceUrl.replace(/^https?:\/\//, "")}</span></span>
                    <Tag tone={s.status === "ready" ? "ok" : s.status === "failed" ? "warn" : "muted"}>{s.status}</Tag>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section className="min-w-0">{sel ? <SiteView id={sel} onDeleted={() => setSel(null)} /> : <Empty edition={edition} />}</section>
    </div>
  );
}

function Empty({ edition }: { edition: string }) {
  return (
    <div className="border border-dashed border-border rounded-sm p-10 text-center">
      <Bot className="h-6 w-6 mx-auto text-muted-foreground" />
      <h2 className="font-serif text-lg mt-3">Your agent-ready edition appears here</h2>
      <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">Six agents run in sequence: policy, fetch, map, extract, {edition === "business" ? "profile, " : ""}markdown and publish. You will see each step, the readiness score before and after, every markdown file, and the URLs agents call.</p>
    </div>
  );
}

function SiteView({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const { toast } = useToast();
  const q = useQuery<SiteDetail>({ queryKey: ["/api/sites", id], refetchInterval: d => (d.state.data?.status === "running" ? 1500 : false) });
  const [page, setPage] = useState<string | null>(null);
  const [raw, setRaw] = useState(false);
  useEffect(() => { if (q.data?.status !== "running") queryClient.invalidateQueries({ queryKey: ["/api/sites"] }); }, [q.data?.status]);
  const del = useMutation({ mutationFn: async () => apiRequest("DELETE", `/api/sites/${id}`), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/sites"] }); onDeleted(); } });
  const verify = useMutation({
    mutationFn: async () => (await apiRequest("POST", `/api/sites/${id}/verify`)).json(),
    onSuccess: () => { toast({ title: "Ownership verified", description: "Agent endpoints are now public." }); queryClient.invalidateQueries({ queryKey: ["/api/sites", id] }); },
    onError: (e: any) => toast({ title: "Not verified yet", description: e.message, variant: "destructive" }),
  });
  if (q.isLoading || !q.data) return <div className="space-y-3"><Skeleton className="h-8 w-1/2" /><Skeleton className="h-40" /></div>;
  const s = q.data;
  const r = JSON.parse(s.report || "{}");
  const logs: LogEntry[] = JSON.parse(s.log || "[]");
  const key = !r.verified && r.previewKey ? `?key=${r.previewKey}` : "";
  const base = apiUrl(`/api/agent/${s.slug}`);
  const cur = s.pages.find(p => p.slug === page) || s.pages.find(p => p.kind === "profile") || s.pages[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">{s.edition === "business" ? "Business edition" : "Newsroom edition"}</div>
          <h2 className="font-serif text-xl font-medium truncate" data-testid="text-site-name">{s.name}</h2>
          <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:underline break-all">{s.sourceUrl}</a>
        </div>
        <Button variant="ghost" size="sm" onClick={() => del.mutate()} data-testid="button-delete-site"><Trash2 className="h-4 w-4 mr-1.5" />Remove</Button>
      </div>

      {s.status === "ready" && r.after != null && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          <Stat label="Readiness score" value={`${r.before} → ${r.after}`} sub="out of 100" testId="score" />
          <Stat label="Pages converted" value={String(s.pages.length)} sub={`${r.images ?? 0} images catalogued`} testId="converted" />
          <Stat label="Tokens per crawl" value={`${Math.round((r.tokenReduction || 0) * 100)}% fewer`} sub={`${(r.htmlTokens / 1000).toFixed(0)}K → ${(r.mdTokens / 1000).toFixed(0)}K tokens`} testId="token-cut" />
          <Stat label="AI crawlers blocked" value={String((r.blocked || []).length)} sub="by robots.txt at site root" testId="blocked" />
        </div>
      )}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
        <div className="space-y-6 min-w-0">
          {s.status === "ready" && (
            <div className="border border-border bg-card rounded-sm p-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="text-sm font-bold uppercase tracking-wider">Agent endpoints</h3>
                {r.verified ? <Tag tone="ok"><ShieldCheck className="h-3 w-3 mr-1" />Verified, public</Tag> : <Tag tone="warn"><ShieldAlert className="h-3 w-3 mr-1" />Private preview</Tag>}
              </div>
              <div className="mt-2">
                <CopyLink label="llms.txt" url={`${base}/llms.txt${key}`} testId="llms" />
                <CopyLink label="llms-full.txt" url={`${base}/llms-full.txt${key}`} testId="llms-full" />
                <CopyLink label="agent-manifest" url={`${base}/agent-manifest.json${key}`} testId="manifest" />
                {cur && <CopyLink label={`${cur.slug}.md`} url={`${base}/${cur.slug}.md${key}`} testId="page-md" />}
              </div>
              {!r.verified && r.verifyCode && (
                <div className="mt-3 text-xs text-muted-foreground space-y-2 border-t border-border pt-3">
                  <p>Only the publisher can make this edition public. Add this tag to the homepage, or upload <span className="font-mono">/agentready-verify.txt</span> containing the code, then verify.</p>
                  <code className="block bg-muted p-2 rounded-sm font-mono break-all text-foreground">{`<meta name="agentready-verification" content="${r.verifyCode}">`}</code>
                  <Button size="sm" variant="outline" onClick={() => verify.mutate()} disabled={verify.isPending} data-testid="button-verify">{verify.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}Check verification</Button>
                </div>
              )}
            </div>
          )}

          {s.pages.length > 0 && (
            <div className="border border-border rounded-sm">
              <div className="flex items-center gap-2 border-b border-border px-3 py-2 overflow-x-auto">
                {s.pages.map(p => (
                  <button key={p.id} onClick={() => setPage(p.slug)} className={`text-xs px-2 py-1 rounded-sm whitespace-nowrap flex items-center gap-1 ${cur?.slug === p.slug ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`} data-testid={`button-page-${p.slug}`}>
                    <FileText className="h-3 w-3" />{p.slug}.md
                  </button>
                ))}
              </div>
              {cur && (
                <div>
                  <div className="flex items-center justify-between gap-2 px-4 pt-3">
                    <Tag tone="accent">{cur.kind}</Tag>
                    <div className="flex gap-1">
                      <Button size="sm" variant={raw ? "ghost" : "secondary"} onClick={() => setRaw(false)} data-testid="button-rendered">Rendered</Button>
                      <Button size="sm" variant={raw ? "secondary" : "ghost"} onClick={() => setRaw(true)} data-testid="button-raw">Markdown</Button>
                    </div>
                  </div>
                  <div className="p-4 max-h-[640px] overflow-auto">
                    {raw ? <pre className="text-xs font-mono whitespace-pre-wrap break-words" data-testid="text-markdown">{cur.markdown}</pre> : <Markdown source={cur.markdown} />}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6 min-w-0">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5 flex items-center gap-2">Agent activity {s.status === "running" && <Loader2 className="h-3 w-3 animate-spin" />}</h3>
            <ol className="mt-2 space-y-2 max-h-[360px] overflow-auto pr-1" data-testid="list-activity">
              {logs.map((l, i) => (
                <li key={i} className="text-xs leading-relaxed">
                  <span className={`font-bold ${l.level === "warn" ? "text-[hsl(35_70%_36%)] dark:text-[hsl(40_75%_62%)]" : l.level === "ok" ? "text-[hsl(150_35%_30%)] dark:text-[hsl(150_35%_60%)]" : ""}`}>{l.agent}</span>
                  <span className="text-muted-foreground"> · {new Date(l.t).toLocaleTimeString()}</span>
                  <div className="text-foreground/85 break-words">{l.msg}</div>
                </li>
              ))}
              {!logs.length && <li className="text-xs text-muted-foreground">Starting agents…</li>}
            </ol>
          </div>
          {r.criteria && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Readiness criteria</h3>
              <p className="text-xs text-muted-foreground mt-1.5">Dark bar is the site today. Light bar is the AgentReady edition.</p>
              {r.criteria.map((c: any) => <ScoreBar key={c.key} label={`${c.label} (${c.weight})`} before={c.before} after={c.after} note={c.note} />)}
            </div>
          )}
          {r.policy && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">AI crawler policy today</h3>
              <div className="flex flex-wrap gap-1.5 mt-2">{r.policy.map((p: any) => <Tag key={p.bot} tone={p.allowedRoot ? "ok" : "warn"}>{p.bot} {p.allowedRoot ? "allowed" : "blocked"}</Tag>)}</div>
              <p className="text-xs text-muted-foreground mt-2">Blocking is a valid choice. AgentReady turns it into a priced door: agents get clean markdown under license terms instead of nothing.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
