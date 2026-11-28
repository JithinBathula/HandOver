import type { ChatTurn, CheckResponse, Doc, Gap, HandoverState, InterviewAnswerResponse, InterviewState, Knowledge, Leaver, Recipient, Share, SharePreview, SharingPlan } from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "/api";

async function get<T>(path: string): Promise<T> {
  const r = await fetch(BASE + path);
  if (!r.ok) throw new Error(`${r.status} ${path}`);
  return r.json();
}

async function mutate<T>(path: string, init: RequestInit): Promise<T> {
  const r = await fetch(BASE + path, init);
  if (!r.ok) {
    const detail = await r.json().catch(() => null);
    throw new Error(detail?.detail ?? `${r.status} ${path}`);
  }
  return r.json();
}

export const api = {
  leaver: (id: string) => get<Leaver>(`/leavers/${id}`),
  documents: (id: string) => get<Doc[]>(`/leavers/${id}/documents`),
  knowledge: (id: string) => get<Knowledge[]>(`/leavers/${id}/knowledge`),
  gaps: (id: string) => get<Gap[]>(`/leavers/${id}/gaps`),
  sync: (id: string) => mutate<{ status: string }>(`/leavers/${id}/sync`, { method: "POST" }),
  submit: (id: string) => mutate<HandoverState>(`/leavers/${id}/submit`, { method: "POST" }),
  restart: (id: string) => mutate<HandoverState>(`/leavers/${id}/handover`, { method: "DELETE" }),
  interview: (id: string) => get<InterviewState>(`/leavers/${id}/interview`),
  startInterview: (id: string) => mutate<InterviewState>(`/leavers/${id}/interview/start`, { method: "POST" }),
  advanceInterview: (id: string) => mutate<InterviewState>(`/leavers/${id}/interview/advance`, { method: "POST" }),
  skipInterviewQuestion: (id: string) => mutate<InterviewState>(`/leavers/${id}/interview/skip`, { method: "POST" }),
  answerInterview: (id: string, body: { text?: string; audio_base64?: string; mime_type?: string }) =>
    mutate<InterviewAnswerResponse>(`/leavers/${id}/interview/answer`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }),
  updateGap: (id: string, gapId: string, status: "open" | "answered" | "dropped", answer?: string) =>
    mutate<Gap>(`/leavers/${id}/gaps/${gapId}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ status, answer }),
    }),
  speakInterview: async (id: string, text: string) => {
    const response = await fetch(`${BASE}/leavers/${id}/interview/speak`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null);
      throw new Error(detail?.detail ?? `${response.status} interview/speak`);
    }
    return response.blob();
  },
  check: (id: string, gapId: string, body: { text: string; question?: string; attempts: { question: string; answer: string }[] }) =>
    mutate<CheckResponse>(`/leavers/${id}/gaps/${gapId}/check`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }),
  answer: (id: string, gapId: string, answer: string) =>
    mutate<Gap>(`/leavers/${id}/gaps/${gapId}`, {
      method: "PATCH", headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "answered", answer }),
    }),
  plan: (id: string) => get<SharingPlan>(`/leavers/${id}/plan`),
  /** Gemini turns the leaver's words into a who-gets-what table from file names. Nothing is read. */
  draftPlan: (id: string, instruction: string) =>
    mutate<SharingPlan>(`/leavers/${id}/plan/draft`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ instruction }),
    }),
  /** Every file, in one share for everyone. Lists file names only. Nothing is read. */
  draftEverything: (id: string) => mutate<SharingPlan>(`/leavers/${id}/plan/everything`, { method: "POST" }),
  /** The leaver accepts the table (file id -> recipient ids). Reading starts, for those files only. */
  acceptPlan: (id: string, shares: Record<string, string[]>) =>
    mutate<SharingPlan>(`/leavers/${id}/plan/accept`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ shares }),
    }),
  recipients: (id: string) => get<Recipient[]>(`/leavers/${id}/recipients`),
  /** What one recipient may see. Fails with the server's reason if the handover is not released to them. */
  share: (id: string, recipientId: string) => mutate<Share>(`/leavers/${id}/shares/${recipientId}`, { method: "GET" }),
  /** For the leaver: how much each person would get. */
  review: (id: string) => get<SharePreview[]>(`/leavers/${id}/review`),
  /** Hold one item back from everyone, or share one that was held back. */
  setHidden: (id: string, itemId: string, hidden: boolean) =>
    mutate<{ id: string; hidden: boolean }>(`/leavers/${id}/hidden/${itemId}`, {
      method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ hidden }),
    }),
  release: (id: string) => mutate<HandoverState>(`/leavers/${id}/release`, { method: "POST" }),
  /** The chat answer as Gemini writes it: onText gets each new piece; resolves with the sources and follow-ups. */
  askStream: async (id: string, recipientId: string, body: { question: string; history: ChatTurn[] }, onText: (text: string) => void) => {
    const r = await fetch(`${BASE}/leavers/${id}/shares/${recipientId}/ask/stream`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    });
    if (!r.ok || !r.body) {
      const detail = await r.json().catch(() => null);
      throw new Error(detail?.detail ?? `${r.status} ask`);
    }
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let end: { cited_ids: string[]; follow_ups: string[] } = { cited_ids: [], follow_ups: [] };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      for (let i = buffer.indexOf("\n"); i >= 0; i = buffer.indexOf("\n")) {
        const line = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!line) continue;
        const event = JSON.parse(line);
        if (event.error) throw new Error(event.error);
        if (event.text) onText(event.text);
        else if (event.cited_ids) end = event;
      }
    }
    return end;
  },
  mcpUrl: () => new URL((import.meta.env.VITE_MCP_URL as string | undefined) ?? "/mcp", location.href).href,
  connectUrl: (id: string) => `${BASE}/auth/google/start?leaver=${id}`,
};
