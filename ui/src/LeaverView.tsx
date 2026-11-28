import { useEffect, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Doc, Gap, Knowledge, Leaver, SharingPlan } from "./types";
import { Plan } from "./Plan";
import { Review } from "./Review";
import { Shell } from "./Shell";
import { VideoInterview } from "./VideoInterview";

interface Props {
  leaver: Leaver; gaps: Gap[]; knowledge: Knowledge[]; docs: Doc[];
  plan: SharingPlan;
  onAnswered: (g: Gap) => void; onSubmit: () => Promise<void>; onRelease: () => Promise<void>;
  onBack: () => void; onRestart: () => Promise<void>; onRefresh: () => Promise<void>;
  onOpenSuccessor: () => void;
}

export function LeaverView({ leaver, gaps, knowledge, docs, plan, onAnswered, onSubmit, onRelease, onBack, onRestart, onRefresh, onOpenSuccessor }: Props) {
  type Mode = "written" | "interview";
  const initialPage = new URLSearchParams(location.search).get("mode");
  const [mode, setModeState] = useState<Mode>(initialPage === "interview" ? "interview" : "written");
  const setMode = (next: Mode) => {
    setModeState(next);
    const url = new URL(location.href);
    url.searchParams.set("mode", next);
    history.replaceState(null, "", url);
  };
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [restartOpen, setRestartOpen] = useState(false);
  const [restartText, setRestartText] = useState("");
  const [restarting, setRestarting] = useState(false);
  const [restartError, setRestartError] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState(false);  // the leaver went back from the list to change their words
  const [questionsStarted, setQuestionsStarted] = useState(initialPage === "written" || initialPage === "interview" || initialPage === "plan");
  const [viewingPlan, setViewingPlan] = useState(initialPage === "plan");
  // While files are read, the page ticks them off one at a time, even when the server finishes several at once
  // (files that did not change need no re-reading). It never shows more than the server has really read.
  const syncing = leaver.sync.state === "running";
  const readSoFar = plan.files.filter((f) => syncing ? leaver.sync.read.includes(f.document_id) : true).length;
  const [watching, setWatching] = useState(false);
  const [ticked, setTicked] = useState(0);
  useEffect(() => { if (syncing) { setWatching(true); setTicked(0); } }, [syncing]);
  useEffect(() => {
    if (!watching) return;
    if (leaver.sync.state === "error") { setWatching(false); return; }
    if (ticked > readSoFar) { setTicked(readSoFar); return; }  // never ahead of the server
    const t = ticked < readSoFar ? setTimeout(() => setTicked(ticked + 1), 450)
      : syncing ? undefined : setTimeout(() => setWatching(false), 900);  // a short look at the full list, then on
    return () => clearTimeout(t);
  }, [watching, ticked, readSoFar, syncing, leaver.sync.state]);
  const [filling, setFilling] = useState(false);
  const [fillError, setFillError] = useState<string | null>(null);
  // One question at a time. In demo mode the questions answered for the visitor come first, then the ones they
  // fill in, then any follow-ups from the final check. The order doesn't change as answers come in.
  const group = (g: Gap) => (g.id.startsWith("g-review-") ? 2 : g.demo_answer && !g.demo_hint ? 0 : 1);
  const steps = gaps.filter((g) => g.status !== "dropped").sort((a, b) => group(a) - group(b) || b.priority - a.priority);
  const open = steps.filter((g) => g.status === "open");
  const [step, setStep] = useState<number | null>(null);  // null: the first unanswered question, else the submit step
  const firstOpen = steps.findIndex((g) => g.status === "open");
  const fillable = open.filter((g) => g.demo_answer);
  // The next open question after i, wrapping around; null (the submit step) when none is left
  const nextOpen = (i: number) => {
    const after = [...steps.slice(i + 1), ...steps.slice(0, i)].find((g) => g.status === "open");
    return after ? steps.indexOf(after) : steps.length;
  };
  const ended = ["reviewing", "complete"].includes(leaver.handover.status);  // submitted: the page after the questions
  const current = Math.min(step ?? (firstOpen !== -1 ? firstOpen : ended ? steps.length : Math.max(steps.length - 1, 0)), steps.length);
  const first = leaver.name.split(" ")[0];
  const docById = new Map(docs.map((d) => [d.id, d]));

  const submit = async () => {
    setSubmitting(true); setSubmitError(null);
    try { await onSubmit(); setStep(null); }
    catch (e) { setSubmitError(e instanceof Error ? e.message : String(e)); }
    finally { setSubmitting(false); }
  };
  const restart = async () => {
    if (restartText.trim().toLowerCase() !== "restart") return;
    setRestarting(true); setRestartError(null);
    try {
      await onRestart();
      setMode("written"); setStep(null);
      setRestartOpen(false); setRestartText("");
    } catch (e) { setRestartError(e instanceof Error ? e.message : String(e)); }
    finally { setRestarting(false); }
  };
  const fillAll = async () => {
    setFilling(true);
    setFillError(null);
    try {
      for (const gap of fillable) {
        const saved = await api.answer(leaver.id, gap.id, gap.demo_answer!);
        onAnswered(saved);
      }
      setStep(steps.length - 1);
    } catch (e) {
      setFillError(e instanceof Error ? e.message : String(e));
    } finally {
      setFilling(false);
    }
  };

  // Until the leaver has accepted a sharing plan and the approved files are read, there is nothing else to do.
  // Three screens, one thing on each: say who it is for, check the list, watch the files being read.
  if (!plan.accepted_at || syncing || watching || leaver.sync.state === "error" || !questionsStarted || viewingPlan) {
    const total = plan.files.length;
    const files = `${total} ${total === 1 ? "file" : "files"}`;
    const read = Math.min(ticked, readSoFar);
    const stage = plan.accepted_at ? (syncing || watching || leaver.sync.state === "error" || !questionsStarted ? "reading" : "check") : plan.instruction && total > 0 && !editingPlan ? "check" : "words";
    const readingDone = leaver.sync.state === "done" && !leaver.sync.error;
    return (
      <Shell
        person={{ initial: first[0], name: leaver.name, role: "Handing over" }}
        items={[
          { id: "plan", label: "Who gets what", icon: "⌁" },
          { id: "written", label: "Written questions", icon: "✎", disabled: !readingDone },
          { id: "interview", label: "Talk with Ari", icon: "◉", pill: "New", disabled: !readingDone },
          { id: "release", label: "Release", disabled: !readingDone || leaver.handover.status !== "complete" },
        ]} active="plan" onSelect={(id) => {
          if (!readingDone) return;
          if (id === "plan") return;
          setViewingPlan(false);
          setQuestionsStarted(true);
          if (id === "interview") setMode("interview");
          else {
            setMode("written");
            setStep(id === "release" ? steps.length : firstOpen === -1 ? steps.length : firstOpen);
          }
        }} onBack={onBack}
        foot={stage === "reading"
          ? <><span className="status-dot" /> {readingDone ? "Files read" : `Reading ${read} of ${files}`}<br /><small>{readingDone ? "Ready for your questions" : "Only the files you accepted"}</small></>
          : <><span className="status-dot" /> Nothing read yet<br /><small>You decide what is opened</small></>}
        breadcrumb={`${first}'s workspace / Who gets what`}
        title={stage === "reading" ? (leaver.sync.error ? "Reading stopped." : readingDone ? "Your files are ready." : `Reading your ${files}.`) : stage === "check" ? "Check the list." : null}
      >
        <div className={"leaver-page" + (stage === "words" ? " centered" : "")}><Plan leaver={leaver} plan={plan} stage={stage} ticked={read} readOnly={!!plan.accepted_at} nextLabel={stage === "reading" ? "Next: answer questions →" : "Back to written questions →"} onNext={() => { setViewingPlan(false); setMode("written"); setQuestionsStarted(true); }} onEdit={setEditingPlan} onChanged={onRefresh} /></div>
      </Shell>
    );
  }

  // The final check may add follow-up questions. While any is open, the page is about those only.
  const status = leaver.handover.status;
  const followUps = steps.filter((g) => g.id.startsWith("g-review-") && leaver.handover.remaining_gap_ids.includes(g.id));
  const following = status === "needs_answers" && followUps.length > 0;  // stays so once they are answered, until submitted
  const shown = following ? followUps : steps;  // the circles above the question
  const answeredBefore = steps.filter((g) => g.status === "answered" && !followUps.includes(g)).length;
  const atRelease = mode === "written" && status === "complete" && open.length === 0 && current === steps.length;
  const names = plan.recipients.map((r) => r.name.split(" ")[0]).join(" and ") || "your successor";
  const count = (n: number, word: string) => `${["No", "One", "Two", "Three", "Four", "Five"][n] ?? n} ${word}${n === 1 ? "" : "s"}`;

  const title = mode === "interview" ? "Offboarding interview"
    : following ? (open.length ? `Final check: ${open.length} follow-${open.length === 1 ? "up" : "ups"}.` : "Final check: follow-ups answered.")
    : open.length ? `${open.length} ${open.length === 1 ? "question" : "questions"} only you can answer.`
    : status === "reviewing" ? "Checking your answers."
    : status === "complete" ? (leaver.handover.released_at ? null : "Check and release.")  // released: its own heading, in the middle
    : `Thanks, ${first}. That's everything.`;
  const goTo = (id: string) => {
    if (id === "plan") {
      setViewingPlan(true);
      const url = new URL(location.href);
      url.searchParams.set("mode", "plan");
      history.replaceState(null, "", url);
      return;
    }
    setViewingPlan(false);
    setQuestionsStarted(true);
    if (id === "interview") { setMode("interview"); return; }
    setMode("written");
    setStep(id === "release" ? steps.length : firstOpen === -1 ? 0 : firstOpen);
  };
  const label = (g: Gap, i: number) => following && followUps.includes(g)
    ? `Follow-up ${followUps.indexOf(g) + 1} of ${followUps.length}` : `Question ${i + 1} of ${steps.length}`;
  // Only show submission once every question in the current check has been resolved.
  const missing = shown.filter((g) => g.status === "open").map((g) => shown.indexOf(g) + 1);
  const missingText = missing.length === 0 ? null
    : `${following ? "Follow-up" : "Question"}${missing.length === 1 ? "" : "s"} ${missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`} still ${missing.length === 1 ? "needs" : "need"} an answer`;
  const demoHelp = fillable.length > 0 && <button className="btn fill-all-btn" disabled={filling} onClick={fillAll}>{filling ? "Saving answers…" : fillable.length === 1 ? "Fill in the last answer" : "Fill in all answers"}</button>;
  const canSubmit = shown.length > 0 && missingText === null && !ended;

  return (
    <Shell
      person={{ initial: first[0], name: leaver.name, role: "Handing over" }}
      items={[
        { id: "plan", label: "Who gets what", icon: "⌁", done: true },
        { id: "written", label: "Written questions", icon: "✎", count: open.length, done: status === "complete" && mode === "written" },
        { id: "interview", label: "Talk with Ari", icon: "◉", pill: "New" },
        { id: "release", label: "Release", disabled: status !== "complete" },
      ]}
      active={atRelease ? "release" : mode === "interview" ? "interview" : "written"} onSelect={goTo} onBack={onBack}
      className={mode === "written" ? "written-workspace" : undefined}
      foot={<><span className="status-dot" /> Synced from Drive<br /><small>{leaver.documents} documents read</small></>}
      breadcrumb={`${first}'s workspace / ${atRelease ? "Release" : mode === "interview" ? "Talk with Ari" : "Written questions"}`}
      title={title}
      sub={mode === "interview" ? "Talk it through with Ari" : undefined}
      actions={<>
        <button className="restart-link" onClick={() => setRestartOpen((open) => !open)}>Restart handover</button>
      </>}
    >
    <div className={`leaver-page ${mode === "interview" ? "video-mode" : ""} ${atRelease && leaver.handover.released_at ? "centered" : ""}`}>
      {restartOpen && <div className="restart-panel">
        <div><b>Start this handover again?</b><span>This deletes the submitted handover, clears every saved answer, and removes generated follow-up questions.</span></div>
        <label>Type <strong>restart</strong> to confirm<input autoFocus value={restartText} onChange={(event) => setRestartText(event.target.value)} placeholder="restart" /></label>
        {restartError && <span className="form-error">{restartError}</span>}
        <div className="restart-actions"><button className="btn" onClick={() => { setRestartOpen(false); setRestartText(""); }}>Cancel</button><button className="btn danger" disabled={restartText.trim().toLowerCase() !== "restart" || restarting} onClick={restart}>{restarting ? "Restarting…" : "Restart"}</button></div>
      </div>}
      {mode === "interview" ? <VideoInterview leaver={leaver} gaps={gaps} knowledge={knowledge} docs={docs} onRefresh={onRefresh} onSubmit={onSubmit} onOpenSuccessor={onOpenSuccessor} onReview={() => { setMode("written"); setStep(steps.length); }} /> : <>
      {following && <p className="q-lede">Gemini read your {answeredBefore} answers together. {count(followUps.length, "thing")} would still leave {names} guessing.</p>}
      {!atRelease && status !== "reviewing" && <div className="stepper" role="tablist" aria-label="Questions">
        {following && <><button className="answered-pill" onClick={() => setStep(steps.length)}>✓ {answeredBefore} answered</button><span className="stepper-label">Follow-ups</span></>}
        {shown.map((g, n) => { const i = steps.indexOf(g); return <button key={g.id} role="tab" aria-selected={i === current} aria-label={label(g, i)} className={`${g.status === "answered" ? "done" : ""} ${i === current ? "on" : ""}`} onClick={() => setStep(i)}>{g.status === "answered" ? "✓" : n + 1}</button>; })}
        {canSubmit && <span className="submit-wrap">
          <button className="btn primary submit-handover" disabled={submitting} onClick={submit}>{submitting ? "Submitting…" : "Submit handover"} →</button>
        </span>}
      </div>}
      {(fillError || submitError || (!ended && leaver.handover.error)) && <span className="form-error">{fillError || submitError || leaver.handover.error}</span>}
      {current < steps.length
        ? <QuestionStep key={steps[current].id} gap={steps[current]} label={label(steps[current], current)} startOpen={following} openLeft={open.some((g) => g.id !== steps[current].id)} leaverId={leaver.id} docById={docById} demoHelp={demoHelp}
            onAnswered={(g) => { setStep(current); onAnswered(g); }} onNext={() => setStep(nextOpen(current))}
            onSkip={async () => {
              const next = [...steps.slice(current + 1), ...steps.slice(0, current)].find((g) => g.status === "open");
              const nextIndex = next ? steps.indexOf(next) : null;
              await api.updateGap(leaver.id, steps[current].id, "dropped");
              await onRefresh();
              setStep(nextIndex === null ? steps.length - 1 : nextIndex > current ? nextIndex - 1 : nextIndex);
            }} />
        : status === "reviewing" ? <Checking names={names} />
        : status === "complete" && open.length === 0 ? <Review leaver={leaver} plan={plan} knowledge={knowledge} gaps={gaps} onChanged={onRefresh} onRelease={onRelease} onOpenSuccessor={onOpenSuccessor} />
        : <>
          {steps.some((g) => g.status === "answered") && <>
            <div className="section">Your answers</div>
            {steps.filter((g) => g.status === "answered").map((g) => <div className="saved-answer" key={g.id}><b>{g.question}</b><p>{g.answer}</p></div>)}
          </>}
          <div className="section">What Handover read</div>
          <div className="docs">
            {docs.map((d) => <a className="doc" key={d.id} href={d.url ?? "#"} target="_blank" rel="noreferrer"><b>{d.title}</b><small>{d.path.includes("/") ? d.path.slice(0, d.path.lastIndexOf("/")) : d.kind} · {d.modified_at?.slice(0, 10)}</small></a>)}
          </div>
        </>}
      </>}
    </div>
    </Shell>
  );
}

