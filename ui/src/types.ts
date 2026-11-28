export type KnowledgeType = "decision" | "unfinished" | "rule" | "background" | "lesson";

export interface Source { raw_id: string; document_id: string; quote: string }
export interface Link { type: string; target_id: string }

export interface Knowledge {
  id: string; type: KnowledgeType; title: string; details: string;
  why: string | null; who: string[]; when: string | null;
  kind: "person" | "organisation" | "thing" | null; working_notes: string | null;
  due: string | null; owner: string | null;
  sources: Source[]; links: Link[];
  personal?: boolean; hidden?: boolean;
}

export interface Gap {
  id: string; question: string; why_it_matters: string; sources: Source[];
  knowledge_ids: string[]; priority: number; status: "open" | "answered" | "dropped"; answer: string | null;
  demo_hint?: string | null; demo_answer?: string | null; hidden?: boolean;
}

export interface Doc { id: string; title: string; path: string; kind: string; author: string | null; modified_at: string | null; url: string | null; extracted: boolean }

export interface HandoverState {
  status: "draft" | "reviewing" | "needs_answers" | "complete" | "error";
  submitted_at: string | null; reviewed_at: string | null; completed_at: string | null;
  answers: { gap_id: string; question: string; answer: string }[];
  remaining_gap_ids: string[]; rounds: number; error: string | null;
  released_at: string | null;  // set when the leaver approves; until then no recipient sees anything
}

export interface InterviewChapter {
  id: string; date: string | null; title: string; narrative: string;
  knowledge_ids: string[]; gap_ids: string[];
}

export interface InterviewTurn {
  gap_id: string; question: string; transcript: string; captured_answer: string | null;
  sufficient: boolean; assistant_message: string; created_at: string;
}

export interface InterviewState {
  status: "not_started" | "in_progress" | "complete" | "error";
  phase: "ready" | "narrating" | "asking" | "complete" | "error";
  timeline: InterviewChapter[]; current_item: number; current_gap_id: string | null;
  current_question: string | null; turns: InterviewTurn[]; started_at: string | null;
  completed_at: string | null; error: string | null;
}

export interface InterviewAnswerResponse {
  interview: InterviewState; assistant_message: string; gap: Gap | null;
}

export interface Leaver {
  id: string; name: string; role: string; last_day: string; email: string | null; connected: boolean;
  today: string;  // the date the app counts from: the story's date in the demo, otherwise the real one
  documents: number; knowledge: number; gaps: number;
  sync: { state: "idle" | "running" | "done" | "error"; step: string | null; read: string[]; reading: string | null; started_at: string | null; finished_at: string | null; error: string | null };
  handover: HandoverState;
}

export interface CheckResponse { sufficient: boolean; message: string; follow_up: string | null; gap: Gap }

export interface ChatTurn { role: "user" | "assistant"; text: string }
export interface AskAnswer { answer: string; cited_ids: string[]; follow_ups: string[] }

/** Someone the leaver hands knowledge to. */
export interface Recipient { id: string; name: string; role: string }

/** Everything one recipient is allowed to see. The server builds it; the UI never filters. */
export interface Share {
  recipient: Recipient; documents: Doc[]; knowledge: Knowledge[]; answers: Gap[];
  files_total: number; access_key: string;
}

/** One file the app may read, and who gets the knowledge from it. */
export interface PlannedFile { document_id: string; title: string; path: string; kind: string; recipient_ids: string[] }

/** What the leaver agreed to. Nothing is read before accepted_at is set. */
export interface SharingPlan {
  instruction: string; question: string | null; recipients: Recipient[]; files: PlannedFile[]; accepted_at: string | null;
}

/** What one recipient would get, as counts, for the leaver's review before release. */
export interface SharePreview { recipient: Recipient; documents: number; knowledge: number; answers: number; answer_ids: string[] }
