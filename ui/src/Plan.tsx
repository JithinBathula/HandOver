import { useEffect, useState } from "react";
import { api } from "./api";
import { PLAN_EXAMPLE } from "./story";
import type { Leaver, PlannedFile, SharingPlan } from "./types";

interface Props {
  leaver: Leaver; plan: SharingPlan;
  stage: "words" | "check" | "reading";  // which of the three screens to show; LeaverView works it out
  ticked: number;  // how many files the reading screen shows as read so far
  readOnly?: boolean;
  nextLabel: string;
  onNext: () => void;
  onEdit: (editing: boolean) => void;  // go back from the list to the words, or forward again
  onChanged: () => Promise<void>;
}

const EVERYTHING = "Extract everything.";  // the instruction the server saves when the leaver shares everything

/** The first thing the leaver does, one screen at a time: say who the handover is for, check the list of files,
 *  then watch them being read. Nothing in their Drive is opened before they accept the list. */
export function Plan({ leaver, plan, stage, ticked, readOnly = false, nextLabel, onNext, onEdit, onChanged }: Props) {
  const everything = plan.instruction === EVERYTHING;
  const [text, setText] = useState(everything ? "" : plan.instruction);
  // The table as the leaver sees it: file id -> the people who get it. Starts as the draft; a click changes it.
  const [shares, setShares] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState<"drafting" | "everything" | "accepting" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const first = leaver.name.split(" ")[0];

  useEffect(() => {
    setShares(Object.fromEntries(plan.files.map((f) => [f.document_id, f.recipient_ids])));
  }, [plan]);

  const run = async (what: "drafting" | "everything" | "accepting", action: () => Promise<unknown>) => {
    setBusy(what); setError(null);
    try { await action(); await onChanged(); onEdit(false); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  const draft = (words: string) => run("drafting", () => api.draftPlan(leaver.id, words));
  const draftEverything = () => run("everything", () => api.draftEverything(leaver.id));
  const toggle = (fileId: string, recipientId: string) => setShares((all) => {
    const now = all[fileId] ?? [];
    return { ...all, [fileId]: now.includes(recipientId) ? now.filter((r) => r !== recipientId) : [...now, recipientId] };
  });

  if (stage === "reading") return <Reading leaver={leaver} files={plan.files} ticked={ticked} nextLabel={nextLabel} onNext={onNext} />;

  if (stage === "words") return (
    <div className="plan words">
      <h1>Who is this handover for?</h1>
      <div className="composer plan-words">
        <textarea autoFocus aria-label="Who gets what" placeholder="Say it in your own words. For example: Ben takes over the Summit, so he gets everything in the Summit 2027 folder. Karl only needs the budget." value={text} disabled={busy !== null} onChange={(e) => setText(e.target.value)} />
        <div className="composer-bar">
          <span className="memory-tag">Demo help</span>
          <button className="btn" disabled={busy !== null} onClick={() => setText(PLAN_EXAMPLE)}>Use {first}'s words</button>
          {busy === "drafting" && <span className="checking"><span className="spinner" /> Gemini is drafting the list…</span>}
          <button className="btn primary" disabled={!text.trim() || busy !== null} onClick={() => draft(text)}>Draft the list</button>
        </div>
      </div>
      <div className="plan-below">
        <span>{error ? <span className="form-error">{error}</span> : "Nothing is opened until you accept the list."}</span>
        <button className="plan-link" disabled={busy !== null} onClick={draftEverything}>{busy === "everything" ? "Listing your files…" : "or extract everything, for everyone"}</button>
      </div>
    </div>
  );

  // Check the list: files grouped by folder down the side, people across the top
  const given = (f: PlannedFile) => shares[f.document_id] ?? [];
  const toRead = plan.files.filter((f) => given(f).length > 0).length;
  const groups = new Map<string, PlannedFile[]>();
  for (const f of plan.files) {
    const folder = f.path.includes("/") ? f.path.slice(0, f.path.lastIndexOf("/")).split("/").join(" / ") : f.kind === "calendar" ? "Calendar" : "Other files";
    groups.set(folder, [...(groups.get(folder) ?? []), f]);
  }
  return (
    <div className="plan">
      <div className="plan-said">
        <p title={plan.instruction}>{everything ? "Everything, for everyone." : `"${plan.instruction}"`}</p>
        {!readOnly && <>
          <button className="btn" disabled={busy !== null} onClick={() => onEdit(true)}>Edit</button>
          <button className="btn" disabled={busy !== null} onClick={() => (everything ? draftEverything() : draft(plan.instruction))}>{busy === "drafting" || busy === "everything" ? "Drafting…" : "Draft again"}</button>
        </>}
      </div>
      {plan.question && <div className="review-note"><b>Gemini asks</b><span>{plan.question} Tick the box if so, or edit your words and draft again.</span></div>}
      <div className="plan-card">
        <table className="plan-table">
          <thead><tr><th>File</th>{plan.recipients.map((r) => {
            const count = plan.files.filter((f) => given(f).includes(r.id)).length;
            return <th key={r.id}>{r.name}<small>{count} {count === 1 ? "file" : "files"}</small></th>;
          })}</tr></thead>
          <tbody>
            {[...groups].map(([folder, files]) => [
              <tr className="plan-folder" key={folder}><td colSpan={plan.recipients.length + 1}>{folder}</td></tr>,
              ...files.map((f) => <tr key={f.document_id} className={given(f).length ? "" : "unread"}>
                <td>{f.title}{given(f).length === 0 && <small>Will not be opened</small>}</td>
                {plan.recipients.map((r) => <td key={r.id}><input type="checkbox" aria-label={`${r.name} gets ${f.title}`} checked={given(f).includes(r.id)} disabled={readOnly} onChange={() => toggle(f.document_id, r.id)} /></td>)}
              </tr>),
            ])}
          </tbody>
        </table>
        <div className="plan-foot">
          <span>{error ? <span className="form-error">{error}</span> : readOnly ? `${toRead} of ${plan.files.length} accepted files were opened. Nothing else.` : `${toRead} of ${plan.files.length} files will be opened. Nothing else.`}</span>
          {readOnly
            ? <button className="btn primary" onClick={onNext}>{nextLabel}</button>
            : <button className="btn primary" disabled={toRead === 0 || busy !== null} onClick={() => run("accepting", () => api.acceptPlan(leaver.id, shares))}>{busy === "accepting" ? "Starting…" : `Accept and read ${toRead} ${toRead === 1 ? "file" : "files"}`} →</button>}
        </div>
      </div>
    </div>
  );
}

// What Handover is doing at each step of the sync, in the leaver's words
const STEP_TEXT: Record<string, string> = {
  "reading the approved files": "Opening the files you accepted",
  "extracting": "Finding decisions, rules and open work",
  "consolidating": "Linking what belongs together",
  "preparing each person's share": "Preparing each person's share",
};

/** The files in the plan, ticked off one at a time. The files the server has read come first, and only `ticked`
 *  of them show as read yet. */
function Reading({ leaver, files, ticked, nextLabel, onNext }: { leaver: Leaver; files: PlannedFile[]; ticked: number; nextLabel: string; onNext: () => void }) {
  const { read, step, error } = leaver.sync;
  const running = leaver.sync.state === "running";
  const order = [...files].sort((a, b) => Number(running && !read.includes(a.document_id)) - Number(running && !read.includes(b.document_id)));
  const done = Math.min(ticked, files.length);
  const text = error ? "Stopped" : done < files.length ? (read.length ? STEP_TEXT["extracting"] : STEP_TEXT["reading the approved files"]) : running ? STEP_TEXT[step ?? ""] ?? "Starting" : "All read";
  return (
    <div className="plan">
      <div className="plan-card reading">
        <div className="reading-head"><b>{done} of {files.length} read</b><span>{text}</span></div>
        <div className="reading-bar"><i style={{ width: `${files.length ? (done / files.length) * 100 : 0}%` }} /></div>
        <div className="reading-files">
          {order.map((f, i) => {
            const state = i < done ? "done" : i === done && !error ? "now" : "waiting";
            return <div key={f.document_id} className={state}><i>{state === "done" ? "✓" : ""}</i>{f.title}</div>;
          })}
        </div>
        {leaver.sync.state === "done" && !error && <div className="reading-next">
          <button className="btn primary" onClick={onNext}>{nextLabel}</button>
        </div>}
      </div>
      <p className="plan-next">{error ? <span className="form-error">{error}</span> : "Next: a few questions only you can answer."}</p>
    </div>
  );
}
