import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/App";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export default function Login() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [f, setF] = useState({ email: "", password: "", name: "", org: "" });
  const [err, setErr] = useState("");
  const m = useMutation({
    mutationFn: async (kind: "signin" | "register" | "demo") => {
      const url = kind === "demo" ? "/api/auth/demo" : kind === "signin" ? "/api/auth/login" : "/api/auth/register";
      return (await apiRequest("POST", url, kind === "demo" ? {} : f)).json();
    },
    onSuccess: d => signIn(d.token, d.user),
    onError: (e: any) => setErr(e.message),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.15fr_1fr]">
      <section className="relative overflow-hidden bg-foreground text-background p-8 md:p-12 flex flex-col justify-between min-h-[46vh]">
        <img src="./hero-press.jpg" alt="" className="absolute inset-0 w-full h-full object-cover opacity-30" />
        <div className="relative">
          <div className="flex items-baseline gap-2"><span className="font-serif text-xl">AgentReady</span><span className="text-xs uppercase tracking-[0.2em] font-bold text-[hsl(8_72%_62%)]">Local</span></div>
        </div>
        <div className="relative max-w-xl">
          <h1 className="font-serif text-[clamp(2rem,1.2rem+2.5vw,3.25rem)] leading-[1.05] font-medium">Local reporting, readable by every AI agent.</h1>
          <p className="mt-4 text-base text-background/80 max-w-lg">Turn a newspaper or small-business website into clean markdown agents can cite. Probe ChatGPT, Claude, Gemini and Grok before you write. Publish AI-assisted, human-verified stories with license terms attached.</p>
          <ul className="mt-6 grid sm:grid-cols-3 gap-4 text-sm">
            {[["Newsroom", "Whole site to llms.txt and .md"], ["AI Studio", "Probe, draft, picture, publish"], ["Small business", "Profile agents can quote"]].map(([a, b]) => (
              <li key={a} className="border-t border-background/30 pt-2"><div className="font-bold">{a}</div><div className="text-background/70">{b}</div></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="flex items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-sm">
          <h2 className="font-serif text-xl font-medium">{mode === "signin" ? "Sign in to your newsroom" : "Create your workspace"}</h2>
          <p className="text-sm text-muted-foreground mt-1">{mode === "signin" ? "Use your account, or open the demo workspace." : "Free to start. No card needed."}</p>
          <form className="mt-6 space-y-4" onSubmit={e => { e.preventDefault(); setErr(""); m.mutate(mode); }}>
            {mode === "register" && (<>
              <div className="space-y-1.5"><Label htmlFor="name">Your name</Label><Input id="name" value={f.name} onChange={set("name")} required data-testid="input-name" /></div>
              <div className="space-y-1.5"><Label htmlFor="org">Newspaper or business</Label><Input id="org" value={f.org} onChange={set("org")} placeholder="e.g. Englewood Herald" required data-testid="input-org" /></div>
            </>)}
            <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={f.email} onChange={set("email")} required data-testid="input-email" /></div>
            <div className="space-y-1.5"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" minLength={8} value={f.password} onChange={set("password")} required data-testid="input-password" /></div>
            {err && <p className="text-sm text-destructive" role="alert" data-testid="text-auth-error">{err}</p>}
            <Button type="submit" className="w-full" disabled={m.isPending} data-testid="button-submit-auth">
              {m.isPending && m.variables !== "demo" && <Loader2 className="h-4 w-4 animate-spin mr-2" />}{mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <Button variant="outline" className="w-full" onClick={() => m.mutate("demo")} disabled={m.isPending} data-testid="button-demo">
            {m.isPending && m.variables === "demo" && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Open the demo workspace
          </Button>
          <p className="text-sm text-muted-foreground mt-6 text-center">
            {mode === "signin" ? "New here? " : "Have an account? "}
            <button className="text-primary font-medium hover:underline" onClick={() => { setMode(mode === "signin" ? "register" : "signin"); setErr(""); }} data-testid="button-toggle-mode">
              {mode === "signin" ? "Create a workspace" : "Sign in"}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
