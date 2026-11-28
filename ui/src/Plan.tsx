import { useEffect, useState } from "react";
import { api } from "./api";
import { PLAN_EXAMPLE, SUCCESSOR_NAME } from "./story";
import type { Leaver, SharingPlan } from "./types";

/** The first thing the leaver does: say who the handover is for, check the table of files, and accept it.
 *  Nothing in their Drive is opened before they accept, and only the files in the table are opened after. */
export function Plan({ leaver, plan, onChanged }: { leaver: Leaver; plan: SharingPlan; onChanged: () => Promise<void> }) {
  // Two ways to start: extract everything for one person, or the leaver says who gets what in their own words
  const everythingPlan = plan.recipients.length === 1 && plan.instruction === `${plan.recipients[0].name} takes over everything.`;
  const [way, setWay] = useState<"everything" | "own-words" | null>(plan.instruction ? (everythingPlan ? "everything" : "own-words") : null);
  const [name, setName] = useState(everythingPlan ? plan.recipients[0].name : "");
  const [text, setText] = useState(everythingPlan ? "" : plan.instruction);
  // The table as the leaver sees it: file id -> the people who get it. Starts as Gemini's draft; a click changes it.
  const [shares, setShares] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<"drafting" | "accepting" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const first = leaver.name.split(" ")[0];
  const drafted = plan.instruction !== "" && plan.files.length > 0;
  const reading = leaver.sync.state === "running";

  useEffect(() => {
    setShares(Object.fromEntries(plan.files.map((f) => [f.document_id, f.recipient_ids])));
  }, [plan]);

  const run = async (what: "drafting" | "accepting", action: () => Promise<unknown>) => {
    setBusy(what); setError(null);
    try { await action(); await onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  const toggle = (fileId: string, recipientId: string) => setShares((all) => {
    const now = all[fileId] ?? [];
    return { ...all, [fileId]: now.includes(recipientId) ? now.filter((r) => r !== recipientId) : [...now, recipientId] };
  });

  if (reading || plan.accepted_at) return (
    <div className="submit-panel reviewing">
      <span className="spinner" />
      <div><h2>Reading the files you approved</h2><p>{leaver.sync.error ?? `Step: ${leaver.sync.step ?? "starting"}. Only the files in your plan are opened.`}</p></div>
    </div>
  );

  const toRead = plan.files.filter((f) => (shares[f.document_id] ?? []).length > 0).length;
  return (
    <div className="plan">
      <div className="qcard">
        <div className="q-label">Step 1 · Before anything is read</div>
        <div className="q">What should Handover read, and who is it for?</div>
        <div className="plan-ways" role="radiogroup" aria-label="How to hand over">
          <button role="radio" aria-checked={way === "everything"} className={way === "everything" ? "on" : ""} disabled={busy !== null} onClick={() => setWay("everything")}>
            <b>Extract everything</b><small>Handover reads all your files and your calendar. You only name who it is for.</small>
          </button>
          <button role="radio" aria-checked={way === "own-words"} className={way === "own-words" ? "on" : ""} disabled={busy !== null} onClick={() => setWay("own-words")}>
            <b>Choose who gets what</b><small>Say it in your own words. Gemini drafts the table, and only those files are read.</small>
          </button>
        </div>
        {way === "everything" && <div className="composer">
          <input aria-label="Who it is for" placeholder="Who is it for? For example: Ben Ong" value={name} disabled={busy !== null} onChange={(e) => setName(e.target.value)} />
          <div className="composer-bar">
            <span className="memory-tag">Demo help</span>
            <button className="btn" onClick={() => setName(SUCCESSOR_NAME)}>Use {SUCCESSOR_NAME.split(" ")[0]}</button>
            <button className="btn primary" disabled={!name.trim() || busy !== null} onClick={() => run("drafting", () => api.draftEverything(leaver.id, name))}>{busy === "drafting" ? "Listing the files…" : "Show the files"}</button>
          </div>
        </div>}
        {way === "own-words" && <div className="composer">
          <textarea aria-label="Who gets what" placeholder="For example: Ben takes over the Summit. Karl only needs the budget." value={text} disabled={busy !== null} onChange={(e) => setText(e.target.value)} />
          <div className="composer-bar">
            <span className="memory-tag">Demo help</span>
            <button className="btn" onClick={() => setText(PLAN_EXAMPLE)}>Use {first}'s words</button>
            {busy === "drafting" && <span className="checking"><span className="spinner" /> Gemini is drafting the table…</span>}
            <button className="btn primary" disabled={!text.trim() || busy !== null} onClick={() => run("drafting", () => api.draftPlan(leaver.id, text))}>{drafted && !everythingPlan ? "Draft again" : "Draft the plan"}</button>
          </div>
        </div>}
        <div className="q-why">Either way, you see the list of files first. Nothing is opened until you accept it.</div>
        {error && <span className="form-error">{error}</span>}
      </div>

      {drafted && <div className="qcard">
        <div className="q-label">Step 2 · Check the plan</div>
        <div className="q">{toRead} of {plan.files.length} files will be opened. Nothing else.</div>
        {plan.question && <div className="review-note"><b>Gemini asks</b><span>{plan.question} Tick the box if so, or change your words and draft again.</span></div>}
        <table className="plan-table">
          <thead><tr><th>File</th>{plan.recipients.map((r) => <th key={r.id}>{r.name}<small>{r.role}</small></th>)}</tr></thead>
          <tbody>
            {plan.files.map((f) => {
              const given = shares[f.document_id] ?? [];
              return <tr key={f.document_id} className={given.length ? "" : "unread"}>
                <td><b>{f.title}</b><small>{given.length ? (f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")) : f.kind) : "Will not be opened"}</small></td>
                {plan.recipients.map((r) => <td key={r.id}><input type="checkbox" aria-label={`${r.name} gets ${f.title}`} checked={given.includes(r.id)} onChange={() => toggle(f.document_id, r.id)} /></td>)}
              </tr>;
            })}
          </tbody>
        </table>
        <div className="actions">
          <button className="btn primary" disabled={toRead === 0 || busy !== null} onClick={() => run("accepting", () => api.acceptPlan(leaver.id, shares))}>{busy === "accepting" ? "Starting…" : `Accept and read ${toRead} ${toRead === 1 ? "file" : "files"}`} →</button>
        </div>
      </div>}
    </div>
  );
}
