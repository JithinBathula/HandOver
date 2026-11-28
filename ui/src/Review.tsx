import { useEffect, useState } from "react";
import { api } from "./api";
import { labelOf } from "./theme";
import type { Gap, Knowledge, Leaver, SharePreview } from "./types";

interface Props {
  leaver: Leaver; knowledge: Knowledge[]; gaps: Gap[];
  onChanged: () => Promise<void>; onRelease: () => Promise<void>; onOpenSuccessor: () => void;
}

/** The leaver's last look before anyone else sees anything: what each person gets, what is held back, and the
 *  approval itself. Holding an item back, or sharing one after all, is a plain switch that works at once. */
export function Review({ leaver, knowledge, gaps, onChanged, onRelease, onOpenSuccessor }: Props) {
  const [previews, setPreviews] = useState<SharePreview[]>([]);
  const [busy, setBusy] = useState<string | null>(null);  // the id being changed, or "release"
  const [error, setError] = useState<string | null>(null);
  const released = !!leaver.handover.released_at;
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

  return (
    <div className="review">
      <div className={"submit-panel" + (released ? " complete" : "")}>
        {released && <span className="complete-mark">✓</span>}
        <div>
          <span className="eyebrow">{released ? "Released" : "Your approval"}</span>
          <h2>{released ? "Handover released" : "Nothing has been shared yet."}</h2>
          <p>{released
            ? `${names} can now see what you shared with them, and nothing else. You can still hold an item back below.`
            : `Your answers passed the final review. Check what each person gets and what is held back. ${names} see nothing until you approve.`}</p>
          {error && <span className="form-error">{error}</span>}
        </div>
        {released
          ? <button className="btn primary submit-btn" onClick={onOpenSuccessor}>See what {previews.length > 1 ? "each person" : names} gets<i>→</i></button>
          : <button className="btn primary submit-btn" disabled={busy !== null} onClick={() => run("release", onRelease)}>{busy === "release" ? "Releasing…" : `Approve and release to ${names}`}<i>→</i></button>}
      </div>

      <div className="review-people">
        {previews.map((p) => <div className="review-person" key={p.recipient.id}>
          <b>{p.recipient.name}</b><small>{p.recipient.role}</small>
          <span>{p.documents} {p.documents === 1 ? "file" : "files"} · {p.knowledge} items · {p.answers} of your answers</span>
        </div>)}
      </div>

      <div className="section">Held back from everyone <span className="count">{held.length}</span></div>
      {held.length === 0 && <p className="review-empty">Nothing is held back.</p>}
      {held.map((r) => <div className="review-row held" key={r.id}>
        <div><small>{r.personal ? "Personal · flagged by Gemini" : `Held back by you · ${r.kind}`}</small><b>{r.title}</b><p>{r.text}</p></div>
        <button className="btn" disabled={busy !== null} onClick={() => setHidden(r.id, false)}>Share after all</button>
      </div>)}

      <details className="review-all">
        <summary>Everything that will be shared <span className="count">{shared.length}</span></summary>
        {shared.map((r) => <div className="review-row" key={r.id}>
          <div><small>{r.kind}</small><b>{r.title}</b><p>{r.text}</p></div>
          <button className="btn" disabled={busy !== null} onClick={() => setHidden(r.id, true)}>Hold back</button>
        </div>)}
      </details>
    </div>
  );
}
