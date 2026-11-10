import { APP_ROOT } from './backend.js';
import { randomUUID } from 'node:crypto';
import { query, tool, createSdkMcpServer, type CanUseTool, type PermissionResult, type Query, type SDKUserMessage } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import type { AgentRequest } from '../shared/types.js';
import { clientBriefing, providerOf, type Attachment, type ChatEvent, type ChatStart, type PermissionDecision, type Provider } from '../shared/types.js';
import type { EffortLevel } from '@anthropic-ai/claude-agent-sdk';
import { normalize, projectOr404, saveContext, saveState } from './backend.js';
import { autoCompactPct, claudeCompactEnv, claudeUsed, tooLong, type ContextUsage } from '../shared/context.js';
import * as codex from './codex.js';
import { withoutRulesTag } from '../shared/rules-update.js';
import * as grok from './grok.js';
import { claudeExe } from './account.js';
import { folderFiles } from './workfiles.js';
import { claudePermissionOptions } from './claude-permissions.js';
import { effectivePermissions } from '../shared/permissions.js';
import * as debug from './debug.js';
import { agentWho, eventLines, steered, turnStart, type AgentLine } from '../shared/agent-log.js';

// Every turn of every provider in the debugger's Model tab and voice-debug.log (T-260): what was sent, each step and how it ended.
const whoOf = new Map<string, string>(); // the chat's agent, for what is steered into its turn
function logged(req: ChatStart, provider: Provider, folder: string, send: (e: ChatEvent) => void): (e: ChatEvent) => void {
  let who = agentWho(provider, req.sessionId, folder); whoOf.set(req.chatId, who);
  const put = (l: AgentLine) => debug.log('model', l.text, { by: 'agent', who, ms: l.ms, detail: l.detail });
  put(turnStart({ text: req.text, model: req.model, effort: req.effort, compact: req.compact, voice: req.voice, images: req.images?.length, hidden: req.hidden }));
  return (e) => {
    if (e.type === 'init') { who = agentWho(provider, e.sessionId, folder); whoOf.set(req.chatId, who); }
    try { for (const l of eventLines(e)) put(l); } catch { /* a line that cannot be made never stops the turn */ }
    if (e.type === 'done') whoOf.delete(req.chatId);
    send(e);
  };
}

type Live = { push: (text: string, images?: Attachment[]) => void; q: Query; abort: AbortController; pending: Map<string, (d: PermissionDecision) => void>; always: Set<string>; projectId: string; sessionId: string | null ; stopping?: boolean /* a stop was asked: what Claude Code still holds goes with the turn */ };
const live = new Map<string, Live>();
/** How long a turn waits, after its result, for the turn of a message Claude Code still holds to begin, before it ends anyway. */
const LATE_TURN_MS = Number(process.env.CVC_LATE_TURN_MS) || 60_000;


/**
 * One turn: resume the session (or start a new one in the project folder), stream everything to the UI.
 * Runs the real Claude Code harness through the Agent SDK: same login, same settings, CLAUDE.md, tools.
 * Tools that need permission are asked in the UI (canUseTool), exactly once per call unless "always".
 */
