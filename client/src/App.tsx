import { createContext, useContext, useEffect, useState } from "react";
import { Switch, Route, Router, Link, useLocation } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient, apiRequest, setAuthToken } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { LogOut, Moon, Sun } from "lucide-react";
import Login from "@/pages/login";
import Overview from "@/pages/overview";
import Converter from "@/pages/converter";
import Studio from "@/pages/studio";
import Consortium from "@/pages/consortium";
import NotFound from "@/pages/not-found";

export type SessionUser = { id: number; email: string; name: string; org: string; plan: string };
type Ctx = { user: SessionUser | null; signIn: (token: string, u: SessionUser) => void; signOut: () => void };
const AuthCtx = createContext<Ctx>({ user: null, signIn: () => {}, signOut: () => {} });
export const useAuth = () => useContext(AuthCtx);

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/newsroom", label: "Newsroom converter" },
  { href: "/studio", label: "AI Studio" },
  { href: "/business", label: "Small business" },
  { href: "/consortium", label: "Consortium plan" },
];

function Shell() {
  const { user, signOut } = useAuth();
  const [loc] = useLocation();
  const [dark, setDark] = useState(() => window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);
  useEffect(() => { window.scrollTo(0, 0); }, [loc]);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return (
    <div className="min-h-dvh flex flex-col">
      <header className="border-b border-border bg-background/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between gap-3 py-3">
            <Link href="/" className="flex items-baseline gap-2 min-w-0" data-testid="link-home">
              <span className="font-serif text-xl font-medium tracking-tight">AgentReady</span>
              <span className="text-xs uppercase tracking-[0.18em] text-primary font-bold">Local</span>
            </Link>
            <div className="hidden md:block text-xs text-muted-foreground">{today}</div>
            <div className="flex items-center gap-1 min-w-0">
              <span className="hidden sm:inline text-sm text-muted-foreground truncate max-w-[220px]" data-testid="text-org">{user?.org}</span>
              <Button variant="ghost" size="icon" onClick={() => setDark(d => !d)} aria-label="Toggle dark mode" data-testid="button-theme">{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</Button>
              <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out" data-testid="button-signout"><LogOut className="h-4 w-4" /></Button>
            </div>
          </div>
          <nav className="masthead-rule flex gap-1 overflow-x-auto -mx-1 py-1" aria-label="Main">
            {NAV.map(n => {
              const active = n.href === "/" ? loc === "/" : loc.startsWith(n.href);
              return (
                <Link key={n.href} href={n.href} data-testid={`nav-${n.label.split(" ")[0].toLowerCase()}`}
                  className={`px-3 py-2 text-sm whitespace-nowrap rounded-sm transition-colors ${active ? "text-foreground font-bold" : "text-muted-foreground hover:text-foreground"}`}>
                  {n.label}
                  {active && <span className="block h-0.5 bg-primary mt-1" />}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 md:px-6 py-6">
        <Switch>
          <Route path="/" component={Overview} />
          <Route path="/newsroom">{() => <Converter edition="newsroom" />}</Route>
          <Route path="/business">{() => <Converter edition="business" />}</Route>
          <Route path="/studio" component={Studio} />
          <Route path="/consortium" component={Consortium} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <footer className="border-t border-border text-xs text-muted-foreground">
        <div className="max-w-[1320px] mx-auto px-4 md:px-6 py-4 flex flex-wrap gap-x-6 gap-y-1 justify-between">
          <span>AgentReady Local by FuzeBox AI. Converts only what robots.txt allows; agent endpoints go public after publisher verification.</span>
          <span>AI drafts carry [[VERIFY]] markers until an editor confirms every fact.</span>
        </div>
      </footer>
    </div>
  );
}

function App() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const ctx: Ctx = {
    user,
    signIn: (t, u) => { setAuthToken(t); setUser(u); queryClient.clear(); },
    signOut: () => { apiRequest("POST", "/api/auth/logout").catch(() => {}); setAuthToken(""); setUser(null); queryClient.clear(); window.location.hash = "/"; },
  };
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthCtx.Provider value={ctx}>
          <Toaster />
          <Router hook={useHashLocation}>{user ? <Shell /> : <Login />}</Router>
        </AuthCtx.Provider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
