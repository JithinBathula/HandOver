"""The handover knowledge base as an MCP server, so a recipient can use it from any LLM tool (Claude, Gemini CLI,
Cursor, ...). It reads the same store as the UI: Firestore on Cloud Run. Served at /mcp (streamable HTTP).

Each recipient has their own access key, sent as `Authorization: Bearer <key>`. Every tool reads through share_for(),
so a key only ever reaches the share of the person it belongs to."""

from mcp.server.mcpserver import Context, MCPServer
from mcp.server.transport_security import TransportSecuritySettings

from handover.access import NoAccess, Share, recipient_for_key, share_for
from handover.ask import answer_line, ask, knowledge_line
from handover.store import list_leavers, open_store

mcp = MCPServer(
    name="handover",
    title="Handover knowledge base",
    instructions="What a departing teammate shared with you about their work: decisions and why, rules, people, "
                 "unfinished work, lessons, and their own answers. Call list_handovers first to get a leaver_id.",
)


def _key(ctx: Context) -> str:
    """The access key from the Authorization header."""
    header = (ctx.headers or {}).get("authorization", "")
    return header.removeprefix("Bearer ").strip()


def _share(ctx: Context, leaver_id: str) -> Share:
    """The share this key's owner has in this handover. Raises if they have none."""
    store = open_store(leaver_id)
    recipient = recipient_for_key(store, _key(ctx)) if store.leaver() else None
    if not recipient:
        raise ValueError("no handover with that id is shared with this access key; call list_handovers")
    try:
        return share_for(store, recipient.id)
    except NoAccess as error:
        raise ValueError(str(error)) from error


@mcp.tool()
def list_handovers(ctx: Context) -> list[dict]:
    """The handovers shared with you: who is leaving, their role and last day."""
    mine = []
    for leaver in list_leavers():
        store = open_store(leaver.id)
        if recipient_for_key(store, _key(ctx)) and store.handover().released_at:
            mine.append({"leaver_id": leaver.id, "name": leaver.name, "role": leaver.role, "last_day": leaver.last_day})
    return mine


@mcp.tool()
def search_knowledge(ctx: Context, leaver_id: str, query: str, limit: int = 8) -> list[str]:
    """Keyword search over the knowledge and answers shared with you. Returns one line per match, with its id."""
    share = _share(ctx, leaver_id)
    words = [w for w in query.lower().split() if len(w) > 2]
    lines = [knowledge_line(k) for k in share.knowledge] + [answer_line(g) for g in share.answers]
    scored = sorted(((sum(line.lower().count(w) for w in words), line) for line in lines), key=lambda p: -p[0])
    return [line for score, line in scored[:limit] if score > 0]


@mcp.tool()
def get_item(ctx: Context, leaver_id: str, item_id: str) -> dict:
    """One record in full: details, reason, sources with quotes, links, and the leaver's answers about it."""
    share = _share(ctx, leaver_id)
    item = next((k for k in share.knowledge if k.id == item_id), None)
    if not item:
        answer = next((g for g in share.answers if g.id == item_id), None)
        if not answer:
            raise ValueError(f"no item {item_id} in what was shared with you")
        return answer.model_dump(exclude={"demo_hint", "demo_answer", "hidden"})
    titles = {d.id: d.title for d in share.documents}
    told = [g for g in share.answers if item.id in g.knowledge_ids]
    return {
        **item.model_dump(exclude={"sources", "hidden", "personal"}),
        "sources": [{"document": titles.get(s.document_id, s.document_id), "quote": s.quote} for s in item.sources],
        "leaver_answers": [{"question": g.question, "answer": g.answer} for g in told],
    }


@mcp.tool()
def open_work(ctx: Context, leaver_id: str) -> list[dict]:
    """Unfinished work shared with you, soonest due first, with owner (None means nobody is named)."""
    items = [k for k in _share(ctx, leaver_id).knowledge if k.type == "unfinished"]
    return [{"id": k.id, "title": k.title, "details": k.details, "due": k.due, "owner": k.owner}
            for k in sorted(items, key=lambda k: k.due or "9999")]


@mcp.tool()
def ask_handover(ctx: Context, leaver_id: str, question: str) -> dict:
    """Ask a question in plain language. Gemini answers from what was shared with you only and cites record ids."""
    return ask(_share(ctx, leaver_id), question).model_dump()


# Cloud Run serves it on its own *.run.app host, so the localhost-only DNS-rebinding check doesn't apply
mcp_app = mcp.streamable_http_app(
    streamable_http_path="/mcp", stateless_http=True, json_response=True,
    transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
)