/** While the final check runs. It is one Gemini call, so there is no count to show: the bar only says it is working,
 *  and the list says what is being checked. */
function Checking({ names }: { names: string }) {
  return (
    <div className="plan">
      <div className="plan-card reading">
        <div className="reading-head"><b>Final check</b><span>Gemini is reading all your answers together</span></div>
        <div className="reading-bar working"><i /></div>
        <div className="checking-list">
          <div><i />Is every answer clear enough to act on?</div>
          <div><i />Does any answer contradict your files?</div>
          <div><i />Does an answer mention something new without explaining it?</div>
        </div>
      </div>
      <p className="plan-next">Next: any follow-up questions, then you approve what {names} {names.includes(" and ") ? "get" : "gets"}.</p>
    </div>
  );
}

const NTH = ["first", "second", "third", "fourth", "fifth"];

/** One question: why it matters and where it came from, then the answer. Gemini checks the answer before it is
 *  saved; if it is not enough to act on, its reply and a sharper question appear above the box. */
function QuestionStep({ gap, label, startOpen, openLeft, leaverId, docById, demoHelp, onAnswered, onNext, onSkip }: {
   gap: Gap; label: string; startOpen: boolean; openLeft: boolean; leaverId: string; docById: Map<string, Doc>;
   demoHelp: ReactNode; onAnswered: (g: Gap) => void; onNext: () => void; onSkip: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  // Each try that Gemini sent back: the question answered, the answer, its reply and the follow-up it asked
  const [tries, setTries] = useState<{ question: string; answer: string; reply: string; followUp: string }[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const last = tries.at(-1);
  const [checking, setChecking] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answered = gap.status === "answered";
  const sources = [...new Map(gap.sources.map((s) => [s.document_id, docById.get(s.document_id)])).values()].filter((d): d is Doc => !!d);

  const check = async () => {
    setChecking(true); setError(null);
    try {
      const attempts = tries.map(({ question, answer }) => ({ question, answer }));
      const result = await api.check(leaverId, gap.id, { text: text.trim(), question: last?.followUp, attempts });
      if (result.sufficient) { setMessage(result.message); onAnswered(result.gap); }
      else {
        setTries([...tries, { question: last?.followUp ?? gap.question, answer: text.trim(), reply: result.message, followUp: result.follow_up ?? gap.question }]);
        setText("");
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setChecking(false); }
  };

  const skip = async () => {
    setSkipping(true); setError(null);
    try { await onSkip(); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setSkipping(false); }
  };

  return (
    <>
      {!answered && (gap.demo_answer || demoHelp) && <div className="question-demo-actions">
        {gap.demo_answer && <div className="question-demo-single">
          <span className="memory-tag">Demo help</span>
          <button className="btn" disabled={checking || skipping} onClick={() => setText(gap.demo_answer!)}>Fill in this answer</button>
        </div>}
        {demoHelp}
      </div>}
      <div className="qcard">
        <div className="q-label">{label}</div>
        <div className="q">{gap.question}</div>
        <div className="question-context">
          <details className="q-why" open={startOpen || undefined}>
            <summary><i aria-hidden /><b>Why it matters</b><span>· {sources.length} {sources.length === 1 ? "source" : "sources"}</span></summary>
            <p>{gap.why_it_matters}</p>
            {sources.length > 0 && <div className="q-from"><span>From</span>{sources.map((d) => <a key={d.id} href={d.url ?? "#"} target="_blank" rel="noreferrer">{d.title}</a>)}</div>}
          </details>
        </div>

        {answered
          ? <div className="q-saved">
              <div className="q-saved-head"><i>✓</i><b>{message ? "Saved" : "Answered"}</b>{message && <span>{message}</span>}</div>
              <p>{gap.answer}</p>
              {openLeft && <div className="actions"><button className="btn primary" onClick={onNext}>Next open question →</button></div>}
            </div>
          : <>
              {tries.map((t, i) => <div className="q-tried" key={i}><span>Not saved yet</span><p>{t.answer}</p><small>Your {NTH[i] ?? "next"} answer</small></div>)}
              <div className={"composer" + (last ? " asked" : "")}>
                {last && <div className="q-reply"><p>{last.reply}</p><b>{last.followUp}</b></div>}
                <textarea id={`answer-${gap.id}`} aria-label={last ? "Add to your answer" : "Your answer"} placeholder={last ? "Add to your answer. A few sentences is enough." : "Type your answer. A few sentences is enough."} value={text} disabled={checking || skipping} onChange={(e) => setText(e.target.value)} />
                <div className="q-bar">
                  {checking && <span className="checking"><span className="spinner" /> Gemini is checking your answer…</span>}
                  {error && <span className="form-error">{error}</span>}
                  <button className="btn" disabled={checking || skipping} onClick={skip}>{skipping ? "Skipping…" : "Skip question"}</button>
                  <button className="btn primary" disabled={!text.trim() || checking || skipping} onClick={check}>Save answer</button>
                </div>
              </div>
            </>}
      </div>
    </>
  );
}
