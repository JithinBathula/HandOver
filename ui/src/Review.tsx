import { useEffect, useState } from "react";
import { api } from "./api";
import { labelOf } from "./theme";
import type { Gap, Knowledge, Leaver, SharePreview, SharingPlan } from "./types";

interface Props {
  leaver: Leaver; plan: SharingPlan; knowledge: Knowledge[]; gaps: Gap[];
  onChanged: () => Promise<void>; onRelease: () => Promise<void>; onOpenSuccessor: () => void;
}

/** The leaver's last look before anyone else sees anything: what each person gets, what is held back, and the
 *  approval itself. Holding an item back, or sharing one after all, is a plain switch that works at once. */
export function Review({ leaver, plan, knowledge, gaps, onChanged, onRelease, onOpenSuccessor }: Props) {
  const [previews, setPreviews] = useState<SharePreview[]>([]);
  const [busy, setBusy] = useState<string | null>(null);  // the id being changed, or "release"
  const [error, setError] = useState<string | null>(null);
  const released = !!leaver.handover.released_at;
  const [showAll, setShowAll] = useState(false);  // the full list of what is shared, under the approve bar
  const [checking, setChecking] = useState(false);  // after the release: back on the list to change what is shared
  const answers = gaps.filter((g) => g.status === "answered" && g.answer);
  const names = previews.map((p) => p.recipient.name.split(" ")[0]).join(" and ") || "the successor";

  // One row per thing that can be held back: a knowledge record or one of the leaver's answers
  const rows = [
    ...knowledge.map((k) => ({ id: k.id, kind: labelOf(k), title: k.title, text: k.details, hidden: !!k.hidden, personal: !!k.personal })),
    ...answers.map((g) => ({ id: g.id, kind: "Your answer", title: g.question, text: g.answer!, hidden: !!g.hidden, personal: false })),
  ];
  const held = rows.filter((r) => r.hidden);
  const shared = rows.filter((r) => !r.hidden);

  useEffect(() => { api.review(leaver.id).then(setPreviews).catch(() => setPreviews([])); }, [leaver.id, knowledge, gaps]);

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id); setError(null);
    try { await action(); await onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(null); }
  };
  const setHidden = (id: string, hidden: boolean) => run(id, () => api.setHidden(leaver.id, id, hidden));

  const people = <div className="release-people">
    {previews.map((p) => {
      const files = plan.files.filter((f) => f.recipient_ids.includes(p.recipient.id)).length;
      const all = files === plan.files.length;
      return <div className="release-person" key={p.recipient.id}>
        <div className="release-who">
          <span className="succ-avatar">{p.recipient.name[0]}</span>
          <div><b>{p.recipient.name}</b><small>{p.recipient.role}</small></div>
          <em className={all ? "all" : ""}>{all ? "Everything" : "Part only"}</em>
        </div>
        <div className="release-numbers">
          <div><b>{p.documents}</b><span>{p.documents === 1 ? "file" : "files"}</span></div>
          <div><b>{p.knowledge}</b><span>items of knowledge</span></div>
          <div><b>{p.answers}</b><span>of your answers</span></div>
        </div>
        <div className="release-bar"><i style={{ width: `${plan.files.length ? (files / plan.files.length) * 100 : 0}%` }} /></div>
        <div className="release-files">{files} of {plan.files.length} files{all ? ": every file in the plan" : `, and nothing from the other ${plan.files.length - files}`}</div>
      </div>;
    })}
  </div>;

  // After the release: one screen that says it is done and leads to what each person sees
  if (released && !checking) return (
    <div className="plan released">
      <span className="released-mark">✓</span>
      <h1>Handover released.</h1>
      <p>{names} can now open {previews.length > 1 ? "their own share" : "it"}, and nothing else.</p>
      {people}
      <div className="released-actions">
        <button className="plan-link" onClick={() => setChecking(true)}>Change what is shared</button>
        <button className="btn primary" onClick={onOpenSuccessor}>See what {names} {previews.length > 1 ? "see" : "sees"} →</button>
      </div>
    </div>
  );

  return (
    <div className="plan release">
      <p className="q-lede">{released
        ? `Released. ${names} can open exactly what is below, and nothing else.`
        : "Your answers passed Gemini's final check. This is exactly what each person will be able to open."}</p>
      {people}

      <div className="plan-card">
        <div className="release-head">Held back from everyone <span className="count">{held.length}</span></div>
        {held.length === 0 && <p className="release-empty">Nothing is held back.</p>}
        {held.map((r) => <Row key={r.id} row={r} tag={r.personal ? "Personal · flagged by Gemini" : `Held back by you · ${r.kind}`} action="Share" busy={busy !== null} onClick={() => setHidden(r.id, false)} />)}
      </div>

      <div className="plan-card plan-foot">
        <span>{error ? <span className="form-error">{error}</span> : released ? "Already released. A change here applies at once." : "Nothing is shared until you approve."}</span>
        <button className="plan-link" onClick={() => setShowAll(!showAll)}>{showAll ? "Hide" : "See"} all {shared.length} items</button>
        {released
          ? <button className="btn primary" onClick={() => setChecking(false)}>Done →</button>
          : <button className="btn primary" disabled={busy !== null} onClick={() => run("release", onRelease)}>{busy === "release" ? "Releasing…" : "Approve and release"} →</button>}
      </div>

      {showAll && <div className="plan-card">
        <div className="release-head">{released ? "Shared" : "Will be shared"} <span className="count">{shared.length}</span></div>
        {shared.map((r) => <Row key={r.id} row={r} tag={r.kind} action="Hold back" busy={busy !== null} onClick={() => setHidden(r.id, true)} />)}
      </div>}
    </div>
  );
}

interface RowData { id: string; kind: string; title: string; text: string; hidden: boolean; personal: boolean }

/** One thing that can be held back or shared. A click on the title shows the full text. */
function Row({ row, tag, action, busy, onClick }: { row: RowData; tag: string; action: string; busy: boolean; onClick: () => void }) {
  return (
    <div className={"release-row" + (row.hidden ? " held" : "")}>
      <details><summary>{row.title}</summary><p>{row.text}</p></details>
      <small>{tag}</small>
      <button className="btn" disabled={busy} onClick={onClick}>{action}</button>
    </div>
  );
}
