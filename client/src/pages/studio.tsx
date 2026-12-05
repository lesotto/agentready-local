import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, apiUrl, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { CopyLink, Markdown, Stat, Tag } from "@/components/kit";
import { Loader2, Radar, PenLine, ImagePlus, Send, Upload, Sparkles, Plus } from "lucide-react";
import type { Article } from "@shared/schema";

type Model = { id: string; label: string; vendor: string };

export default function Studio() {
  const arts = useQuery<Article[]>({ queryKey: ["/api/articles"] });
  const [sel, setSel] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [locality, setLocality] = useState("Englewood, Colorado");
  const { toast } = useToast();
  useEffect(() => { if (sel == null && arts.data?.length) setSel(arts.data[0].id); }, [arts.data?.length]);
  const create = useMutation({
    mutationFn: async () => (await apiRequest("POST", "/api/articles", { topic, locality })).json(),
    onSuccess: (a: Article) => { setSel(a.id); setTopic(""); queryClient.invalidateQueries({ queryKey: ["/api/articles"] }); },
    onError: (e: any) => toast({ title: "Could not create", description: e.message, variant: "destructive" }),
  });
  return (
    <div className="grid lg:grid-cols-[300px_minmax(0,1fr)] gap-8">
      <aside className="space-y-6 min-w-0">
        <div>
          <h1 className="font-serif text-xl font-medium">AI Studio</h1>
          <p className="text-sm text-muted-foreground mt-1.5">Probe the answer engines, draft with any model, add a picture, verify every fact, publish to your agent feed.</p>
        </div>
        <form className="space-y-3 border border-border bg-card p-4 rounded-sm" onSubmit={e => { e.preventDefault(); if (topic && locality) create.mutate(); }}>
          <div className="space-y-1.5"><Label htmlFor="topic">Story topic</Label><Textarea id="topic" rows={2} value={topic} onChange={e => setTopic(e.target.value)} placeholder="e.g. Snow removal priorities for residential streets this winter" data-testid="input-topic" /></div>
          <div className="space-y-1.5"><Label htmlFor="loc">Community</Label><Input id="loc" value={locality} onChange={e => setLocality(e.target.value)} data-testid="input-locality" /></div>
          <Button type="submit" className="w-full" disabled={create.isPending || !topic} data-testid="button-create-article">{create.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}Start a story</Button>
        </form>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Stories</h2>
          {arts.isLoading ? <Skeleton className="h-16 mt-2" /> : (
            <ul className="divide-y divide-border">
              {(arts.data || []).map(a => (
                <li key={a.id}>
                  <button onClick={() => setSel(a.id)} className={`w-full text-left py-2.5 px-2 -mx-2 rounded-sm min-w-0 ${sel === a.id ? "bg-accent" : "hover:bg-accent/60"}`} data-testid={`button-article-${a.id}`}>
                    <span className="block text-sm font-medium line-clamp-2">{a.title || a.topic}</span>
                    <span className="flex items-center gap-2 mt-1"><Tag tone={a.status === "published" ? "ok" : "muted"}>{a.status}</Tag><span className="text-xs text-muted-foreground truncate">{a.locality}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
      <section className="min-w-0">{sel ? <Editor key={sel} id={sel} /> : <div className="border border-dashed border-border rounded-sm p-10 text-center text-sm text-muted-foreground">Start a story to run the AEO probe.</div>}</section>
    </div>
  );
}

function Step({ n, title, icon: Icon, children, aside }: { n: number; title: string; icon: any; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border-t-2 border-foreground pt-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider"><span className="font-serif text-primary text-base normal-case">{n}</span><Icon className="h-4 w-4" />{title}</h2>
        {aside}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Editor({ id }: { id: number }) {
  const { toast } = useToast();
  const q = useQuery<Article>({ queryKey: ["/api/articles", id] });
  const models = useQuery<Model[]>({ queryKey: ["/api/models"] });
  const sitesQ = useQuery<any[]>({ queryKey: ["/api/sites"] });
  const [probeModels, setProbeModels] = useState<string[]>(["claude_sonnet_5_5", "gpt_5_1", "gemini_3_flash", "grok_4_3"]);
  const [draftModel, setDraftModel] = useState("claude_sonnet_5_5");
  const [notes, setNotes] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(false);
  const [cell, setCell] = useState<any>(null);
  const [imgPrompt, setImgPrompt] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (q.data) { setNotes(q.data.notes); setBody(q.data.body); } }, [q.data?.id, q.data?.body]);

  const refresh = (a: Article) => { queryClient.setQueryData(["/api/articles", id], a); queryClient.invalidateQueries({ queryKey: ["/api/articles"] }); };
  const fail = (title: string) => (e: any) => toast({ title, description: e.message, variant: "destructive" });
  const probe = useMutation({ mutationFn: async () => (await apiRequest("POST", `/api/articles/${id}/probe`, { models: probeModels })).json(), onSuccess: refresh, onError: fail("Probe failed") });
  const draft = useMutation({ mutationFn: async () => (await apiRequest("POST", `/api/articles/${id}/draft`, { model: draftModel, notes })).json(), onSuccess: (a: Article) => { refresh(a); setBody(a.body); setPreview(false); }, onError: fail("Draft failed") });
  const save = useMutation({ mutationFn: async () => (await apiRequest("PATCH", `/api/articles/${id}`, { body, notes })).json(), onSuccess: (a: Article) => { refresh(a); toast({ title: "Saved" }); }, onError: fail("Save failed") });
  const image = useMutation({ mutationFn: async (payload: any) => (await apiRequest("POST", `/api/articles/${id}/image`, payload)).json(), onSuccess: refresh, onError: fail("Image failed") });
  const publish = useMutation({
    mutationFn: async () => { await apiRequest("PATCH", `/api/articles/${id}`, { body, notes }); return (await apiRequest("POST", `/api/articles/${id}/publish`)).json(); },
    onSuccess: (a: Article) => { refresh(a); queryClient.invalidateQueries({ queryKey: ["/api/sites"] }); toast({ title: "Published to your agent feed" }); }, onError: fail("Not published"),
  });

  if (q.isLoading || !q.data) return <Skeleton className="h-64" />;
  const a = q.data;
  const p = JSON.parse(a.probe || "{}");
  const img = JSON.parse(a.image || "{}");
  const verifyCount = (body.match(/\[\[VERIFY:/g) || []).length;
  const label = (m: string) => models.data?.find(x => x.id === m)?.label || m;
  const sites = sitesQ.data;
  const studio = sites?.find(s => s.edition === "studio");
  const slug = (a.title || a.topic).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);

  const onFile = (f?: File) => {
    if (!f) return;
    if (f.size > 8_000_000) return toast({ title: "Image too large", description: "Use an image under 8 MB.", variant: "destructive" });
    const r = new FileReader();
    r.onload = () => image.mutate({ dataUrl: r.result });
    r.readAsDataURL(f);
  };

  return (
    <div className="space-y-8">
      <div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{a.locality}</div>
        <h2 className="font-serif text-xl font-medium" data-testid="text-article-topic">{a.title || a.topic}</h2>
      </div>

      <Step n={1} title="AEO probe before you write" icon={Radar} aside={p.metrics && <span className="text-xs text-muted-foreground">{p.metrics.calls} model calls · {(p.ms / 1000).toFixed(1)}s</span>}>
        <div className="flex flex-wrap items-center gap-4">
          {models.data && models.data.length === 0 && <span className="text-sm text-muted-foreground" data-testid="text-no-models">No AI models connected. Add ANTHROPIC_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY or XAI_API_KEY in your hosting settings.</span>}
          {(models.data || []).map(m => (
            <label key={m.id} className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={probeModels.includes(m.id)} onCheckedChange={v => setProbeModels(v ? [...probeModels, m.id] : probeModels.filter(x => x !== m.id))} data-testid={`checkbox-probe-${m.id}`} />
              {m.label}
            </label>
          ))}
          <Button onClick={() => probe.mutate()} disabled={probe.isPending || !probeModels.length} data-testid="button-probe">
            {probe.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Radar className="h-4 w-4 mr-2" />}{p.metrics ? "Re-run probe" : "Run probe"}
          </Button>
        </div>
        {probe.isPending && <p className="text-sm text-muted-foreground mt-3">Asking {probeModels.length} assistants four resident questions each. About 20–40 seconds.</p>}
        {p.metrics && (
          <div className="mt-5 space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              <Stat label="AEO opportunity" value={`${p.metrics.opportunity}/100`} sub="higher means assistants lack this story" testId="opportunity" />
              <Stat label="Avg model confidence" value={`${Math.round(p.metrics.avgConfidence * 100)}%`} sub="self-reported" testId="confidence" />
              <Stat label="Local specificity" value={`${p.metrics.avgLocalSpecifics.toFixed(1)} / 3`} sub="0 generic, 3 current local facts" testId="local" />
              <Stat label="No local source named" value={`${Math.round(p.metrics.noLocalSourceShare * 100)}%`} sub="answers citing no outlet from here" testId="nolocal" />
            </div>
            <p className="text-xs text-muted-foreground">Opportunity = 40% × (1 − confidence) + 35% × (1 − specificity ÷ 3) + 25% × share of answers naming no local source. {p.method}</p>
            <div className="overflow-x-auto border border-border rounded-sm">
              <table className="w-full text-sm min-w-[640px]">
                <thead><tr className="bg-muted/60 text-left"><th className="p-2 font-medium w-[34%]">Resident question</th>{p.models.map((m: string) => <th key={m} className="p-2 font-medium">{label(m)}</th>)}</tr></thead>
                <tbody>
                  {p.questions.map((qq: string, qi: number) => (
                    <tr key={qi} className="border-t border-border align-top">
                      <td className="p-2">{qq}</td>
                      {p.models.map((m: string) => { const c = p.cells.find((x: any) => x.model === m && x.question === qq); if (!c) return <td key={m} />; return (
                        <td key={m} className="p-2">
                          <button onClick={() => setCell(c)} className="text-left w-full group" data-testid={`button-cell-${m}-${qi}`}>
                            {c.error ? <Tag tone="warn">error</Tag> : <>
                              <div className="flex items-center gap-1.5"><div className="h-1.5 flex-1 bg-muted rounded-sm overflow-hidden"><div className="h-full bg-foreground/70" style={{ width: `${(c.confidence || 0) * 100}%` }} /></div><span className="font-mono text-xs">{Math.round((c.confidence || 0) * 100)}</span></div>
                              <div className="text-xs text-muted-foreground mt-1 line-clamp-2 group-hover:text-foreground">{c.answer}</div>
                            </>}
                          </button>
                        </td>); })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid md:grid-cols-2 gap-6">
              <div><h3 className="text-xs font-bold uppercase tracking-wider">What assistants are missing</h3><ul className="mt-2 text-sm list-disc pl-5 space-y-1">{(p.gaps || []).map((g: string, i: number) => <li key={i}>{g}</li>)}</ul></div>
              <div><h3 className="text-xs font-bold uppercase tracking-wider">Recommended angle</h3><p className="mt-2 text-sm font-serif text-base">{p.angle}</p>
                <h3 className="text-xs font-bold uppercase tracking-wider mt-4">Must answer</h3><ul className="mt-2 text-sm list-disc pl-5 space-y-1">{(p.must_answer || []).map((g: string, i: number) => <li key={i}>{g}</li>)}</ul></div>
            </div>
          </div>
        )}
      </Step>

      <Step n={2} title="Draft from reporter notes" icon={PenLine} aside={a.model && <span className="text-xs text-muted-foreground">Last draft: {label(a.model)}</span>}>
        <div className="grid md:grid-cols-[minmax(0,1fr)_220px] gap-4 items-end">
          <div className="space-y-1.5"><Label htmlFor="notes">Verified facts, quotes and numbers (the only facts the model may state)</Label>
            <Textarea id="notes" rows={4} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Paste interview notes, council minutes, budget figures, quotes with attribution…" data-testid="input-notes" /></div>
          <div className="space-y-2">
            <Label>Writing model</Label>
            <Select value={draftModel} onValueChange={setDraftModel}><SelectTrigger data-testid="select-model"><SelectValue /></SelectTrigger>
              <SelectContent>{(models.data || []).map(m => <SelectItem key={m.id} value={m.id}>{m.label} · {m.vendor}</SelectItem>)}</SelectContent></Select>
            <Button className="w-full" onClick={() => draft.mutate()} disabled={draft.isPending} data-testid="button-draft">{draft.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}{body ? "Redraft" : "Draft article"}</Button>
          </div>
        </div>
        {draft.isPending && <p className="text-sm text-muted-foreground mt-3">{label(draftModel)} is writing from your notes and the AEO brief…</p>}
        {body && (
          <div className="mt-4 border border-border rounded-sm">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border flex-wrap">
              <div className="flex items-center gap-2">{verifyCount ? <Tag tone="warn">{verifyCount} facts to verify</Tag> : <Tag tone="ok">No open verification markers</Tag>}<span className="text-xs text-muted-foreground">{body.split(/\s+/).length} words</span></div>
              <div className="flex gap-1">
                <Button size="sm" variant={preview ? "ghost" : "secondary"} onClick={() => setPreview(false)} data-testid="button-edit">Edit</Button>
                <Button size="sm" variant={preview ? "secondary" : "ghost"} onClick={() => setPreview(true)} data-testid="button-preview">Preview</Button>
                <Button size="sm" variant="outline" onClick={() => save.mutate()} disabled={save.isPending} data-testid="button-save">Save</Button>
              </div>
            </div>
            {preview ? <div className="p-4 max-h-[620px] overflow-auto"><Markdown source={body.replace(/\[\[VERIFY:([^\]]+)\]\]/g, "**[VERIFY:$1]**")} /></div>
              : <Textarea value={body} onChange={e => setBody(e.target.value)} className="border-0 rounded-none font-mono text-xs min-h-[420px] focus-visible:ring-0" data-testid="input-body" />}
          </div>
        )}
      </Step>

      <Step n={3} title="Picture, alt text and caption" icon={ImagePlus}>
        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5">
          <div className="space-y-3">
            <div className="space-y-1.5"><Label htmlFor="ip">Illustration prompt (optional)</Label><Input id="ip" value={imgPrompt} onChange={e => setImgPrompt(e.target.value)} placeholder={`Editorial illustration: ${a.topic.slice(0, 50)}…`} data-testid="input-image-prompt" /></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => image.mutate({ prompt: imgPrompt || undefined })} disabled={image.isPending} data-testid="button-generate-image">{image.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Sparkles className="h-4 w-4 mr-2" />}Generate illustration</Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={image.isPending} data-testid="button-upload-image"><Upload className="h-4 w-4 mr-2" />Upload staff photo</Button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
            </div>
            <p className="text-xs text-muted-foreground">Claude writes alt text and a caption for every image. Generated images are labeled as AI illustrations in the markdown and never depict real, identifiable people.</p>
          </div>
          <div>
            {image.isPending ? <Skeleton className="aspect-video w-full" /> : img.file ? (
              <figure>
                <img src={apiUrl(`/api/media/${img.file}`)} crossOrigin="anonymous" alt={img.alt} className="w-full aspect-video object-cover rounded-sm border border-border" data-testid="img-hero" />
                <figcaption className="text-xs mt-2"><span className="text-foreground">{img.caption}</span> <span className="text-muted-foreground">{img.credit}.</span><div className="text-muted-foreground mt-1">Alt: {img.alt}</div></figcaption>
              </figure>
            ) : <div className="aspect-video w-full border border-dashed border-border rounded-sm grid place-items-center text-xs text-muted-foreground">No image yet</div>}
          </div>
        </div>
      </Step>

      <Step n={4} title="Verify and publish to the agent feed" icon={Send}>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => publish.mutate()} disabled={publish.isPending || !body || verifyCount > 0} data-testid="button-publish">{publish.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}{a.status === "published" ? "Republish" : "Publish"}</Button>
          {verifyCount > 0 ? <span className="text-sm text-muted-foreground">Replace all {verifyCount} [[VERIFY]] markers with confirmed facts, or cut those lines. Publishing stays locked until then.</span>
            : <span className="text-sm text-muted-foreground">Publishes markdown with AI disclosure, drafting model, human editor, AEO questions answered, image credit and a content hash.</span>}
        </div>
        {a.status === "published" && studio && (
          <div className="mt-4 border border-border bg-card rounded-sm p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider mb-1">Live for agents</h3>
            <CopyLink label="article.md" url={apiUrl(`/api/agent/${studio.slug}/${slug}.md`)} testId="article-md" />
            <CopyLink label="feed llms.txt" url={apiUrl(`/api/agent/${studio.slug}/llms.txt`)} testId="feed-llms" />
          </div>
        )}
      </Step>

      <Dialog open={!!cell} onOpenChange={o => !o && setCell(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="font-serif font-medium">{cell && label(cell.model)}</DialogTitle><DialogDescription>{cell?.question}</DialogDescription></DialogHeader>
          {cell && <div className="space-y-3 text-sm">
            <p>{cell.answer || cell.error}</p>
            <div className="flex flex-wrap gap-1.5"><Tag>confidence {Math.round((cell.confidence || 0) * 100)}%</Tag><Tag>local specificity {cell.local_specifics}/3</Tag>{cell.needs_fresh_reporting && <Tag tone="accent">needs fresh reporting</Tag>}<Tag>{(cell.ms / 1000).toFixed(1)}s</Tag></div>
            <div><div className="text-xs font-bold uppercase tracking-wider">Sources it would cite</div><div className="text-muted-foreground mt-1">{(cell.sources_named || []).join(", ") || "None named"}</div></div>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
