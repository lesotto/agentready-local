import { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Stat, Tag } from "@/components/kit";

const SRC = {
  members: "https://www.localmediaconsortium.com/post/local-media-widely-adopts-ai-but-major-revenue-and-audience-opportunities-remain-untapped",
  tollbit: "https://www.editorandpublisher.com/stories/local-media-consortium-partners-with-tollbit,259277",
  accel: "https://www.localmediaconsortium.com/post/local-media-consortium-launches-ai-accelerator",
  smb: "https://www.localmediaconsortium.com/post/local-media-consortium-launches-smb-ai-study",
  seattle: "https://www.seattletimes.com/opinion/a-challenging-year-but-signs-of-progress-for-local-news-in-2026/",
  licensing: "https://mediacopilot.ai/local-media-consortium-ai-accelerator.md",
  tollbitTime: "https://origindatapartners.com/guides/tollbit-review",
};
const A = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{children}</a>;
const usd = (n: number) => n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`;

// price, delivery cost (monthly unless noted)
const RATE = [
  { ed: "Shared Cloud", line: "Newsroom · Community (<250K monthly pageviews)", unit: "outlet / mo", list: 349, member: 279, cost: 62 },
  { ed: "Shared Cloud", line: "Newsroom · Regional (250K–2M)", unit: "outlet / mo", list: 1450, member: 1250, cost: 190 },
  { ed: "Shared Cloud", line: "Newsroom · Metro (2M+)", unit: "outlet / mo", list: 4500, member: 3900, cost: 520 },
  { ed: "Shared Cloud", line: "AI Studio editor seat (40 AI articles incl.)", unit: "seat / mo", list: 129, member: 99, cost: 39 },
  { ed: "Shared Cloud", line: "Small business agent-ready, wholesale to paper", unit: "business / mo", list: 49, member: 39, cost: 11 },
  { ed: "Private Edition", line: "Group license, runs in publisher's cloud/CMS (10–100 outlets)", unit: "year", list: 220000, member: 180000, cost: 55000 },
  { ed: "Private Edition", line: "Enterprise group (100+ outlets), owned models and archive graph", unit: "year", list: 495000, member: 420000, cost: 110000 },
];

export default function Consortium() {
  const [outlets, setOutlets] = useState(5000);
  const [adopt, setAdopt] = useState(8);
  const [smb, setSmb] = useState(25);
  const [seats, setSeats] = useState(2);
  const [retail, setRetail] = useState(99);
  const n = Math.round(outlets * adopt / 100);
  const mix = { c: 0.7, r: 0.25, m: 0.05 };
  const newsroom = 12 * n * (mix.c * 279 + mix.r * 1250 + mix.m * 3900);
  const newsroomCost = 12 * n * (mix.c * 62 + mix.r * 190 + mix.m * 520);
  const studio = 12 * n * seats * 99, studioCost = 12 * n * seats * 39;
  const smbRev = 12 * n * smb * 39, smbCost = 12 * n * smb * 11;
  const arr = newsroom + studio + smbRev;
  const cost = newsroomCost + studioCost + smbCost;
  const lmc = arr * 0.1, commission = arr * 0.1;
  const contribution = arr - cost - lmc - commission;
  const memberSmb = 12 * n * smb * (retail - 39);
  const memberSpend = newsroom + studio;

  return (
    <div className="space-y-10 max-w-[1100px]">
      <div>
        <div className="text-xs uppercase tracking-wider text-primary font-bold">Internal · go-to-market</div>
        <h1 className="font-serif text-xl font-medium mt-1">Selling AgentReady through the Local Media Consortium</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-3xl">One master agreement with the consortium, priced so every member outlet earns more reselling the small-business edition to its advertisers than it spends on the newsroom edition. Nothing here has been sent to anyone; outreach waits for your approval.</p>
      </div>

      <section className="grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Why the consortium, why now</h2>
          <ul className="mt-3 space-y-3 text-sm">
            <li>The LMC represents more than 150 local media companies and more than 5,000 newspaper, radio, TV and online outlets, and says it delivers more than $60M a year in value through partnerships (<A href={SRC.members}>LMC</A>).</li>
            <li>Its own November 2026 study found 97% of members use an AI assistant but only 16% have AI in a repeatable business process (<A href={SRC.members}>LMC study with Stellis AI</A>). The Studio is that repeatable process.</li>
            <li>In December 2025 it partnered with TollBit so members can monitor, control and charge AI bots (<A href={SRC.tollbit}>Editor and Publisher</A>). CEO Fran Wills called that a first step and said the LMC is talking to other tech providers (<A href={SRC.seattle}>Seattle Times</A>).</li>
            <li>It runs an AI Accelerator with a readiness and tech-stack assessment (<A href={SRC.accel}>LMC</A>) and is pursuing collective AI content licensing (<A href={SRC.licensing}>The Media Copilot</A>).</li>
            <li>Its Digital On-Demand Services division launched an SMB AI benchmarking study with Borrell to help members serve local advertisers (<A href={SRC.smb}>LMC</A>). Edition 3 is the product that study points to.</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">How it fits next to TollBit</h2>
          <div className="mt-3 text-sm space-y-3">
            <p>TollBit is the meter and the gate. AgentReady is the inventory behind the gate: clean, licensed, citation-ready markdown, plus new stories shaped by what assistants cannot yet answer. Publishers already use TollBit to serve markdown to agents (<A href={SRC.tollbitTime}>Origin Data Partners on Time</A>), so the two connect rather than compete.</p>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-medium">LMC program</th><th className="py-1 font-medium">AgentReady edition</th></tr></thead>
              <tbody className="divide-y divide-border">
                <tr><td className="py-2 pr-3">TollBit bot monetization</td><td className="py-2">Newsroom converter: what agents get once they pay</td></tr>
                <tr><td className="py-2 pr-3">Collective AI licensing</td><td className="py-2">License terms, hashes and manifests in every file</td></tr>
                <tr><td className="py-2 pr-3">AI Accelerator</td><td className="py-2">AI Studio: probe, draft, verify, publish</td></tr>
                <tr><td className="py-2 pr-3">DODS and SMB AI study</td><td className="py-2">Small business edition, resold by members</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Rate card, two editions</h2>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-sm min-w-[760px]">
            <thead><tr className="text-left text-xs text-muted-foreground border-b border-border"><th className="py-2 font-medium">Edition</th><th className="py-2 font-medium">Line</th><th className="py-2 font-medium">Unit</th><th className="py-2 font-medium text-right">List</th><th className="py-2 font-medium text-right">LMC member</th><th className="py-2 font-medium text-right">Delivery cost</th><th className="py-2 font-medium text-right">Gross margin</th></tr></thead>
            <tbody className="divide-y divide-border">
              {RATE.map(r => (
                <tr key={r.line} data-testid={`row-rate-${r.unit}`}>
                  <td className="py-2"><Tag tone={r.ed === "Private Edition" ? "accent" : "muted"}>{r.ed}</Tag></td>
                  <td className="py-2 pr-3">{r.line}</td><td className="py-2 text-muted-foreground">{r.unit}</td>
                  <td className="py-2 text-right font-mono">${r.list.toLocaleString()}</td><td className="py-2 text-right font-mono">${r.member.toLocaleString()}</td>
                  <td className="py-2 text-right font-mono">${r.cost.toLocaleString()}</td><td className="py-2 text-right font-mono">{Math.round((1 - r.cost / r.member) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground mt-2">Delivery costs are FuzeBox estimates: hosting and bandwidth, re-sync compute, model calls (about $0.85 per Studio article for 18 probe calls, a draft and an image) and support. Private Edition adds a one-time implementation fee of $60K (group) or $120K (enterprise). Paid pilot: $25K for 10 member outlets for 90 days, fully credited to year one if they convert inside the window. 5% annual escalator.</p>
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Consortium rollout model</h2>
        <p className="text-xs text-muted-foreground mt-2">Simulation. Move the inputs; every number below is computed from the member prices above, a 70/25/5 community/regional/metro mix, a 10% LMC program fee and 10% sales commission.</p>
        <div className="grid md:grid-cols-[320px_minmax(0,1fr)] gap-8 mt-4">
          <div className="space-y-5">
            {[
              ["Member outlets in reach", outlets, setOutlets, 500, 5000, 100, (v: number) => v.toLocaleString()],
              ["Adoption in year one", adopt, setAdopt, 1, 30, 1, (v: number) => `${v}%`],
              ["Studio seats per outlet", seats, setSeats, 0, 10, 1, (v: number) => String(v)],
              ["Small businesses resold per outlet", smb, setSmb, 0, 100, 5, (v: number) => String(v)],
              ["Member retail price to a business", retail, setRetail, 49, 249, 10, (v: number) => `$${v}/mo`],
            ].map(([lab, v, set, min, max, step, fmt]: any) => (
              <div key={lab} className="space-y-2">
                <div className="flex justify-between text-sm"><span>{lab}</span><span className="font-mono text-xs">{fmt(v)}</span></div>
                <Slider min={min} max={max} step={step} value={[v]} onValueChange={x => set(x[0])} data-testid={`slider-${lab.split(" ")[0].toLowerCase()}`} />
              </div>
            ))}
          </div>
          <div className="space-y-6 min-w-0">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              <Stat label="Outlets live" value={n.toLocaleString()} sub={`${outlets.toLocaleString()} × ${adopt}%`} testId="outlets" />
              <Stat label="FuzeBox ARR" value={usd(arr)} sub="newsroom + studio + SMB wholesale" testId="arr" />
              <Stat label="Contribution profit" value={usd(contribution)} sub={`${Math.round(contribution / Math.max(1, arr) * 100)}% after cost, LMC fee, commission`} testId="contribution" />
              <Stat label="LMC program fee" value={usd(lmc)} sub="10% of member net revenue" testId="lmc" />
            </div>
            <div className="border border-border rounded-sm p-4 bg-card">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">What members gain</div>
              <div className="font-serif text-lg mt-1" data-testid="text-member-net">{usd(memberSmb)} a year in new small-business revenue, against {usd(memberSpend)} spent on newsroom and Studio.</div>
              <div className="text-xs text-muted-foreground mt-2 font-mono break-words">{n} outlets × {smb} businesses × (${retail} − $39) × 12 = {usd(memberSmb)}  ·  ratio {(memberSmb / Math.max(1, memberSpend)).toFixed(1)}×</div>
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-border font-mono text-xs">
                <tr><td className="py-1.5 font-sans text-sm">Newsroom subscriptions</td><td className="text-right">{usd(newsroom)}</td><td className="text-right text-muted-foreground">cost {usd(newsroomCost)}</td></tr>
                <tr><td className="py-1.5 font-sans text-sm">Studio seats</td><td className="text-right">{usd(studio)}</td><td className="text-right text-muted-foreground">cost {usd(studioCost)}</td></tr>
                <tr><td className="py-1.5 font-sans text-sm">SMB wholesale</td><td className="text-right">{usd(smbRev)}</td><td className="text-right text-muted-foreground">cost {usd(smbCost)}</td></tr>
                <tr><td className="py-1.5 font-sans text-sm">Gross margin</td><td className="text-right">{Math.round((1 - cost / Math.max(1, arr)) * 100)}%</td><td className="text-right text-muted-foreground">3-yr value {usd(arr * (1 + 1.05 + 1.1025))}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Prerequisites, not yet approved</h2>
          <ul className="mt-3 text-sm space-y-2 list-disc pl-5">
            <li>Your approval before any outreach to LMC leadership or members.</li>
            <li>Domain: agentready.ai is taken by an unrelated company; pick and register an alternate.</li>
            <li>Publisher consent model: conversions stay private until the outlet verifies ownership (built).</li>
            <li>TollBit integration terms, so paid agent traffic lands on AgentReady markdown.</li>
            <li>Model-usage cost caps and AI disclosure language reviewed by counsel.</li>
            <li>Pilot cohort of 10 outlets and a named LMC sponsor: TBD.</li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-bold uppercase tracking-wider border-b-2 border-foreground pb-1.5">Path to a master agreement</h2>
          <ol className="mt-3 text-sm space-y-2 list-decimal pl-5">
            <li>Convert five member sites as private previews and bring the before and after scores to the first meeting.</li>
            <li>Offer the $25K, 10-outlet, 90-day paid pilot through the AI Accelerator, credited to year one.</li>
            <li>Pair the SMB edition with the DODS and Borrell study so members resell it to advertisers.</li>
            <li>Sign the master agreement: member pricing, 10% program fee, Private Edition for the largest groups.</li>
            <li>Expand to state press associations and other networks. Timelines TBD.</li>
          </ol>
        </div>
      </section>
    </div>
  );
}
