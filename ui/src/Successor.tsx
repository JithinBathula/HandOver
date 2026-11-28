import { useMemo, useState } from "react";
import { STARTERS, STARTERS_PARTIAL } from "./story";
import { Ask, type Message } from "./Ask";
import { Connect } from "./Connect";
import { Constellation } from "./Constellation";
import { Graph } from "./Graph";
import { Shell } from "./Shell";
import type { Doc, Gap, Knowledge, Leaver, Recipient, Share } from "./types";
import { COLORS, LINK_LABELS, colorOf, labelOf } from "./theme";

interface Props { leaver: Leaver; share: Share; recipients: Recipient[]; viewerId: string; onViewAs: (recipientId: string) => void; onBack: () => void }

type Tab = "home" | "ask" | "map" | "connect";
const TABS: { id: Tab; label: string; icon: string; pill?: string }[] = [
  { id: "home", label: "Home", icon: "⌂" },
  { id: "ask", label: "Ask", icon: "✦" },
  { id: "map", label: "Knowledge map", icon: "◎" },
  { id: "connect", label: "Use in your AI tools", icon: "↗", pill: "MCP" },
];

export function Successor({ leaver, share, recipients, viewerId, onViewAs, onBack }: Props) {
  // Everything on this page comes from the share the server built for this person
  const { recipient, knowledge, documents: docs, answers: gaps } = share;
  const successor = recipient.name;
  const params = new URLSearchParams(location.search);
  const [tab, setTabState] = useState<Tab>(TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as Tab) : "home");
  const [selected, setSelected] = useState<string | null>(params.get("node"));
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState<string | null>(null);  // a question from the dashboard, on its way to the chat
  const [view, setView] = useState<"board" | "sky">(params.get("view") === "sky" ? "sky" : "board");
  const byId = useMemo(() => new Map(knowledge.map((k) => [k.id, k])), [knowledge]);
  const docById = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const item = selected ? byId.get(selected) : undefined;
  const gap = selected ? gaps.find((g) => g.id === selected) : undefined;
  const backlinks = item ? knowledge.filter((k) => k.links.some((l) => l.target_id === item.id)) : [];
  const asked = item ? gaps.filter((g) => g.knowledge_ids.includes(item.id)) : [];
  // Maya's answers about this item, the most relevant first: the planted secrets, then by priority
  const told = asked.filter((g) => g.status === "answered" && g.answer)
    .sort((a, b) => Number(!!b.demo_hint) - Number(!!a.demo_hint) || b.priority - a.priority);
  const first = leaver.name.split(" ")[0];
  const label = TABS.find((t) => t.id === tab)?.label;

  const setTab = (t: Tab) => {
    setTabState(t);
    const url = new URL(location.href);
    url.searchParams.set("tab", t);
    history.replaceState(null, "", url);
  };

  return (
    <>
      <Shell
        person={{ initial: successor[0], name: successor, role: recipient.role || "Receiving the handover" }}
        items={TABS} active={tab} onSelect={(id) => setTab(id as Tab)} onBack={onBack}
        foot={<><span className="status-dot" /> Shared by {first}<br /><small>{docs.length} of {share.files_total} files · released by {first}</small></>}
        actions={<ViewAs recipients={recipients} current={viewerId} onChange={onViewAs} />}
        breadcrumb={`${successor.split(" ")[0]}'s workspace / ${tab === "home" ? "Overview" : label}`}
        title={tab === "home" ? `Hi ${successor.split(" ")[0]}. Here is where ${first} left things.` : label}
      >
        {tab === "home" && <HomeDashboard leaver={leaver} knowledge={knowledge} docs={docs} gaps={gaps} filesTotal={share.files_total} onSelect={setSelected} onAsk={(q) => { setAsking(q); setTab("ask"); }} />}
        {tab === "ask" && <Ask leaver={leaver} recipient={recipient} knowledge={knowledge} gaps={gaps} documents={docs.length} partial={docs.length < share.files_total} messages={messages} setMessages={setMessages} onSelect={setSelected} ask={asking} onAsked={() => setAsking(null)} />}
        {tab === "map" && (
          <div className="graph-wrap">
            <div className="map-tools">
              <input type="search" placeholder="Find on the map…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <span>Hover to see connections · click for the evidence · scroll to zoom</span>
              <div className="map-switch" role="radiogroup" aria-label="Map style">
                <button role="radio" aria-checked={view === "board"} className={view === "board" ? "on" : ""} onClick={() => setView("board")}>Groups</button>
                <button role="radio" aria-checked={view === "sky"} className={view === "sky" ? "on" : ""} onClick={() => setView("sky")}>Constellation</button>
              </div>
            </div>
            <div className="map-stack">
              <div className={"map-layer" + (view === "board" ? "" : " off")} aria-hidden={view !== "board"}>
                <Graph knowledge={knowledge} gaps={gaps} query={query} selected={selected} onSelect={setSelected} active={view === "board"} />
              </div>
              <div className={"map-layer sky" + (view === "sky" ? "" : " off")} aria-hidden={view !== "sky"}>
                <Constellation knowledge={knowledge} gaps={gaps} query={query} selected={selected} onSelect={setSelected} active={view === "sky"} />
              </div>
            </div>
            <div className="map-key">
              <span><b className="ok">✓</b> {first} explained it in person{view === "sky" ? " (green ring)" : ""}</span>
              <span><b className="due-k">30 Nov</b> due date</span>
            </div>
          </div>
        )}
        {tab === "connect" && <Connect leaver={leaver} successor={successor} accessKey={share.access_key} />}
      </Shell>

      {(item || gap) && <aside className="side">
        <button className="side-close" onClick={() => setSelected(null)} aria-label="Close">×</button>
        {item && (
          <div className="detail" key={item.id}>
            <span className="tag" style={{ background: colorOf(item) + "22", color: colorOf(item) }}><i style={{ background: colorOf(item) }} />{labelOf(item)}</span>
            <h2>{item.title}</h2>
            <Lede text={item.details} />

            {told.length > 0
              ? <div className="why-card told"><label>Why · in {first}'s words</label><p>{told[0].answer}</p>
                  {told.length > 1 && <details className="more"><summary>{told.length - 1} more from {first}</summary>{told.slice(1).map((g) => <p key={g.id}>{g.answer}</p>)}</details>}
                  <small>{first} explained this in person before leaving</small></div>
              : item.why
                ? <div className="why-card"><label>Why</label><p>{item.why}</p></div>
                : (item.type === "decision" || item.type === "rule") && <div className="why-card missing"><label>Why</label><p>Not written anywhere.</p></div>}

            {item.working_notes && <div className="why-card"><label>How to work with them</label><p>{item.working_notes}</p></div>}

            {(item.due || item.owner || item.type === "unfinished" || (item.who.length > 0 && item.kind !== "person")) && <dl className="facts">
              {item.due && <div><dt>Due</dt><dd className={item.due > leaver.last_day ? "late" : ""}>{item.due}{item.due > leaver.last_day && <small>after {first} leaves</small>}</dd></div>}
              {(item.owner || item.type === "unfinished") && <div><dt>Owner</dt><dd className={item.owner ? "" : "late"}>{item.owner ?? "Nobody named"}</dd></div>}
              {item.who.length > 0 && item.kind !== "person" && <div><dt>Who</dt><dd>{item.who.join(", ")}</dd></div>}
            </dl>}

            <Evidence sources={item.sources} docById={docById} />

            {(item.links.length > 0 || backlinks.length > 0) && <details className="more">
              <summary>Connected to {item.links.length + backlinks.length} {item.links.length + backlinks.length === 1 ? "thing" : "things"}</summary>
              <div className="pills">
                {item.links.map((l, i) => byId.get(l.target_id) && <button key={i} onClick={() => setSelected(l.target_id)} title={LINK_LABELS[l.type] ?? l.type}>{byId.get(l.target_id)!.title}</button>)}
                {backlinks.map((k) => <button key={k.id} onClick={() => setSelected(k.id)}>{k.title}</button>)}
              </div>
            </details>}
          </div>
        )}
        {gap && (
          <div className="detail" key={gap.id}>
            <span className="tag" style={{ background: COLORS.answer + "22", color: COLORS.answer }}><i style={{ background: COLORS.answer }} />{gap.status === "answered" ? `${first}, in person` : `Question for ${first}`}</span>
            <h2>{gap.question}</h2>
            {gap.answer && <div className="why-card told"><label>{first}'s answer</label><p>{gap.answer}</p></div>}
            <div className="why-card"><label>Why it was asked</label><p>{gap.why_it_matters}</p></div>
            <Evidence sources={gap.sources} docById={docById} label="What raised it" />
            {gap.knowledge_ids.length > 0 && <div className="pills">
              {gap.knowledge_ids.map((id) => byId.get(id) && <button key={id} onClick={() => setSelected(id)}>{byId.get(id)!.title}</button>)}
            </div>}
          </div>
        )}
      </aside>}
    </>
  );
}

