import { useMemo, useState } from "react";
import { marked } from "marked";
import { Check, Copy, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Markdown({ source, className }: { source: string; className?: string }) {
  const html = useMemo(() => {
    const body = source.replace(/^---\n[\s\S]*?\n---\n/, "");
    return marked.parse(body, { async: false }) as string;
  }, [source]);
  return <div className={cn("prose-news", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function CopyLink({ url, label, testId }: { url: string; label: string; testId: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2 min-w-0 py-1.5 border-b border-border last:border-0">
      <span className="text-xs font-mono text-muted-foreground w-36 shrink-0">{label}</span>
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-xs font-mono truncate min-w-0 flex-1 text-primary hover:underline" data-testid={`link-${testId}`}>{url.replace(/^https?:\/\//, "")}</a>
      <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Copy ${label}`} data-testid={`button-copy-${testId}`}
        onClick={() => { navigator.clipboard?.writeText(url).catch(() => {}); setDone(true); setTimeout(() => setDone(false), 1400); }}>
        {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label}`} className="text-muted-foreground hover:text-foreground"><ExternalLink className="h-3.5 w-3.5" /></a>
    </div>
  );
}

export function ScoreBar({ before, after, label, note }: { before: number; after: number; label: string; note?: string }) {
  return (
    <div className="py-2">
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-medium min-w-0">{label}</span>
        <span className="font-mono text-xs text-muted-foreground shrink-0">{Math.round(before * 100)}% → <span className="text-foreground">{Math.round(after * 100)}%</span></span>
      </div>
      <div className="relative h-1.5 mt-1.5 bg-muted rounded-sm overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-primary/25" style={{ width: `${after * 100}%` }} />
        <div className="absolute inset-y-0 left-0 bg-foreground/70" style={{ width: `${before * 100}%` }} />
      </div>
      {note && <p className="text-xs text-muted-foreground mt-1">{note}</p>}
    </div>
  );
}

export function Stat({ label, value, sub, testId }: { label: string; value: string; sub?: string; testId: string }) {
  return (
    <div className="border-t-2 border-foreground pt-2 min-w-0">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-serif text-xl font-medium mt-0.5" data-testid={`stat-${testId}`}>{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

export function Tag({ children, tone = "muted" }: { children: React.ReactNode; tone?: "muted" | "ok" | "warn" | "accent" }) {
  const cls = { muted: "bg-muted text-muted-foreground", ok: "bg-[hsl(150_30%_34%/0.12)] text-[hsl(150_35%_26%)] dark:text-[hsl(150_35%_65%)]", warn: "bg-[hsl(40_70%_42%/0.14)] text-[hsl(35_70%_30%)] dark:text-[hsl(40_75%_65%)]", accent: "bg-primary/10 text-primary" }[tone];
  return <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap", cls)}>{children}</span>;
}
