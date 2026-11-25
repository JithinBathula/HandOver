import { useEffect, useState } from "react";
import { api } from "./api";
import { PLAN_EXAMPLE } from "./story";
import type { Leaver, SharingPlan } from "./types";

/** The first thing the leaver does: say who gets what, check the table Gemini drafted, and accept it.
 *  Nothing in their Drive is opened before they accept, and only the files in the table are opened after. */
export function Plan({ leaver, plan, onChanged }: { leaver: Leaver; plan: SharingPlan; onChanged: () => Promise<void> }) {
  const [text, setText] = useState(plan.instruction);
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
        <div className="q">Who is this handover for, and what should each person get?</div>
        <div className="q-why">Say it in your own words. Gemini turns it into a table using only the names of your files. You check the table before any file is opened.</div>
        <div className="composer">
          <textarea aria-label="Who gets what" placeholder="For example: Ben takes over the Summit. Karl only needs the budget." value={text} disabled={busy !== null} onChange={(e) => setText(e.target.value)} />
          <div className="composer-bar">
            <span className="memory-tag">Demo help</span>
            <button className="btn" onClick={() => setText(PLAN_EXAMPLE)}>Use {first}'s words</button>
            {busy === "drafting" && <span className="checking"><span className="spinner" /> Gemini is drafting the table…</span>}
            <button className="btn primary" disabled={!text.trim() || busy !== null} onClick={() => run("drafting", () => api.draftPlan(leaver.id, text))}>{drafted ? "Draft again" : "Draft the plan"}</button>
          </div>
        </div>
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