/** Who is looking at this page. A demo switch: a real deployment takes the person from their Google sign-in. */
function ViewAs({ recipients, current, onChange }: { recipients: Recipient[]; current: string; onChange: (id: string) => void }) {
  return <label className="view-as" title="Demo switch. In a real deployment this is your Google sign-in.">
    <span>Viewing as</span>
    <select value={current} onChange={(e) => onChange(e.target.value)}>
      {recipients.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  </label>;
}

/** The recipient's first-day brief: ask, what only the leaver knew, what to do first, who to work with.
 *  Everything comes from this person's share, and each card opens the record behind it. */
function HomeDashboard({ leaver, knowledge, docs, gaps, filesTotal, onSelect, onAsk }: {
  leaver: Leaver; knowledge: Knowledge[]; docs: Doc[]; gaps: Gap[]; filesTotal: number;
  onSelect: (id: string) => void; onAsk: (question: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const first = leaver.name.split(" ")[0];
  const byId = new Map(knowledge.map((k) => [k.id, k]));
  const day = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(value));
  // What the leaver said in person, the reasons no document held, the most important first
  const told = gaps.filter((g) => g.status === "answered" && g.answer)
    .sort((a, b) => Number(!!b.demo_hint) - Number(!!a.demo_hint) || b.priority - a.priority).slice(0, 4);
  const todo = knowledge.filter((k) => k.due).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 5);
  const people = knowledge.filter((k) => k.kind === "person" && k.working_notes).slice(0, 4);
  const answers = gaps.filter((g) => g.status === "answered").length;
  const ask = (q: string) => { if (q.trim()) onAsk(q.trim()); };

  return <div className="home-dashboard brief">
    <form className="brief-ask" onSubmit={(e) => { e.preventDefault(); ask(draft); }}>
      <input aria-label={`Ask about ${first}'s work`} placeholder={`Ask anything about ${first}'s work…`} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <button className="btn primary" disabled={!draft.trim()}>Ask →</button>
      <div className="brief-starters">
        {(docs.length < filesTotal ? STARTERS_PARTIAL : STARTERS).slice(0, 3).map((q) => <button type="button" key={q} onClick={() => ask(q)}>{q}</button>)}
      </div>
    </form>
    <p className="brief-facts">
      <span><b>{docs.length} of {filesTotal}</b> files shared with you</span><span><b>{knowledge.length}</b> items of knowledge</span>
      <span><b>{answers}</b> {answers === 1 ? "answer" : "answers"} from {first}</span><span>{first}'s last day <b>{day(leaver.last_day)}</b></span>
    </p>

    <div className="brief-grid">
      <section className="home-card">
        <div className="home-card-head"><div><span className="eyebrow">Written nowhere else</span><h3>What only {first} knew</h3></div></div>
        {told.length ? <div className="brief-told">{told.map((g) => <button key={g.id} onClick={() => onSelect(g.id)}>
          <b>{byId.get(g.knowledge_ids[0])?.title ?? g.question}</b><p>{g.answer}</p><small>{first}, in person →</small>
        </button>)}</div> : <div className="home-empty">{first} gave no answers about the files shared with you.</div>}
      </section>
      <section className="home-card">
        <div className="home-card-head"><div><span className="eyebrow">By date</span><h3>Do first</h3></div></div>
        {todo.length ? <div className="brief-todo">{todo.map((k) => <button key={k.id} onClick={() => onSelect(k.id)}>
          <span className="brief-date">{day(k.due!)}</span>
          <div><b>{k.title}</b><small>{k.owner ?? "Nobody named"}{k.due! > leaver.last_day ? ` · after ${first} leaves` : ""}</small></div>
        </button>)}</div> : <div className="home-empty">Nothing with a date in what was shared with you.</div>}
      </section>
    </div>

    {people.length > 0 && <section className="home-card brief-people-card">
      <div className="home-card-head"><div><span className="eyebrow">How to work with them</span><h3>People you'll work with</h3></div></div>
      <div className="brief-people">{people.map((k) => <button key={k.id} onClick={() => onSelect(k.id)}>
        <span className="succ-avatar">{k.title[0]}</span><div><b>{k.title}</b><p>{k.working_notes}</p></div>
      </button>)}</div>
    </section>}
  </div>;
}

/** One piece of evidence up front; any more fold away. */
function Evidence({ sources, docById, label = "Evidence" }: { sources: Gap["sources"]; docById: Map<string, Doc>; label?: string }) {
  if (!sources.length) return null;
  const quote = (s: Gap["sources"][number]) => { const d = docById.get(s.document_id); return (
    <div className="quote" key={s.raw_id}>“{s.quote}”{d && <a href={d.url ?? "#"} target="_blank" rel="noreferrer">{d.title} ↗</a>}</div>
  ); };
  return (
    <div className="evidence-block">
      <label>{label}</label>
      {quote(sources[0])}
      {sources.length > 1 && <details className="more"><summary>{sources.length - 1} more {sources.length === 2 ? "source" : "sources"}</summary>{sources.slice(1).map(quote)}</details>}
    </div>
  );
}

/** The item's description, cut to a few lines until the reader asks for more. */
function Lede({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 180;
  return <p className={"detail-lede" + (long && !open ? " clamp" : "")}>{text}{long && <button className="lede-more" onClick={() => setOpen(!open)}>{open ? "Less" : "Read more"}</button>}</p>;
}