export async function startChat(req: ChatStart, send: (e: ChatEvent) => void): Promise<void> {
  const { chatId } = req;
  if (live.has(chatId)) throw new Error('This chat is already running.');
  const { state, project } = await projectOr404(req.projectId);
  // The session's provider decides who continues it; only a new session takes the one the UI asked for.
  const provider = req.sessionId ? providerOf(project, req.sessionId) : req.provider ?? 'claude';
  req = { ...req, text: withoutRulesTag(req.text) /* only the app adds that tag (shared/rules-update.ts) */, permissions: effectivePermissions(provider, req.permissions, state.ui?.providerPermissions) }; // the app's setting for this provider, when there is one, wins
  send = logged(req, provider, project.name, send);
  if (provider === 'codex' || provider === 'open') return codex.startChat({ ...req, provider }, send); // open models run on Codex's engine
  if (provider === 'grok') return grok.startChat(req, send);
  const abort = new AbortController();
  // How full the context is (T-74): the last known numbers, then every request's. Claude Code compacts on its own when the setting's share
  // of the window is passed (in the middle of a long turn too); the window compacts between turns, and at once when a message did not fit.
  let ctx: ContextUsage | null = (req.sessionId && project.context?.[req.sessionId]) || null; const compactEnv = claudeCompactEnv(autoCompactPct(state.ui), ctx);
  const first = req.compact ? (/^\/compact\b/i.test(req.text.trim()) ? req.text.trim() : '/compact') : req.text; // a compact turn is Claude Code's own /compact (a focus may follow it)
  // The prompt is a stream, not a string: the first message starts the turn, and anything pushed later is folded into the
  // running turn by the harness at its next step (or runs right after it), without interrupting what it is doing.
  const inbox: SDKUserMessage[] = []; let wake: (() => void) | null = null; let closed = false;
  const user = (text: string, images?: Attachment[]): SDKUserMessage => ({ type: 'user', message: { role: 'user', content: images?.length ? [...(text ? [{ type: 'text', text }] : []), ...images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mediaType, data: i.data } }))] : text }, parent_tool_use_id: null, uuid: randomUUID() } as SDKUserMessage); // the uuid is how Claude Code says which ones a turn took up; images ride inline, the way the Messages API takes them
  async function* input(): AsyncGenerator<SDKUserMessage> { yield user(first, req.compact ? undefined : req.images); while (!closed) { if (!inbox.length) await new Promise<void>((r) => { wake = r; }); const m = inbox.shift(); if (m) yield m; } }
  // Messages handed to the running turn that Claude Code has not taken up yet, by their uuid, with when each was handed over. Claude Code folds
  // one into the turn at its next step (the request after a tool's result carries it), or runs it as a turn of its own right after the result,
  // and names on that turn's first frames the messages it started with (user_message_uuids). One still waiting at a result has a turn of its own
  // coming. That result's queued_turn_count does not count it: it counts only sends stamped as the person's own words (origin 'human', Claude
  // Code 2.1.310 and later), and the app stamps none, so the app took the result for the end, stopped reading, and that turn's answer was
  // written to the session and never shown (the person's message looked ignored). On a stop Claude Code drops what waits, and the window sends
  // it again.
  const waiting = new Map<string, number>(); let toolResultAt = 0; let heldAt = 0; let heldNamed = false; let lateTimer: ReturnType<typeof setTimeout> | null = null;
  const taken = (ids: unknown) => { if (Array.isArray(ids)) for (const id of ids) waiting.delete(String(id)); };
  // Held for that turn, but never for ever: should it not begin within LATE_TURN_MS (nothing more from Claude Code meanwhile), the input closes,
  // Claude Code winds down, and the turn ends below saying what was never taken up, which the window sends again.
  const armLate = () => { if (lateTimer) clearTimeout(lateTimer); lateTimer = setTimeout(() => { lateTimer = null; debug.log('note', `${waiting.size} message(s) handed to a turn of ${project.name} began no turn of their own within ${Math.round(LATE_TURN_MS / 1000)} s of its end: it ends, saying no turn took them up`, { by: 'app' }); closed = true; (wake as (() => void) | null)?.(); }, LATE_TURN_MS); };
  const clearLate = () => { if (lateTimer) clearTimeout(lateTimer); lateTimer = null; };
  const entry: Live = { projectId: req.projectId, sessionId: req.sessionId, push: (text, images) => { const m = user(text, images); waiting.set(m.uuid!, Date.now()); inbox.push(m); wake?.(); }, q: undefined as unknown as Query, abort, pending: new Map(), always: new Set() };

  const canUseTool: CanUseTool = (toolName, input, opts) => new Promise<PermissionResult>((resolve) => {
    if (entry.always.has(toolName) || toolName.startsWith('mcp__jauvex__')) return resolve({ behavior: 'allow', updatedInput: input }); /* the app's own tools (message_agent, list_agents) never ask: they only reach the app's router */
    // A session that runs without asking (YOLO) is still asked by Claude Code now and then (a command reaching outside its folder): the user chose
    // no prompts, so it is answered here, said in the flight recorder. Its card used to wait in a chat nobody had open, the agent "working" for hours
    if (req.permissions === 'yolo') { debug.log('note', `Claude Code asked permission for ${toolName} (session ${req.sessionId ?? 'new'}), which runs without asking: allowed`, { by: 'app' }); return resolve({ behavior: 'allow', updatedInput: input }); }
    const requestId = randomUUID();
    const finish = (d: PermissionDecision) => {
      entry.pending.delete(requestId);
      if (d === 'deny') return resolve({ behavior: 'deny', message: 'The user declined this action.' });
      if (d === 'always') entry.always.add(toolName);
      resolve({ behavior: 'allow', updatedInput: input, ...(d === 'always' && opts.suggestions ? { updatedPermissions: opts.suggestions } : {}) });
    };
    entry.pending.set(requestId, finish);
    opts.signal.addEventListener('abort', () => { if (entry.pending.has(requestId)) finish('deny'); }, { once: true });
    send({ chatId, type: 'permission', requestId, toolName, input });
  });

  entry.q = query({
    prompt: input(),
    options: {
      ...claudeExe(),
      cwd: project.path,
      env: { ...process.env, ...compactEnv, JAUVEX_AGENT: '1', ...(req.sessionId ? { JAUVEX_SESSION: req.sessionId } : {}) }, // the SDK's env replaces the whole environment; JAUVEX_AGENT, JAUVEX_SESSION: an order typed in this agent's shell says it is an agent's, and which (its kickoffs and sends show as its own)
      ...(req.sessionId ? { resume: req.sessionId } : {}),
      ...(req.model ? { model: req.model } : {}),
      ...(req.effort ? { effort: req.effort as EffortLevel } : {}),
      // voice turns get the same prompt (the big model answers for the screen) plus one note: this text was dictated
      // snapshot: false: Claude Code otherwise records the briefing a conversation starts with and sends that record on every resume, so an
      // update's new rules never reached the agents made before it
      systemPrompt: { type: 'preset', preset: 'claude_code', snapshot: false, append: clientBriefing(!!req.voice, req.vocabulary, !!req.steward, APP_ROOT, await folderFiles(project.path)) }, /* the folder's boards are part of the briefing */ // every session is told where it is running (see clientBriefing)
      includePartialMessages: true,
      ...claudePermissionOptions(req.permissions),
      canUseTool,
      abortController: abort,
      mcpServers: { jauvex: jauvexTools(chatId) }, // message_agent and list_agents: the app's own channel between agents, as a tool
    },
  });
  live.set(chatId, entry);

  let sessionId = req.sessionId ?? undefined;
  let model = req.model ?? ''; let compactAt = 0; let boundary: { trigger: 'manual' | 'auto'; pre: number; post?: number } | null = null;
  const tell = (u: ContextUsage) => { ctx = u; send({ chatId, type: 'context', usage: u }); };
  const trigger = (): 'manual' | 'auto' => boundary?.trigger ?? (req.compact ? 'manual' : 'auto');
  const compacted = (ok: boolean, error?: string) => { compactAt = 0; send({ chatId, type: 'compact', phase: 'done', trigger: trigger(), ok, ...(error ? { error } : {}), ...(boundary ? { before: boundary.pre, ...(boundary.post !== undefined ? { after: boundary.post } : {}) } : {}) }); };
  try {
    let ended = false;
    for await (const m of entry.q) {
      if (lateTimer) { if (m.type === 'stream_event' || (m.type === 'system' && (m.subtype === 'status' || m.subtype === 'compact_boundary'))) clearLate(); else armLate(); } // the turn waited for has begun (a request, or a compaction first); anything else: still waiting for it
      if (m.type === 'system' && m.subtype === 'status') {
        // Compacting, asked (/compact) or on its own: said as it starts and when it is over, with the tokens before and after.
        if (m.status === 'compacting' && !compactAt) { compactAt = Date.now(); boundary = null; send({ chatId, type: 'compact', phase: 'start', trigger: req.compact ? 'manual' : 'auto', ...(ctx ? { before: ctx.used } : {}) }); }
        else if (compactAt && m.compact_result) compacted(m.compact_result === 'success', m.compact_error);
      } else if (m.type === 'system' && m.subtype === 'compact_boundary') {
        const c = m.compact_metadata; boundary = { trigger: c.trigger, pre: c.pre_tokens, ...(typeof c.post_tokens === 'number' ? { post: c.post_tokens } : {}) };
        if (!compactAt) { compactAt = Date.now(); send({ chatId, type: 'compact', phase: 'start', trigger: c.trigger, before: c.pre_tokens }); } // no status came before it
        if (ctx && boundary.post !== undefined) tell({ ...ctx, used: boundary.post, at: Date.now() });
      } else if (m.type === 'system' && m.subtype === 'init') {
        sessionId = m.session_id; entry.sessionId = sessionId; model = m.model || model;
        if (!req.hidden && !project.sessions.includes(sessionId)) { project.sessions.unshift(sessionId); await saveState(state); }
        send({ chatId, type: 'init', sessionId, model: m.model });
      } else if (m.type === 'stream_event') {
        if (m.parent_tool_use_id) continue; // subagent chatter stays out of the main thread
        const named = (m as { user_message_uuids?: unknown }).user_message_uuids; if (Array.isArray(named)) { taken(named); heldNamed = true; } // a turn's first frames name the messages it started with
        const ev = m.event; if (ev.type === 'message_start') { // a new request
          if (toolResultAt) { for (const [id, at] of waiting) if (at < toolResultAt) waiting.delete(id); toolResultAt = 0; } // built after a tool's result: it carries what was handed over before that result
          if (heldAt) { if (!heldNamed) for (const [id, at] of waiting) if (at <= heldAt) waiting.delete(id); heldAt = 0; } } // the turn waited for has begun: a Claude Code that names nothing started it with what waited at the result
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') send({ chatId, type: 'delta', text: ev.delta.text });
      } else if (m.type === 'assistant' || m.type === 'user') {
        if (m.parent_tool_use_id) continue;
        if (m.type === 'assistant') { const named = (m as { user_message_uuids?: unknown }).user_message_uuids; if (Array.isArray(named)) { taken(named); heldNamed = true; } } // a turn's first message names them too
        if (m.type === 'user' && Array.isArray(m.message.content) && m.message.content.some((b) => typeof b === 'object' && b !== null && (b as { type?: string }).type === 'tool_result')) toolResultAt = Date.now(); // the turn's next step: its request takes in what waits
        if (m.type === 'assistant') { const used = claudeUsed(m.message.usage); if (used > 0 && used !== ctx?.used) tell({ window: 0, ...ctx, used, at: Date.now(), model: m.message.model || model }); } // what this request carried (the harness's own error messages carry nothing)
        const msg = normalize({ type: m.type, uuid: m.uuid ?? randomUUID(), message: m.message, ...(m.type === 'user' && m.isSynthetic ? { isSynthetic: true } : {}) });
        // A message of the harness's own, marked by the SDK (a message that did not fit, an organisation that disabled subscription access, an
        // allowance run out, an overload): a red card, never read as an answer (T-270: the window guessed it from the words, and took answers
        // for failures). One cut off at the output limit still carries its answer.
        if (msg && m.type === 'assistant' && m.error && m.error !== 'max_output_tokens') msg.error = true;
        if (msg) send({ chatId, type: 'message', message: msg });
      } else if (m.type === 'result') {
        // Something handed over mid-turn still has its own turn coming: this chat is not done yet. What waits is held for (above), never after a stop.
        const later = !entry.stopping && waiting.size > 0;
        if ((m as { queued_turn_count?: number }).queued_turn_count || inbox.length || later) { if (later) { heldAt = Date.now(); heldNamed = false; armLate(); } continue; }
        const ok = m.subtype === 'success' && !m.is_error;
        // The model's window comes with the result: the meter's scale, kept with the session for the next time it opens.
        const models = Object.entries(m.modelUsage ?? {}); const mine = models.find(([id]) => id === model) ?? models.sort((a, b) => b[1].contextWindow - a[1].contextWindow)[0];
        if (ctx && mine && mine[1].contextWindow > 0) tell({ ...ctx, window: mine[1].contextWindow, ...(mine[1].maxOutputTokens > 0 ? { maxOutput: mine[1].maxOutputTokens } : {}), model: ctx.model || mine[0] });
        if (req.compact && ctx && boundary && boundary.post === undefined) { // compacted, but not told the size after it: the harness's own estimate
          const r = await Promise.race([entry.q.getContextUsage({ detail: 'summary' }).catch(() => null), new Promise<null>((res) => setTimeout(() => res(null), 2000))]);
          if (r && typeof r.totalTokens === 'number' && r.totalTokens > 0) { boundary.post = r.totalTokens; tell({ ...ctx, used: r.totalTokens, at: Date.now() }); } }
        if (compactAt) compacted(!!boundary); // a compaction that never said how it ended
        if (sessionId && ctx && ctx.window > 0) void saveContext(req.projectId, sessionId, ctx).catch(() => { /* shown, just not kept */ });
        live.delete(chatId); // the turn is over for the UI; the next message may start while the process winds down
        const error = 'result' in m && typeof m.result === 'string' ? m.result : m.subtype;
        const unsent = waiting.size; // taken up by no request: a stop dropped them
        send({ chatId, type: 'done', ok, sessionId, durationMs: m.duration_ms, costUsd: m.total_cost_usd, ...(unsent ? { unsent } : {}), ...(ok ? {} : { error, ...(tooLong(m.terminal_reason, error) ? { tooLong: true } : {}) }) });
        ended = true; closed = true; (wake as (() => void) | null)?.(); break; // leaving the loop closes the SDK iterator, which shuts the process down
      }
    }
    // The stream can end without a last result (a result that announced a queued turn that never came, or the process going away):
    // the window must still hear that the turn is over, or it waits for ever and everything said is queued behind nothing.
    if (!ended) { live.delete(chatId); const unsent = waiting.size; send({ chatId, type: 'done', ok: true, sessionId, ...(unsent ? { unsent } : {}) }); } // what no turn took up goes again
  } catch (e) {
    const aborted = abort.signal.aborted;
    const unsent = waiting.size;
    send({ chatId, type: 'done', ok: aborted, sessionId, ...(unsent ? { unsent } : {}), ...(aborted ? {} : { error: e instanceof Error ? e.message : String(e) }) });
  } finally {
    clearLate(); closed = true; (wake as (() => void) | null)?.();
    for (const finish of entry.pending.values()) finish('deny');
    if (live.get(chatId) === entry) live.delete(chatId);
  }
}

