import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { BenIntro } from "./BenIntro";
import { Intro } from "./Intro";
import { Landing, SuccessorGate } from "./Landing";
import { LeaverView } from "./LeaverView";
import { Successor } from "./Successor";
import type { Doc, Gap, Knowledge, Leaver, Recipient, Share, SharingPlan } from "./types";
import { WhosWho } from "./WhosWho";

const LEAVER_ID = "maya-tan";
const INTRO_SEEN = "handover.introSeen";
const BEN_INTRO_SEEN = "handover.benIntroSeen";

type View = "intro" | "landing" | "leaver" | "successor" | "ben-intro";

function introSeen(): boolean {
  try { return localStorage.getItem(INTRO_SEEN) === "1"; } catch { return false; }
}

function markIntroSeen() {
  try { localStorage.setItem(INTRO_SEEN, "1"); } catch { /* private mode: the intro shows again next time */ }
}

function benIntroSeen(): boolean {
  try { return localStorage.getItem(BEN_INTRO_SEEN) === "1"; } catch { return false; }
}

export default function App() {
  const requested = new URLSearchParams(location.search).get("as");
  const [view, setView] = useState<View>(
    requested === "leaver" ? "leaver" : requested === "successor" || requested === "onboarder" ? "successor" : introSeen() ? "landing" : "intro",
  );
  // The successor's page opens with its slides the first time in this browser, however it was reached
  const [benSeen, setBenSeen] = useState(benIntroSeen);
  const [leaver, setLeaver] = useState<Leaver | null>(null);
  const [knowledge, setKnowledge] = useState<Knowledge[]>([]);
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [error, setError] = useState<string | null>(null);
  // The people the handover is for, who the visitor is viewing as, and what the server lets that person see
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [plan, setPlan] = useState<SharingPlan | null>(null);
  const [viewer, setViewer] = useState<string | null>(new URLSearchParams(location.search).get("viewer"));
  const [share, setShare] = useState<Share | null>(null);
  const [shareRefused, setShareRefused] = useState(false);  // the server said no, as opposed to not having answered yet
  const viewerId = recipients.some((r) => r.id === viewer) ? viewer! : recipients[0]?.id;

  const load = useCallback(async () => {
    try {
      const [l, k, g, d, p] = await Promise.all([api.leaver(LEAVER_ID), api.knowledge(LEAVER_ID), api.gaps(LEAVER_ID), api.documents(LEAVER_ID), api.plan(LEAVER_ID)]);
      setLeaver(l); setKnowledge(k); setGaps(g); setDocs(d); setPlan(p); setRecipients(p.recipients); setError(null);
    } catch (e) { setError(String(e)); }
  }, []);

  useEffect(() => { load(); }, [load]);
  // A recipient's page shows only their share. The server refuses it until the leaver has released the handover.
  const released = leaver?.handover.released_at;
  // Switching from one person to another keeps the current page up until the new share arrives, so the locked
  // page never flashes in between.
  useEffect(() => {
    if (!viewerId || !released) { setShare(null); return; }
    let current = true;
    setShareRefused(false);
    api.share(LEAVER_ID, viewerId).then((s) => { if (current) setShare(s); }).catch(() => { if (current) { setShare(null); setShareRefused(true); } });
    return () => { current = false; };
  }, [viewerId, released]);
  useEffect(() => {
    if (leaver?.sync.state !== "running" && leaver?.handover.status !== "reviewing") return;
    const t = setInterval(async () => {
      const l = await api.leaver(LEAVER_ID);
      setLeaver(l);
      if (l.sync.state !== "running" && l.handover.status !== "reviewing") load();
    }, 1000);
    return () => clearInterval(t);
  }, [leaver?.sync.state, leaver?.handover.status, load]);

  const choose = (next: View) => {
    setView(next);
    const url = new URL(location.href);
    if (next === "landing" || next === "intro" || next === "ben-intro") url.searchParams.delete("as");
    else url.searchParams.set("as", next);
    history.replaceState(null, "", url);
  };
  const submit = async () => {
    const handover = await api.submit(LEAVER_ID);
    setLeaver((current) => current ? { ...current, handover } : current);
  };
  const release = async () => {
    const handover = await api.release(LEAVER_ID);
    setLeaver((current) => current ? { ...current, handover } : current);
  };
  const viewAs = (recipientId: string) => {
    setViewer(recipientId);
    const url = new URL(location.href);
    url.searchParams.set("viewer", recipientId);
    history.replaceState(null, "", url);
  };
  // Restarting the demo also replays both stories, so the next visitor follows the whole flow
  const restart = async () => {
    await api.restart(LEAVER_ID);
    await load();
    try { localStorage.removeItem(INTRO_SEEN); localStorage.removeItem(BEN_INTRO_SEEN); } catch { /* private mode: nothing was stored */ }
    setBenSeen(false);
    choose("intro");
  };

  // The intro needs no data, so it shows while the API loads
  if (view === "intro") return <Intro onStart={() => { markIntroSeen(); choose("leaver"); }} onSkip={() => { markIntroSeen(); choose("landing"); }} />;
  if (error) return <div className="empty" style={{ paddingTop: 120 }}>Can't reach the API.<small>Start it with <code>uv run uvicorn handover.api:app --port 8080</code> in app/, then reload. ({error})</small></div>;
  if (!leaver || !plan) return <div className="loading-page"><span>Hand<i>over</i></span></div>;
  // A recipient's page opens only once Maya has released the handover and the server has returned their share
  const bens = view === "successor" || view === "ben-intro";
  // Released, but the share is still on its way: keep the loading page up, so the locked page never flashes first
  if (bens && released && !share && !shareRefused) return <div className="loading-page"><span>Hand<i>over</i></span></div>;
  const gated = bens && !share;
  const recipientNames = recipients.map((r) => r.name).join(" and ") || "the successor";
  // After the handover, a few slides lead into the successor's page (the first person in the plan)
  const isSuccessor = viewerId === recipients[0]?.id;
  if (share && isSuccessor && (view === "ben-intro" || !benSeen) && bens) return <BenIntro leaver={leaver} knowledge={share.knowledge} gaps={share.answers} onOpen={(tab) => {
    const url = new URL(location.href); url.searchParams.set("tab", tab); history.replaceState(null, "", url);
    try { localStorage.setItem(BEN_INTRO_SEEN, "1"); } catch { /* private mode: the slides show again next time */ }
    setBenSeen(true);
    choose("successor");
  }} />;
  if (view === "landing") return <><Landing leaver={leaver} gaps={gaps} successorName={recipientNames} onChoose={choose} onReplay={() => choose("intro")} /><WhosWho /></>;
  return (
    <div className="app">
      {gated && <WhosWho />}
      <main className={"main " + (bens ? "successor" : "leaver") + (gated ? " gated" : "")}>
        {bens
          ? gated
            ? <SuccessorGate leaver={leaver} gaps={gaps} onBack={() => choose("landing")} onSwitch={() => choose("leaver")} />
            : <Successor key={share!.recipient.id} leaver={leaver} share={share!} recipients={recipients} viewerId={viewerId ?? share!.recipient.id} onViewAs={viewAs} onBack={() => choose("landing")} />
          : <LeaverView leaver={leaver} gaps={gaps} knowledge={knowledge} docs={docs} onBack={() => choose("landing")} onRestart={restart} onRefresh={load} onSubmit={submit} onRelease={release} plan={plan} onOpenSuccessor={() => choose("ben-intro")} onAnswered={(g) => setGaps((all) => all.map((x) => (x.id === g.id ? g : x)))} />}
      </main>
    </div>
  );
}