/** Every turn running right now, Claude, Codex and Grok: a window that reloads takes them back by these ids. */
export function liveList(): { chatId: string; projectId: string; sessionId: string | null }[] { return [...live.entries()].map(([chatId, l]) => ({ chatId, projectId: l.projectId, sessionId: l.sessionId })).concat(codex.liveList(), grok.liveList()); }
/** Is a turn of this chat running in this process (Claude here, Codex or Grok in theirs)? The window asks when a hand-over fails. */
export function isRunning(chatId: string): boolean { return live.has(chatId) || codex.isRunning(chatId) || grok.isRunning(chatId); }
/** The module running a chat's turn when it is not a Claude one. */
const other = (chatId: string) => (grok.isRunning(chatId) ? grok : codex);
/** Hand a message to the turn that is running, without interrupting it. False when there is no running turn to take it. */
// ---------- the app's own tools for a Claude session: the same channel as the message-agent block (the window routes both), for the
// models that look for a tool when the user says "talk to X" (one searched its harness and a chat skill instead). Answered by the window.
let agentRequest: (chatId: string, req: AgentRequest) => Promise<string> = async () => 'The app is not ready to route messages yet.';
export function setAgentRequest(fn: typeof agentRequest): void { agentRequest = fn; }
export function liveInfo(chatId: string): { projectId: string; sessionId: string | null } | null { const e = live.get(chatId); return e ? { projectId: e.projectId, sessionId: e.sessionId } : null; }
function jauvexTools(chatId: string) {
  return createSdkMcpServer({ name: 'jauvex', version: '1.0.0', tools: [
    tool('message_agent', 'Send a message to another agent of this Jauvex app (Claude, Codex or Grok), by its name or its short id in brackets. The app delivers it; their reply comes back to you later, as a message that starts with (from agent "<name>" [<id>]). Use it whenever the user asks you to talk to, ask, tell or hand something to another agent in this app. It is the same channel as a fenced message-agent block in your reply.',
      { to: z.string().describe("The agent's name, or its id in brackets"), text: z.string().describe('What to tell or ask them: short and self-contained, they see nothing of your conversation') },
      async ({ to, text }) => ({ content: [{ type: 'text' as const, text: await agentRequest(chatId, { type: 'message', to, text }) }] })),
    tool('list_agents', 'The agents in this Jauvex app right now: name, id, provider, folder, working or idle.', {}, async () => ({ content: [{ type: 'text' as const, text: await agentRequest(chatId, { type: 'list' }) }] })),
  ] });
}
export async function steerChat(chatId: string, text: string, images?: Attachment[]): Promise<boolean> {
  text = withoutRulesTag(text); // only the app adds that tag
  const who = whoOf.get(chatId); if (who) { const l = steered(text, images?.length); debug.log('model', l.text, { by: 'agent', who, detail: l.detail }); }
  const entry = live.get(chatId); if (!entry) return other(chatId).steerChat(chatId, text, images);
  entry.push(text, images); return true;
}
export function answerPermission(chatId: string, requestId: string, decision: PermissionDecision): boolean {
  const finish = live.get(chatId)?.pending.get(requestId); if (!finish) return other(chatId).answerPermission(chatId, requestId, decision); finish(decision); return true;
}
export async function stopChat(chatId: string): Promise<boolean> {
  const entry = live.get(chatId); if (!entry) return other(chatId).stopChat(chatId);
  entry.stopping = true; // nothing it still holds is waited for
  try { await entry.q.interrupt(); } catch { /* not in a state that can be interrupted */ }
  entry.abort.abort(); return true;
}
export function stopAll(): void { for (const id of live.keys()) void stopChat(id); codex.stopAll(); grok.stopAll(); }
