import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, Fragment } from 'react';
import { pickTranscript, wordsOf } from '../../shared/transcript';
import { failureText } from '../../shared/failure';
import { customThemeNote, readPalette } from '../../shared/palette';
import { quoteParts } from '../../shared/quote';
import { personReplies } from '../../shared/needs';
import { needsClick, needsInput, needsKey, restoreHeld } from './needsAnswer';
import { quote } from './chatTools';
import { dashboardNote, parseDashboard, type DashboardFile } from '../../shared/dashboard';
import { Dashboard, type DashboardProps, type DashEvent, type DashNeed, type DashWorker } from './Dashboard';
import { keep } from '../../shared/agent-log';
import { ProviderIcon } from './ProviderIcon';
import { UsageBattery } from './UsageBattery';
import { ContextMeter, type LastCompact } from './ContextMeter';
import { AUTO_COMPACT_CHOICES, AUTO_COMPACT_DEFAULT, IDLE_COMPACT_MS, autoCompactPct, idleCompactPct, shouldCompact, tokens, type ContextUsage } from '../../shared/context';
import { confirmStop } from '../../shared/stop';
const fromAgent = (text: string): boolean => /^\(from agent "/.test(text.trim()); // another agent's message, as it is handed to a chat
import { Accounts } from './Accounts';
import { Welcome } from './Welcome';
import typesafeMark from '../../assets/typesafe.png'; // TypeSafe's mark, on Jev agent rows: whose agent it is, like the provider marks
import { Glasses, Copy, EyeOff as HideIcon, Pencil, Bug, Logs, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Paperclip, Settings, MessageSquareWarning, Move, Keyboard, ChevronRight, Eye, FolderPlus, Folder, FolderOpen, Laptop, Mic, PanelLeft, Plus, RotateCw, Search, SlidersHorizontal, Settings2, Square, SquarePen, Trash2, MicOff, Volume2, VolumeX, AudioLines, Wrench, Brain, X, Check, ShieldQuestion } from 'lucide-react';
import { localSrc, md } from './md';
import { Pane, type PaneTarget } from './Pane';
import { exactAgents, findAgents, findFolderIn, matchSession, shortIds, shortTitle } from '../../shared/roster';
import { FEEDBACK_TYPES, type FeedbackType } from '../../shared/feedback';
import { wireChatTools, QUOTE_EVENT } from './chatTools';
import { checkLine, justUpdated, offersUpdate, shouldAsk, updatedNote, updateNote, type CheckedStatus, type UpdateStatus } from '../../shared/update';
import { changelogSince, recentNotes } from '../../shared/changelog';
import { answerIs, stopSaysMore } from '../../shared/orders';
import { ACK_MODEL_KEY, orderMaySetProviderPermissions, DICTATED_TAG, JAUVEX_HELLO, settledVoice, PAUSE_MAX_MS, feedbackHello, feedbackOnError, SIGN_IN_IN_APP, type AgentRequestEvent, type JauvexEntry, type UiState, type AgentCommand, type AgentResult, type Attachment, PROVIDERS, PROVIDER_LABEL, VOICE_DEFAULTS, kickoffMessage, type CommandDetails, providerOf, type VoiceCommand, type AppCommand, type Block, type BusyTriage, type DebugEvent, type ChatEvent, type ChatMessage, type ModelOption, type PermissionDecision, type Project, type Permissions, type Provider, type SessionInfo, type SessionPrefs, type VoiceSettings, type VoiceStatus } from '../../shared/types';
import { ago, api, pickFolder, size } from './api';
import { VoiceEngine, clean, type VoicePhase } from './voice';
import { Orb } from './Orb';
import { JevPad } from './JevPad';
import { BoardView } from './BoardView';
import { WorkflowView, type RunControl, type StepAgents, type EmbeddedMail } from './WorkflowView';
import { Runner } from './runner';
import { withoutOutcome, parseWorkflow, parseRun, formatRun, stamp, parseTrigger, isDue, windowDue, firesAfter, stepTitle, workflowBase, SCHEDULE_TICK_MS, DEFAULT_TRIES, missedSlot, missedBy, missedNote, MISSED_DEFAULT, MISSED_OPTIONS, type MissedPolicy, type Run, type WorkflowInfo, realSteps } from '../../shared/workflow';
import { doneFileOf, type BoardInfo } from '../../shared/board';
import { agentBlocks, closesWaitingStep, ownTurn, replyBack, noResponse, unanswered, needsYouIn, withoutNeedsYou } from '../../shared/delivery';
const hasNeedsYou = (m: ChatMessage): boolean => m.blocks.some((b) => b.type === 'text' && needsYouIn(b.text));
import { foldAgents, type ThreadUnit, threadUnits, toolImage, type WorkPart } from '../../shared/thread';
import { applyTheme, themeOf, type Theme } from './theme';
import { badgeText, counted, seen, countOf, unreadFrom, type Unread } from '../../shared/unread';
import { inSlots, moveFolder } from '../../shared/folder-order';
import { t, LANGUAGES, resolveLanguage, type Language, type LanguagePref } from '../../shared/i18n';
import { chooseLanguage, langSettingOf, savedLanguageSetting, syncLanguage } from './language';
const tr = t; // t() inside code where a local named t (a transcript, a timer) hides it


// One mounted chat, as the app's agent router sees it: it can be handed a message (steered into a running turn, or sent as a new one).
type ChatBridge = { deliver: (text: string, replyTo?: Sel) => Promise<void>; note?: (text: string) => void /* a line for the person, no turn (FB-09) */ }; // replyTo: the reply to this message goes back to that agent by itself
type SideVoice = { muteIn?: number | null; phase: VoicePhase; level: React.RefObject<number>; micMuted: boolean; speakerOff: boolean; hush: () => void; toggleMic: () => void; toggleSpeaker: () => void; end: () => void };
type QueueItem = { text: string; images: Attachment[]; spoken?: boolean; shown?: boolean; replyTo?: Sel /* an agent's or a workflow step's: its answer goes there (T-228) */ }; // shown: already in the thread (a stop's words, a message handed to a turn that never read it): sent without a second bubble // one queued message: its text, the images pasted with it, and whether it was dictated (it goes out tagged)
type Sel = { projectId: string; sessionId: string | null; key: string; kind?: 'jev' | 'board' | 'workflow' | 'run'; file?: string /* a workflow's or a board's file, relative to the folder */; step?: number /* kind run: the step whose reply this is */; voice?: boolean; name?: string; kickoff?: string; purpose?: string; detailsId?: string; adopt?: string; provider?: Provider /* a new agent's, named by an order: the chat takes it over any fallback (T-229) */ }; // adopt: a turn already running in the main process (the window was reloaded); its chat id // detailsId: the model is still reading the order; name and kickoff may still change // kickoff: the first message of an agent opened by an order to the app, sent by itself // name: given by a spoken command ("... named X"), applied once the session exists // voice: opened by a spoken command, so voice mode carries on there // kind jev: sessionId is a Jev agent's id, and the view is its pad, not a chat
type Spoken = { text: string; audio: ArrayBuffer | null };
// "Stop" must stop at once: a short utterance with a stop word is acted on from the transcript itself, without asking any model.
// Spanish "para" and "alto" are also everyday words ("for", "high"), so they only count when they are the whole utterance, give or take "ya" or "eso".
const STOP_WORD = /\b(stop|cancel|abort|halt)\b/i;
/** The first sentences of an answer, up to about 260 characters: what gets said when the voice model has nothing in time. */
const opening = (plain: string): string => { const parts = plain.match(/[^.!?]+[.!?]+/g) ?? [plain]; let out = ''; for (const s of parts) { if (out && (out + s).length > 260) break; out += s; } return (out || plain).slice(0, 320).trim(); };
/** A Mac's title bar is the window's drag area, the title included: a double-click there is the system's (zoom), so the title's rename is the
 *  pencil beside it; elsewhere the system's frame moves the window and a double-click on the title renames. */
const MAC_BAR = window.desktop?.platform === 'darwin';
const CONTEXT_TAG = /(?:<jev-agent-context>[\s\S]*?<\/jev-agent-context>\s*|<workflow-context>[\s\S]*?<\/workflow-context>\s*|<board-context>[\s\S]*?<\/board-context>\s*|\s*<app-rules-update>[\s\S]*?<\/app-rules-update>\s*)(?:\[voice transcript\] )?|^\[voice transcript\] /g; // what the app sends along with the user's words (a Jev agent's, a workflow's or a board's context, the rules an update added), and the dictation tag at the start of their words, after that context too (in a board's or a workflow's chat it kept showing): never shown
/** The Jauvex agent's chat, which the app keeps its own copy of, shows this many of its latest messages, and as many more at each "Load earlier" (T-272). */
const COPY_PAGE = 150;
const textOf = (m: ChatMessage): string => m.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join(' ').replace(CONTEXT_TAG, '').replace(/\s+/g, ' ').trim();
/** Where the agent's session meets the app's copy of the chat: the person's words the copy recorded itself, before its first message of that
 *  session, are in the session too (under the session's own ids): the session's copy of them is left out, not shown twice (T-272). */
const seamOf = (head: string[]) => (m: ChatMessage): boolean => m.role === 'user' && head.some((t) => !!t && textOf(m).includes(t));
const HOLD_MS = 2500; // how long a half-finished thought waits for its second half before it is sent as it is
const isStopCommand = (text: string): boolean => text.trim().split(/\s+/).length <= 10 && STOP_WORD.test(text);
const CLAUDE_MODELS: ModelOption[] = [{ id: 'claude-opus-5-5', label: 'Opus 5.5' }, { id: 'claude-fable-5-2', label: 'Fable 5.2' }, { id: 'claude-fable-5-1', label: 'Fable 5.1' }, { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5' }, { id: 'claude-opus-5', label: 'Opus 5' }, { id: 'claude-sonnet-5', label: 'Sonnet 5' }, { id: 'claude-haiku-5-5', label: 'Haiku 5.5' }, { id: 'claude-haiku-4-5', label: 'Haiku 4.5' }]; // the ids the CLI knows (0.3.280 added Opus 5.5, 0.3.321 Fable 5.2; Sonnet 5.5 and Haiku 5.5 known since 0.3.302); 'Default model' in the selector is the CLI's own default
const CLAUDE_DEFAULT_MODEL = 'claude-opus-5-5'; // a new Claude session with no model picked runs on this, not on the CLI's default
const modelKey = (p: Provider) => (p === 'claude' ? 'cvc.model' : `cvc.model.${p}`);
const effortKey = (p: Provider) => (p === 'claude' ? 'cvc.effort' : `cvc.effort.${p}`);
const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT_LABEL = (): Record<string, string> => ({ minimal: t('app.effort.minimal'), low: t('app.effort.low'), medium: t('app.effort.medium'), high: t('app.effort.high'), xhigh: t('app.effort.xhigh'), max: t('app.effort.max'), ultra: t('app.effort.ultra') });

/** Jauvex's own mark: two strands that cross, one over the other (two providers, one app). The strands flow while a turn runs. */
export function Mark({ busy = false }: { busy?: boolean }) {
  return (
    <svg className={`mark${busy ? ' busy' : ''}`} viewBox="0 0 24 24" aria-hidden="true">
      <mask id="mark-under"><rect width="24" height="24" fill="#fff" /><path d="M4 6.5C11 6.5 13 17.5 20 17.5" stroke="#000" strokeWidth="6.4" /></mask>
      <path className="strand under" pathLength={20} mask="url(#mark-under)" d="M4 17.5C11 17.5 13 6.5 20 6.5" />
      <path className="strand over" pathLength={20} d="M4 6.5C11 6.5 13 17.5 20 17.5" />
    </svg>
  );
}

/** A text cut at about n characters on a word, for a notification or a dashboard line. */
const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : s);
export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  useEffect(() => wireChatTools(), []); // copy buttons, the yellow box's quote, the thread's right-click menu (chatTools.ts)
  const [autoCompact, setAutoCompact] = useState(AUTO_COMPACT_DEFAULT); // compact an agent's conversation when its context is this full (T-74); every open chat is told
  const changeAutoCompact = (pct: number) => { setAutoCompact(pct); void api.setUi({ autoCompact: pct }); window.dispatchEvent(new CustomEvent('cvc-auto-compact', { detail: pct })); };
  // Who is signed in: only a signed-in provider can be chosen for a new session, a move or the default (checked at start and after every sign-in or sign-out).
  const [signedIn, setSignedIn] = useState<Record<Provider, boolean>>({ claude: true, codex: true, grok: true, open: false });
  useEffect(() => { const check = () => void Promise.all(PROVIDERS.map((p) => window.desktop.accountStatus(p).then((st) => [p, st.signedIn] as const).catch(() => [p, true] as const))).then((all) => setSignedIn(Object.fromEntries(all) as Record<Provider, boolean>)); check(); return window.desktop.onAccountEvent((e) => { if (e.type === 'done') setTimeout(check, 500); }); }, []);
  const [sideTab, setSideTabState] = useState<SideTab>(savedSideTab); const setSideTab = (k: SideTab) => { setSideTabState(k); try { localStorage.setItem('cvc.sideTab', k); } catch { /* not kept: the tab still switches */ } }; // the left panel's tab (as in Jauvex Pro)
  const [sideQuery, setSideQuery] = useState(''); // the left panel's filter (as in Jauvex Pro)
  const [jauvex, setJauvex] = useState<Project | null>(null); const [jauvexSession, setJauvexSession] = useState<string | null>(null); const [jauvexProvider, setJauvexProvider] = useState<Provider | null>(null); const [jauvexMove, setJauvexMove] = useState<'unified' | 'handoff'>('unified'); const [showJauvex, setShowJauvex] = useState(true); const [defaultProvider, setDefaultProvider] = useState<Provider | null>(null); // the Jauvex agent (the app's own folder as a project) and the default agent
  const [infos, setInfos] = useState<Record<string, SessionInfo[]>>({});
  const [sel, setSel] = useState<Sel | null>(null);
  // New replies, per agent (T-226): a reply counts on its agent while that agent is not
  // on screen, its row shows the count, and a moment on screen clears it (at start another chat is on screen for an instant before the one
  // restored). Kept on this computer: a reload or a restart keeps them.
  const [unread, setUnread] = useState<Unread>(() => { try { return unreadFrom(localStorage.getItem('cvc.unread')); } catch { return {}; } });
  useEffect(() => { try { localStorage.setItem('cvc.unread', JSON.stringify(unread)); } catch { /* this window only */ } }, [unread]);
  const selNow = useRef<Sel | null>(null); selNow.current = sel; // what is on screen, for the reply handlers
  useEffect(() => { const sid = sel?.sessionId; if (!sid) return; const t = window.setTimeout(() => setUnread((u) => seen(u, sid)), 1200); return () => window.clearTimeout(t); }, [sel?.sessionId]);
  const [history, setHistory] = useState<Sel[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [sidebar, setSidebar] = useState(true);
  const [picker, setPicker] = useState<Project | null>(null);
  // Each folder's boards (T-171): its markdown to-do lists, read again on every refresh, on focus and every 15 s (agents write them).
  const [boards, setBoards] = useState<Record<string, BoardInfo[]>>({});
  const [workflows, setWorkflows] = useState<Record<string, WorkflowInfo[]>>({}); // each folder's workflows (workflows/*.md), for the sidebar and the schedules
  const [nameBox, setNameBox] = useState<{ title: string; hint?: string; placeholder?: string; then: (name: string | null) => void } | null>(null);
  const askName = (title: string, hint?: string, placeholder?: string) => new Promise<string | null>((then) => setNameBox({ title, hint, placeholder, then }));
  const [showMeta, setShowMeta] = useState(false); const [dev, setDev] = useState(false); // dev: developer mode (T-247), off by default
  const [dashEnabled, setDashEnabled] = useState(true); // the dashboard on this computer, which can be switched off (T-279)
  const dashSet = (on: boolean) => { setDashEnabled(on); void api.setUi({ dashboard: on }); };
  const metaOn = dev && showMeta; // system events show in developer mode only, where their button is (T-259)
  const [error, setError] = useState<string | null>(null);
  const [renameAt, setRenameAt] = useState<'title' | 'row'>('row'); // one input at a time: in the title bar or in the sidebar row
  const [renaming, setRenaming] = useState<string | null>(null); // `${projectId}:${sessionId}` of the session whose name is being typed
  const rename = async (projectId: string, sessionId: string, title: string) => { setRenaming(null); const name = title.trim(); if (!name) return;
    try { if (projects.find((p) => p.id === projectId)?.jev?.some((a) => a.id === sessionId)) await api.jevSave(projectId, sessionId, { name }); else await api.rename(projectId, sessionId, name); await refresh(); } catch (e) { setError((e as Error).message); } };
  // Taking a session out of the sidebar deletes nothing: it stays with its provider and can be added back with +.
  const hideSession = async (p: Project, sessionId: string) => {
    try { await api.setSessions(p.id, p.sessions.filter((x) => x !== sessionId), p.providers ?? {}); if (sel?.projectId === p.id && sel.sessionId === sessionId) setSel(null);
      setOpened((o) => o.filter((x) => !(x.projectId === p.id && x.sessionId === sessionId) || busyRef.current[x.key])); await refresh(); } catch (e) { setError((e as Error).message); } };
  // Jev agents: offered when a TypeSafe key is on this Mac. Picking "Jev" for a new session turns it into an agent's pad.
  const [jevKey, setJevKey] = useState(false);
  useEffect(() => { void api.jevAvailable().then(setJevKey).catch(() => setJevKey(false)); }, []);
  const openJev = (projectId: string, agentId: string) => open({ projectId, sessionId: agentId, key: `${projectId}:jev:${agentId}`, kind: 'jev' });
  const newJev = async (projectId: string, replaceKey?: string, name?: string) => {
    try { const agent = await api.jevCreate(projectId); if (name) await api.jevSave(projectId, agent.id, { name }); await refresh(); if (replaceKey) setOpened((o) => o.filter((x) => x.key !== replaceKey)); openJev(projectId, agent.id); } catch (e) { setError((e as Error).message); } };
  const deleteJev = async (projectId: string, agentId: string) => {
    if (!window.confirm(t('app.jev.confirmDelete'))) return;
    try { await api.jevDelete(projectId, agentId); setOpened((o) => o.filter((x) => x.sessionId !== agentId)); if (sel?.sessionId === agentId) setSel(null); await refresh(); } catch (e) { setError((e as Error).message); } };
  // Spoken to the app itself: "create a new Codex agent in the homepage project". The voice has already said what it is doing.
  const runCommand = (cmd: AppCommand, fromProjectId: string, fallback: Provider) => {
    if (cmd.type === 'restart-app') { void window.desktop.appRestart(); return; }
    if (cmd.type === 'reload-ui') { setTimeout(() => void window.desktop.appReload(), 1500); return; } // after the voice has said so
    if (cmd.type === 'goodbye' || cmd.type === 'hold' || cmd.type === 'confirm') return; // the chat that heard it handles these itself (a question is asked there)
    const projectId = cmd.projectId && projects.some((p) => p.id === cmd.projectId) ? cmd.projectId : projects.find((p) => p.id === fromProjectId && !p.builtin) ? fromProjectId : projects.find((p) => !p.builtin)?.id ?? fromProjectId; /* never the app's own folder unless asked for it */
    if (cmd.provider === 'jev') { void newJev(projectId, undefined, cmd.name); return; }
    const folder = projects.find((p) => p.id === projectId);
    // The microphone stays where the order was given (one voice in the app); the new agent gets a first message so it exists and knows why it was opened.
    localStorage.setItem('cvc.provider', cmd.provider ?? fallback); open({ projectId, sessionId: null, key: `${projectId}:new:${Date.now()}`, ...(cmd.provider ? { provider: cmd.provider } : {}), ...(cmd.name ? { name: cmd.name } : {}), ...(cmd.purpose ? { purpose: cmd.purpose } : {}), ...(cmd.detailsId ? { detailsId: cmd.detailsId } : { kickoff: cmd.kickoff ?? kickoffMessage(folder?.name ?? 'this folder', folder?.path ?? '', cmd.name, cmd.purpose) }) });
  };
  const [accountsOpen, setAccountsOpen] = useState(false);
  // Every action in the app, for an agent: a request file in data/commands (scripts/jauvex.ts) reaches this, the result goes back the same way.
  const findFolder = (ref?: string): Project | null => { if (!ref) return projects.find((p) => p.id === sel?.projectId && !p.builtin) ?? projects.find((p) => !p.builtin) ?? null; return findFolderIn(projects, ref); }; /* by name, the app's own folder last (T-254) */
  const findSession = (folder: Project | null, ref: string): { projectId: string; sessionId: string } | null => { const n = ref.trim().toLowerCase(); const pool = folder ? [folder] : projects; for (const p of pool) { const list = infos[p.id] ?? []; const hit = matchSession(list, ref); if (hit) return { projectId: p.id, sessionId: hit.sessionId }; const o = opened.find((x) => x.projectId === p.id && x.name?.toLowerCase() === n && x.sessionId); if (o?.sessionId) return { projectId: p.id, sessionId: o.sessionId }; } return null; };
  const runAgentCommand = async (c: AgentCommand & { byAgent?: boolean /* typed in an agent's shell */; agentSession?: string /* which agent, when its shell knows */ }): Promise<AgentResult> => {
    // Who writes a kickoff or a message typed from a shell: a worker's kickoff written by its lead showed as the user's, and the new agent could
    // take it as the user's words. An agent's is tagged as its messages are ("(from agent ..."), by its session when its shell says, else by the
    // name it gives (--from); an agent that says neither is "another agent". Only what the user types stays theirs.
    const authorPrefix = (o: { author?: string }): string => {
      const tag = (name: string, sid?: string | null) => `(from agent "${name}"${sid ? ` [${idOf(sid)}]` : ''}) `;
      if (c.agentSession) { const a = roster().find((x) => x.sessionId === c.agentSession); if (a) return tag(a.name, a.sessionId); }
      const name = o.author?.replace(/[\u0000-\u001f()\[\]"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) ?? '';
      if (name) { const h = exactAgents(roster(), name); return h.length === 1 ? tag(h[0]!.name, h[0]!.sessionId) : tag(name); }
      return c.byAgent ? tag(t('chat.anotherAgent')) : '';
    };
    try {
      switch (c.type) {
        case 'list': return { ok: true, defaultProvider, folders: projects.filter((p) => !p.builtin).map((p) => ({ id: p.id, name: p.name, path: p.path, sessions: roster().filter((a) => a.projectId === p.id).map(({ sessionId, name, provider, busy }) => ({ id: sessionId, name, provider, busy })) })), jauvex: jauvex ? { id: jauvex.id, path: jauvex.path, session: jauvexSession } : null };
        case 'add-folder': { const p = await api.addProject(c.path); await refresh(); return { ok: true, folder: { id: p.id, name: p.name, path: p.path } }; }
        case 'pick-folder': { const dir = await pickFolder(); if (!dir) return { ok: false, error: 'the user chose no folder' }; const p = await api.addProject(dir); await refresh(); return { ok: true, folder: { id: p.id, name: p.name, path: p.path } }; }
        case 'new-agent': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'no folder yet: add-folder first' };
          const provider = c.provider ?? jauvexProvider ?? defaultProvider ?? 'claude'; /* unnamed: the Jauvex agent's own provider, the creator's configuration */ const kickoff = c.kickoff?.trim() ? `${authorPrefix(c)}${c.kickoff}` : kickoffMessage(folder.name, folder.path, c.name, c.purpose); /* always a first message: an agent exists once it has had one, and an empty chat vanished (2026-09-24) */
          if (provider === 'jev') { await newJev(folder.id, undefined, c.name); return { ok: true, folder: folder.name, provider }; }
          // the provider asked for, as it is now: the window looks at sign-ins once, at start, and a provider slow to answer there stayed "signed out"
          // for the whole run; every agent ordered of it after that silently became one of another provider (T-229, from the other edition)
          const st = await window.desktop.accountStatus(provider).catch(() => null); if (st && !st.signedIn) return { ok: false, error: `${PROVIDER_LABEL[provider]} is not signed in on this computer: no agent was made. Sign in (${provider === 'claude' ? 'claude auth login' : provider === 'codex' ? 'codex login' : 'grok login'}), then order it again.` };
          if (st) setSignedIn((s) => (s[provider] ? s : { ...s, [provider]: true }));
          localStorage.setItem('cvc.provider', provider); const key = `${folder.id}:new:${Date.now()}`; open({ projectId: folder.id, sessionId: null, key, provider, ...(c.name ? { name: c.name } : {}), ...(c.purpose ? { purpose: c.purpose } : {}), kickoff }); return { ok: true, folder: folder.name, provider, key, started: true }; }
        case 'import': { // a folder's existing sessions into its sidebar, as its search button does, without taking the screen (T-150: an agent asked to import sessions had only `open`, and opened them over the chat on screen)
          const folder = findFolder(c.folder); if (!folder || folder.builtin) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'which folder? --folder <name|path|id>' };
          const [all, st] = await Promise.all([api.sessions(folder.id), api.state()]); const listed = st.projects.find((x) => x.id === folder.id)?.sessions ?? folder.sessions; /* the saved list, not this window's copy */ const title = (x: SessionInfo) => x.customTitle || shortTitle(x.summary) || x.sessionId.slice(0, 8);
          if (!c.sessions?.length) { const out = all.filter((x) => !listed.includes(x.sessionId)); const max = Math.max(1, Math.min(500, c.last ?? 50)); return { ok: true, folder: folder.name, importable: out.slice(0, max).map((x) => ({ id: x.sessionId, title: title(x), provider: x.provider, modified: new Date(x.lastModified).toISOString().slice(0, 16) })), ...(out.length > max ? { more: out.length - max } : {}) }; }
          const hits = c.sessions.map((ref) => ({ ref, hit: matchSession(all, ref) })); const found = hits.flatMap((h) => (h.hit ? [h.hit] : [])); const missing = hits.filter((h) => !h.hit).map((h) => h.ref);
          if (!found.length) return { ok: false, error: `no session of ${folder.name} is ${missing.map((m) => `"${m}"`).join(' or ')} (import --folder "${folder.name}" with no session lists the ones there are)` };
          await api.setSessions(folder.id, [...listed, ...found.map((x) => x.sessionId)], Object.fromEntries(found.map((x) => [x.sessionId, x.provider]))); await refresh();
          return { ok: true, folder: folder.name, imported: found.map((x) => ({ id: x.sessionId, title: title(x), provider: x.provider })), ...(missing.length ? { notFound: missing } : {}) }; }
        case 'new-board': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'no folder yet: add-folder first' }; if (!c.name?.trim()) return { ok: false, error: 'name the board: --name "..."' };
          const file = await api.newBoard(folder.id, c.name.trim()); await loadBoards(folder); const title = (await api.boards(folder.id)).find((b) => b.file === file)?.title ?? c.name.trim();
          open({ projectId: folder.id, sessionId: null, key: `${folder.id}:board:${file}`, kind: 'board', file, name: title }); return { ok: true, folder: folder.name, board: file }; }
        case 'new-workflow': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'no folder yet: add-folder first' }; if (!c.name?.trim()) return { ok: false, error: 'name the workflow: --name "..."' };
          const name = c.name.trim(); const file = await api.newWorkflow(folder.id, name, DEFAULT_AGENT); await loadWorkflows(folder); open({ projectId: folder.id, sessionId: null, key: `${folder.id}:wf:${file}`, kind: 'workflow', file, name }); return { ok: true, folder: folder.name, file, path: `${folder.path}/${file}` }; }
        case 'run': case 'runs': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'no folder yet: add-folder first' }; const wf = c.workflow ? await findWorkflow(folder, c.workflow) : null; if (!wf) return { ok: false, error: `no workflow "${c.workflow ?? ''}" in ${folder.name}: ${(workflows[folder.id] ?? []).map((w) => w.file).join(', ') || 'none yet'}` };
          if (c.type === 'runs') { const { runs } = await api.workflow(folder.id, wf.file); return { ok: true, workflow: wf.name, file: wf.file, runs: runs.map((r) => ({ n: r.n, started: r.started, result: r.result, took: r.tookText ?? null, version: r.version ?? null, record: r.file })) }; }
          open({ projectId: folder.id, sessionId: null, key: `${folder.id}:wf:${wf.file}`, kind: 'workflow', file: wf.file, name: wf.name }); await startRun(folder, wf.file); const { runs } = await api.workflow(folder.id, wf.file); const now = runs[0]; return { ok: true, workflow: wf.name, file: wf.file, run: now?.n ?? null, record: now?.file ?? null, note: 'the run record fills in as it goes; `runs` shows it' }; }
        case 'decide': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'no folder yet' }; const wf = c.workflow ? await findWorkflow(folder, c.workflow) : null; if (!wf) return { ok: false, error: `no workflow "${c.workflow ?? ''}" in ${folder.name}` };
          await attachRun(folder, wf.file); const r = runners.current.get(runKey(folder, wf.file)); if (!r) return { ok: false, error: `${wf.name} has no live run` }; if (r.waiting !== 'user') return { ok: false, error: `run #${r.run.n} of ${wf.name} is at step ${r.current}, which waits for "${r.waitingFor}", not for the user` };
          const step = r.current; const gate = { ...r.def.steps[step - 1]!, name: stepTitle(r.def.steps[step - 1]!) }; const ok = await decideRun(folder, wf.file, step, c.outcome ?? '', c.note); return ok ? { ok: true, workflow: wf.name, run: r.run.n, step, decided: c.outcome } : { ok: false, error: `"${c.outcome ?? ''}" is not an outcome of step ${step} (${gate.name}): ${gate.then || 'no then line'}` }; }
        case 'move-workflow': case 'move-session': { // T-217: to another folder of the app, with the sessions that go with it, whatever their provider
          const from = findFolder(c.folder); const to = c.to ? findFolder(c.to) : null;
          if (!to || to.builtin) return { ok: false, error: c.to ? `no folder "${c.to}"` : 'to which folder? --to <name|path|id>' };
          const running = ((await window.desktop.chatLive().catch(() => [])) as { sessionId: string | null }[]).map((t) => t.sessionId);
          if (c.type === 'move-workflow') {
            if (!from || from.builtin) return { ok: false, error: c.folder ? `no folder "${c.folder}"` : 'which folder is it in? --folder <name|path|id>' };
            const wf = await findWorkflow(from, c.workflow ?? ''); if (!wf) return { ok: false, error: `no workflow "${c.workflow ?? ''}" in ${from.name}` };
            if (from.id === to.id) return { ok: false, error: `${wf.name} is in ${to.name} already` };
            if (runners.current.get(runKey(from, wf.file)) && !runners.current.get(runKey(from, wf.file))!.over) return { ok: false, error: `${wf.name} is running: stop its run first, or wait for it to end` };
            const chat = await api.workflowChat(from.id, wf.file); if (chat.sessionId && running.includes(chat.sessionId)) return { ok: false, error: `${wf.name}'s chat is answering: move it when its turn is over` };
            // its view and the chat mounted in it close here, and any view of that file left open in the new folder: they open again from the
            // new folder, the conversation with them
            const here = (x: { projectId: string; file?: string }) => (x.projectId === from.id || x.projectId === to.id) && x.file === wf.file;
            setOpened((o) => o.filter((x) => !here(x))); if (sel && here(sel)) setSel(null);
            const moved = await api.moveWorkflow(from.id, wf.file, to.id); await refresh();
            return { ok: true, workflow: wf.name, file: moved.file, from: from.name, to: to.name, chat: moved.chat ? `its chat's session (${moved.chat.provider ?? 'claude'}) moved with it` : 'it had no chat yet' };
          }
          const hit = findSession(from, c.session ?? ''); if (!hit) return { ok: false, error: `no session "${c.session ?? ''}"${from ? ` in ${from.name}` : ''}` };
          const owner = projects.find((p) => p.id === hit.projectId); if (!owner || owner.builtin) return { ok: false, error: "the app's own agent stays in its own folder" };
          if (owner.id === to.id) return { ok: false, error: `it is in ${to.name} already` }; if (running.includes(hit.sessionId)) return { ok: false, error: 'it is working: move it when its turn is over' };
          setOpened((o) => o.filter((x) => !(x.projectId === owner.id && x.sessionId === hit.sessionId))); if (sel?.projectId === owner.id && sel.sessionId === hit.sessionId) setSel(null);
          const r = await api.moveSession(owner.id, hit.sessionId, to.id); await refresh();
          return { ok: true, session: hit.sessionId, provider: r.provider, from: owner.name, to: to.name }; }
        case 'stop-run': case 'resend-run': { const folder = findFolder(c.folder); if (!folder) return { ok: false, error: `no folder "${c.folder ?? ''}"` }; const wf = c.workflow ? await findWorkflow(folder, c.workflow) : null; if (!wf) return { ok: false, error: `no workflow "${c.workflow ?? ''}" in ${folder.name}` };
          if (c.type === 'stop-run') { await stopRun(folder, wf.file); return { ok: true, workflow: wf.name, stopped: true }; }
          await attachRun(folder, wf.file); const r = runners.current.get(runKey(folder, wf.file)); if (!r) return { ok: false, error: `${wf.name} has no live run` }; await resendRun(folder, wf.file); return { ok: true, workflow: wf.name, resent: r.current }; }
        case 'open': { if (!c.session) { if (!jauvex) return { ok: false, error: 'no Jauvex agent' }; const key = `${jauvex.id}:jauvex`; open({ projectId: jauvex.id, sessionId: jauvexSession, key, name: 'Jauvex' }); return { ok: true, opened: 'Jauvex' }; }
          const hit = findSession(c.folder ? findFolder(c.folder) : null, c.session) /* no folder named: every folder */; if (!hit) return { ok: false, error: `no session "${c.session}"` };
          // an opened session goes in its folder's list too: shown only as an open chat, it dropped out when other chats took the eight places (T-152: sessions an agent opened went a few at a time)
          const saved = (await api.state()).projects.find((x) => x.id === hit.projectId); const add = !!saved && !saved.builtin && !saved.sessions.includes(hit.sessionId);
          if (add) { const pv = infos[hit.projectId]?.find((x) => x.sessionId === hit.sessionId)?.provider; await api.setSessions(hit.projectId, [...saved.sessions, hit.sessionId], pv ? { [hit.sessionId]: pv } : {}); await refresh(); }
          open({ projectId: hit.projectId, sessionId: hit.sessionId, key: `${hit.projectId}:${hit.sessionId}` });
          return { ok: true, opened: hit.sessionId, ...(add ? { listed: `now in ${saved.name}'s sidebar; to bring sessions in without taking the user's screen, use import --folder "${saved.name}" <session id|title> ...` } : {}) }; }
        case 'send': { const hit = findSession(c.folder ? findFolder(c.folder) : null, c.session) /* no folder named: every folder */; if (!hit) return { ok: false, error: `no session "${c.session}"` }; const ok = await deliverTo(hit.projectId, hit.sessionId, `${authorPrefix(c)}${c.text}` /* a shell's says who writes */); return ok ? { ok: true, sent: hit.sessionId } : { ok: false, error: 'the session could not take the message' }; }
        case 'rename': { const hit = findSession(c.folder ? findFolder(c.folder) : null, c.session) /* no folder named: every folder */; if (!hit) return { ok: false, error: `no session "${c.session}"` }; await api.rename(hit.projectId, hit.sessionId, c.title); await refresh(); return { ok: true }; }
        case 'settings': { const ui: Partial<UiState> = {};
          if (c.permissionProvider || c.permissionMode) { // one provider's permissions for every session (Settings › Safety), or back to each session's own
            if (!PROVIDERS.includes(c.permissionProvider!) || !['ask', 'auto', 'yolo', 'session'].includes(c.permissionMode!)) return { ok: false, error: '--permission-provider claude|codex|grok --permission-mode ask|auto|yolo|session' };
            const modes = { ...(await api.state()).ui?.providerPermissions };
            // an order only lowers what agents may do; raising it is the user's, in the window (agents run these orders)
            if (!orderMaySetProviderPermissions(modes[c.permissionProvider!], c.permissionMode === 'session' ? undefined : (c.permissionMode as Permissions))) return { ok: false, error: `Raising what ${PROVIDER_LABEL[c.permissionProvider!]} agents may do is the user's choice, in the window (Settings, Safety): an order only lowers it. Ask the user if it is needed.` };
            if (c.permissionMode === 'session') delete modes[c.permissionProvider!]; else modes[c.permissionProvider!] = c.permissionMode as Permissions;
            await api.setUi({ providerPermissions: modes }); window.dispatchEvent(new CustomEvent('provider-permissions', { detail: modes }));
            return { ok: true, providerPermissions: modes };
          }
          if (c.jauvexMove) { setJauvexMove(c.jauvexMove); ui.jauvexMove = c.jauvexMove; } if (c.defaultProvider) { setDefaultProvider(c.defaultProvider); localStorage.setItem('cvc.provider', c.defaultProvider); ui.defaultProvider = c.defaultProvider; } if (typeof c.showJauvex === 'boolean') { setShowJauvex(c.showJauvex); ui.showJauvex = c.showJauvex; } if (typeof c.welcomeNext === 'boolean') { setWelcomeNext(c.welcomeNext); ui.welcomed = !c.welcomeNext; } if (typeof c.autoCompact === 'number') { if (!(c.autoCompact >= 0 && c.autoCompact <= 100)) return { ok: false, error: '--auto-compact takes a percentage from 1 to 99, or provider (the provider decides)' }; const n = Math.round(c.autoCompact); setAutoCompact(n); window.dispatchEvent(new CustomEvent('cvc-auto-compact', { detail: n })); ui.autoCompact = n; }
          if (c.workflowMissed !== undefined) { if (!MISSED_OPTIONS.some(([k]) => k === c.workflowMissed)) return { ok: false, error: '--workflow-missed takes run (run it as soon as the app opens), alert (tell the user and ask: the default) or nothing' }; ui.workflowMissed = c.workflowMissed as MissedPolicy; }
          if (c.language !== undefined) { if (c.language !== 'auto' && !(c.language in LANGUAGES)) return { ok: false, error: `--language takes auto (the system's) or ${Object.keys(LANGUAGES).join(', ')}` }; void chooseLanguage(langSettingOf(c.language)); return { ok: true, language: c.language }; }
          if (!Object.keys(ui).length) { const cur = (await api.state()).ui; return { ok: true, workflowMissed: cur?.workflowMissed ?? MISSED_DEFAULT }; }
          await api.setUi(ui); return { ok: true, ...ui }; }
        case 'wait': { // FB-09: a lead woken when the agents it waits for have finished a turn
          const one = (n: string) => { const h = exactAgents(roster(), n.trim()); return h.length === 1 && h[0]!.sessionId ? h[0]! : null; }; // FB-122: the exact name or id, never a near one
          const lead = c.agent ? one(c.agent) : null; if (!lead) return { ok: false, error: `${c.agent ? `no agent here is named exactly "${c.agent}"` : 'whose wait is it'}: wait --agent "<your name, exactly as in list, or your [id]>" --for "<agent>, <agent>"` };
          if (c.off) { const n = waits.current.length; waits.current = waits.current.filter((w) => w.lead.sessionId !== lead.sessionId); saveWaits(); return { ok: true, stopped: n - waits.current.length }; }
          const names = (c.for ?? '').split(',').map((x) => x.trim()).filter(Boolean); if (!names.length) return { ok: false, error: '--for "<agent>, <agent>": whom you wait for' };
          const left = new Map<string, string>(); for (const n of names) { const a = one(n); if (!a) return { ok: false, error: `no agent here is named exactly "${n}" (its name as in list, or its [id])` }; if (a.sessionId === lead.sessionId) return { ok: false, error: 'you cannot wait for yourself' }; left.set(a.sessionId!, a.name); }
          startWait({ projectId: lead.projectId, sessionId: lead.sessionId!, name: lead.name }, left, 'the wait order');
          return { ok: true, waiting: [...left.values()], note: 'End your turn now: the app wakes you with their last answers once every one of them has finished a turn.' }; }
        case 'feedback': { // a person's report to Reindent, gathered by the Jauvex agent; preview: what would be attached, for them to see first
          if (c.preview) { const p = await window.desktop.feedbackPreview({ screenshot: !!c.screenshot, log: !!c.log }); return { ok: true, ...(p.screenshotFile ? { screenshot: p.screenshotFile } : {}), ...(c.log ? { log: p.log ?? '' } : {}) }; }
          const kind = (FEEDBACK_TYPES as readonly string[]).includes(c.kind ?? '') ? (c.kind as FeedbackType) : null; if (!kind) return { ok: false, error: `--type is one of ${FEEDBACK_TYPES.join(', ')}` };
          const r = await window.desktop.feedbackSend({ type: kind, title: c.title ?? '', description: c.description ?? '', contact: c.contact ?? '', screenshot: !!c.screenshot, log: !!c.log });
          return r.ok ? { ok: true, id: r.id } : { ok: false, error: r.error === 'too-many' ? 'too many sent from here in the last hour: try later' : r.error === 'offline' ? "Reindent's server could not be reached" : `not sent: ${r.error}` }; }
        case 'update': { // the app the install command made, to the latest version
          const s = await window.desktop.appUpdateStatus(); if (c.check) return { ok: true, ...s };
          const busy = roster().filter((a) => a.busy && a.sessionId !== jauvexSession && a.projectId !== jauvex?.id).map((a) => a.name); // the Jauvex agent's own turn ends with its order, whatever session its chat is on (by its session alone, a chat moved to a new one counted itself as working)
          if (busy.length && !c.now && s.installed && s.available) return { ok: false, error: `${busy.join(', ')} ${busy.length > 1 ? 'are' : 'is'} working, and the update would stop ${busy.length > 1 ? 'them' : 'it'}: update when they finish, or with --now on the user's word.`, busy };
          return await window.desktop.appUpdate(); }
        case 'theme': { // T-278: the app's colours; a palette of the user's own (the Jauvex agent's), or one of the app's themes
          const ui = (await api.state()).ui;
          if (c.set !== undefined) { if (!['light', 'dark', 'system'].includes(String(c.set))) return { ok: false, error: '--set light, dark or system (the Mac\'s own)' };
            applyTheme(c.set); await api.setUi({ theme: c.set as 'light' | 'dark' | 'system' }); window.dispatchEvent(new CustomEvent('app-theme', { detail: c.set })); return { ok: true, theme: c.set }; }
          if (c.custom !== undefined) { const r = readPalette(c.custom); if (!r.ok) return { ok: false, error: r.error };
            applyTheme('custom', r.palette); await api.setUi({ theme: 'custom', customTheme: r.palette }); window.dispatchEvent(new CustomEvent('app-theme', { detail: 'custom' })); return { ok: true, theme: 'custom', palette: r.palette }; }
          return { ok: true, theme: ui?.theme ?? 'system', palette: ui?.customTheme ?? null };
        }
        case 'welcome': setWelcomeOpen(true); return { ok: true };
        case 'reload-ui': setTimeout(() => void window.desktop.appReload(), 500); return { ok: true };
        case 'restart-app': setTimeout(() => void window.desktop.appRestart(), 500); return { ok: true };
        default: return { ok: false, error: `unknown command "${(c as { type?: string }).type ?? ''}"` };
      }
    } catch (e) { return { ok: false, error: (e as Error).message }; }
  };
  const agentCmd = useRef(runAgentCommand); agentCmd.current = runAgentCommand;
  useEffect(() => window.desktop.onAppCommand(({ id, command }) => { void agentCmd.current(command).then((r) => window.desktop.appCommandDone(id, r)); }), []);
  const [settingsOpen, setSettingsOpen] = useState(false); const [welcomeNext, setWelcomeNext] = useState(false); // the app's own settings (the wheel in the footer); welcomeNext: show the welcome again on the next start
  // The right pane: a file or a link an agent shows opens there, never in the window itself. Links are caught on the way up from any chat.
  // The right pane belongs to the session it was opened in: each keeps its own, and looking at another session
  // shows that one's pane, or none. It was one pane for the whole window and stayed open over every session.
  const [panes, setPanes] = useState<Record<string, PaneTarget>>({});
  const paneKey = sel?.key ?? ''; const pane = panes[paneKey] ?? null;
  const setPane = (t: PaneTarget | null) => setPanes((all) => { const next = { ...all }; if (t) next[paneKey] = t; else delete next[paneKey]; return next; });
  const showPane = (title: string, node: React.ReactNode, key?: string) => setPane({ kind: 'view', title, node, key }); // a workflow's step, its runs, its versions
  // The Jauvex agent's chat takes over the pane that was on screen when it has none of its own (going to the Jauvex agent closed the right pane): you go on with what you were looking at, through the app's own agent. Every other session keeps its own pane.
  const shownPane = useRef<{ key: string; pane: PaneTarget | null }>({ key: '', pane: null });
  useEffect(() => { const before = shownPane.current;
    if (before.key !== paneKey && !pane && before.pane && jauvex && sel?.projectId === jauvex.id && !sel.kind) { const carried = before.pane; setPanes((all) => (all[paneKey] ? all : { ...all, [paneKey]: carried })); return; }
    shownPane.current = { key: paneKey, pane }; }, [paneKey, pane]); // eslint-disable-line react-hooks/exhaustive-deps
  const openLink = (href: string, base: string) => { const h = href.trim(); if (!h || h.startsWith('#')) return;
    if (/^https?:\/\//i.test(h)) { setPane({ kind: 'url', url: h }); return; }
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) && !/^file:/i.test(h)) { void window.desktop.openExternal(h); return; } /* mailto and the like: the Mac */
    let p = /^file:/i.test(h) ? decodeURI(h.replace(/^file:\/\/(localhost)?/i, '')) : h; if (!p.startsWith('/') && !p.startsWith('~')) p = `${base.replace(/\/$/, '')}/${p.replace(/^\.\//, '')}`;
    setPane({ kind: 'file', path: p.replace(/[?#].*$/, '') }); };
  const openLinkRef = useRef(openLink); openLinkRef.current = openLink;
  useEffect(() => window.desktop.onPaneOpen((url) => openLinkRef.current(url, '')), []); /* the window was asked to navigate away (a link the app did not catch): the pane takes it */
  useEffect(() => { const w = Number(localStorage.getItem('cvc.pane.w')); if (w >= 320) document.documentElement.style.setProperty('--pane-w', `${w}px`); }, []);
  useEffect(() => { const w = Number(localStorage.getItem('cvc.side.w')); if (w >= 220) document.documentElement.style.setProperty('--side-w', `${w}px`); }, []);
  // The sidebar is resized from its right edge, like the right pane from its left one; the width is kept across reloads.
  // A drag ends on pointerup, pointercancel or a lost capture, and any move with no button held ends it too: a missed pointerup
  // used to leave the move listener on the grip, and hovering it then shrank the sidebar to the pointer.
  const onSideGrip = (e: React.PointerEvent<HTMLDivElement>) => { if (e.button !== 0) return; const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    const stop = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop); el.removeEventListener('lostpointercapture', stop); };
    const move = (ev: PointerEvent) => { if (!(ev.buttons & 1)) return stop(); const side = el.parentElement; if (!side) return stop(); const w = Math.round(Math.max(220, Math.min(560, ev.clientX - side.getBoundingClientRect().left))); document.documentElement.style.setProperty('--side-w', `${w}px`); localStorage.setItem('cvc.side.w', String(w)); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop); el.addEventListener('lostpointercapture', stop); };
  const catchLinks = (e: React.MouseEvent) => { const a = (e.target as HTMLElement).closest?.('a[href]'); if (!a) return; const href = a.getAttribute('href') ?? ''; if (!href || href.startsWith('#')) return; e.preventDefault(); e.stopPropagation(); const host = a.closest('.chat-host') as HTMLElement | null;
    if (a.closest('.pane') && pane?.kind === 'file') { openLink(href, pane.path.replace(/\/[^/]*$/, '')); return; } // a link in the pane's own file: beside that file (T-183)
    openLink(href, host?.dataset.base ?? ''); };
  const [welcomeOpen, setWelcomeOpen] = useState(false); // the first-run screen: opens by itself the first time the app runs (over the main window), and from the sidebar's footer after
  // The session's model read the order: the name it settled on and the first message it wrote reach the agent that already opened.
  useEffect(() => window.desktop.onCommandDetails((d: CommandDetails) => {
    const fix = <T extends Sel>(o: T): T => { if (o.detailsId !== d.id) return o; const folder = projects.find((p) => p.id === o.projectId); const name = d.name ?? o.name; const purpose = d.purpose ?? o.purpose;
      return { ...o, name, purpose, detailsId: undefined, kickoff: d.kickoff ?? kickoffMessage(folder?.name ?? 'this folder', folder?.path ?? '', name, purpose) }; };
    setOpened((all) => all.map(fix)); setSel((cur) => (cur ? fix(cur) : cur)); setHistory((h) => h.map(fix));
  }), [projects]);
  const [debugOpen, setDebugOpen] = useState(() => localStorage.getItem('cvc.debug') === '1');

  const loadBoards = useCallback(async (p: Project) => { if (p.builtin) return; try { const b = await api.boards(p.id); setBoards((x) => (JSON.stringify(x[p.id] ?? []) === JSON.stringify(b) ? x : { ...x, [p.id]: b })); } catch { /* the folder is gone */ } }, []);
  const loadWorkflows = useCallback(async (p: Project) => { if (p.builtin) return; try { const w = await api.workflows(p.id); setWorkflows((x) => (JSON.stringify(x[p.id] ?? []) === JSON.stringify(w) ? x : { ...x, [p.id]: w })); } catch { /* the folder is gone */ } }, []);
  const loadInfos = useCallback(async (p: Project) => {
    try { const sessions = await api.sessions(p.id); setInfos((m) => ({ ...m, [p.id]: sessions })); } catch (e) { setError((e as Error).message); }
  }, []);
  const refresh = useCallback(async () => {
    try { const s = await api.state(); setProjects(s.projects); s.projects.forEach((p) => { void loadInfos(p); void loadBoards(p); void loadWorkflows(p); }); } catch (e) { setError((e as Error).message); }
  }, [loadInfos, loadBoards, loadWorkflows]);
  const projectsRef = useRef<Project[]>([]); projectsRef.current = projects;
  useEffect(() => { const again = () => projectsRef.current.forEach((p) => { void loadBoards(p); void loadWorkflows(p); }); const t = setInterval(again, 15_000); window.addEventListener('focus', again); return () => { clearInterval(t); window.removeEventListener('focus', again); }; }, [loadBoards, loadWorkflows]);
  // First load: restore the folders, the picked sessions, and the session that was open last time.
  const restored = useRef(false);
  useEffect(() => { void (async () => {
    await refresh();
    if (restored.current) return; restored.current = true;
    try { const s = await api.state(); const u = s.ui; syncLanguage(u?.language); if (u?.sidebar === false) setSidebar(false); if (u?.showMeta) setShowMeta(true); if (u?.developer) setDev(true); if (u?.dashboard === false) setDashEnabled(false); applyTheme(u?.theme, u?.customTheme ?? null); setAutoCompact(autoCompactPct(u)); if (!u?.welcomed) setWelcomeOpen(true); setWelcomeNext(!u?.welcomed); setJauvexSession(u?.jauvexSession ?? null); setJauvexProvider(u?.jauvexProvider ?? null); setJauvexMove(u?.jauvexMove ?? 'unified'); setShowJauvex(u?.showJauvex !== false); if (u?.defaultProvider) { setDefaultProvider(u.defaultProvider); localStorage.setItem('cvc.provider', u.defaultProvider); }
      void api.jauvexProject().then((j) => { setJauvex(j); setProjects((ps) => (ps.some((x) => x.id === j.id) ? ps : [...ps, j])); }).catch(() => {}); // the first time it is created after the state was loaded: the chat needs it in the list
      const p = u?.sel && s.projects.find((x) => x.id === u.sel!.projectId);
      // Turns still running in the main process (the window was reloaded, not the app): their sessions are mounted with the running
      // chat's id, so the events of that turn land here. Decided before anything is mounted: a chat takes its id at mount and never after.
      const live = await window.desktop.chatLive().catch(() => []); const back = live.filter((l) => l.sessionId && s.projects.some((x) => x.id === l.projectId)).map((l): Sel => ({ projectId: l.projectId, sessionId: l.sessionId, key: `${l.projectId}:${l.sessionId}`, adopt: l.chatId }));
      let first: Sel | null = p && u?.sel ? { projectId: p.id, sessionId: u.sel.sessionId, key: `${p.id}:${u.sel.sessionId}` } : null;
      if (first) first = back.find((b) => b.key === first!.key) ?? first;
      const all = [...(first ? [first] : []), ...back.filter((b) => b.key !== first?.key)]; const sel0 = first ?? back[0] ?? null;
      if (sel0) { setSel(sel0); setOpened(all); setHistory([sel0]); setCursor(0); }
    } catch { /* first run */ }
  })(); }, [refresh]);
  useEffect(() => { if (restored.current) void api.setUi({ sel: sel?.sessionId ? { projectId: sel.projectId, sessionId: sel.sessionId } : null, sidebar, showMeta, developer: dev }); }, [sel, sidebar, showMeta, dev]);

  // Every chat that was opened stays mounted (hidden) so that leaving a session never stops or loses its running turn.
  const [opened, setOpened] = useState<Sel[]>([]);
  const [busy, setBusy] = useState<Record<string, boolean>>({});   // by chat key: a turn is running there
  const [asking, setAsking] = useState<Record<string, number>>({}); // by chat key: the permissions it asks for now (the dashboard, T-276)
  const [listening, setListening] = useState<string | null>(null); // the one chat whose microphone is on: it keeps listening while other sessions are looked at or typed into
  const [voiceUi, setVoiceUi] = useState<SideVoice | null>(null);
  // ---------- agents talking to agents. An agent writes a ```message-agent <name>``` block; when its turn ends the app delivers the text
  // to that session (steered in if it is working, sent otherwise), tagged with the sender's name. No provider tool, no protocol:
  // the app already sees every reply and can reach every session. Relays are capped so two agents cannot ping-pong forever.
  const bridges = useRef(new Map<string, ChatBridge>()); // by chat key
  const relays = useRef<number[]>([]);
  // Chats inside a view (T-205), a workflow's, by their session: what they are called and how to write to them. Their replies go through the same router.
  const embedded = useRef(new Map<string, { sel: Sel; provider: Provider; deliver: (text: string, replyTo?: Sel) => Promise<void> }>());
  const embeddedReply = useRef((_s: Sel, _text: string, _replyTo?: Sel) => {});
  const mail = useRef<EmbeddedMail>({
    register: (projectId, sessionId, name, provider, deliver) => { const e = { sel: { projectId, sessionId, key: `${projectId}:inview:${sessionId}`, name }, provider, deliver: (t: string, r?: Sel) => deliver(t, r) };
      embedded.current.set(sessionId, e); return () => { if (embedded.current.get(sessionId) === e) embedded.current.delete(sessionId); }; },
    reply: (projectId, sessionId, name, text, replyTo) => embeddedReply.current({ projectId, sessionId, key: `${projectId}:inview:${sessionId}`, name }, text, replyTo as Sel | undefined),
  }).current;
  const nameOf = (o: Sel): string => { const i = o.sessionId ? infos[o.projectId]?.find((x) => x.sessionId === o.sessionId) : undefined; return i?.customTitle || o.name || i?.summary || (o.sessionId ? `Session ${o.sessionId.slice(0, 6)}` : 'New session'); };
  // The roster is the app's own world: the sessions added to each folder in the sidebar (plus ones opened in this run), never
  // every conversation the providers keep on disk for that folder.
  // The Jauvex agent is one agent: its current session only, never its past ones (one per move between providers), or "Jauvex" matches many.
  type Agent = { projectId: string; sessionId: string; id: string; name: string; provider: Provider; folder: string; busy: boolean };
  const roster = (): Agent[] => { const rows = projects.flatMap((p) => {
    const row = (sid: string, name?: string): Agent => { const i = infos[p.id]?.find((x) => x.sessionId === sid); const o = opened.find((x) => x.sessionId === sid); return { projectId: p.id, sessionId: sid, id: '', name: name || i?.customTitle || o?.name || shortTitle(i?.summary ?? '') || `Session ${sid.slice(0, 6)}`, provider: i?.provider ?? providerOf(p, sid), folder: p.name, busy: !!o && !!busy[o.key] }; };
    if (p.builtin === 'jauvex') { // listed whether its chat is open or not, so any agent can reach it (T-151: an agent that wanted to report a
      // bug to it found three "Jauvex …" agents and not it); with no session yet, its folder's id stands in until its first turn makes one
      const o = opened.find((x) => x.projectId === p.id && !x.kind && (x.key === `${p.id}:jauvex` || (!!jauvexSession && x.sessionId === jauvexSession))); /* under whatever key (T-262) */ return [{ ...row(o?.sessionId ?? jauvexSession ?? p.id, 'Jauvex'), provider: jauvexProvider ?? defaultProvider ?? 'claude', busy: !!o && !!busy[o.key] }]; }
    const ids = new Set([...p.sessions, ...opened.filter((o) => o.projectId === p.id && o.sessionId && o.kind !== 'jev').map((o) => o.sessionId!)]);
    return [...ids].map((sid) => row(sid));
  });
  for (const e of embedded.current.values()) { const p = projects.find((x) => x.id === e.sel.projectId); // a workflow's chat, while its view is open (T-205)
    if (p && e.sel.sessionId && !rows.some((r) => r.sessionId === e.sel.sessionId)) rows.push({ projectId: p.id, sessionId: e.sel.sessionId, id: '', name: e.sel.name ?? 'Workflow chat', provider: e.provider, folder: p.name, busy: false }); }
  const short = shortIds(rows.map((r) => r.sessionId)); return rows.map((r) => ({ ...r, id: short.get(r.sessionId) ?? r.sessionId.slice(0, 6) })); };
  const idOf = (sid: string) => roster().find((a) => a.sessionId === sid)?.id ?? sid.slice(0, 6); // the short id, as long as it needs to be unique in the roster
  const rosterText = () => roster().map((a) => `- "${a.name}" [${a.id}] (${PROVIDER_LABEL[a.provider]}, folder ${a.folder}, ${a.busy ? 'working' : 'idle'})`).join('\n') || '(no other sessions yet)';
  // The app's own agent: always its own chat (the key its row opens), mounted in the background if it is closed, with its session, or with
  // none, and then this message starts one.
  /** The Jauvex agent's chat in the window, whatever it was opened under (T-262): its own key, or its session's (the window opens the chat that
   *  was on screen again by its session). Looked for by its key alone, a message after an update opened a second, hidden chat of the same
   *  session, which took the turn: the one on screen said "active moments ago, possibly in another window" and never showed it. */
  const jauvexOpen = (): Sel | undefined => (jauvex ? openedRef.current.find((x) => x.projectId === jauvex.id && !x.kind && (x.key === `${jauvex.id}:jauvex` || (!!jauvexSession && x.sessionId === jauvexSession))) : undefined);
  // The feedback icon: the Jauvex agent takes the report, by voice or text, and sends it with the feedback order
  const feedbackAt = useRef(0); // a second click while one is starting or open only brings it forward
  const openFeedback = (error?: string) => { if (!jauvex) return; const again = !error && Date.now() - feedbackAt.current < 10 * 60_000; if (!error) feedbackAt.current = Date.now();
    const hello = error ? feedbackOnError(error) : feedbackHello(t('feedback.opening'));
    open({ projectId: jauvex.id, sessionId: jauvexSession, key: jauvexOpen()?.key ?? `${jauvex.id}:jauvex`, name: 'Jauvex' });
    // the message goes the way every other one to the Jauvex agent goes (reachJauvex: its chat under whatever key it is open, a session or none):
    // a kickoff was lost when its chat was already open without a session; already asked: just its chat, brought forward
    if (!again) void reachJauvex(hello); };
  // FB-09 (as Jauvex Pro: a lead says it will wait for other agents, its turn ends, and nothing wakes it): `wait --agent
  // <lead> --for "A, B"`, or a lead's reply that says it waits for working agents. Each turn the agents waited for finish is noted with its last
  // words; when all have, the lead gets one message with them. The waits are kept in this window's storage, so a reload keeps them.
  const waits = useRef<{ lead: { projectId: string; sessionId: string; name: string }; left: Map<string, string>; got: { name: string; text: string }[] }[]>([]);
  const saveWaits = () => { try { localStorage.setItem('cvc.waits', JSON.stringify(waits.current.map((w) => ({ lead: w.lead, left: [...w.left], got: w.got })))); } catch { /* kept for this window only */ } };
  useEffect(() => { try { const l = JSON.parse(localStorage.getItem('cvc.waits') ?? '[]') as { lead: { projectId: string; sessionId: string; name: string }; left: [string, string][]; got: { name: string; text: string }[] }[]; waits.current = l.map((w) => ({ ...w, left: new Map(w.left) })); } catch { /* none kept */ } }, []);
  /** Starts a lead's wait (the wait order, or what its own reply says): its chat says for whom, the window keeps it. */
  const startWait = (lead: { projectId: string; sessionId: string; name: string }, left: Map<string, string>, why: string) => {
    waits.current = [...waits.current.filter((w) => w.lead.sessionId !== lead.sessionId), { lead, left, got: [] }]; saveWaits();
    const o = openedRef.current.find((x) => x.sessionId === lead.sessionId); const b = o ? bridges.current.get(o.key) : undefined;
    b?.note?.(t('chat.waitingFor', { names: [...left.values()].join(', ') })); window.desktop.debugPush('note', `wait: ${lead.name} waits for ${[...left.values()].join(', ')} (${why})`); };
  const turnFinished = (sid: string | null | undefined, text: string) => { if (!sid) return; for (const w of [...waits.current]) { const name = w.left.get(sid); if (name === undefined) continue;
      w.left.delete(sid); w.got.push({ name, text: replyBack(text).replace(/\s+/g, ' ').slice(0, 600) });
      saveWaits(); if (!w.left.size) { waits.current = waits.current.filter((x) => x !== w); saveWaits(); window.desktop.debugPush('note', `wait: ${w.lead.name} woken, ${w.got.map((g) => g.name).join(', ')} finished`);
        void deliverTo(w.lead.projectId, w.lead.sessionId, `(from the app) The agents you were waiting for have finished: ${w.got.map((g) => `${g.name}${g.text ? ` (its last answer: "${g.text}")` : ''}`).join('; ')}. Go on with your plan.`); } } };
  const reachJauvex = async (text: string, replyTo?: Sel): Promise<boolean> => {
    if (!jauvex) return false; const at = jauvexOpen(); const key = at?.key ?? `${jauvex.id}:jauvex`;
    if (!at) setOpened((all) => (all.some((x) => x.key === key) ? all : [...all, { projectId: jauvex.id, sessionId: jauvexSession, key, name: 'Jauvex' }]));
    for (let i = 0; i < 60 && !bridges.current.get(key); i++) await new Promise((r) => setTimeout(r, 150));
    const b = bridges.current.get(key); if (!b) return false; await b.deliver(text, replyTo); return true;
  };
  // A new version (T-165): the main process learns it from jauvex.ai and says so here; the footer shows it, and the Jauvex agent
  // is told once per version and asks the user in words (never a dialog); their yes runs the `update` order.
  const [update, setUpdate] = useState<UpdateStatus | null>(null);
  useEffect(() => { void window.desktop.appUpdateStatus().then(setUpdate); return window.desktop.onAppUpdate(setUpdate); }, []);
  const offering = useRef(''); const reachJauvexRef = useRef(reachJauvex); reachJauvexRef.current = reachJauvex;
  useEffect(() => { if (!update?.latest || !jauvex || offering.current === update.latest) return; const u = update; offering.current = u.latest!;
    void (async () => { if (!shouldAsk(u, (await api.state()).ui?.updateAsked)) return;
      if (await reachJauvexRef.current(updateNote(u.current, u.latest!, u.notes))) await api.setUi({ updateAsked: u.latest }); else offering.current = ''; })(); }, [update, jauvex]);
  // Opened on a new version (T-218): the Jauvex agent says so, and
  // what it brings from the app's own changelog, then checks the app, in its chat, once per version.
  const greeted = useRef('');
  useEffect(() => { const u = update; if (!u || !jauvex || greeted.current === u.current) return; greeted.current = u.current;
    void (async () => { const ui = (await api.state()).ui; const up = justUpdated(u, ui);
      if (up) { const notes = changelogSince(await api.changelog().catch(() => ''), up.from, u.current); open({ projectId: jauvex.id, sessionId: jauvexSession, key: `${jauvex.id}:jauvex`, name: 'Jauvex' });
        if (!(await reachJauvexRef.current(updatedNote(up.from, u.current, notes)))) { greeted.current = ''; return; } }
      if (ui?.lastVersion !== u.current) await api.setUi({ lastVersion: u.current }); })(); }, [update, jauvex]); // eslint-disable-line react-hooks/exhaustive-deps
  // What's new (T-245): a click asks the site right
  // then. A newer version out, on the copy that updates itself: the Jauvex agent says what it brings and asks, in its chat, as the update notice
  // does. Otherwise the notes of the newest releases, from this copy's own CHANGELOG.md, under a line that says what the check found. The notes
  // open at once, "checking" on top, so a slow or absent network never leaves the click unanswered (as Pro's c827f78 does); the notice of a
  // version already known skips them.
  // Custom colours (T-278: custom colours settled with the Jauvex agent, from a few ideas it
  // proposes): Settings close, the Jauvex agent's chat opens, and it is told, with the palette on now, to ask and propose.
  const customTheme = async () => { setSettingsOpen(false); if (!jauvex) return; open({ projectId: jauvex.id, sessionId: jauvexSession, key: `${jauvex.id}:jauvex`, name: 'Jauvex' });
    const ui = (await api.state()).ui; await reachJauvexRef.current(customThemeNote(ui?.customTheme ?? null)); };
const [whatsNew, setWhatsNew] = useState<{ line: string; notes: string } | null>(null); const [checking, setChecking] = useState(false);
  const openWhatsNew = async () => {
    if (checking) return; setChecking(true);
    try {
      if (!offersUpdate(update)) setWhatsNew({ line: t('app.update.checking'), notes: recentNotes(await api.changelog().catch(() => '')) || t('app.update.noNotes') });
      const s: CheckedStatus | null = await window.desktop.appUpdateCheck().catch(() => null);
      if (s && offersUpdate(s) && jauvex) { setWhatsNew(null); offering.current = s.latest!; setUpdate(s); open({ projectId: jauvex.id, sessionId: jauvexSession, key: `${jauvex.id}:jauvex`, name: 'Jauvex' });
        if (await reachJauvexRef.current(updateNote(s.current, s.latest!, s.notes))) await api.setUi({ updateAsked: s.latest }); return; }
      if (s) setUpdate(s);
      setWhatsNew((w) => w && { ...w, line: checkLine(s, __APP_VERSION__) }); // closed meanwhile: it stays closed
    } finally { setChecking(false); }
  };
  /** A folder dragged in the left panel onto another (T-255): it goes before or after it, at once on screen, and the app keeps the order. */
  const moveFolderTo = async (id: string, target: string, where: 'before' | 'after') => { const shown = projects.filter((p) => !p.builtin).map((p) => p.id); const next = moveFolder(shown, id, target, where); if (next === shown) return;
    setProjects((all) => { const byId = new Map(all.map((p) => [p.id, p])); return inSlots(all.map((p) => p.id), next).map((x) => byId.get(x)!); });
    await api.orderFolders(next).catch((e) => setError((e as Error).message)); void refresh(); };
  const deliverTo = async (projectId: string, sessionId: string, text: string, replyTo?: Sel): Promise<boolean> => {
    if (jauvex && projectId === jauvex.id) return reachJauvex(text, replyTo);
    const inView = embedded.current.get(sessionId); if (inView) { await inView.deliver(text, replyTo); return true; } // a workflow's chat, where it is (T-205)
    let o = openedRef.current.find((x) => x.sessionId === sessionId); const key = o?.key ?? `${projectId}:${sessionId}`; /* the chats open now: a run's delivery once kept those of its start, and a step waited 9 s for a chat closed since (T-252) */
    if (!o) { o = { projectId, sessionId, key }; const mounted = o; setOpened((all) => (all.some((x) => x.key === key) ? all : [...all, mounted])); } // mounted in the background, not shown
    for (let i = 0; i < 60 && !bridges.current.get(key); i++) await new Promise((r) => setTimeout(r, 150));
    const b = bridges.current.get(key); if (!b) return false; await b.deliver(text, replyTo); return true;
  };
  const returnReply = async (from: Sel, to: Sel, reply: string) => {
    if (!to.sessionId || !from.sessionId) return; const me = nameOf(from);
    if (new RegExp(`\\x60\\x60\\x60(?:message-agent|to-agent)[ \\t]+"?(?:${nameOf(to).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|\\[?${to.sessionId.slice(0, 6)}[0-9a-f]*\\]?)`, 'i').test(reply)) return; // they wrote to them explicitly: that block is delivered by the router, not twice
    // Blocks addressed to other agents (and roster requests) are the router's: they reached their addressee. The reply that goes back to
    // the sender leaves them out and names who else was written to; otherwise a request meant for a third agent read as one for the sender.
    const others = agentBlocks(reply).map((b) => b.to); // each read to its own closing fence: a code block inside one no longer cuts it (T-325)
    const text = withoutNeedsYou(replyBack(reply).replace(/```\s*list-agents\s*```/g, '')).replace(/\n{3,}/g, '\n\n').trim(); // a needs-you block is the user's: it stays in their chat
    if (!text) { window.desktop.debugPush('note', `agent reply: "${me}" wrote only to ${others.map((o) => `"${o}"`).join(', ') || 'nobody'}: nothing goes back to "${nameOf(to)}"`); return; }
    const now = Date.now(); relays.current = relays.current.filter((t) => now - t < 600_000); if (relays.current.length >= 30) return; relays.current.push(now);
    window.desktop.debugPush('note', `agent reply: "${me}" -> "${nameOf(to)}": ${text.slice(0, 120)}${others.length ? ` (its message to ${others.join(', ')} left out)` : ''}`);
    await deliverTo(to.projectId, to.sessionId, `(from agent "${me}" [${idOf(from.sessionId)}]) ${text}${others.length ? `\n\n(It also wrote to ${others.map((o) => `"${o}"`).join(', ')}; that message went to them, not to you.)` : ''}`);
  };
  const routeAgentBlocks = async (from: Sel, reply: string) => {
    const blocks = agentBlocks(reply).map((b) => ({ to: b.to, text: b.text })).filter((b) => b.text);
    const wantsList = /```\s*list-agents\s*```/.test(reply); if (!blocks.length && !wantsList) return;
    window.desktop.debugPush('note', `agent router: ${blocks.length} message block(s)${wantsList ? ' and a roster request' : ''} in a reply from "${nameOf(from)}"`);
    const answer = async (text: string) => { if (!from.sessionId) return; await deliverTo(from.projectId, from.sessionId, `(from the app) ${text}`); };
    if (wantsList) await answer(`Agents in this app:\n${rosterText()}`);
    for (const b of blocks) { const r = await sendAgentMessage(from, b.to, b.text, 'block'); if (!r.sent) { await answer(r.note); if (r.stop) return; } }
  };
  embeddedReply.current = (sel, text, replyTo) => { void routeAgentBlocks(sel, text); if (replyTo && replyTo.kind !== 'run') void returnReply(sel, replyTo, text); };
  // One message from one agent to another, by name or short id, from a fenced block or from the message_agent tool of a Claude session:
  // the same router. Names are matched without case, spaces or punctuation ("CodexAgent" finds "Codex agent"); the short id always wins
  // (findAgents in shared/roster.ts). An explicit message is a question: whatever the other agent replies with comes back to the sender
  // by itself. That answer does not bounce back again: to carry on, the sender writes again. So two agents cannot ping-pong on their own.
  const sendAgentMessage = async (from: Sel, to: string, text: string, by: 'block' | 'tool'): Promise<{ sent: boolean; note: string; stop?: boolean }> => {
    const me = nameOf(from); const now = Date.now(); relays.current = relays.current.filter((t) => now - t < 600_000);
    if (relays.current.length >= 30) { window.desktop.debugPush('note', `agent relay cap reached: "${me}" -> "${to}"`); return { sent: false, stop: true, note: `Not delivered to "${to}": 30 agent-to-agent messages in ten minutes, the app stopped relaying until the user says something.` }; }
    const loose = findAgents(roster(), to, from.sessionId ?? undefined);
    if (loose.length !== 1) { window.desktop.debugPush('note', `agent message from "${me}" to "${to}": ${loose.length ? `${loose.length} agents match` : 'no such agent'}, the roster goes back instead`); return { sent: false, note: `${loose.length ? `"${to}" matches several agents: write the id in brackets instead, as in [${loose[0]!.id}]` : `No agent named "${to}"`}. Agents in this app:\n${rosterText()}` }; }
    const target = loose[0]!; relays.current.push(now); window.desktop.debugPush('note', `agent message: "${me}" -> "${target.name}": ${text.slice(0, 120)}${by === 'tool' ? ' [by tool]' : ''}`);
    const ok = await deliverTo(target.projectId, target.sessionId, `(from agent "${me}" [${from.sessionId ? idOf(from.sessionId) : ''}]) ${text}`, from);
    if (!ok) { window.desktop.debugPush('note', `agent message: "${target.name}" could not be reached (no chat took it in 9 s)`); return { sent: false, note: `Could not reach "${target.name}" right now.` }; }
    return { sent: true, note: `Delivered to "${target.name}" [${target.id}]. Their reply comes back to you by itself, later, as a message that starts with (from agent "${target.name}" [${target.id}]); end your turn and go on when it comes.` };
  };
  // The message_agent and list_agents tools of a Claude session, answered here: the window owns the roster and the router.
  const answerAgentRequest = async (r: AgentRequestEvent): Promise<string> => {
    if (r.req.type === 'list') return `Agents in this app:\n${rosterText()}`;
    const from = opened.find((o) => o.projectId === r.projectId && !!o.sessionId && o.sessionId === r.sessionId) ?? (r.sessionId ? undefined : opened.find((o) => o.projectId === r.projectId && !o.sessionId && o.kind !== 'jev'));
    if (!from) return 'This session is not open in the app window, or has no id yet: end this turn and try again.';
    return (await sendAgentMessage(from, r.req.to, r.req.text, 'tool')).note;
  };
  const agentReq = useRef(answerAgentRequest); agentReq.current = answerAgentRequest;
  useEffect(() => window.desktop.onAgentRequest((r) => { void agentReq.current(r).then((t) => window.desktop.agentRequestDone(r.id, t)); }), []);  // that chat's orb state, drawn at the bottom of the sidebar while another session is on screen
  const busyRef = useRef(busy); busyRef.current = busy;
  // A session already open under another key (a new agent keeps its "new" key once its session exists) is opened as that same chat:
  // a second copy under the session's own key made two chats for one session, and a message from another agent went to the hidden
  // one while the one on screen showed nothing until the window was reloaded.
  const openedRef = useRef(opened); openedRef.current = opened;
  // ---- the Jauvex agent's dashboard (T-276), on top of its chat: its DASHBOARD.md, read while that chat is on screen (and every 30 s, and when
  // the window comes forward), and what the app knows by itself
  const [dashFile, setDashFile] = useState<DashboardFile | null>(null);
  const dashOn = dashEnabled && !!sel && !!jauvex && sel.projectId === jauvex.id && !sel.kind; // on screen, and wanted
  useEffect(() => { if (!dashOn) return; const load = () => void api.dashboard().then((t) => setDashFile(parseDashboard(t))).catch(() => {}); load();
    const t = window.setInterval(load, 30_000); window.addEventListener('focus', load); return () => { window.clearInterval(t); window.removeEventListener('focus', load); }; }, [dashOn]);
  // The dashboard kept current by the Jauvex agent (T-279): the main process says when it is due (shared/dashboard.ts: a reason, never too
  // often), and the agent is asked here, in its chat. A listener set once: the window's state through refs.
  // The lowest of the app's words to the agent: it waits until the agent has been idle for 20 seconds and you are not talking to it by voice
  // (opened, its chat ran that update at once: your first words, typed or said, went into that turn, and a provider could not be changed).
  const listeningRef = useRef(listening); listeningRef.current = listening;
  useEffect(() => window.desktop.onDashboardDue((d) => { void (async () => {
    for (let idle = 0, i = 0; idle < 20 && i < 600; i++) { const k = jauvexOpen()?.key; const free = !k || (!busyRef.current[k] && listeningRef.current !== k); idle = free ? idle + 1 : 0; await new Promise((r) => setTimeout(r, 1000)); }
    const k = jauvexOpen()?.key; if (k && (busyRef.current[k] || listeningRef.current === k)) { window.desktop.debugPush('note', 'dashboard: not asked, the Jauvex agent stayed busy'); return; }
    const ok = await reachJauvexRef.current(dashboardNote(d));
    window.desktop.debugPush('note', ok ? `dashboard: the Jauvex agent asked to bring it up to date (${d.due.join(', ')})` : 'dashboard: the Jauvex agent could not be reached');
  })(); }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const dashOf = (): DashboardProps => {
    const folders = projects.filter((p) => !p.builtin);
    const agentOf = (sid: string) => { for (const f of folders) { const i = infos[f.id]?.find((x) => x.sessionId === sid); if (i || f.sessions.includes(sid)) return { f, name: i?.customTitle || shortTitle(i?.summary ?? '') || t('app.sessionN', { id: sid.slice(0, 6) }), provider: i?.provider ?? providerOf(f, sid) }; } return null; };
    const openFlow = (pid: string, wf: WorkflowInfo) => () => open({ projectId: pid, sessionId: null, key: `${pid}:wf:${wf.file}`, kind: 'workflow', file: wf.file, name: wf.name });
    const auto: DashNeed[] = []; // what waits on you that the app knows by itself
    for (const f of folders) for (const wf of workflows[f.id] ?? []) if (wf.latest?.waiting) auto.push({ kind: 'gate', text: wf.latest.asks ? `${wf.name}: ${clip(wf.latest.asks, 120)}` : t('app.dash.runWaits', { name: wf.name, n: wf.latest.n }), note: f.name, open: openFlow(f.id, wf) });
    for (const o of opened) if ((asking[o.key] ?? 0) > 0 && o.sessionId && folders.some((f) => f.id === o.projectId)) { const a = agentOf(o.sessionId); auto.push({ kind: 'ask', text: t('app.dash.asksPermission', { name: a?.name ?? o.name ?? t('app.dash.anAgent') }), note: a?.f.name, open: () => open(o) }); }
    for (const [sid, n] of Object.entries(unread)) if (n > 0) { const a = agentOf(sid); if (a) auto.push({ kind: 'reply', text: n > 1 ? t('app.dash.repliedCount', { name: a.name, n }) : t('app.dash.replied', { name: a.name }), note: a.f.name, open: () => open({ projectId: a.f.id, sessionId: sid, key: `${a.f.id}:${sid}` }) }); }
    const d = new Date(); const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const today: DashEvent[] = [];
    for (const f of folders) for (const wf of workflows[f.id] ?? []) { const l = wf.latest; if (!l?.started?.startsWith(ymd)) continue; const at = new Date(l.started.replace(' ', 'T')).getTime();
      const state: DashEvent['state'] = l.waiting ? 'waiting' : /^done/i.test(l.result) ? 'done' : /^(failed|stopped)/i.test(l.result) ? 'failed' : 'running';
      today.push({ at: Number.isFinite(at) ? at : Date.now(), state, text: `${wf.name}: ${state === 'waiting' ? t('app.dash.waitsForYou') : state === 'running' ? t('app.dash.running') : l.result.split(':')[0]}`, open: openFlow(f.id, wf) }); }
    today.sort((a, b) => b.at - a.at);
    const working: DashWorker[] = [];
    for (const o of opened) if (busy[o.key] && o.sessionId && folders.some((f) => f.id === o.projectId)) { const a = agentOf(o.sessionId); working.push({ name: a?.name ?? o.name ?? t('app.dash.anAgent'), provider: a?.provider ?? 'claude', open: () => open(o) }); }
    return { file: dashFile, auto, today: today.slice(0, 10), working };
  };
  const open = useCallback((wanted: Sel, push = true) => {
    const same = wanted.sessionId ? openedRef.current.find((x) => x.key !== wanted.key && x.sessionId === wanted.sessionId && x.projectId === wanted.projectId && x.kind === wanted.kind) : undefined;
    const next = same ? { ...same, ...(wanted.voice ? { voice: true } : {}) } : wanted;
    setSel(next);
    setOpened((o) => { if (o.some((x) => x.key === next.key)) return o; const all = [...o, next];
      while (all.length > 8) { const i = all.findIndex((x) => x.key !== next.key && !busyRef.current[x.key] && x.key !== listeningRef.current); if (i < 0) break; all.splice(i, 1); } // idle ones make room; a working one never does, nor the one listening (its card in the sidebar stayed, its buttons tied to a closed chat)
      return all; });
    if (push) { setHistory((h) => [...h.slice(0, cursor + 1), next]); setCursor((c) => c + 1); }
  }, [cursor]);
  const go = (d: -1 | 1) => { const i = cursor + d; const t = history[i]; if (t) { setCursor(i); open(t, false); } };

  // ---- workflows: the agents a step may be given, and the runs this window drives
  /** The agents a workflow's step may be given: this folder's first, then the app's own agent and the other folders' agents. */
  const stepAgents = (p: Project): StepAgents => { const all = roster(); const byId = new Map(projects.map((x) => [x.id, x]));
    const pick = (a: Agent) => ({ name: a.name, provider: a.provider, folder: a.folder });
    const own = all.filter((a) => byId.get(a.projectId)?.builtin === 'jauvex').map((a) => ({ ...pick(a), folder: '' }));
    return { here: all.filter((a) => a.projectId === p.id).map(pick), elsewhere: [...(own.length ? own : [{ name: DEFAULT_AGENT, provider: '', folder: '' }]), ...all.filter((a) => a.projectId !== p.id && !byId.get(a.projectId)?.builtin).map(pick)] }; };
  // One Runner per live run driven by this window; each step is one message to the agent it names, through the same channel the agents use;
  // the reply comes back to the runner (replyTo of kind 'run'); the record is written at every change.
  const runners = useRef(new Map<string, Runner>()); const runKey = (p: Project, file: string) => `${p.id}:${file}`;
  const tidyRun = (key: string) => { const r = runners.current.get(key); if (r?.over) runners.current.delete(key); };
  const deliverToAgent = async (from: Sel, agent: string, text: string): Promise<{ ok: true } | { ok: false; note: string }> => {
    const hits = findAgents(roster(), agent); if (hits.length !== 1) return { ok: false, note: hits.length ? `"${agent}" matches several agents (${hits.map((h) => h.name).join(', ')}): name one` : `no agent named "${agent}" in the app` };
    const t = hits[0]!; const ok = await deliverTo(t.projectId, t.sessionId, text, from); return ok ? { ok: true } : { ok: false, note: `"${t.name}" could not be reached` };
  };
  const deliverToAgentRef = useRef((_from: Sel, _agent: string, _text: string): Promise<{ ok: true } | { ok: false; note: string }> => Promise.resolve({ ok: false, note: 'the window is starting' }));
  deliverToAgentRef.current = deliverToAgent;
  const makeRunner = (p: Project, file: string, md: string, prompts: Record<string, string> | undefined, run: Run): Runner => {
    const key = runKey(p, file); const def = parseWorkflow(md, file, prompts); const folder = run.file.replace(/\.md$/, '/');
    const r = new Runner(def, run, folder, { deliver: (agent, text, step) => deliverToAgentRef.current({ projectId: p.id, sessionId: null, key: `run:${key}`, kind: 'run', file, step, name: def.name }, agent, text), /* the app as it is at each step, not as it was when the run started (T-252) */ save: (m) => api.saveRun(p.id, run.file, m).then(() => {}), saveStep: (n, reply) => api.saveRunStep(p.id, run.file, n, reply).then(() => {}), log: (t) => window.desktop.debugPush('note', t),
      onGate: (n, name, asks) => { void loadWorkflows(p); /* the sidebar marks it: it waits for you */ try { new Notification(t('app.run.gateTitle', { name: def.name }), { body: asks ? clip(asks, 120) : t('app.run.gateBody', { n, step: name, folder: p.name }), silent: true }); } catch { /* no notifications */ } }, // silent: a banner, never a sound
      onFinish: (result) => { runners.current.delete(key); void loadWorkflows(p); if (/^done/i.test(result)) void runAfter(p, def); } });
    r.root = p.path; runners.current.set(key, r); return r;
  };
  /** Event triggers: a run that ends done starts the workflows of the same folder whose when line names it ("after Recipe letter"). */
  const runAfter = async (p: Project, def: { name: string; file?: string }) => { for (const w of (await api.workflows(p.id).catch(() => null)) ?? workflowsRef.current[p.id] ?? []) { /* the folder as it is now: one written since the window loaded its list counts too */ if (w.file === def.file || !firesAfter(parseTrigger(w.when), def)) continue; window.desktop.debugPush('note', `workflow "${w.name}" starts: "${def.name}" finished done`); await startRun(p, w.file, `"${def.name}" finishing`).catch((e: Error) => window.desktop.debugPush('note', `workflow "${w.name}" did not start after "${def.name}": ${e.message}`)); } };
  const startRun = async (p: Project, file: string, by?: string /* what started it when not a person: kept in its record */) => { if (runners.current.has(runKey(p, file))) throw new Error(t('app.run.errLive')); const { md, runs, prompts } = await api.workflow(p.id, file); if (!realSteps(parseWorkflow(md, file))) throw new Error(t('app.run.errNoSteps')); /* T-251 */ const live = runs.find((r) => /^running/i.test(r.result)); if (live) throw new Error(t('app.run.errStillRunning', { n: live.n })); const { n, file: rec, version } = await api.newRun(p.id, file); const r = makeRunner(p, file, md, prompts, parseRun(`# Run ${n}\nstarted: ${stamp()}\n${by ? `by: ${by}\n` : ''}result: running\n${version ? `version: ${version}\n` : ''}`, rec)); try { await r.start(); } finally { void loadWorkflows(p); } };
  /** A live run with nobody driving it (the window reloaded, the app restarted): taken over as it stands, nothing re-sent. */
  const attaching = useRef(new Set<string>());
  const attachRun = async (p: Project, file: string): Promise<boolean> => { const key = runKey(p, file); if (runners.current.has(key)) return true; if (attaching.current.has(key)) return false; attaching.current.add(key);
    try { const { md, runs, prompts } = await api.workflow(p.id, file); const live = runs.find((r) => /^running/i.test(r.result)); if (!live || runners.current.has(key)) return runners.current.has(key); const r = makeRunner(p, file, md, prompts, live); if (!r.attach()) { runners.current.delete(key); return false; } void loadWorkflows(p); return true; } finally { attaching.current.delete(key); } };
  useEffect(() => { for (const p of projects) for (const w of workflows[p.id] ?? []) if (/^running/i.test(w.latest?.result ?? '') && !runners.current.has(runKey(p, w.file))) void attachRun(p, w.file); }, [workflows, projects]); // eslint-disable-line react-hooks/exhaustive-deps
  const stopRun = async (p: Project, file: string) => { const key = runKey(p, file); const r = runners.current.get(key); if (r) { await r.stop(); runners.current.delete(key); void loadWorkflows(p); return; }
    const { md, runs } = await api.workflow(p.id, file); const live = runs.find((x) => /^running/i.test(x.result)); if (!live) return; live.result = 'stopped: by you (nobody was driving it)'; live.ended = stamp(); const cur = Object.keys(live.steps).map(Number).sort((a, b) => b - a).find((k) => live.steps[k]!.took == null); if (cur) live.steps[cur]!.result = 'stopped'; await api.saveRun(p.id, live.file, formatRun(live, parseWorkflow(md, file))); void loadWorkflows(p); };
  // Deleting a workflow, with a confirmation: from the row's
  // secondary-click menu, asked first in words that name what goes; a workflow that runs is stopped first, never deleted under its run.
  const workflowRuns = (p: Project, w: WorkflowInfo) => runners.current.has(runKey(p, w.file)) || /^running/i.test(w.latest?.result ?? '');
  const deleteWorkflowFile = async (p: Project, w: WorkflowInfo) => {
    if (workflowRuns(p, w)) { setError(t('app.workflow.deleteRunning', { name: w.name })); return; }
    if (!window.confirm(deleteWorkflowText(w, p.name))) return;
    try { await api.deleteWorkflow(p.id, w.file); const key = `${p.id}:wf:${w.file}`; setOpened((o) => o.filter((x) => x.key !== key)); setSel((cur) => (cur?.key === key ? null : cur)); await loadWorkflows(p); } catch (e) { setError((e as Error).message); } };
  const decideRun = async (p: Project, file: string, step: number, outcome: string, note?: string) => { const key = runKey(p, file); if (!runners.current.has(key)) await attachRun(p, file); const r = runners.current.get(key); if (!r) return false; const ok = await r.decide(step, outcome, note); tidyRun(key); void loadWorkflows(p); return ok; };
  const resendRun = async (p: Project, file: string) => { const r = runners.current.get(runKey(p, file)); if (r) await r.resend(); void loadWorkflows(p); };
  const onRunReply = async (to: Sel, text: string) => { const key = to.key.replace(/^run:/, ''); const r = runners.current.get(key); if (!r || to.step == null) return; await r.onReply(to.step, text); tidyRun(key); const p = projects.find((x) => x.id === to.projectId); if (p) void loadWorkflows(p); };
  /** A reply that is not addressed to a run (the window reloaded while the step's agent worked) still ends that step when it comes from the
   * agent the run waits for and carries an OUTCOME line. */
  /** The reply of a turn the window took back after a reload, whose address it cannot know: it ends the step a run waits on when it comes from
   * that step's agent and carries an OUTCOME line, unless the step's message still waits in that agent's queue (its answer is still to come).
   * Never a reply this window knows the address of: one to another message, ending with an OUTCOME line, closed a step its agent had not
   * started (T-253). */
  const routeToWaitingRun = async (o: Sel, text: string, queued: string[]) => { if (!o.sessionId || !/OUTCOME\s*[:：]/i.test(text)) return; for (const [key, r] of [...runners.current]) { const agent = r.waitingFor; if (!agent || !closesWaitingStep({ queued }, `run:${key}`)) continue; const hits = findAgents(roster(), agent); if (hits.length !== 1 || hits[0]!.sessionId !== o.sessionId) continue; await r.onReply(r.current, text); tidyRun(key); const p = projects.find((x) => key.startsWith(`${x.id}:`)); if (p) void loadWorkflows(p); } };
  /** A workflow step's agent, by its name, opened (the gate's "Open its chat"): false when no agent of the app has that name. */
  const openAgentByName = (name: string): boolean => { const hit = findAgents(roster(), name)[0]; if (!hit?.sessionId) return false; open({ projectId: hit.projectId, sessionId: hit.sessionId, key: `${hit.projectId}:${hit.sessionId}` }); return true; };
  const runControl = (p: Project, file: string): RunControl => ({ openAgent: openAgentByName, run: () => startRun(p, file), resume: () => attachRun(p, file).then(() => {}), resend: () => resendRun(p, file), stop: () => stopRun(p, file), decide: (step, outcome, note) => decideRun(p, file, step, outcome, note), driven: () => runners.current.has(runKey(p, file)), waitingFor: () => runners.current.get(runKey(p, file))?.waitingFor ?? null, asking: () => null });
  // Schedules: every tick (SCHEDULE_TICK_MS), each folder's workflows as they are on disk now, so an edited `when:` line counts at once. A time
  // whose slot is under ten minutes old, with no run since, starts it (once per slot); a window draws its time (windowDue). The run's record says so.
  const workflowsRef = useRef(workflows); workflowsRef.current = workflows; const fired = useRef(new Set<string>());
  // When each folder's schedules were last looked at, kept on this computer: a slot that passed after that look and before this one came
  // while the app was closed (or the computer asleep); what is done with it is the setting's (missedSlot, onMissed).
  const looked = useRef<Record<string, number> | null>(null);
  const scheduleTick = useRef(async () => {}); scheduleTick.current = async () => {
    if (!looked.current) { try { looked.current = JSON.parse(localStorage.getItem('cvc.scheduleLooked') ?? '{}') ?? {}; } catch { looked.current = {}; } }
    const seen = looked.current!; const missed: { p: Project; w: WorkflowInfo; slot: Date }[] = [];
    for (const p of projects) { if (p.builtin || !workflows[p.id]) continue;
    const list = await api.workflows(p.id).catch(() => null); if (!list) continue; const now = new Date();
    setWorkflows((f) => (JSON.stringify(f[p.id] ?? []) === JSON.stringify(list) ? f : { ...f, [p.id]: list })); // the sidebar follows the files too
    for (const w of list) { const tr = parseTrigger(w.when); if (tr.kind !== 'every' && tr.kind !== 'at' && tr.kind !== 'window') continue;
      const lost = missedSlot(tr, w.latest?.started ?? null, seen[p.id], now); if (lost) { if (!workflowRuns(p, w)) missed.push({ p, w, slot: lost }); continue; }
      const slot = tr.kind === 'window' ? windowDue(tr, w.latest?.started ?? null) : isDue(tr, w.latest?.started ?? null); if (!slot) continue;
      const k = `${p.id}:${w.file}@${slot.getTime()}`; if (fired.current.has(k) || runners.current.has(runKey(p, w.file)) || /^running/i.test(w.latest?.result ?? '')) continue; fired.current.add(k);
      window.desktop.debugPush('note', `workflow "${w.name}": its schedule (${w.when}) is due, running it`); void startRun(p, w.file, `its schedule (${w.when})`).catch((e: Error) => window.desktop.debugPush('note', `workflow "${w.name}" did not start on its schedule: ${e.message}`)); }
    seen[p.id] = now.getTime(); }
    try { localStorage.setItem('cvc.scheduleLooked', JSON.stringify(seen)); } catch { /* not kept: the next start cannot tell what it missed */ }
    if (missed.length) await onMissed(missed).catch((e: Error) => window.desktop.debugPush('note', `missed workflows: ${e.message}`)); };
  // A schedule missed while the app was closed: the setting says to run it now, to have the Jauvex agent tell the user and ask (the default: in words, with a silent banner),
  // or nothing. Only the latest missed slot of each workflow.
  const onMissed = async (missed: { p: Project; w: WorkflowInfo; slot: Date }[]) => {
    const policy: MissedPolicy = (await api.state()).ui?.workflowMissed ?? MISSED_DEFAULT; const hm = (d: Date) => d.toTimeString().slice(0, 5);
    for (const m of missed) window.desktop.debugPush('note', `workflow "${m.w.name}": its schedule (${m.w.when}) was missed at ${hm(m.slot)} while the app was closed: ${policy === 'run' ? 'running it now' : policy === 'alert' ? 'asking the user' : 'nothing done, as the setting says'}`);
    if (policy === 'nothing') return;
    if (policy === 'run') { for (const m of missed) void startRun(m.p, m.w.file, missedBy(m.w.when, m.slot)).catch((e: Error) => window.desktop.debugPush('note', `workflow "${m.w.name}" did not start: ${e.message}`)); return; }
    const text = missedNote(missed.map((m) => ({ name: m.w.name, file: m.w.file, folder: m.p.name, when: m.w.when, slot: m.slot })));
    const ok = await reachJauvexRef.current(text);
    window.desktop.debugPush('note', ok ? `missed workflows: the Jauvex agent asks the user about ${missed.map((m) => `"${m.w.name}"`).join(', ')}` : 'missed workflows: the Jauvex agent could not be reached');
    try { new Notification(missed.length > 1 ? t('app.missed.titleMany', { count: missed.length }) : t('app.missed.titleOne', { name: missed[0]!.w.name }), { body: t(missed.length > 1 ? 'app.missed.bodyMany' : 'app.missed.bodyOne', { times: missed.map((m) => `${hm(m.slot)} (${m.w.name})`).join(', ') }), silent: true }); } catch { /* no notifications */ } };
  useEffect(() => { const first = setTimeout(() => void scheduleTick.current(), 4000); const t = setInterval(() => void scheduleTick.current(), SCHEDULE_TICK_MS); return () => { clearTimeout(first); clearInterval(t); }; }, []);
  /** A workflow of the folder by its file or its name; one an agent has just written is not in the list the window loaded yet: the folder is
   *  read again (an order naming it said "no workflow" until a refresh or the next schedule check). */
  const findWorkflow = async (folder: Project, ref: string): Promise<WorkflowInfo | null> => { const sq = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ''); const want = sq(ref.replace(/^workflows\//, '').replace(/\.md$/, ''));
    const pick = (list: WorkflowInfo[]) => list.find((w) => sq(w.file.replace(/^workflows\//, '').replace(/\.md$/, '')) === want) ?? list.find((w) => sq(w.name) === want) ?? list.find((w) => sq(w.name).includes(want)) ?? null;
    const hit = pick(workflowsRef.current[folder.id] ?? []); if (hit) return hit;
    const list = await api.workflows(folder.id).catch(() => null); if (!list) return null;
    setWorkflows((f) => ({ ...f, [folder.id]: list })); return pick(list); };
  const agentProviders = useMemo(() => { const m: Record<string, string> = {}; for (const p of projects) for (const i of infos[p.id] ?? []) { const n = i.customTitle || i.summary; if (n && !m[n]) m[n] = i.provider; } return m; }, [projects, infos]);

  const addFolder = async () => {
    const dir = await pickFolder(); if (!dir) return;
    try { const project = await api.addProject(dir); await refresh(); setPicker(project); } catch (e) { setError((e as Error).message); }
  };
  // Deleting a board (with a confirmation): from its row's secondary click, after a yes; its done file goes with it,
  // and its view closes.
  const deleteBoardFile = async (p: Project, b: BoardInfo) => {
    if (!window.confirm(t('app.board.confirmDelete', { title: b.title, file: b.file, folder: p.name, done: doneFileOf(b.file) }))) return;
    try { await api.deleteBoard(p.id, b.file); const key = `${p.id}:board:${b.file}`; setOpened((o) => o.filter((x) => x.key !== key)); setSel((cur) => (cur?.key === key ? null : cur)); await loadBoards(p); } catch (e) { setError((e as Error).message); } };
  const removeProject = async (p: Project) => {
    if (!window.confirm(t('app.sidebar.confirmRemoveFolder', { name: p.name }))) return;
    await api.removeProject(p.id); if (sel?.projectId === p.id) setSel(null); setOpened((o) => o.filter((x) => x.projectId !== p.id)); await refresh();
  };

  const project = projects.find((p) => p.id === sel?.projectId) ?? null;
  const selAgent = sel?.kind === 'jev' ? project?.jev?.find((a) => a.id === sel.sessionId) ?? null : null;
  const info = selAgent ? ({ provider: 'claude', sessionId: selAgent.id, summary: selAgent.name, customTitle: selAgent.name, lastModified: selAgent.updatedAt } as SessionInfo)
    : sel ? infos[sel.projectId]?.find((s) => s.sessionId === sel.sessionId) ?? null : null;

  return (<DevMode.Provider value={dev}>
    <div className={`app${sidebar ? '' : ' no-sidebar'}${debugOpen ? ' with-debug' : ''}${pane ? ' with-pane' : ''}`}>
      <header className="titlebar">
        <div className="tb-left">
          <button className="icon-btn" title={t('app.titlebar.toggleSidebar')} onClick={() => setSidebar((v) => !v)}><PanelLeft size={17} /></button>
          <button className="icon-btn" title={t('app.titlebar.back')} disabled={cursor <= 0} onClick={() => go(-1)}><ArrowLeft size={17} /></button>
          <button className="icon-btn" title={t('app.titlebar.forward')} disabled={cursor >= history.length - 1} onClick={() => go(1)}><ArrowRight size={17} /></button>
        </div>
        <div className="tb-title">
          {sel && <><Laptop size={17} />{sel.sessionId && renameAt === 'title' && renaming === `${sel.projectId}:${sel.sessionId}`
            ? <RenameInput initial={info?.customTitle || info?.summary || ''} onDone={(t) => void rename(sel.projectId, sel.sessionId!, t)} onCancel={() => setRenaming(null)} />
            : <><span className="tb-name" title={sel.sessionId && !MAC_BAR ? t('app.titlebar.doubleClickRename') : undefined} onDoubleClick={() => { if (sel.sessionId) { setRenameAt('title'); setRenaming(`${sel.projectId}:${sel.sessionId}`); } }}>{info?.customTitle || sel.name || info?.summary || (sel.sessionId ? t('app.session') : t('app.newSession'))}</span>
              {sel.sessionId && <button className="icon-btn sm tb-rename" title={t('app.titlebar.renameSession')} onClick={() => { setRenameAt('title'); setRenaming(`${sel.projectId}:${sel.sessionId}`); }}><Pencil size={13} /></button>}</>}<span className="chip">{project?.name}</span>{project && sel.sessionId && <span className="chip">{selAgent ? 'Jev' : PROVIDER_LABEL[info?.provider ?? providerOf(project, sel.sessionId)]}</span>}</>}
        </div>
        <div className="tb-right">
          <button className={`icon-btn dev-btn${dev ? ' lit' : ''}`} title={dev ? t('app.titlebar.devOn') : t('app.titlebar.devOff')} onClick={() => setDev((v) => !v)}><Glasses size={17} /></button>
          {dev && <button className={`icon-btn meta-btn${showMeta ? ' lit' : ''}`} title={showMeta ? t('app.titlebar.metaShown') : t('app.titlebar.metaShow')} onClick={() => setShowMeta((v) => !v)}><Logs size={17} /></button>}{/* a developer's (T-259): shown only with the glasses on, between them and the bug */}
          <button className={`icon-btn${debugOpen ? ' lit' : ''}`} title={t('app.titlebar.debugger')} onClick={() => setDebugOpen((v) => { localStorage.setItem('cvc.debug', v ? '0' : '1'); return !v; })}><Bug size={16} /></button>
          <button className="icon-btn reload-btn" title={t('app.titlebar.reload')} onClick={() => void window.desktop.appReload()}><RotateCw size={16} /></button>{/* T-261: a hard refresh of the page, as Command-R, without restarting the app */}
        </div>
      </header>

      {sidebar && (
        <aside className="sidebar">
          <div className="side-grip" title={t('app.sidebar.dragResize')} onPointerDown={onSideGrip} />
          <nav className="side-nav">
            <button className="nav-item" onClick={() => void addFolder()}><span className="nav-ico"><FolderPlus size={16} /></span>{t('app.sidebar.addFolder')}</button>
          </nav>
          <div className="side-scroll">
            <div className="side-top">{/* the tabs, the filter and the Jauvex agent stay put while the folders under them scroll (as in Jauvex Pro) */}
            {projects.some((p) => !p.builtin) && <><SideTabs value={sideTab} onChange={setSideTab} /><SideSearch value={sideQuery} onChange={setSideQuery} /></>}
            {jauvex && showJauvex && (() => { const key = `${jauvex.id}:jauvex`; const on = sel?.projectId === jauvex.id && !sel.kind; /* its chat on screen, opened under this key or its session's (the window reopens the last chat under the session's: its row stayed dark) */ return (
              <button className={`row jauvex-row${on ? ' on' : ''}${jauvexSession && busy[key] ? ' working' : ''}`} title={t('app.sidebar.jauvexRow')} onClick={() => open({ projectId: jauvex.id, sessionId: jauvexSession, key, name: 'Jauvex' })}>
                <Mark /><span className="row-title">Jauvex</span><Unseen n={countOf(unread, jauvexSession)} /><small>{t('app.sidebar.agentTag')}</small></button>); })()}
            </div>
            {projects.filter((p) => !p.builtin).length === 0 && <p className="side-empty">{t('app.sidebar.empty')}</p>}
            {projects.filter((p) => !p.builtin).map((p) => (
              <ProjectGroup key={p.id} show={sideTab} query={sideQuery} project={p} infos={infos[p.id]} sel={sel} unread={unread} onMoveHere={(id, where) => void moveFolderTo(id, p.id, where)} renaming={renameAt === 'row' && renaming?.startsWith(`${p.id}:`) ? renaming.slice(p.id.length + 1) : null} onRenaming={(sid) => { setRenameAt('row'); setRenaming(sid ? `${p.id}:${sid}` : null); }} onRename={(sid, t) => void rename(p.id, sid, t)} onHide={(sid) => void hideSession(p, sid)} onOpenJev={(aid) => openJev(p.id, aid)} onDeleteJev={(aid) => void deleteJev(p.id, aid)} working={new Set(opened.filter((o) => o.projectId === p.id && busy[o.key] && o.sessionId).map((o) => o.sessionId!))} listening={opened.find((o) => o.key === listening && o.projectId === p.id)?.sessionId ?? null} onOpen={(sid) => open({ projectId: p.id, sessionId: sid, key: `${p.id}:${sid}` })} onNew={() => open({ projectId: p.id, sessionId: null, key: `${p.id}:new:${Date.now()}` })} onAdd={() => setPicker(p)} onRemove={() => void removeProject(p)}
                workflows={workflows[p.id] ?? []} onOpenWorkflow={(file, name) => open({ projectId: p.id, sessionId: null, key: `${p.id}:wf:${file}`, kind: 'workflow', file, name })} onDeleteWorkflow={(w) => void deleteWorkflowFile(p, w)}
                onNewWorkflow={() => void askName(t('app.sidebar.newWorkflow'), t('app.sidebar.newWorkflowHint', { folder: p.name }), t('app.sidebar.newWorkflowPlaceholder')).then(async (name) => { if (!name?.trim()) return; try { const file = await api.newWorkflow(p.id, name.trim(), DEFAULT_AGENT); await loadWorkflows(p); open({ projectId: p.id, sessionId: null, key: `${p.id}:wf:${file}`, kind: 'workflow', file, name: name.trim() }); } catch (e) { setError((e as Error).message); } })}
                boards={boards[p.id] ?? []} onDeleteBoard={(b) => void deleteBoardFile(p, b)} onOpenBoard={(file, title) => open({ projectId: p.id, sessionId: null, key: `${p.id}:board:${file}`, kind: 'board', file, name: title })}
                onNewBoard={() => void askName(t('app.sidebar.newBoard'), t('app.sidebar.newBoardHint', { folder: p.name }), t('app.sidebar.newBoardPlaceholder')).then(async (name) => { if (!name) return; try { const file = await api.newBoard(p.id, name); await loadBoards(p); open({ projectId: p.id, sessionId: null, key: `${p.id}:board:${file}`, kind: 'board', file, name }); } catch (e) { setError((e as Error).message); } })} />
            ))}
          </div>
          {voiceUi && listening && sel?.key !== listening && (() => { const o = opened.find((x) => x.key === listening); const name = o?.sessionId ? infos[o.projectId]?.find((i) => i.sessionId === o.sessionId)?.customTitle || infos[o.projectId]?.find((i) => i.sessionId === o.sessionId)?.summary || t('app.session') : o?.name || t('app.newSession'); return (
            <div className="side-voice" title={t('app.voice.sideTitle')}>
              <button className="side-orb" title={t('app.voice.tapToHush')} onClick={voiceUi.hush}><Orb size={54} level={voiceUi.level} phase={voiceUi.phase} mute={voiceUi.micMuted} silent={voiceUi.speakerOff} /></button>
              <div className="side-voice-text"><button className="side-voice-name" onClick={() => { if (o) open(o); }}>{name}</button><span className="side-voice-phase">{voiceUi.micMuted ? t('app.voice.muted') : PHASE_LABEL()[voiceUi.phase]}</span></div>
              <div className="side-voice-btns"><button className={`${voiceUi.micMuted ? 'muted' : ''}${voiceUi.muteIn != null ? ' counting' : ''}`} title={voiceUi.muteIn != null ? t('app.voice.mutingIn', { s: voiceUi.muteIn }) : voiceUi.micMuted ? t('app.voice.unmuteMic') : t('app.voice.muteMic')} onClick={voiceUi.toggleMic}>{voiceUi.micMuted ? <MicOff size={15} /> : <Mic size={15} />}{voiceUi.muteIn != null && <span className="mute-count" key={voiceUi.muteIn}>{voiceUi.muteIn}</span>}</button><button className={voiceUi.speakerOff ? 'muted' : ''} title={voiceUi.speakerOff ? t('app.voice.speakerOn') : t('app.voice.speakerOff')} onClick={voiceUi.toggleSpeaker}>{voiceUi.speakerOff ? <VolumeX size={15} /> : <Volume2 size={15} />}</button><button title={t('app.voice.end')} onClick={voiceUi.end}><X size={15} /></button></div>
            </div>); })()}
          <footer className="side-foot"><button className="foot-btn" title={SIGN_IN_IN_APP ? t('app.footer.accountsInApp') : t('app.footer.accountsCli')} onClick={() => setAccountsOpen(true)}>Jauvex <em>{__APP_VERSION__}</em></button>{update?.available && (update.installed || update.reinstall) ? <button className="foot-update" disabled={checking} title={update.installed ? t('app.footer.updateOutTitle', { version: update.latest ?? '' }) : t('update.outReinstall', { version: update.latest ?? '', command: update.reinstall ?? '' })} onClick={() => void openWhatsNew()}>{t('app.footer.updateOut', { version: update.latest ?? '' })}</button>
            : <button className="foot-news" disabled={checking} title={t('app.footer.whatsNewTitle')} onClick={() => void openWhatsNew()}>{checking ? t('app.footer.checking') : t('app.footer.whatsNew')}</button>}{/* while a newer version is out its notice takes this place, and a click asks about it (T-245) */}<button className="icon-btn sm" title={t('app.footer.feedback')} aria-label={t('app.footer.feedback')} onClick={() => openFeedback()}><MessageSquareWarning size={14} /></button>{/* send Reindent feedback or report a problem, through the Jauvex agent */}<button className="icon-btn sm" title={t('app.footer.settings')} onClick={() => setSettingsOpen(true)}><Settings size={14} /></button><Mark /></footer>
          {whatsNew && <WhatsNew line={whatsNew.line} notes={whatsNew.notes} onClose={() => setWhatsNew(null)} />}
          {settingsOpen && <SettingsPanel dashOn={dashEnabled} onDashOn={dashSet} onCustomTheme={() => void customTheme()} autoCompact={autoCompact} onAutoCompact={changeAutoCompact} signedIn={signedIn} welcomeNext={welcomeNext} onWelcomeNext={(on) => { setWelcomeNext(on); void api.setUi({ welcomed: !on }); }} onOpenWelcome={() => { setSettingsOpen(false); setWelcomeOpen(true); }} defaultProvider={defaultProvider} onDefaultProvider={(p) => { setDefaultProvider(p); localStorage.setItem('cvc.provider', p); void api.setUi({ defaultProvider: p }); }} showJauvex={showJauvex} onShowJauvex={(on) => { setShowJauvex(on); void api.setUi({ showJauvex: on }); }} jauvexMove={jauvexMove} onJauvexMove={(m) => { setJauvexMove(m); void api.setUi({ jauvexMove: m }); }} onClose={() => setSettingsOpen(false)} />}
          {accountsOpen && <Accounts onClose={() => setAccountsOpen(false)} />}
          {welcomeOpen && <Welcome jauvexMove={jauvexMove} onJauvexMove={(m) => { setJauvexMove(m); void api.setUi({ jauvexMove: m }); }} defaultProvider={defaultProvider} onDefault={(p) => { setDefaultProvider(p); localStorage.setItem('cvc.provider', p); void api.setUi({ defaultProvider: p }); }} onDone={(start) => { setWelcomeOpen(false); setWelcomeNext(false); void api.setUi({ welcomed: true });
            if (start && jauvex) { const key = `${jauvex.id}:jauvex`; open({ projectId: jauvex.id, sessionId: jauvexSession, key, name: 'Jauvex', voice: true, ...(jauvexSession ? {} : { kickoff: JAUVEX_HELLO }) }); } /* Start: the first conversation is with the Jauvex agent, voice on; the very first time it introduces itself */ }} />}
        </aside>
      )}

      <main className="main" onClickCapture={catchLinks}>
        {error && <div className="toast" onClick={() => setError(null)}>{error}{jauvex && <button className="toast-report" onClick={(e) => { e.stopPropagation(); const er = error; setError(null); openFeedback(er); }}>{t('app.reportThis')}</button>}<X size={14} /></div>}{/* Report this: the error goes to Reindent through the Jauvex agent, shown to the person first */}
        {opened.map((o) => { const proj = projects.find((x) => x.id === o.projectId); if (!proj) return null; const active = o.key === sel?.key;
          if (o.kind === 'workflow' && o.file) return <div key={o.key} className="chat-host" data-base={proj.path} style={{ display: active ? 'contents' : 'none' }}><WorkflowView project={proj} file={o.file} showPane={showPane} paneShows={(k) => pane?.kind === 'view' && pane.key === k} paneOpen={() => !!pane} openFile={(f) => setPane({ kind: 'file', path: f })} agents={agentProviders} control={runControl(proj, o.file)} active={active} showMeta={metaOn} chatProvider={(jauvexProvider ?? defaultProvider ?? 'claude') as Provider} defaultAgent={DEFAULT_AGENT} stepAgents={() => stepAgents(proj)} mail={mail} /></div>;
          if (o.kind === 'board' && o.file) return <div key={o.key} className="chat-host" data-base={proj.path} style={{ display: active ? 'contents' : 'none' }}><BoardView project={proj} file={o.file} mail={mail} onChanged={() => void loadBoards(proj)} active={active} showMeta={metaOn} chatProvider={jauvexProvider ?? defaultProvider ?? 'claude'} /></div>;
          if (o.kind === 'jev') { const agent = proj.jev?.find((a) => a.id === o.sessionId); return agent ? <div key={o.key} className="chat-host" style={{ display: active ? 'contents' : 'none' }}><JevPad project={proj} agent={agent} active={active} showMeta={metaOn} onChanged={() => void refresh()} /></div> : null; }
          return <div key={o.key} className="chat-host" data-base={proj.path} style={{ display: active ? 'contents' : 'none' }}>
            <Chat top={proj.builtin === 'jauvex' && dashEnabled ? <Dashboard {...dashOf()} onHide={() => dashSet(false)} /> : undefined} onAsks={(n) => setAsking((a) => ((a[o.key] ?? 0) === n ? a : { ...a, [o.key]: n }))} storeKey={proj.builtin === 'jauvex' ? `${proj.id}:jauvex` : o.key} /* the Jauvex agent is one chat: its draft and queue under one name, whatever it was opened under (a reload opens it by its session) */ signedIn={signedIn} jev={jevKey && !o.sessionId ? () => void newJev(proj.id, o.key) : undefined} startVoice={o.voice} kickoff={o.kickoff} startProvider={o.provider} nameOnStart={o.name} adopt={o.adopt} onNamed={() => void refresh()} folders={projects.map((x) => ({ id: x.id, name: x.name, path: x.path }))} onCommand={(cmd, fallback) => runCommand(cmd, proj.id, fallback)} project={proj} sessionId={o.sessionId} active={active} info={infos[o.projectId]?.find((x) => x.sessionId === o.sessionId) ?? null} showMeta={metaOn}
              onBusy={(on) => setBusy((b) => (Boolean(b[o.key]) === on ? b : { ...b, [o.key]: on }))} onListening={(on) => setListening((cur) => (on ? o.key : cur === o.key ? null : cur))} onVoiceUi={(st) => setVoiceUi(st)} mic={listening === null ? 'none' : listening === o.key ? 'here' : 'elsewhere'}
              onSession={(sid, prov) => { const named = <T extends Sel>(x: T): T => (x.key === o.key ? { ...x, sessionId: sid } : x); setSel((cur) => (cur ? named(cur) : cur)); setOpened((all) => all.map(named)); setHistory((h) => h.map(named)); if (proj.builtin === 'jauvex') { setJauvexSession(sid); setJauvexProvider(prov ?? null); void api.setUi({ jauvexSession: sid, ...(prov ? { jauvexProvider: prov } : {}) }); } void refresh(); }}
              hybrid={proj.builtin === 'jauvex' ? { provider: jauvexProvider ?? defaultProvider ?? 'claude', mode: jauvexMove, onProvider: (p) => { setJauvexProvider(p); setJauvexSession(null); void api.setUi({ jauvexProvider: p, jauvexSession: null }); const unbind = <T extends Sel>(x: T): T => (x.key === o.key ? { ...x, sessionId: null } : x); setOpened((all) => all.map(unbind)); setSel((cur) => (cur ? unbind(cur) : cur)); setHistory((h) => h.map(unbind)); },
                onLost: () => { setJauvexSession(null); void api.setUi({ jauvexSession: null }); const unbind = <T extends Sel>(x: T): T => (x.key === o.key ? { ...x, sessionId: null } : x); setOpened((all) => all.map(unbind)); setSel((cur) => (cur ? unbind(cur) : cur)); setHistory((h) => h.map(unbind)); } } : undefined}
              onTurnEnd={() => void refresh()} onReply={(text, replyTo, takenBack) => { const sid = opened.find((x) => x.key === o.key)?.sessionId ?? o.sessionId; turnFinished(sid, text); /* FB-09: a lead waiting for this agent (only the wait order sets one: a wait guessed from a reply's words woke agents that never waited, FB-122) */ setUnread((u) => counted(u, sid, !!sid && selNow.current?.sessionId === sid)); /* a new reply on its agent, unless it is on screen (T-226) */ void routeAgentBlocks(o, text); if (replyTo?.kind === 'run') void onRunReply(replyTo, text); else { if (replyTo) void returnReply(o, replyTo, text); if (takenBack) void routeToWaitingRun(o, text, takenBack.queued); } }} onBridge={(b) => { if (b) bridges.current.set(o.key, b); else bridges.current.delete(o.key); }} onNew={() => open({ projectId: proj.id, sessionId: null, key: `${proj.id}:new:${Date.now()}` })} /></div>; })}
        {sel && project ? null
          : <div className="empty"><Mark /><h2>{t('app.empty.title')}</h2><p>{t('app.empty.body')}</p></div>}
      </main>
      {pane && <Pane target={pane} onClose={() => setPane(null)} onClickCapture={catchLinks} /* the pane sits outside <main>: its links are caught here too */ />}
      {nameBox && <NameBox title={nameBox.title} hint={nameBox.hint} placeholder={nameBox.placeholder} onDone={(name) => { const then = nameBox.then; setNameBox(null); then(name); }} />}

      {debugOpen && <DebugPanel onClose={() => { localStorage.setItem('cvc.debug', '0'); setDebugOpen(false); }} />}
      {picker && <SessionPicker project={picker} all={infos[picker.id]} onClose={() => setPicker(null)} onSave={async (ids) => { const byId = new Map((infos[picker.id] ?? []).map((s) => [s.sessionId, s.provider])); await api.setSessions(picker.id, ids, Object.fromEntries(ids.filter((id) => byId.has(id)).map((id) => [id, byId.get(id)!]))); setPicker(null); await refresh(); }} />}
    </div>
  </DevMode.Provider>);
}

/** The voice channel's flight recorder: every transcript and decision, who made it (Jev, the voice model, a rule) and how long it took. */
function DebugPanel({ onClose }: { onClose: () => void }) {
  const [events, setEvents] = useState<DebugEvent[]>([]);
  const [tab, setTab] = useState<'voice' | 'model'>(() => (localStorage.getItem('cvc.debug.tab') === 'model' ? 'model' : 'voice')); const [open, setOpen] = useState<number | null>(null);
  const shown = events.filter((e) => (tab === 'model' ? e.kind === 'model' : e.kind !== 'model'));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { void window.desktop.debugList().then(setEvents); return window.desktop.onDebug((e) => setEvents((all) => keep(all, e))); }, []); // each tab its own last ones (T-260)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [events]);
  const jev = events.filter((e) => e.by === 'jev' && e.ms != null && e.kind !== 'jev'); const model = events.filter((e) => e.by === 'voice model' && e.ms != null);
  const avg = (xs: DebugEvent[]) => (xs.length ? `${Math.round(xs.reduce((a, e) => a + (e.ms ?? 0), 0) / xs.length)} ms` : t('app.debug.noneYet'));
  return (
    <aside className="debug">
      <header><b>{t('app.debug.title')}</b><nav className="debug-tabs"><button className={tab === 'voice' ? 'on' : ''} onClick={() => { setTab('voice'); localStorage.setItem('cvc.debug.tab', 'voice'); }}>{t('app.debug.voice')}</button><button className={tab === 'model' ? 'on' : ''} onClick={() => { setTab('model'); localStorage.setItem('cvc.debug.tab', 'model'); }}>{t('app.debug.model')}</button></nav><span>{tab === 'voice' ? t('app.debug.voiceStats', { jev: jev.length, jevAvg: avg(jev), model: model.length, modelAvg: avg(model) }) : t('app.debug.modelIntro')}</span>
        <button className="icon-btn sm" title={t('app.debug.clear')} onClick={() => { void window.desktop.debugClear(); setEvents([]); }}><Trash2 size={14} /></button><button className="icon-btn sm" title={t('common.close')} onClick={onClose}><X size={15} /></button></header>
      <div className="debug-list">
        {shown.length === 0 && <p className="debug-empty">{tab === 'voice' ? t('app.debug.emptyVoice') : t('app.debug.emptyModel')}</p>}
        {shown.map((e, i) => <div key={i} className={`debug-row k-${e.kind}${e.detail ? ' has-detail' : ''}`} onClick={() => { if (e.detail) setOpen(open === i ? null : i); }}><time>{new Date(e.at).toLocaleTimeString([], { hour12: false })}</time><i>{e.kind === 'model' ? (e.by === 'jev' ? 'jev' : e.by === 'agent' ? 'agent' : 'llm') : e.kind}</i><em className={e.by === 'jev' ? 'by-jev' : e.by === 'agent' ? 'by-agent' : ''} title={e.who}>{e.who ?? e.by ?? ''}</em><span className="ms">{e.ms != null ? `${e.ms} ms` : ''}</span><p>{e.text}</p>{open === i && e.detail && <pre className="debug-detail">{e.detail}</pre>}</div>)}
        <div ref={end} />
      </div>
    </aside>
  );
}

function RenameInput({ initial, onDone, onCancel }: { initial: string; onDone: (title: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(initial); const done = useRef(false);
  const finish = (save: boolean) => { if (done.current) return; done.current = true; if (save && text.trim() && text.trim() !== initial) onDone(text); else onCancel(); };
  return <input className="rename" autoFocus value={text} maxLength={120} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={() => finish(true)} onClick={(e) => e.stopPropagation()}
    onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') finish(false); }} />;
}

/** Who a workflow's step goes to when nobody is named: the app's own agent, which every install has (a new workflow's Hello World runs on it). */
const DEFAULT_AGENT = 'Jauvex';
/** What deleting a workflow takes away, asked before it happens. */
const deleteWorkflowText = (w: WorkflowInfo, folder: string) => t('app.workflow.confirmDelete', { count: w.runs, name: w.name, file: w.file, dir: `workflows/${workflowBase(w.file)}/`, folder });
function WhatsNew({ line, notes, onClose }: { line: string; notes: string; onClose: () => void }) {
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal whats-new" role="dialog" aria-label={t('app.whatsNew.title')}>
        <div className="modal-head"><div><h3>{t('app.whatsNew.title')}</h3><p>{t('app.whatsNew.sub')}</p></div><button className="icon-btn" title={t('common.close')} onClick={onClose}><X size={16} /></button></div>
        <p className="whats-new-check">{line}</p>
        <div className="md whats-new-body" dangerouslySetInnerHTML={{ __html: md(notes, '') }} />
        <div className="modal-foot"><span /><button autoFocus onClick={onClose}>{t('common.close')}</button></div>
      </div>
    </div>
  );
}

function Unseen({ n }: { n: number }) {
  return n > 0 ? <span className="row-unread" title={t('app.sidebar.unseen', { count: n })}>{badgeText(n)}</span> : null;
}

/** What a folder dragged in the left panel carries (T-255): its id, under a type of its own. */
const FOLDER_DRAG = 'application/x-app-folder';
/** The left panel's tabs (as in Jauvex Pro): All is each folder as its tree;
 *  each other tab shows that kind alone in every folder, without the group's head. One at a time; remembered on this computer. */
const SIDE_TABS = [['all', 'app.sidebar.tabAll'], ['agents', 'app.sidebar.tabAgents'], ['workflows', 'app.sidebar.tabWorkflows'], ['boards', 'app.sidebar.tabBoards']] as const;
type SideTab = typeof SIDE_TABS[number][0];
const savedSideTab = (): SideTab => { try { const v = localStorage.getItem('cvc.sideTab'); return SIDE_TABS.some(([k]) => k === v) ? v as SideTab : 'all'; } catch { return 'all'; } };
function SideTabs({ value, onChange }: { value: SideTab; onChange: (k: SideTab) => void }) {
  return <div className="side-tabs" role="tablist">{SIDE_TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={value === k} className={`side-tab${value === k ? ' on' : ''}`} title={k === 'workflows' ? t('app.sidebar.workflows') : t(label)} onClick={() => onChange(k)}>{t(label)}</button>)}</div>;
}
/** The left panel's filter under its tabs (as in Jauvex Pro): narrows every folder's agents, workflows and boards as it is typed; Escape or
 *  its cross empties it. */
function SideSearch({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return <div className="side-search"><Search size={13} aria-hidden="true" /><input value={value} placeholder={t('app.sidebar.search')} aria-label={t('app.sidebar.search')} spellCheck={false} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onChange(''); } }} />
    {value && <button type="button" className="icon-btn sm" title={t('app.sidebar.searchClear')} aria-label={t('app.sidebar.searchClear')} onClick={() => onChange('')}><X size={12} /></button>}</div>;
}
/** What the filter lets through in a folder: all of it when the folder's name fits, else its agents (by the names the rows show), Jev
 *  agents, workflows and boards whose names fit. */
const folderFilter = (query: string, name: string) => { const q = query.trim().toLowerCase(); const fits = (x: string) => !q || x.toLowerCase().includes(q); return { q, fits: (x: string) => !q || name.toLowerCase().includes(q) || fits(x) }; };

/** One group inside a folder (Agents, Workflows, Boards), as in Jauvex Pro: a small head that folds, with its count and a plus, three rows then "N more…". `expand`: the folder's filter is on,
 *  every match shown. Folded or not is kept on this computer. */
function SubGroup({ title, count, rows, onAdd, addTitle, storeKey, expand = false, flat = false }: { title: string; count: number; rows: React.ReactNode[]; onAdd: () => void; addTitle: string; storeKey: string; expand?: boolean; flat?: boolean /* a tab of one kind: no head, every row */ }) {
  const [stored, setOpen] = useState(() => localStorage.getItem(`cvc.sub.${storeKey}`) !== '0'); const [every, setAll] = useState(false); const open = stored || expand; const all = every || expand;
  const list = rows.flat().filter(Boolean); const shown = all ? list : list.slice(0, 3); const more = expand ? 0 : list.length - 3;
  if (flat) return <div className="subgroup flat"><div className="subgroup-rows">{list.length ? list : <div className="row ghost"><span className="dot" />{t('app.sidebar.noneOfKindYet', { kind: title.toLowerCase() })}</div>}</div></div>;
  return (
    <div className={`subgroup${open ? ' open' : ''}${count === 0 ? ' none' : ''}`}>
      <div className="subgroup-head" onClick={() => { setOpen((v) => { localStorage.setItem(`cvc.sub.${storeKey}`, v ? '0' : '1'); return !v; }); }}><span className="subgroup-branch" /><span className="subgroup-title">{title}</span><small>{count || t('app.sidebar.noneYet')}</small><span className="subgroup-gap" /><button className="icon-btn sm subgroup-add" title={addTitle} onClick={(e) => { e.stopPropagation(); onAdd(); }}><Plus size={13} /></button></div>
      {open && <div className="subgroup-rows">{shown}{more > 0 && <button className="row subgroup-more" onClick={() => setAll((v) => !v)}><span className="row-title">{all ? t('app.sidebar.showLess') : t('app.sidebar.nMore', { n: more })}</span></button>}</div>}
    </div>
  );
}

function ProjectGroup({ show = 'all', query = '', onMoveHere, unread, project, infos, sel, working, listening, renaming, onRenaming, onRename, onHide, onOpenJev, onDeleteJev, onOpen, onNew, onAdd, onRemove, workflows, onOpenWorkflow, onNewWorkflow, onDeleteWorkflow, boards, onOpenBoard, onNewBoard, onDeleteBoard }: { show?: SideTab /* the left panel's tab */; query?: string /* the left panel's filter */; workflows: WorkflowInfo[]; onOpenWorkflow: (file: string, name: string) => void; onNewWorkflow: () => void; onDeleteWorkflow: (w: WorkflowInfo) => void; boards: BoardInfo[]; onOpenBoard: (file: string, title: string) => void; onNewBoard: () => void; onDeleteBoard: (b: BoardInfo) => void; onMoveHere?: (id: string, where: 'before' | 'after') => void /* a folder dropped on this one goes before or after it (T-255) */; unread: Unread /* new replies per agent (T-226) */; project: Project; infos?: SessionInfo[]; sel: Sel | null; working: Set<string>; listening: string | null; renaming: string | null; onRenaming: (sid: string | null) => void; onRename: (sid: string, title: string) => void; onHide: (sid: string) => void; onOpenJev: (agentId: string) => void; onDeleteJev: (agentId: string) => void; onOpen: (sid: string) => void; onNew: () => void; onAdd: () => void; onRemove: () => void }) {
  const [filter, setFilter] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  // A folder folds from its name, and stays folded across reloads.
  const [folded, setFolded] = useState(() => localStorage.getItem(`cvc.folder.${project.id}`) === '0');
  const fold = () => setFolded((v) => { localStorage.setItem(`cvc.folder.${project.id}`, v ? '1' : '0'); return !v; });
  // Secondary click on a session: what can be done with it.
  const [ctx, setCtx] = useState<{ sid: string; x: number; y: number; jev?: boolean; wf?: WorkflowInfo; board?: BoardInfo } | null>(null);
  useEffect(() => { if (!ctx) return; const close = () => setCtx(null); const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('click', close); window.addEventListener('contextmenu', close); window.addEventListener('blur', close); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('click', close); window.removeEventListener('contextmenu', close); window.removeEventListener('blur', close); window.removeEventListener('keydown', key); }; }, [ctx]);
  const ws = folderFilter(query, project.name); const searching = !!ws.q; // the left panel's filter, beside the folder's own
  const jevs = (project.jev ?? []).filter((a) => (!filter?.trim() || a.name.toLowerCase().includes(filter.trim().toLowerCase())) && ws.fits(a.name));
  const wfs = workflows.filter((w) => ws.fits(w.name)); const bds = boards.filter((b) => ws.fits(b.title));
  const rows = useMemo(() => {
    const byId = new Map((infos ?? []).map((s) => [s.sessionId, s]));
    const list = project.sessions.map((id) => byId.get(id) ?? { provider: providerOf(project, id), sessionId: id, summary: id.slice(0, 8), lastModified: 0 } as SessionInfo);
    list.sort((a, b) => b.lastModified - a.lastModified);
    const q = filter?.trim().toLowerCase(); const panel = folderFilter(query, project.name);
    return list.filter((s) => (!q || `${s.customTitle ?? ''} ${s.summary}`.toLowerCase().includes(q)) && panel.fits(s.customTitle || s.summary));
  }, [infos, project.sessions, filter, query, project.name]);
  // A folder is moved by its name, dragged onto another (T-255): over the upper half of a folder's name it goes above that folder, anywhere
  // lower in it, below; a line shows where.
  const [drop, setDrop] = useState<'before' | 'after' | null>(null); const [dragging, setDragging] = useState(false);
  const whereOf = (e: React.DragEvent<HTMLElement>): 'before' | 'after' => { const h = e.currentTarget.querySelector('.group-head')?.getBoundingClientRect(); return h && e.clientY < h.top + h.height / 2 ? 'before' : 'after'; };
  const dragOver = (e: React.DragEvent<HTMLElement>) => { if (!onMoveHere || !e.dataTransfer.types.includes(FOLDER_DRAG)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDrop(whereOf(e)); };
  const dropHere = (e: React.DragEvent<HTMLElement>) => { setDrop(null); const id = e.dataTransfer.getData(FOLDER_DRAG); if (!onMoveHere || !id) return; e.preventDefault(); if (id !== project.id) onMoveHere(id, whereOf(e)); };
  if (searching && !(((show === 'all' || show === 'agents') && (rows.length || jevs.length)) || ((show === 'all' || show === 'workflows') && wfs.length) || ((show === 'all' || show === 'boards') && bds.length))) return null; // nothing here fits the panel's filter
  return (
    <section className={`group${folded ? ' folded' : ''}${drop ? ` drop-${drop}` : ''}${dragging ? ' dragging' : ''}`} onDragOver={dragOver} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop(null); }} onDrop={dropHere}>
      <div className="group-head" title={onMoveHere ? t('app.sidebar.dragFolder', { path: project.path }) : project.path} draggable={!!onMoveHere} onDragStart={(e) => { if (!onMoveHere) return; e.dataTransfer.setData(FOLDER_DRAG, project.id); e.dataTransfer.effectAllowed = 'move'; setDragging(true); }} onDragEnd={() => { setDragging(false); setDrop(null); }}>
        <button className="group-name" title={folded ? t('app.sidebar.clickUnfold', { path: project.path }) : t('app.sidebar.clickFold', { path: project.path })} onClick={fold}>{folded ? <Folder size={15} /> : <FolderOpen size={15} />}<span className="group-label">{project.name}</span></button>
        <button className="icon-btn sm" title={t('app.newSession')} onClick={onNew}><SquarePen size={15} /></button>
        <button className="icon-btn sm" title={t('app.sidebar.addSessions')} onClick={onAdd}><Plus size={16} /></button>
        <button className="icon-btn sm" title={t('app.sidebar.filter')} onClick={() => setFilter((f) => (f === null ? '' : null))}><Search size={15} /></button>
        <button className="icon-btn sm" title={t('app.sidebar.folderOptions')} onClick={() => setMenu((v) => !v)}><SlidersHorizontal size={15} /></button>
        {menu && <div className="menu" onMouseLeave={() => setMenu(false)}><div className="menu-path">{project.path}</div><button onClick={() => { setMenu(false); void window.desktop.openPath(project.path); }}><FolderOpen size={14} />{t('files.openHere')}</button>{/* the folder in Finder, Files or Explorer (as Jauvex Pro) */}<button onClick={() => { setMenu(false); onNewWorkflow(); }}><Plus size={14} />{t('app.sidebar.newWorkflow')}</button><button onClick={() => { setMenu(false); onNewBoard(); }}><Plus size={14} />{t('app.sidebar.newBoard')}</button><button onClick={() => { setMenu(false); onRemove(); }}><Trash2 size={14} />{t('app.sidebar.removeFolder')}</button></div>}
      </div>
      {!folded && <div className="group-body">
      {filter !== null && <input className="group-filter" autoFocus placeholder={t('app.sidebar.filterSessions')} value={filter} onChange={(e) => setFilter(e.target.value)} />}
      {/* three groups per folder, as in Jauvex Pro: its agents (the sessions), its workflows, its boards; each folds, a long list shows three and "more" */}
      {(show === 'all' || show === 'agents') && !(searching && !rows.length && !jevs.length) && <SubGroup flat={show !== 'all'} title={t('app.sidebar.agents')} storeKey={`${project.id}:agents`} count={rows.length + jevs.length} onAdd={onNew} addTitle={t('app.sidebar.newAgent')} expand={filter !== null || searching} rows={[
        ...(filter?.trim() && !rows.length && !jevs.length ? [<div key="none" className="row ghost"><span className="dot" />{t('app.sidebar.noMatch')}</div>] : []),
        ...rows.map((s) => (
        <button key={s.sessionId} className={`row${sel?.projectId === project.id && sel.sessionId === s.sessionId ? ' on' : ''}`} onClick={() => onOpen(s.sessionId)} onDoubleClick={() => onRenaming(s.sessionId)} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtx({ sid: s.sessionId, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 150) }); }} title={t('app.sidebar.sessionRow', { provider: PROVIDER_LABEL[s.provider], summary: s.firstPrompt || s.summary })}>
          <ProviderIcon provider={s.provider} />{renaming === s.sessionId ? <RenameInput initial={s.customTitle || s.summary} onDone={(t) => onRename(s.sessionId, t)} onCancel={() => onRenaming(null)} /> : <span className="row-title">{s.customTitle || s.summary}</span>}<Unseen n={unread[s.sessionId] ?? 0} />{listening === s.sessionId && <span className="row-listening" title={t('app.sidebar.listening')}><AudioLines size={13} /></span>}{working.has(s.sessionId) ? <span className="row-working" title={t('app.sidebar.working')}><Mark busy /></span> : <span className="row-time">{s.lastModified ? ago(s.lastModified) : ''}</span>}
        </button>
      )),
        ...jevs.map((a) => (
        <button key={a.id} className={`row${sel?.projectId === project.id && sel.sessionId === a.id ? ' on' : ''}`} onClick={() => onOpenJev(a.id)} onDoubleClick={() => onRenaming(a.id)} title={t('app.sidebar.jevRow', { runs: a.runs.length })}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtx({ sid: a.id, jev: true, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 150) }); }}>
          <img className="provider-icon jev" src={typesafeMark} alt="" aria-label="Jev (TypeSafe)" width={12} height={12} />{renaming === a.id ? <RenameInput initial={a.name} onDone={(t) => onRename(a.id, t)} onCancel={() => onRenaming(null)} /> : <span className="row-title">{a.name}</span>}<span className="row-time">{ago(a.updatedAt)}</span>
        </button>
      )),
      ]} />}
      {(show === 'all' || show === 'workflows') && !(searching && !wfs.length) && <SubGroup flat={show !== 'all'} expand={searching} title={t('app.sidebar.workflows')} storeKey={`${project.id}:workflows`} count={wfs.length} onAdd={onNewWorkflow} addTitle={t('app.sidebar.newWorkflow')} rows={wfs.map((w) => (
        <button key={w.file} className={`row${sel?.projectId === project.id && sel.kind === 'workflow' && sel.file === w.file ? ' on' : ''}`} onClick={() => onOpenWorkflow(w.file, w.name)} title={t('app.sidebar.workflowRow', { file: w.file, steps: w.steps, runs: w.runs })}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtx({ sid: '', wf: w, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 150) }); }}>
          <span className={`wf-dot${w.latest && /^running/i.test(w.latest.result) ? ' live' : ''}`} /><span className="row-title">{w.name}</span>{w.latest && /^running/i.test(w.latest.result)
            ? <span className="row-working" title={w.latest.waiting ? t('app.sidebar.runWaits', { n: w.latest.n }) : t('app.sidebar.runRunning', { n: w.latest.n })}>{w.latest.waiting && <i className="wf-waits" />}<Mark busy /></span> /* a running workflow shows the app's mark turning, as a working agent does; one that waits for a person, a yellow dot beside it */
            : <span className="row-time">{w.latest ? w.latest.started.slice(5, 10) : w.when.split('·')[0]?.trim().slice(0, 12) || ''}</span>}
        </button>
      ))} />}
      {(show === 'all' || show === 'boards') && !(searching && !bds.length) && <SubGroup flat={show !== 'all'} expand={searching} title={t('app.sidebar.boards')} storeKey={`${project.id}:boards`} count={bds.length} onAdd={onNewBoard} addTitle={t('app.sidebar.newBoard')} rows={bds.map((b) => (
        <button key={b.file} className={`row${sel?.projectId === project.id && sel.kind === 'board' && sel.file === b.file ? ' on' : ''}`} onClick={() => onOpenBoard(b.file, b.title)} title={t('app.sidebar.boardRow', { file: b.file, done: b.done, total: b.total })}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtx({ sid: '', board: b, x: Math.min(e.clientX, window.innerWidth - 250), y: Math.min(e.clientY, window.innerHeight - 150) }); }}>
          <span className="board-dot" /><span className="row-title">{b.title}</span><span className="row-time">{b.done}/{b.total}</span>
        </button>
      ))} />}
      </div>}
      {ctx && <div className="menu ctx" style={{ left: ctx.x, top: ctx.y }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
        {ctx.wf ? <button className="danger" onClick={() => { const w = ctx.wf!; setCtx(null); onDeleteWorkflow(w); }}><Trash2 size={14} />{t('app.menu.deleteWorkflow')}</button>
        : ctx.board ? <button className="danger" onClick={() => { const b = ctx.board!; setCtx(null); onDeleteBoard(b); }}><Trash2 size={14} />{t('app.menu.deleteBoard')}</button> : <>
        <button onClick={() => { const sid = ctx.sid; setCtx(null); onRenaming(sid); }}><Pencil size={14} />{t('common.rename')}</button>
        {!ctx.jev && <button onClick={() => { void navigator.clipboard.writeText(ctx.sid); setCtx(null); }}><Copy size={14} />{t('app.menu.copySessionId')}</button>}
        {!ctx.jev && <button className="danger" onClick={() => { const sid = ctx.sid; setCtx(null); onHide(sid); }}><HideIcon size={14} />{t('app.menu.removeFromSidebar')}</button>}
        {ctx.jev && <button className="danger" onClick={() => { const sid = ctx.sid; setCtx(null); onDeleteJev(sid); }}><Trash2 size={14} />{t('app.menu.deleteAgent')}</button>}</>}
      </div>}
    </section>
  );
}

function SessionPicker({ project, all, onClose, onSave }: { project: Project; all?: SessionInfo[]; onClose: () => void; onSave: (ids: string[]) => Promise<void> }) {
  const [q, setQ] = useState('');
  const [who, setWho] = useState<Provider | 'all'>('all'); // whose sessions: the list holds both providers' sessions for the folder
  const [picked, setPicked] = useState<Set<string>>(new Set(project.sessions));
  const [saving, setSaving] = useState(false);
  const counts = useMemo(() => Object.fromEntries(PROVIDERS.map((p) => [p, (all ?? []).filter((s) => s.provider === p).length])) as Record<Provider, number>, [all]);
  const list = useMemo(() => { const n = q.trim().toLowerCase(); return (all ?? []).filter((s) => (who === 'all' || s.provider === who) && (!n || `${s.customTitle ?? ''} ${s.summary} ${s.firstPrompt ?? ''}`.toLowerCase().includes(n))); }, [all, q, who]);
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={t('app.sidebar.addSessions')}>
        <div className="modal-head"><div><h3>{t('app.picker.title', { folder: project.name })}</h3><p>{project.path}</p></div><button className="icon-btn" title={t('common.close')} onClick={onClose}><X size={16} /></button></div>
        <div className="modal-search"><Search size={15} /><input autoFocus placeholder={t('app.picker.search')} value={q} onChange={(e) => setQ(e.target.value)} />
          <span className="who">{([['all', t('app.picker.all'), (all ?? []).length] as const, ...PROVIDERS.filter((p) => (p !== 'grok' && p !== 'open') || counts[p] > 0).map((p) => [p, PROVIDER_LABEL[p], counts[p]] as const)]).map(([k, label, n]) => <button key={k} className={who === k ? 'on' : ''} title={k === 'all' ? t('app.picker.allTitle') : t('app.picker.onlyTitle', { provider: label })} onClick={() => setWho(k)}>{k !== 'all' && <ProviderIcon provider={k} size={11} />}{label}{all ? <em>{n}</em> : null}</button>)}</span></div>
        <div className="modal-list">
          {!all && <p className="modal-empty">{t('app.loading')}</p>}
          {all && list.length === 0 && <p className="modal-empty">{q.trim() ? t('app.picker.noMatch') : who === 'all' ? t('app.picker.noneAll') : t('app.picker.noneProvider', { provider: PROVIDER_LABEL[who] })}</p>}
          {list.map((s) => (
            <button key={s.sessionId} className={`pick${picked.has(s.sessionId) ? ' on' : ''}`} onClick={() => toggle(s.sessionId)}>
              <span className="box">{picked.has(s.sessionId) && <Check size={12} strokeWidth={3} />}</span>
              <ProviderIcon provider={s.provider} size={13} /><span className="pick-main"><b>{s.customTitle || s.summary}</b>{s.firstPrompt && s.firstPrompt !== s.summary && <small>{s.firstPrompt}</small>}</span>
              <span className="pick-meta">{ago(s.lastModified)}<small>{[PROVIDER_LABEL[s.provider], s.gitBranch, size(s.fileSize)].filter(Boolean).join(' · ')}</small></span>
            </button>
          ))}
        </div>
        <div className="modal-foot"><span>{t('app.picker.selected', { n: picked.size })}</span><button className="btn ghost" onClick={onClose}>{t('common.cancel')}</button><button className="btn" disabled={saving} onClick={async () => { setSaving(true); await onSave([...picked]); }}>{saving ? t('app.saving') : t('app.done')}</button></div>
      </div>
    </div>
  );
}

/** embed: the chat lives inside something else (a Jev agent's trainer panel): fixed provider, context sent along with every message, replies handed back. */
export type ChatEmbed = { provider: Provider; context: () => string; onReply: (text: string) => void; bridge: { send?: (text: string) => void }; hint?: string /* the empty chat's greeting */ };
/** A person's message with what it quotes ("> " lines) drawn as a quote above its words, as in the other edition; a click on the quote goes to
 *  the message it quotes (quoteJump, wired with the chat's tools). */
function QuotedText({ text }: { text: string }) {
  const parts = quoteParts(text); if (!parts.some((p) => p.quote)) return <>{text}</>;
  return <>{parts.map((p, i) => (p.quote ? <blockquote key={i} className="bubble-quote" title={t('chat.quoteJump')}>{p.text}</blockquote> : <Fragment key={i}>{p.text}</Fragment>))}</>;
}

export function Chat({ top, onAsks, embed, jev, startVoice, kickoff, startProvider, nameOnStart, onNamed, onListening, onVoiceUi, mic, onReply, onBridge, adopt, folders, onCommand, project, sessionId, active, info, showMeta, onBusy, onSession, onTurnEnd, onNew, hybrid, signedIn, storeKey }: { top?: React.ReactNode /* the Jauvex agent's dashboard, above the conversation (T-276) */; onAsks?: (n: number) => void /* how many permissions it asks for now */; storeKey?: string; signedIn?: Record<Provider, boolean>; hybrid?: { provider: Provider; mode: 'unified' | 'handoff'; onProvider: (p: Provider) => void ; onLost?: () => void }; /* the Jauvex agent: the app keeps its transcript, the session moves between providers with it */ embed?: ChatEmbed; jev?: () => void; startVoice?: boolean; kickoff?: string; startProvider?: Provider /* a new agent's, named by an order (T-229) */; nameOnStart?: string; onNamed?: () => void; onListening?: (on: boolean) => void; onVoiceUi?: (st: SideVoice | null) => void; mic?: 'none' | 'here' | 'elsewhere'; onReply?: (text: string, replyTo?: Sel, takenBack?: { queued: string[] } /* the turn was one a reloaded window took back: whom it answered is not known here; queued: the runs whose step's message still waits in this chat's queue (T-253) */) => void; onBridge?: (b: ChatBridge | null) => void; adopt?: string; folders?: { id: string; name: string; path?: string }[]; onCommand?: (cmd: AppCommand, fallback: Provider) => void; project: Project; sessionId: string | null; active: boolean; info: SessionInfo | null; showMeta: boolean; onBusy: (running: boolean) => void; onSession: (sid: string, provider?: Provider) => void; onTurnEnd: () => void; onNew: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // The last of the conversation, for the voice to acknowledge like someone who has been following: the last two things the user
  // said and the last answer, trimmed. Read from a ref so the speculative acknowledgment (made during a pause) sees it too.
  const recentRef = useRef(''); recentRef.current = (() => { const plain = (m: ChatMessage) => m.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join(' ').replace(CONTEXT_TAG, '').replace(/\s+/g, ' ').trim(); const tail = messages.filter((m) => !m.meta && !m.voice).slice(-6); const users = tail.filter((m) => m.role === 'user').slice(-2).map((m) => `User said: ${plain(m).slice(0, 240)}`); const last = [...tail].reverse().find((m) => m.role === 'assistant'); return [...users, ...(last ? [`Assistant answered: ${plain(last).slice(0, 320)}`] : [])].join(' | '); })();
  const [start, setStart] = useState(0);
  // The Jauvex agent's chat, which the app keeps its own copy of (T-272, from the other edition's fix: no way to
  // load earlier messages): its latest messages shown, the rest of the copy a page at a time, and past the copy's start the agent's own session
  // (a copy cut short by saves that overlapped, T-269, comes back from there).
  const copyRest = useRef<ChatMessage[]>([]); const fromSession = useRef<{ messages: ChatMessage[]; left: number } | null>(null); const copyHead = useRef<string[]>([]); const [copyMore, setCopyMore] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(sessionId || hybrid ? 'loading' : 'ready');
  useEffect(() => { if (!stored.length) return; const t = setTimeout(() => { if (!v.current.running) { window.desktop.debugPush('queue', `restored after a reload: ${queue.current.length} message(s) waiting`); flushQueue('restored after a reload, no turn running'); } }, adopt ? 4000 : 1500); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The hybrid chat records what is said (text only) and, after a move to another provider, replays it as the first message's prelude.
  const migrate = useRef(false); const hybridRef = useRef(hybrid); hybridRef.current = hybrid;
  // An order the app handled itself (a restart, a new agent...): the words and the app's reply are kept (a restart wiped them): in the
  // agent's own transcript when it has one, else next to the session, after the message they followed.
  const msgsRef = useRef<ChatMessage[]>([]); msgsRef.current = messages;
  const keepNotes = async (ms: ChatMessage[]) => { const plain = (m: ChatMessage) => m.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n');
    if (hybrid) { for (const m of ms) record('user', plain(m)); return; } if (!sid.current) return;
    const after = [...msgsRef.current].reverse().find((m) => !m.uuid.startsWith('local-') && !m.uuid.startsWith('note-'))?.uuid ?? '';
    await api.noteAppend(sid.current, ms.map((m) => ({ after, message: { ...m, uuid: `note-${m.uuid}` } }))).catch(() => {}); };
  // the pictures with the words: a picture sent showed, then only "[1 image attached]" once the chat loaded again
  const record = (role: 'user' | 'assistant', text: string, extra: Partial<ChatMessage> = {}, images?: Attachment[]) => { if (!hybrid || (!text.trim() && !images?.length)) return; const pics = (images ?? []).map((i): Block => ({ type: 'image', src: `data:${i.mediaType};base64,${i.data}`, name: i.name }));
    void api.jauvexAppend({ message: { uuid: `jx-${crypto.randomUUID()}`, role, blocks: [...(text.trim() ? [{ type: 'text', text } as Block] : []), ...pics], meta: false, ...extra }, provider, at: Date.now() }).catch(() => {}); };
  // Every message of the provider's turn goes to the transcript as it is (tool calls and results too, results trimmed), so the thread shows the work after a reload.
  const recordMessage = (m: ChatMessage) => { if (!hybrid) return; if (provider !== 'claude' && m.blocks.some((b) => b.type === 'tool_use') && !m.blocks.some((b) => b.type === 'tool_result')) return; /* a Codex or Grok call that only started: its completed twin comes with the result */ const blocks = m.blocks.map((b) => (b.type === 'tool_result' && b.text.length > 4000 ? { ...b, text: `${b.text.slice(0, 4000)}\n… (trimmed)` } : b)); if (!blocks.length) return; void api.jauvexAppend({ message: { ...m, blocks }, provider, at: Date.now() }).catch(() => {}); };
  const handover = useRef<{ to: Provider; note: string } | null>(null); const pendingMove = useRef<Provider | null>(null);
  const replayPrelude = (from: Provider): string => { const lines: string[] = []; let size = 0; const plain = (m: ChatMessage) => m.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').replace(CONTEXT_TAG, '').trim();
    for (const m of [...messages].reverse()) { if (m.voice || m.meta || (m.role !== 'user' && m.role !== 'assistant')) continue; const t = plain(m); if (!t) continue; const line = `${m.role === 'user' ? 'User' : 'Assistant'}: ${t}`; if (size + line.length > 60_000) { lines.push('(earlier turns omitted)'); break; } lines.push(line); size += line.length; }
    if (handover.current && handover.current.to === provider) { const note = handover.current.note; handover.current = null; return `You are the Jauvex agent, continuing a conversation that began on ${PROVIDER_LABEL[from]}; you are now running on ${PROVIDER_LABEL[provider]}. The assistant that was there before you wrote this handover note for you (also saved as data/jauvex-handover.md in this folder):\n\n<handover>\n${note}\n</handover>\n\nContinue from there as the same assistant. Do not mention the move unless asked. The user's new message:\n\n`; }
    return `You are the Jauvex agent, continuing a conversation that began on ${PROVIDER_LABEL[from]}; you are now running on ${PROVIDER_LABEL[provider]}. The app kept the transcript. Here it is, oldest first:\n\n<transcript>\n${lines.reverse().join('\n\n')}\n</transcript>\n\nContinue as the same assistant, with everything above as your memory. Do not mention the move unless asked. The user's new message:\n\n`; };
  const switchProvider = (p: Provider) => { if (!hybrid || p === provider || running) return;
    if (hybrid.mode === 'handoff' && sid.current) { pendingMove.current = p; setMessages((m) => [...m, { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) Moving to ${PROVIDER_LABEL[p]} by handover: ${PROVIDER_LABEL[provider]} writes its handover note first.` }], meta: false }]); toBottom();
      void send(`You are being moved to ${PROVIDER_LABEL[p]}: another assistant takes over this conversation from your note. Write the handover note now, in under 400 words: what the user is doing and wants, the state of the work (files, decisions, what was tried), open items, and anything they told you to remember. Plain text, no tools.`, false); return; }
    doSwitch(p); };
  const doSwitch = (p: Provider) => { const from = provider; const voiceWasOn = !!v.current.engine; if (voiceWasOn) void commands.current.toggleVoice(); /* a move ends voice mode: the engine and its voice model belong to the provider it started with */ pickProvider(p); sid.current = null; migrate.current = true; pendingName.current = 'Jauvex';
    const note = `(from the app) Moved from ${PROVIDER_LABEL[from]} to ${PROVIDER_LABEL[p]}. The conversation so far goes along.${voiceWasOn ? ' Voice mode ended; start it again when you like.' : ''}`; setMessages((m) => [...m, { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: note }], meta: false }]); toBottom();
    void api.jauvexAppend({ message: { uuid: `jx-${crypto.randomUUID()}`, role: 'user', blocks: [{ type: 'text', text: note }], meta: false }, provider: p, at: Date.now() }).catch(() => {}); prevProvider.current = from; hybrid?.onProvider(p); };
  const prevProvider = useRef<Provider | null>(null);
  const [err, setErr] = useState('');
  const dev = useContext(DevMode); // developer mode (T-247): every tool call shows; off, each run of them is one Working row
  const [running, setRunning] = useState(!!adopt);
  const [liveText, setLiveText] = useState('');
  const [statusLine, setStatusLine] = useState(''); // what the provider waits for before the turn can start (a Codex session another program holds, T-250); gone at the turn's first word
  const [asks, setAsks] = useState<{ requestId: string; toolName: string; input: unknown }[]>([]);
  useEffect(() => { onAsks?.(asks.length); }, [asks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const [note, setNote] = useState('');
  // How full this session's context is (T-74): the numbers kept for it, then every request's. It is compacted by the meter's button or a typed
  // /compact, between turns once it passes the auto-compact setting, and at once when a message did not fit (that message then goes again).
  const [ctx, setCtx] = useState<ContextUsage | null>(() => (sessionId ? project.context?.[sessionId] ?? null : null)); const ctxRef = useRef(ctx);
  const [compacting, setCompacting] = useState(false); const compactingNow = useRef(false); const markCompacting = (on: boolean) => { compactingNow.current = on; setCompacting(on); }; /* a compaction under way, whoever started it (the provider's own included): nothing is handed to it */ const [lastCompact, setLastCompact] = useState<LastCompact | null>(null);
  const compactTurn = useRef<'manual' | 'auto' | 'idle' | 'too-long' | null>(null); // the turn running now only compacts: its end is not an answer
  const [autoPct, setAutoPct] = useState(AUTO_COMPACT_DEFAULT); const autoPctRef = useRef(autoPct); autoPctRef.current = autoPct;
  const lastVoiced = useRef(false); // a compaction goes out with the last turn's settings, so the provider's cached prompt still applies
  // Said or typed while the main thread is busy: it keeps working, and this goes in as the next message when the turn ends.
  // Each queued message keeps its own images: an image pasted with a text goes out with that text, never with whichever text leaves next.
  const qKey = storeKey ? `cvc.queue.${storeKey}` : ''; const stored: QueueItem[] = (() => { try { if (!qKey) return []; const raw = JSON.parse(localStorage.getItem(qKey) || 'null') as { items?: QueueItem[]; texts?: string[]; images?: Attachment[] } | null; if (!raw) return []; if (raw.items) return raw.items;
    const items = (raw.texts ?? []).map((text): QueueItem => ({ text, images: [] })); if (raw.images?.length) { if (items.length) items[0]!.images = raw.images; else items.push({ text: '', images: raw.images }); } return items; /* the older shape, texts and images apart */ } catch { return []; } })();
  const [queued, setQueued] = useState<QueueItem[]>(stored);
  const pendingName = useRef(sessionId ? '' : nameOnStart ?? ''); const bornFromOrder = useRef(!!kickoff);
  useEffect(() => { if (!sessionId && !sid.current) pendingName.current = nameOnStart ?? ''; if (kickoff) bornFromOrder.current = true; }, [nameOnStart, kickoff]); // eslint-disable-line react-hooks/exhaustive-deps
  const kicked = useRef(false);
  const byeAfter = useRef(''); // a goodbye said in the same breath as a task: said once that turn is over, then voice mode ends
  const pendingOrder = useRef<{ cmd: AppCommand; text: string; at: number } | null>(null); // an order the app asked about (shared/orders.ts): the next words answer it
  const onNamedRef = useRef(onNamed); onNamedRef.current = onNamed;
  const onReplyRef = useRef(onReply); onReplyRef.current = onReply;
  // A message from another agent (or from the app) lands here: into the running turn if there is one, as a new turn otherwise.
  const onBridgeRef = useRef(onBridge); onBridgeRef.current = onBridge; const pendingReplyTo = useRef<Sel | undefined>(undefined); const takenBack = useRef(!!adopt); // the turn under way was taken back after a reload: this window does not know whom it answers (T-253)
  useEffect(() => { onBridgeRef.current?.({ note: (text) => { const m: ChatMessage = { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) ${text}` }], meta: false }; setMessages((ms) => [...ms, m]); void keepNotes([m]); }, deliver: async (text, replyTo) => { if (v.current.running && replyTo && ownTurn(replyTo, pendingReplyTo.current)) { enqueueForMain(text, undefined, false, replyTo); return; } /* it wants its own answer: a turn of its own (T-228) */ const was = pendingReplyTo.current; if (replyTo) pendingReplyTo.current = replyTo; if (v.current.running) { const ok = !compactTurn.current && !compactingNow.current && await window.desktop.chatSteer(chatId.current, embed ? `${embed.context()}${text}` : text).catch(() => false); if (ok) { turnSteers.current.push({ text, images: [], shown: true }); setMessages((m) => [...m, { uuid: `local-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text }], meta: false, steered: true }]); record('user', text, { steered: true }); /* the Jauvex agent's own copy keeps it (an app's word handed to a running turn) */ toBottom(); return; } pendingReplyTo.current = was; enqueueForMain(text, undefined, false, replyTo); return; } await sendRef.current(text, false); } }); return () => onBridgeRef.current?.(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [turns, setTurns] = useState(0); // a finished turn has used some of the plan: the battery looks again
  const mountedAt = useRef(Date.now()); const ownWrite = useRef(0); // the session file's writes that are this chat's own (its turns) are not "another window"
  const emptyInterims = useRef(0); // live-word passes in a row that found no words in the sound being heard
  // What waits in the queue is kept on disk (localStorage, per chat) so a reload of the window, or a restart, never loses a message.
  const queue = useRef<QueueItem[]>(stored);
  const persistQueue = () => { if (!qKey) return; const items = queue.current; try { if (!items.length) localStorage.removeItem(qKey); else localStorage.setItem(qKey, JSON.stringify({ items })); } catch { /* too big to keep: the images stay in memory only */ try { localStorage.setItem(qKey, JSON.stringify({ items: items.map((q) => ({ ...q, images: [] })) })); } catch { /* nothing */ } } };
  // A pause in the middle of a thought: the words so far are held, the next utterance is joined to them, and the whole goes out as one message.
  const thought = useRef({ text: '', parts: 0, done: false, timer: 0 as unknown as ReturnType<typeof setTimeout> });
  const flushHeldRef = useRef<() => Promise<void>>(async () => {}); // the held half of a thought goes out: on mute, on voice off, before a typed message, or when nothing follows it for too long
  const HOLD_STUCK_MS = 60_000; // a segment that began after the held words but never ended (its sound was cut off): the words go out anyway
  const cmdRef = useRef({ onCommand, folders: folders ?? [] }); cmdRef.current = { onCommand, folders: folders ?? [] };
  const turnText = useRef(''); const embedRef = useRef(embed); embedRef.current = embed;
  const lastSent = useRef<{ text: string; images?: Attachment[]; at: number; resent: boolean; dictated?: boolean; replyTo?: Sel /* kept for a message sent again after a compaction */ } | null>(null); // the last message sent, to send again once if its turn is swallowed
  const sendRef = useRef<(text: string, spoken?: boolean, preparedAck?: Promise<Spoken | null>, fromQueue?: boolean, images?: Attachment[], resend?: boolean, dictated?: boolean) => Promise<void>>(async () => {});
  // A session belongs to one provider for life. Only a new, still empty session lets you choose.
  // A new chat: the provider last chosen (an order for a Grok agent writes it just before), when it is signed in; else the first that is.
  const [provider, setProvider] = useState<Provider>(() => { if (embed) return embed.provider; if (hybrid) return hybrid.provider; if (sessionId) return info?.provider ?? providerOf(project, sessionId);
    if (startProvider) return startProvider; // an order named it (T-229: an order for a Codex agent made a Claude one, Codex being thought signed out)
    const want = localStorage.getItem('cvc.provider') as Provider | null; if (want && PROVIDERS.includes(want) && signedIn?.[want] !== false) return want;
    return PROVIDERS.find((p) => signedIn?.[p]) ?? 'claude'; });
  // Model, effort and permissions belong to the session: what was picked here comes back with it. A new session starts from the last choices made anywhere.
  const kept = sessionId ? project.prefs?.[sessionId] : undefined;
  const [model, setModel] = useState(() => kept?.model ?? localStorage.getItem(modelKey(provider)) ?? (provider === 'claude' ? CLAUDE_DEFAULT_MODEL : ''));
  const [listedModels, setListedModels] = useState<ModelOption[]>([]); // Codex's and Grok's lists come from the provider; Claude's is fixed
  useEffect(() => { setListedModels([]); if (provider !== 'claude') void api.models(provider).then(setListedModels).catch(() => { /* the picker keeps "Default model" */ }); }, [provider]);
  // How hard the main model thinks, per provider. Codex says which levels each model takes; Claude's are fixed.
  const [permissions, setPermissions] = useState<Permissions>(() => kept?.permissions ?? (() => { const l = localStorage.getItem('cvc.permissions'); return l === 'auto' || l === 'yolo' ? l : 'ask'; })());
  const providerModes = useProviderPermissions(); const perm = providerModes[provider] ?? permissions; // what its turns run with: the app's setting for this provider, when there is one
  const [effort, setEffort] = useState(() => kept?.effort ?? localStorage.getItem(effortKey(provider)) ?? '');
  const prefs = useRef({ model, effort, permissions }); prefs.current = { model, effort, permissions };
  const keep = (patch: Partial<SessionPrefs>) => { prefs.current = { ...prefs.current, ...patch }; if (sid.current) void api.setPrefs(project.id, sid.current, prefs.current).catch(() => { /* kept for this window at least */ }); };
  const efforts = provider !== 'claude' ? (listedModels.find((m) => (model ? m.id === model : m.isDefault))?.efforts ?? []) : CLAUDE_EFFORTS;
  const pickProvider = (p: Provider) => { setProvider(p); localStorage.setItem('cvc.provider', p); setModel(localStorage.getItem(modelKey(p)) ?? ''); setEffort(localStorage.getItem(effortKey(p)) ?? ''); };
  const chatId = useRef(adopt ?? crypto.randomUUID()); // a reloaded window takes a running turn back under its old id
  const sid = useRef<string | null>(sessionId);
  // Who the voice speaks for: the main thread's provider and the model it reported (the picker's choice until then).
  const mainModel = useRef('');
  const main = useRef(''); main.current = `${PROVIDER_LABEL[provider]}, model ${mainModel.current || model || 'not reported yet (the provider default)'}`;
  // The voice comes from the session's own provider: a small Claude model for Claude sessions, a small Codex model for Codex ones.
  const speaker = useRef({ provider, model: '' });
  // ---- voice mode
  const [voiceOn, setVoiceOn] = useState(false);
  useEffect(() => { if (!kickoff || kicked.current || state !== 'ready' || sessionId || messages.length || running || (startVoice && !voiceOn)) return; let tries = 0; const go = () => { if (kicked.current) return; if (startVoice && !v.current.engine && tries++ < 40) { setTimeout(go, 250); return; } kicked.current = true; void sendRef.current(kickoff, false); }; go(); }, [kickoff, state, voiceOn]); /* with voice meant to be on, the first message waits for the engine itself (voiceOn flips before it has started), so the answer is spoken */ // eslint-disable-line react-hooks/exhaustive-deps
  const [phase, setPhase] = useState<VoicePhase>('off');
  // What is being heard shows up in the thread right away, as a draft bubble on the user's side, and turns into the real
  // message (sent, queued or handed over mid-turn) once the thought is finished. null = nothing is being heard.
  const [draft, setDraftState] = useState<string | null>(null); const draftTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const bestPass = useRef(new Map<number, string>()); // stretch of speech -> the fullest text a pass of it heard (T-79)
  const interimBusy = useRef(false); const sttBusy = useRef(0); const lastTop = useRef(0);
  const setDraft = (text: string | null) => { clearTimeout(draftTimer.current); setDraftState(text); if (text !== null) toBottom(); };
  const [vstatus, setVstatus] = useState<VoiceStatus | null>(null);
  const [cfg, setCfg] = useState<VoiceSettings>(VOICE_DEFAULTS);
  const ears = useRef(storeKey || `chat-${Math.random().toString(36).slice(2, 8)}`); /* this chat's name as a listener, for the window's mute */
  const [micMuted, setMicMuted] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const level = useRef(0);       // what the orb breathes with: your voice while you talk, Claude's while it talks
  const micLevel = useRef(0);
  const v = useRef({ engine: null as VoiceEngine | null, gen: 0, starts: 0 /* speech segments begun, so the end of one never clears hearing once the next has started */, asked: '', answer: '', mainStarted: false, speakTurn: false, chain: Promise.resolve(), spec: null as { id: number; p: Promise<{ text: string; ms: number; dropped?: string }>; ackAudio: Promise<Spoken | null>; busy: boolean; triage: Promise<BusyTriage | null> | null } | null, running: !!adopt, stopped: false, speakerOff: false, hearing: false, wording: false, lastHeard: 0, pendingSummary: null as { words: Promise<string> } | null, playing: null as { id: number; label: string; text: string; at: number; ms: number } | null, playId: 0, bridges: new Map<string, ArrayBuffer | null>(), cfg: VOICE_DEFAULTS });
  v.current.cfg = cfg; speaker.current = { provider, model: cfg[ACK_MODEL_KEY[provider]] ?? '' };
  useEffect(() => { void api.state().then((st) => { const saved = { ...VOICE_DEFAULTS, ...(st.ui?.voice ?? {}) }; if (/\bClaudex\b/.test(saved.vocabulary)) saved.vocabulary = saved.vocabulary.replace(/\bClaudex\b/g, 'Jauvex'); /* the old name in a saved vocabulary would keep biasing Whisper */ const settled = settledVoice(saved.voice === 'Samantha' ? { ...saved, voice: '' } : saved); setCfg(settled.voice); if (settled.moved) void api.setUi({ voice: settled.voice }); /* the old 0.8 s default moves to 2.0 s once */ }); }, []);
  const stt = (c: VoiceSettings) => ({ model: c.sttModel, vocabulary: [c.vocabulary, project.name].filter(Boolean).join(', ') }); // the folder's name is a word it should know too
  const applyFromElsewhere = useRef<(next: VoiceSettings) => void>(() => {});
  useEffect(() => { const h = (e: Event) => { const d = (e as CustomEvent<{ cfg: VoiceSettings; from: string }>).detail; if (d && d.from !== chatId.current) applyFromElsewhere.current(d.cfg); }; window.addEventListener('cvc-voice-settings', h); return () => window.removeEventListener('cvc-voice-settings', h); }, []);
  const saveCfg = (next: VoiceSettings, tell = true) => { const was = stt(cfg), now = stt(next); setCfg(next); if (v.current.engine) { v.current.engine.pauseMs = next.pauseMs; v.current.engine.wake = !next.pushToTalk && next.wakeOn !== false && !!(next.wakePhrase ?? '').trim(); if (!!next.pushToTalk !== !!cfg.pushToTalk) { pttHeld.current = false; v.current.engine.muted = !!next.pushToTalk; v.current.engine.pauseMs = next.pauseMs; setMicMuted(!!next.pushToTalk); } /* push to talk turned on: closed until held; off: open */ if ((next.output ?? '') !== (cfg.output ?? '')) void v.current.engine.setOutput(next.output ?? ''); if (next.decisions !== cfg.decisions) void window.desktop.decisions(next.decisions === 'jev').then(setVstatus);
      if (was.model !== now.model || was.vocabulary !== now.vocabulary) void window.desktop.sttConfig(now.model, now.vocabulary).then(() => window.desktop.voiceStatus()).then(setVstatus); } if (tell) { void api.setUi({ voice: next }); window.dispatchEvent(new CustomEvent('cvc-voice-settings', { detail: { cfg: next, from: chatId.current } })); } };
  applyFromElsewhere.current = (next) => saveCfg(next, false);
  useEffect(() => { void api.state().then((st) => { setAutoPct(autoCompactPct(st.ui)); const kept = sid.current ? st.projects.find((x) => x.id === project.id)?.context?.[sid.current] : undefined; if (kept && !ctxRef.current) { ctxRef.current = kept; setCtx(kept); } }).catch(() => {});
    const h = (e: Event) => { const n = (e as CustomEvent<number>).detail; if (typeof n === 'number') setAutoPct(n); }; window.addEventListener('cvc-auto-compact', h); return () => window.removeEventListener('cvc-auto-compact', h); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const scroller = useRef<HTMLDivElement>(null);
  const replies = useMemo(() => personReplies(messages), [messages]); // what you answered each of the agent's questions with (shared/needs.ts)
  useLayoutEffect(() => restoreHeld(scroller.current)); // after every render: a question box drawn anew gets back what was picked or typed in it
  useEffect(() => { if (!active) return; const key = (e: KeyboardEvent) => { needsKey(e, scroller.current); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [active]); // Alt and a digit: an answer of the newest question
  const pinned = useRef(true);
  const toBottom = () => requestAnimationFrame(() => { const el = scroller.current; if (el && pinned.current) el.scrollTop = el.scrollHeight; });
  // Pinned to the bottom means it stays there whatever grows: streamed text, a voice line being typed out, a rendered table,
  // the draft of what is being heard, the orb appearing under the thread. Only the user scrolling up lets go of the bottom.
  useEffect(() => { const el = scroller.current; const inner = el?.firstElementChild; if (!el || !inner) return; const ro = new ResizeObserver(() => { if (pinned.current) el.scrollTop = el.scrollHeight; }); ro.observe(inner); ro.observe(el); return () => ro.disconnect(); }, [state]);

  useEffect(() => {
    if (hybrid) { let alive = true;
      // Its session gone from where the agent now lives (its folder moved, or the provider lost it): a new session starts, and its first
      // message carries the conversation so far, the way a move to the other provider does. The conversation never disappears.
      if (sessionId) void api.sessionExists(project.id, sessionId).then((ok) => { if (ok || !alive) return; migrate.current = true; prevProvider.current = provider; window.desktop.debugPush('note', `the Jauvex agent's session ${sessionId.slice(0, 8)} was not found in ${project.path}: a new one starts there with the conversation so far`); record('user', '(from the app) This conversation\'s session was not found where the agent now lives (its folder moved). A new session starts; the conversation so far goes along.'); hybridRef.current?.onLost?.(); }).catch(() => {});
      api.jauvexTranscript().then((all) => { if (!alive) return; showCopy(all.map((e) => e.message)); setState('ready'); toBottom(); }).catch((e: Error) => { if (alive) { setErr(e.message); setState('error'); } }); return () => { alive = false; }; }
    if (!sessionId) return; let alive = true;
    api.messages(project.id, sessionId).then(async (p) => { if (!alive) return; const notes = await api.notes(sessionId).catch(() => []); if (!alive) return;
      const list = [...p.messages]; for (const n of notes) { if (list.some((m) => m.uuid === n.message.uuid)) continue; const i = n.after ? list.findIndex((m) => m.uuid === n.after) : -1; if (i >= 0) { let j = i + 1; while (j < list.length && list[j]!.uuid.startsWith('note-')) j++; list.splice(j, 0, n.message); } } /* each note after the message it followed; one whose message is off this page waits for it */
      setMessages(list); setStart(p.start); setState('ready'); toBottom(); })
      .catch((e: Error) => { if (alive) { setErr(e.message); setState('error'); } });
    return () => { alive = false; };
    // history loads once per mounted chat; later turns arrive as events
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => window.desktop.onChatEvent((ev: ChatEvent) => {
    if (ev.chatId !== chatId.current) return;
    if (ev.type === 'init') { if (ev.model) mainModel.current = ev.model; if (!sid.current) { sid.current = ev.sessionId; void api.setPrefs(project.id, ev.sessionId, prefs.current).catch(() => {}); onSession(ev.sessionId, provider); } }
    else if (ev.type === 'status') setStatusLine(ev.text);
    else if (ev.type === 'delta') { setStatusLine(''); setLiveText((t) => t + ev.text); toBottom(); }
    else if (ev.type === 'message') { if (ev.message.role === 'assistant') { turnText.current += `${ev.message.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n')}\n`; setLiveText(''); if (v.current.speakTurn) v.current.answer += `${ev.message.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n')}\n`; } const atext = ev.message.role === 'assistant' ? ev.message.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').trim() : ''; const failed = ev.message.role === 'assistant' && (!!ev.message.error || (!!atext && failureText(atext))); /* the provider's own failure: marked by it (Claude's SDK), or its text starting the answer (T-270) */ const shown = failed ? { ...ev.message, error: true } : ev.message; if (failed) { v.current.answer = ''; window.desktop.debugPush('note', `${ev.message.error ? 'the provider marked its answer as its own failure' : "the answer is the provider's own failure text"}, shown as an error: ${atext.slice(0, 120)}`); } recordMessage(shown); setMessages((m) => (m.some((x) => x.uuid === shown.uuid) ? m.map((x) => (x.uuid === shown.uuid ? shown : x)) : [...m, shown])); toBottom(); } /* same uuid again: a tool call that started and now has its result */
    else if (ev.type === 'permission') { setAsks((a) => [...a, { requestId: ev.requestId, toolName: ev.toolName, input: ev.input }]); toBottom(); }
    else if (ev.type === 'context') { ctxRef.current = ev.usage; setCtx(ev.usage); }
    else if (ev.type === 'compact') compactEventRef.current(ev);
    else if (ev.type === 'done') { setStatusLine(''); if (compactTurn.current) { endCompactRef.current(ev); return; } setTurns((n) => n + 1); ownWrite.current = Date.now();
      // Handed to the turn but never read (stopped, or ended, before the model took it up): it goes again, first, before anything queued after it.
      // A stopped (or replaced) turn sends again everything handed to it: Claude Code drops what it had not taken up yet, and twice is better than never.
      { const lost = v.current.stopped ? turnSteers.current.filter((x) => fromAgent(x.text)) /* a stop is the person's: another agent's message handed to the stopped turn still gets its answer (2026-10-07, as Jauvex Pro) */ : ev.unsent ? turnSteers.current.slice(-ev.unsent) : []; if (lost.length) { queue.current.unshift(...lost); setQueued([...queue.current]); persistQueue(); window.desktop.debugPush('queue', `${lost.length} message(s) handed to the turn were never read (the turn ${v.current.stopped ? 'was stopped' : 'ended'} first): sent again: ${lost.map(qLabel).join(' | ')}`); } } turnSteers.current = [];
      // A name given when the agent was ordered ("... named X") is written once its first turn is over: by then the provider has the session on disk.
      if (sid.current && (pendingName.current || bornFromOrder.current)) { const name = pendingName.current || `${PROVIDER_LABEL[provider]} agent`; pendingName.current = ''; bornFromOrder.current = false; void api.rename(project.id, sid.current, name).then(() => onNamedRef.current?.()).catch(() => {}); } /* an agent born from an order never keeps its first message as its title */
      const reply = turnText.current; turnText.current = ''; if (pendingMove.current) { const to = pendingMove.current; pendingMove.current = null; handover.current = { to, note: reply.trim() }; void api.jauvexHandover(reply.trim(), provider, to).catch(() => {}); setTimeout(() => doSwitch(to), 50); } /* the note is also a file the next agent can read: data/jauvex-handover.md */ const replyTo = pendingReplyTo.current; pendingReplyTo.current = undefined; const back = takenBack.current ? { queued: queue.current.flatMap((q) => (q.replyTo?.kind === 'run' ? [q.replyTo.key] : [])) } : undefined; takenBack.current = false; v.current.running = false; /* over before the reply is routed: what it triggers starts its own turn instead of steering a turn that is gone */
      // A Claude turn that ends at once with no answer was swallowed: when an agent left a background job running (a shell command in the
      // background, a monitor), the next turn first gets the job's "stopped" notice and the CLI answers only that, in under a second. The
      // message was never read. It goes again, once, with its reply address (an agent's message still gets its answer back).
      const ls = lastSent.current; const blank = noResponse(reply); const swallowed = ev.ok && provider === 'claude' && (!reply.trim() || blank) && ((ev.durationMs ?? 1e9) < 2500 || blank) && !!ls && !ls.resent && Date.now() - ls.at < 60_000 && !v.current.stopped;
      if (swallowed && ls) { ls.resent = true; pendingReplyTo.current = replyTo; window.desktop.debugPush('note', blank ? `a turn ended with only "No response requested." (${ev.durationMs} ms): no answer, so the message goes again` : `a turn ended in ${ev.durationMs} ms with no answer (the provider answered a stopped background job, not the message): sending the message again`); setRunning(false); setTimeout(() => void sendRef.current(ls.text, false, undefined, true, ls.images, true, !!ls.dictated), 150); return; }
      // A message that did not fit the context: compacted at once, then sent again (once). Past the auto-compact setting: compacted before the next message.
      const recover = !ev.ok && !!ev.tooLong && !v.current.stopped && !!ls && !ls.resent && !!sid.current; if (recover && ls) ls.replyTo = replyTo; /* it goes again after the compaction, its answer still to whoever asked (a step's to its run: T-253) */ const due = ev.ok && !v.current.stopped && shouldCompact(ctxRef.current, autoPctRef.current);
      if (ev.ok && reply.trim()) { embedRef.current?.onReply(reply); onReplyRef.current?.(reply, replyTo, back); } if (v.current.speakTurn) { v.current.speakTurn = false; if (ev.ok && !v.current.stopped) sayWhatHappened(); else settle(); } setRunning(false); markCompacting(false); setLiveText(''); setAsks([]); setNote(v.current.stopped ? t('app.chat.interrupted') : ev.ok ? (ev.durationMs ? `${(ev.durationMs / 1000).toFixed(1)} s` : '') : t('app.chat.stoppedWith', { error: ev.error ?? t('app.chat.error') })); if (!ev.ok && !v.current.stopped && !recover) { const why = ev.error ?? t('app.chat.turnFailed'); setMessages((m) => [...m, { uuid: `local-err-${Date.now()}`, role: 'system', blocks: [{ type: 'text', text: why }], meta: false, error: true }]); toBottom(); if (v.current.engine && v.current.cfg.ack && !v.current.speakerOff) enqueue(say(t('app.voice.couldNotAnswer', { provider: PROVIDER_LABEL[provider], why: why.replace(/\s+/g, ' ').slice(0, 140) })), v.current.gen); } /* a failure is a red card in the thread and one spoken line, never a summary */ v.current.stopped = false; onTurnEnd();
      if (recover) startCompactRef.current('too-long'); else if (due && startCompactRef.current('auto')) { /* the queue goes out when the compaction is over */ } else if (flushQueue('turn ended')) { /* the next queued message is on its way */ }
      else if (byeAfter.current) { const bye = byeAfter.current; byeAfter.current = ''; const gen = v.current.gen; enqueue(say(bye), gen); v.current.chain = v.current.chain.then(() => { if (v.current.engine && gen === v.current.gen) void commands.current.toggleVoice(); }); } }
  }), [onSession, onTurnEnd]);

  // Speak: rendering starts immediately (pieces render in parallel), playback stays in order.
  // What the voice says also appears in the thread as its own kind of bubble, typed out along with the speech.
  // The user is never interrupted. A response (to what they just said) starts only once the sound has ended; anything spontaneous
  // (the summary of an answer that lands on its own) also waits while a thought is being held and for a moment of quiet after they
  // spoke. There is no cap: a line waits as long as they talk, and is dropped or deferred (see quiet) if they say something new.
  const userTalking = (kind: 'response' | 'spontaneous') => v.current.hearing || (kind === 'spontaneous' && (!!thought.current.text || Date.now() - v.current.lastHeard < 1500));
  const enqueue = (line: Promise<Spoken | null>, gen: number, unless?: () => boolean, kind: 'response' | 'spontaneous' = 'response', onSaid?: () => void, label = '') => {
    v.current.chain = v.current.chain.then(async () => { const l = await line.catch(() => null);
      let waited = 0; while (userTalking(kind) && gen === v.current.gen) { await new Promise((r) => setTimeout(r, 150)); waited += 150; }
      if (waited >= 600) window.desktop.debugPush('speech', `held ${(waited / 1000).toFixed(1)} s while the user was talking: "${(l?.text ?? '').slice(0, 60)}"`);
      const e = v.current.engine;
      // Every line that was meant to be spoken leaves a trace: said, or why not. A silent voice must be explainable.
      const why = !l ? 'no words came back in time' : !l.audio ? 'the speech could not be rendered' : !e ? 'voice mode is off' : gen !== v.current.gen ? 'the user started talking (or a sound was taken for that) after it was prepared' : v.current.speakerOff ? 'the speaker is muted' : unless?.() ? 'the main answer got there first' : '';
      v.current.wording = false;
      if (why || !l?.audio || !e) { window.desktop.debugPush('speech', `NOT said (${why}): "${l?.text ?? ''}"`); settle(); return; }
      setPhase('speaking');
      const id = ++v.current.playId; const t = await e.play(l.audio, () => { if (v.current.playing?.id === id) v.current.playing = null; settle(); }); if (!t) { window.desktop.debugPush('speech', `NOT said (playback refused): "${l.text}"`); return; }
      v.current.playing = { id, label, text: l.text, at: Date.now() + t.inMs, ms: t.ms }; window.desktop.debugPush('speech', `said: "${l.text}"`); onSaid?.();
      setTimeout(() => { if (gen !== v.current.gen) return; setMessages((m) => [...m, { uuid: `voice-${crypto.randomUUID()}`, role: 'assistant', blocks: [{ type: 'text', text: l.text }], meta: false, voice: { ms: t.ms } }]); toBottom(); }, Math.max(0, t.inMs)); });
  };
  const say = (text: Promise<string> | string): Promise<Spoken | null> => Promise.resolve(text).then(async (t) => (t ? { text: t, audio: await window.desktop.speak(t, v.current.cfg.voice, v.current.cfg.rate) } : null));
  // When the answer lands while the understanding (stage two) is still being said: if most of it is out, it finishes; otherwise it
  // is cut at the next sentence end (estimated from the text), faded over a quarter second, and a short bridge ("Oh, it is done
  // already.") leads into the summary. The bridges are rendered ahead so the cut is not followed by a silent wait.
  const BRIDGES = [t('app.voice.bridge1'), t('app.voice.bridge2'), t('app.voice.bridge3')];
  const warmBridges = () => { for (const b of BRIDGES) if (!v.current.bridges.has(b)) { v.current.bridges.set(b, null); void window.desktop.speak(b, v.current.cfg.voice, v.current.cfg.rate).then((a) => v.current.bridges.set(b, a)).catch(() => v.current.bridges.delete(b)); } };
  const lastBridge = useRef('');
  const steerStageTwo = async (): Promise<Spoken | null> => {
    const pl = v.current.playing; const e = v.current.engine; if (!pl || !e || pl.label !== 'understanding') return null;
    const elapsed = Date.now() - pl.at; const progress = elapsed / pl.ms; if (progress >= 0.6) { window.desktop.debugPush('speech', `the answer landed with the understanding ${Math.round(progress * 100)}% said: it finishes`); return null; }
    const len = pl.text.length; let cutAt = -1; for (const m of pl.text.matchAll(/[.!?](?=\s|$)/g)) { const t = ((m.index! + 1) / len) * pl.ms; if (t > elapsed + 150) { cutAt = t; break; } }
    const wait = cutAt > 0 && cutAt - elapsed <= 1200 ? cutAt - elapsed : 0; if (wait) await new Promise((r) => setTimeout(r, wait));
    if (v.current.playing?.id !== pl.id) return null; // it ended on its own meanwhile
    e.silence(250); v.current.playing = null; setMessages((m) => m.map((x) => (x.voice && !x.voice.cut ? { ...x, voice: { ...x.voice, cut: true } } : x)));
    window.desktop.debugPush('speech', `the answer landed with the understanding ${Math.round(progress * 100)}% said: cut ${wait ? 'at the end of the sentence' : 'now'}, faded, a bridge leads into the summary`);
    const pool = BRIDGES.filter((b) => b !== lastBridge.current); const b = pool[Math.floor(Math.random() * pool.length)]!; lastBridge.current = b; const audio = v.current.bridges.get(b) ?? await window.desktop.speak(b, v.current.cfg.voice, v.current.cfg.rate).catch(() => null);
    return audio ? { text: b, audio } : null;
  };
  // The big model's answer is on screen in full and is never read aloud. The small model says what happened;
  // a short plain answer ("Four.") is simply spoken as it is.
  const sayWhatHappened = () => { void (async () => {
    const c = v.current.cfg; const gen = v.current.gen; const answer = withoutOutcome(v.current.answer).trim(); /* the runner's OUTCOME line is never said */ v.current.mainStarted = true; // the acknowledgment is pointless from here on
    if (!answer || v.current.speakerOff) { settle(); return; }
    const bridge = await steerStageTwo(); if (gen !== v.current.gen) return; if (bridge) enqueue(Promise.resolve(bridge), gen, undefined, 'response', undefined, 'bridge');
    v.current.wording = true; setPhase('wording'); // the answer is on screen; the voice is now wording and rendering what it will say
    const plain = clean(answer); const short = answer.length <= 160 && !/```|^\s*[-*#|>]|\d+\.\s/m.test(answer);
    window.desktop.debugPush('summary', short ? `short answer (${answer.length} chars): spoken word for word, no model: "${plain}"` : `long answer (${answer.length} chars): the voice model sums it up`);
    const words = short ? Promise.resolve(plain) : window.desktop.summarize(v.current.asked, answer, speaker.current.provider, speaker.current.model, main.current).then((t) => t || opening(plain)); // no summary in time: the answer's own opening lines, which carry the conclusion, rather than a line that says nothing
    v.current.pendingSummary = { words }; enqueue(say(words), gen, undefined, 'spontaneous', () => { v.current.pendingSummary = null; }, 'summary');
    v.current.chain = v.current.chain.then(settle);
  })(); };
  // A summary that was waiting when the user spoke: it is not lost, it follows the answer to what they said, as an aside.
  const sayDeferred = (gen: number) => { const ps = v.current.pendingSummary; if (!ps || v.current.speakerOff) return; v.current.pendingSummary = null; window.desktop.debugPush('speech', 'the summary that was held while the user talked comes after the answer to what they said, as "by the way"'); enqueue(say(ps.words.then((w) => (w ? t('app.voice.byTheWay', { rest: `${w.charAt(0).toLowerCase()}${w.slice(1)}` }) : ''))), gen, undefined, 'response', undefined); };
  // After a piece of speech ends: still working -> Thinking, otherwise back to Listening. Never overrides the user talking.
  const settle = () => { const e = v.current.engine; if (!e || e.speaking || v.current.hearing) return; setPhase(v.current.wording ? 'wording' : v.current.running || v.current.speakTurn ? 'thinking' : 'listening'); };
  // Stop talking now: fade out, drop everything queued, kill renders, and forget the rest of the interrupted answer.
  const hush = () => { setMessages((m) => (m.some((x) => x.voice && !x.voice.cut) ? m.map((x) => (x.voice ? { ...x, voice: { ...x.voice, cut: true } } : x)) : m)); v.current.gen++; v.current.chain = Promise.resolve(); v.current.speakTurn = false; v.current.wording = false; v.current.answer = ''; v.current.pendingSummary = null; v.current.engine?.silence(); void window.desktop.cancelSpeech(); };

  // Barge-in. Two channels: the user talking silences the voice, and only the voice. The main thread keeps working, and
  // its answer is still summed up when it lands. (Stop is the button that interrupts the main thread.)
  const quiet = () => { setMessages((m) => (m.some((x) => x.voice && !x.voice.cut) ? m.map((x) => (x.voice ? { ...x, voice: { ...x.voice, cut: true } } : x)) : m)); v.current.gen++; v.current.chain = Promise.resolve(); v.current.engine?.silence(); void window.desktop.cancelSpeech(); };
  // The moment a sound starts, only the audio playing is faded (the user must never be talked over). What is queued, and what is
  // being rendered, is only dropped once the sound proves to be speech (in `end`): a click, a cough or a ghost must not silence the voice.
  const hushPlaying = () => { v.current.engine?.silence(); };
  // What was said as a stop shows in the thread, marked; when it says more than the stop ("list them first, stop"), those words go to the
  // agent once the turn has stopped (they are in its transcript then); a bare stop is kept with the session's notes instead.
  const showStop = (text: string) => { const said: ChatMessage = { uuid: `local-stop-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text }], meta: false, stopped: true }; setMessages((m) => [...m, said]); toBottom();
    if (!stopSaysMore(text)) { void keepNotes([said]); return; }
    queue.current.unshift({ text, images: [], spoken: true, shown: true }); setQueued([...queue.current]); persistQueue(); window.desktop.debugPush('queue', `the stop said more than stop: once the turn has stopped, its words go to the agent: ${text}`); };
  const turnSteers = useRef<QueueItem[]>([]); // what was handed to the running turn, in order: its end says how many of the last ones were never read
  const stopNow = () => { if (!v.current.running || v.current.stopped) return; window.desktop.debugPush('stop', 'stop command heard: main thread interrupted at once (rule, no model asked)'); v.current.stopped = true; void window.desktop.chatStop(chatId.current); };
  // Steering: the running turn gets this now, at its next step, and keeps working. If the turn cannot take it (it just ended, or it has not started), it waits in the queue like everything else.
  const steer = async (text: string, images?: Attachment[], dictated = false) => {
    const said = dictated ? `${DICTATED_TAG}${text}` : text; /* the model is told, every time, which words were dictated (T-76) */
    const ok = v.current.running && !compactTurn.current && !compactingNow.current && await window.desktop.chatSteer(chatId.current, embed ? `${embed.context()}${said}` : said, images).catch(() => false); /* a compaction takes nothing in: it waits in the queue */ if (ok) record('user', text, { steered: true }, images); /* in the Jauvex agent's own copy too: this record sat inside the comment before it, and a message handed to a running turn was missing from that chat after a reload */
    if (!ok) { enqueueForMain(text, undefined, dictated); if (v.current.running && !(await window.desktop.chatRunning(chatId.current).catch(() => true))) staleTurnEnded(); return false; }
    setDraft(null);
    turnSteers.current.push({ text, images: images ?? [], ...(dictated ? { spoken: true } : {}), shown: true });
    window.desktop.debugPush('queue', `steered: handed to the running turn without interrupting it: ${text}${images?.length ? ` (+${images.length} image${images.length > 1 ? 's' : ''})` : ''}`);
    setMessages((m) => [...m, { uuid: `local-${Date.now()}`, role: 'user', blocks: [...(text ? [{ type: 'text', text } as Block] : []), ...(images ?? []).map((i): Block => ({ type: 'image', src: `data:${i.mediaType};base64,${i.data}`, name: i.name }))], meta: false, steered: true }]); toBottom(); return true;
  };
  // The window believed a turn was running but the main process has none (its end was never heard): end it here, so what was
  // queued goes out instead of waiting for ever.
  const staleTurnEnded = () => { window.desktop.debugPush('note', 'the turn had ended without the window hearing it: ending it now and sending what was queued'); v.current.running = false; v.current.speakTurn = false; compactTurn.current = null; setRunning(false); markCompacting(false); setLiveText(''); setAsks([]); setNote('');
    if (!flushQueue('the turn had ended')) settle(); };
  // ---- compaction (T-74): a turn of its own, Claude Code's /compact or Codex's thread/compact/start, with the last turn's settings
  const compactNote = useRef(''); // the note a compaction shows while it runs: replaced when it found nothing to compact
  const startCompact = (why: 'manual' | 'auto' | 'idle' | 'too-long', text = '/compact'): boolean => {
    if (v.current.running || !sid.current) return false;
    compactTurn.current = why; v.current.running = true; v.current.stopped = false; setRunning(true); markCompacting(true); setLiveText('');
    compactNote.current = why === 'manual' ? t('app.compact.manual') : why === 'idle' ? t('chat.compactingIdle', { pct: idleCompactPct(autoPctRef.current) }) : why === 'auto' ? t('app.compact.auto', { pct: autoPctRef.current }) : t('app.compact.full'); setNote(compactNote.current);
    const c = ctxRef.current; window.desktop.debugPush('note', `compacting ${why === 'manual' ? 'as asked' : why === 'idle' ? `while idle (past ${idleCompactPct(autoPctRef.current)} %)` : why === 'auto' ? `(auto-compact at ${autoPctRef.current} %)` : '(a message did not fit the context)'}${c ? `: ${tokens(c.used)} of ${c.window ? tokens(c.window) : 'an unknown window'} tokens` : ''}`);
    void window.desktop.chatStart({ chatId: chatId.current, projectId: project.id, sessionId: sid.current, provider, permissions, ...(embed ? { hidden: true } : {}), ...(project.builtin === 'jauvex' ? { steward: true } : {}), text, compact: true, ...(model ? { model } : {}), ...(effort && efforts.includes(effort) ? { effort } : {}), ...(lastVoiced.current ? { voice: true, vocabulary: stt(v.current.cfg).vocabulary } : {}) });
    return true;
  };
  const compactEvent = (ev: Extract<ChatEvent, { type: 'compact' }>) => {
    const auto = ev.trigger === 'auto' || (!!compactTurn.current && compactTurn.current !== 'manual'); // the provider's own, or the app's (the setting, a message that did not fit)
    if (ev.phase === 'start') { markCompacting(true); if (!compactTurn.current) { compactNote.current = t('app.compact.nearlyFull'); setNote(compactNote.current); } window.desktop.debugPush('note', `${PROVIDER_LABEL[provider]} started compacting ${auto ? 'on its own' : 'as asked'}${ev.before ? ` at ${tokens(ev.before)} tokens` : ''}`); return; }
    markCompacting(false); setLastCompact({ at: Date.now(), ok: ev.ok !== false, ...(ev.before ? { before: ev.before } : {}), ...(ev.after !== undefined ? { after: ev.after } : {}) });
    const what = ev.ok === false ? `The conversation could not be compacted${ev.error ? `: ${ev.error}` : ''}` : `Conversation compacted${auto ? ' automatically' : ''}${ev.before ? `: ${tokens(ev.before)}${ev.after !== undefined ? ` → ${tokens(ev.after)}` : ''} tokens` : ''}`;
    const shown = ev.ok === false ? (ev.error ? t('app.compact.failedWith', { error: ev.error }) : t('app.compact.failed')) : ev.before ? t(auto ? 'app.compact.doneAutoTokens' : 'app.compact.doneTokens', { tokens: `${tokens(ev.before)}${ev.after !== undefined ? ` → ${tokens(ev.after)}` : ''}` }) : t(auto ? 'app.compact.doneAuto' : 'app.compact.done');
    window.desktop.debugPush('note', what); setNote(shown);
    const mark: ChatMessage = { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) ${what}.` }], meta: false }; // where it happened, kept with the session's notes
    setMessages((m) => [...m, mark]); toBottom(); void keepNotes([mark]);
  };
  const endCompactTurn = (ev: Extract<ChatEvent, { type: 'done' }>) => {
    const why = compactTurn.current; compactTurn.current = null; ownWrite.current = Date.now(); turnText.current = ''; setTurns((n) => n + 1);
    v.current.running = false; setRunning(false); markCompacting(false); setLiveText(''); setAsks([]);
    const stopped = v.current.stopped; v.current.stopped = false;
    if (stopped) setNote(t('app.compact.interrupted'));
    else if (!ev.ok) { const err = ev.error ?? t('app.compact.errDefault'); setNote(t('app.compact.couldNot', { error: err })); setMessages((m) => [...m, { uuid: `local-err-${Date.now()}`, role: 'system', blocks: [{ type: 'text', text: t('app.compact.couldNotConversation', { error: err }) }], meta: false, error: true }]); toBottom(); }
    else setNote((n) => (n && n === compactNote.current ? t('app.compact.nothing') : n)); // the provider found nothing to compact
    onTurnEnd();
    const ls = lastSent.current;
    if (why === 'too-long' && ev.ok && !stopped && ls) { pendingReplyTo.current = ls.replyTo; window.desktop.debugPush('note', 'compacted after a message that did not fit: sending it again'); setTimeout(() => void sendRef.current(ls.text, false, undefined, true, ls.images, true, !!ls.dictated), 150); return; }
    if (!flushQueue('compaction ended')) settle();
  };
  // Compacted while nobody waits on it (as Jauvex Pro: a compaction at 90 %, in the middle of a conversation, took the messages
  // sent meanwhile out of sight): once a chat has been idle IDLE_COMPACT_MS with its context past ten points under the setting, it compacts then.
  const idleFrom = useRef(Date.now()); useEffect(() => { if (!running) idleFrom.current = Date.now(); }, [running]);
  useEffect(() => { const id = setInterval(() => { const pct = autoPctRef.current;
    if (v.current.running || queue.current.length || !sid.current || Date.now() - idleFrom.current < IDLE_COMPACT_MS) return;
    if (!pct || !shouldCompact(ctxRef.current, idleCompactPct(pct))) return; startCompactRef.current('idle'); }, 30_000);
    return () => clearInterval(id); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const startCompactRef = useRef(startCompact); startCompactRef.current = startCompact; const compactEventRef = useRef(compactEvent); compactEventRef.current = compactEvent; const endCompactRef = useRef(endCompactTurn); endCompactRef.current = endCompactTurn;
  // Queued messages leave one at a time, each as its own turn, in the order they were typed: nothing is ever merged into another message.
  const qLabel = (q: QueueItem) => `${q.text}${q.images.length ? ` (+${q.images.length} image${q.images.length > 1 ? 's' : ''})` : ''}`;
  const flushQueue = (why: string): boolean => { const next = queue.current.shift(); setQueued([...queue.current]); persistQueue(); if (!next) return false; if (next.replyTo) pendingReplyTo.current = next.replyTo; /* its answer goes where it was asked for (T-228) */
    window.desktop.debugPush('queue', `${why}: sending the next queued message${queue.current.length ? ` (${queue.current.length} more wait for the next turn)` : ''}: ${qLabel(next)}`); void sendRef.current(next.text, false, undefined, true, next.images.length ? next.images : undefined, !!next.shown, !!next.spoken); return true; };
  const enqueueForMain = (text: string, images?: Attachment[], spoken = false, replyTo?: Sel) => { setDraft(null); const item: QueueItem = { text, images: images ?? [], ...(spoken ? { spoken: true } : {}), ...(replyTo ? { replyTo } : {}) }; if (!item.text && !item.images.length) return; window.desktop.debugPush('queue', `queued for the main thread: ${qLabel(item)}`); queue.current.push(item); setQueued([...queue.current]); persistQueue(); toBottom(); if (!v.current.running) flushQueue('queued while no turn was running'); };

  // One listener per chat, and off means off (from Pro: the user's words arrived twice in one message, and voice once would not turn off): the
  // switch reads a ref, not the render's voiceOn (two quick starts both saw it off and each made a listener, the first never stopped), and a
  // start that the user turned off while it was still starting stops its listener instead of keeping it.
  const voiceWanted = useRef(false); const voiceGen = useRef(0);
  const toggleVoice = async () => {
    if (voiceWanted.current || voiceOn) { voiceWanted.current = false; voiceGen.current++; if (thought.current.text) { window.desktop.debugPush('thought', 'voice switched off with words held: sending them now'); await flushHeldRef.current(); } hush(); v.current.engine?.stop(); v.current.engine = null; setVoiceOn(false); setPhase('off'); setDraft(null); setMicMuted(false); void window.desktop.voiceOn(false, ears.current); return; }
    voiceWanted.current = true; const gen = ++voiceGen.current;
    setVoiceOn(true); setPhase('listening'); setDraft(null);
    try {
      await window.desktop.decisions(cfg.decisions === 'jev');
      setVstatus(await window.desktop.voiceOn(true, ears.current, speaker.current.provider, cfg.ack ? speaker.current.model : undefined, stt(cfg)));
      const flushHeld = async () => { clearTimeout(thought.current.timer); const said = thought.current.text; thought.current = { ...thought.current, text: '', parts: 0, done: false }; if (said) await handleUtterance(said, null); }; flushHeldRef.current = flushHeld;
      const engine = new VoiceEngine({
        level: (rms) => { micLevel.current = rms; },
        wake: (wav) => { window.desktop.debugPush('note', `ears: muted, a short phrase heard (${Math.round((wav.byteLength - 44) / 32)} ms): checked for the wake phrase`); if (wakeBusy.current) return; wakeBusy.current = true; const c = v.current.cfg; void window.desktop.wakeCheck(wav, c.wakePhrase ?? '', c.language).then((r) => { if (r.woke && v.current.engine?.muted) { window.desktop.debugPush('note', `wake phrase heard ("${r.heard}"): the microphone is on again`); toggleMicRef.current(); } }).catch(() => {}).finally(() => { wakeBusy.current = false; }); },
        speechStart: () => { // they are talking: the voice stops and listens. The main thread is not touched.
          if (muteTimer.current) { muteCut.current = true; window.desktop.debugPush('note', 'auto-mute: a sound started: the countdown stops (it starts again if the sound was no words)'); }
          cancelAutoMute(); /* talking again: no auto-mute until their next message is sent, or until the sound turns out to be no words */
          clearTimeout(thought.current.timer); if (thought.current.text) thought.current.timer = setTimeout(() => void flushHeld(), HOLD_STUCK_MS); /* the new sound must end (end/dropped) and re-arm this; if it never does, the held words still go */ hushPlaying(); v.current.hearing = true; v.current.starts++; emptyInterims.current = 0; setPhase('hearing');
          clearTimeout(draftTimer.current); draftTimer.current = setTimeout(() => setDraftState((d) => { if (d === null) toBottom(); return d ?? thought.current.text; }), 300); // a click or a cough is over before this: no bubble for those
        },
        // A sound that turned out to be nothing (a blip, a ghost). Words that were being held for "what comes next" must not
        // wait for it forever: nothing came, so they go now if the thought was already judged finished, or after the usual hold.
        // Still talking: show the words so far. One request at a time, never logged, and never used for anything but the bubble.
        interim: (wav) => { if (interimBusy.current || sttBusy.current > 0) return; interimBusy.current = true; /* never competes with the transcript that counts */ void window.desktop.transcribe(wav, v.current.cfg.language, true).then((t) => { if (t.text && v.current.hearing) { emptyInterims.current = 0; setDraft([thought.current.text, t.text].filter(Boolean).join(' ')); }
          else if (!t.text && v.current.hearing && ++emptyInterims.current >= 3) { emptyInterims.current = 0; window.desktop.debugPush('heard', 'a sound with no words in it for seconds (a fan, a video, typing): not speech, the segment is dropped so the voice is not held for it'); engine.abandon(); } }).catch(() => {}).finally(() => { interimBusy.current = false; }); }, /* a segment the ears keep open with no words in it would hold every spoken line for as long as the noise lasts (it once held a summary for 100 s) */
        dropped: () => { v.current.hearing = false; if (!thought.current.text) setDraft(null); else clearTimeout(draftTimer.current); if (thought.current.text) { window.desktop.debugPush('thought', `the sound after the held words was nothing: ${thought.current.done ? 'sending them now' : 'holding a little longer'}`); clearTimeout(thought.current.timer); thought.current.timer = setTimeout(flushHeld, thought.current.done ? 0 : HOLD_MS); } settle(); resumeAutoMute(); },
        trace: (what) => window.desktop.debugPush('note', `ears: ${what}`),
        maybeEnd: (wav, id) => { // they went quiet: use the pause. Transcribe, word the acknowledgment and render it before the turn even ends.
          const stretch = v.current.starts; /* the fullest text any pass of this stretch heard, against a final pass that loses words */
          if (sttBusy.current > 0) { v.current.spec = null; return; } /* the previous pass is still running: no speculative pass on top of it (they piled up, and the real end waited behind stale ones); the end transcribes */
          const c = v.current.cfg; sttBusy.current++; const p = window.desktop.transcribe(wav, c.language); void p.catch(() => {}).finally(() => { sttBusy.current--; });
          void p.then((t) => { if (t.text && wordsOf(t.text) > wordsOf(bestPass.current.get(stretch) ?? '')) bestPass.current.set(stretch, t.text); if (t.text && v.current.spec?.id === id) setDraft([thought.current.text, t.text].filter(Boolean).join(' ')); }).catch(() => {});
          const busy = v.current.running; // said while the main thread works: the voice confirms it is queued, not that it is being done
          if (busy) void p.then((t) => { if (isStopCommand(t.text)) stopNow(); }).catch(() => { /* the final transcript decides */ }); // 240 ms into the pause, before the turn is even over
          // busy: the voice also decides what this means for the running work (wait its turn, stop it, replace it)
          const triage = busy ? p.then((t) => (t.text ? window.desktop.triage(t.text, speaker.current.provider, speaker.current.model, main.current, v.current.asked) : null)).catch(() => null) : null;
          const words = triage ? triage.then((r) => r?.say ?? '') : p.then((t) => (t.text ? window.desktop.ack(t.text) : ''));
          const ackAudio = c.ack && !v.current.speakerOff ? say(words).catch(() => null) : Promise.resolve(null);
          v.current.spec = { id, p, ackAudio, busy, triage };
        },
        resumed: () => { v.current.spec = null; },
        end: (wav, id, cut) => { const stretch = v.current.starts; void (async () => {
          const startsAtEnd = stretch; const stillHearing = () => v.current.starts !== startsAtEnd; /* a new segment began while this one was transcribed: they are still talking */
          setPhase('transcribing');
          try { const held = v.current.spec; v.current.spec = null; const spec = held && held.id === id ? held : null;
            const t = spec ? await spec.p : await window.desktop.transcribe(wav, v.current.cfg.language);
            { const earlier = bestPass.current.get(stretch) ?? null; for (const k of [...bestPass.current.keys()]) if (k <= stretch) bestPass.current.delete(k);
              const pick = pickTranscript(t.text, earlier); /* the pass over the whole stretch, unless it heard nothing (the one with the most words used to win, invented ones included) */
              if (pick.by === 'earlier pass') { window.desktop.debugPush('note', `ears: the pass over the whole stretch heard nothing; kept the earlier pass of it (${wordsOf(pick.text)} word(s))`); t.text = pick.text; } }
            if (t.text) quiet(); /* real speech: whatever the voice still had to say is off the table. A sound that was nothing (a click, a cough, a ghost) leaves the queued lines and the renders alone: it used to cut them, and the second and third stages went missing */
            if (!stillHearing()) v.current.hearing = false; if (t.text) v.current.lastHeard = Date.now(); if (t.dropped && t.dropped.split(/\s+/).length >= 3) setNote(tr('app.voice.notSpeech', { words: t.dropped })); /* never erased without a trace */ if (!t.text && !thought.current.text) { setDraft(null); settle(); resumeAutoMute(); return; }
            if (!t.text) { clearTimeout(thought.current.timer); thought.current.timer = setTimeout(flushHeld, thought.current.done ? 0 : HOLD_MS); settle(); return; } // noise after a held fragment: keep waiting for the rest
            const said = [thought.current.text, t.text].filter(Boolean).join(' '); const joined = thought.current.parts > 0; setDraft(said);
            // Closed for its length at a short pause, not because they stopped: held for the next words, which join it. Not counted as a hold.
            if (cut && !isStopCommand(t.text)) { thought.current.text = said; thought.current.done = false; setDraft(`${said} …`); clearTimeout(thought.current.timer); thought.current.timer = setTimeout(() => void flushHeld(), v.current.hearing ? HOLD_STUCK_MS : HOLD_MS); window.desktop.debugPush('thought', `a long dictation, closed at a pause so its words land in time: the next words join it (${said.split(/\s+/).length} words so far)`); settle(); return; }
            // Is the thought finished? Jev judges it from the words (a quarter of a second). A stop command never waits, and nothing is held more than three times.
            if (!v.current.cfg.pushToTalk && !isStopCommand(t.text) && thought.current.parts < 3) { const d = await window.desktop.thoughtDone(said).catch(() => ({ done: true }));
              if (!d.done && !v.current.hearing) { thought.current.text = said; thought.current.parts++; thought.current.done = false; setDraft(`${said} …`); clearTimeout(thought.current.timer); thought.current.timer = setTimeout(flushHeld, HOLD_MS); settle(); return; }
              if (v.current.hearing) { thought.current.text = said; thought.current.parts++; thought.current.done = d.done; clearTimeout(thought.current.timer); thought.current.timer = setTimeout(() => void flushHeld(), HOLD_STUCK_MS); return; } } // they are already talking again: this joins what comes next (and if that sound never ends, the words go anyway)
            thought.current = { ...thought.current, text: '', parts: 0, done: false };
            await handleUtterance(said, joined ? null : spec); return; // what was prepared during the pause only fits if nothing was joined to it
          } catch (e) { if (!stillHearing()) v.current.hearing = false; setNote(tr('app.voice.error', { error: (e as Error).message })); settle(); }
        })(); },
      });
      const handleUtterance = async (text: string, spec: typeof v.current.spec) => { const t = { text };
          try {
            // The app asked about an order nobody was sure of (shared/orders.ts): these words answer it. A clear yes carries the order out;
            // anything else sends the words it asked about to the agent as they were said (followed by these, when they are more than a no).
            const asked = pendingOrder.current; pendingOrder.current = null; let answered: AppCommand | null = null;
            if (asked && Date.now() - asked.at < 120_000) { const a = answerIs(text); window.desktop.debugPush('note', `the app's question about an order: ${a ?? 'no clear answer'}  <- ${text}`);
              if (a === 'yes') answered = asked.cmd; else { t.text = a === 'no' ? asked.text : `${asked.text}\n\n${text}`; spec = null; } }
            // For the app, not for the main thread? ("create a new Codex agent in the homepage project")
            const cmd0 = answered ?? (cmdRef.current.onCommand && !asked && !isStopCommand(text) ? await window.desktop.command(text, cmdRef.current.folders, project.id, { provider: speaker.current.provider, model: speaker.current.model, main: main.current, mainModel: model || mainModel.current || undefined }).catch(() => null) : null);
            const inner = cmd0?.type === 'confirm' ? cmd0.pending : cmd0;
            const cmd = inner && inner.type === 'new-agent' && project.builtin === 'jauvex' ? null : cmd0; /* said to the Jauvex agent, a new agent is its job: it asks the folder and creates it; the app's own shortcut would open a session in the app's folder */
            if (cmd && cmd.type === 'confirm') { setDraft(null); pendingOrder.current = { cmd: cmd.pending, text: cmd.text, at: Date.now() }; // asked, not done: the next words answer
              const said = [{ uuid: `local-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text }], meta: false }, { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) ${cmd.say}` }], meta: false }] as ChatMessage[]; setMessages((m) => [...m, ...said]); toBottom(); await keepNotes(said);
              if (!v.current.speakerOff) enqueue(say(cmd.say), v.current.gen); sayDeferred(v.current.gen); v.current.chain = v.current.chain.then(settle); settle(); return; }
            if (cmd && cmd.type === 'hold') { setDraft(null); window.desktop.debugPush('note', `a pause: nothing sent, waiting  <- ${text}`); if (v.current.cfg.ack && !v.current.speakerOff) enqueue(say(cmd.say), v.current.gen); sayDeferred(v.current.gen); v.current.chain = v.current.chain.then(settle); settle(); return; } // "one second": they are pausing; the voice says it will wait and nothing moves
            if (cmd && cmd.type === 'goodbye' && cmd.after) { byeAfter.current = cmd.say; window.desktop.debugPush('note', 'goodbye with something to do first: the goodbye waits for the end of the turn'); } // falls through: the text is a normal message
            else if (cmd) { setDraft(null); const said = [{ uuid: `local-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text }], meta: false }, { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) ${cmd.say}` }], meta: false }] as ChatMessage[]; setMessages((m) => [...m, ...said]); toBottom(); await keepNotes(said); let wait = 0; if (!v.current.speakerOff) { const l = await say(cmd.say).catch(() => null); const played = l?.audio && v.current.engine ? await v.current.engine.play(l.audio, settle) : null; if (played) { setPhase('speaking'); wait = played.inMs + played.ms; } }
              setTimeout(() => { if (cmd.type === 'goodbye') { if (v.current.engine) void commands.current.toggleVoice(); } else cmdRef.current.onCommand?.(cmd, speaker.current.provider); }, wait + 150); return; }
            const busy = v.current.running; const prepared = spec && spec.busy === busy ? spec.ackAudio : undefined;
            if (!busy) { await sendRef.current(t.text, true, prepared); startAutoMute(); return; } /* always the latest send: the provider may have changed since voice started (the Jauvex agent moves) */
            if (isStopCommand(t.text)) { setDraft(null); showStop(t.text); stopNow(); if (v.current.cfg.ack && !v.current.speakerOff) enqueue(say(tr('app.voice.okayStopped')), v.current.gen); v.current.chain = v.current.chain.then(settle); settle(); return; }
            // The main thread is mid-turn. Said out loud, this reaches it now, as added information: it keeps going and keeps everything it has.
            // It only waits when they ask for that ("queue this"), and only a clear "stop" or "not that, this" interrupts the work. (Typed text queues, with a Send now button.)
            const triage = spec && spec.busy && spec.triage ? spec.triage : window.desktop.triage(t.text, speaker.current.provider, speaker.current.model, main.current, v.current.asked).catch(() => null);
            const r = await triage; const read = v.current.running ? r?.action ?? 'steer' : 'queue'; const action = confirmStop(read, t.text); /* a stop with no stop word in it is added information (a bare "Off.", say) */ if (action !== read) window.desktop.debugPush('stop', `not stopped: "${t.text}" holds no stop word, so it goes to the turn (${read} was the model's reading)`);
            if (action === 'steer') { if (await steer(t.text, undefined, true)) v.current.asked = `${v.current.asked}\n(added while I worked) ${t.text}`; } // the summary at the end covers this too
            else if (action === 'replace') { setDraft(null); queue.current.unshift({ text: t.text, images: [], spoken: true }); setQueued([...queue.current]); persistQueue(); window.desktop.debugPush('queue', `first in the queue, it replaces the work: ${t.text}`); } else if (action !== 'stop') enqueueForMain(t.text, undefined, true);                  // stop alone carries nothing to hand over
            if (action === 'stop') { setDraft(null); showStop(t.text); }
            if (action === 'stop' || action === 'replace') { window.desktop.debugPush('stop', `main thread interrupted (${action})`); v.current.stopped = true; void window.desktop.chatStop(chatId.current); } // the queue is sent as soon as the turn has ended
            if (v.current.cfg.ack && !v.current.speakerOff && r?.say) enqueue(prepared ?? say(r.say), v.current.gen); sayDeferred(v.current.gen);
            if (!v.current.running) flushQueue('the turn ended while this was being weighed');
            if (action !== 'stop') startAutoMute();
            v.current.chain = v.current.chain.then(settle); settle();
          } catch (e) { setNote(tr('app.voice.error', { error: (e as Error).message })); settle(); }
      };
      const ptt = !!cfg.pushToTalk; if (ptt) setMicMuted(true); engine.pauseMs = cfg.pauseMs; engine.muted = ptt || micMuted; /* push to talk: closed until its button is held */ engine.wake = !ptt && cfg.wakeOn !== false && !!(cfg.wakePhrase ?? '').trim(); engine.output = cfg.output ?? ''; await engine.start();
      if (gen !== voiceGen.current) { engine.stop(); window.desktop.debugPush('note', 'voice: turned off while it was starting: its listener stopped'); return; } // off (or started again) meanwhile
      if (v.current.engine && v.current.engine !== engine) { v.current.engine.stop(); window.desktop.debugPush('note', 'voice: a second listener in this chat stopped: one listener per chat'); }
      v.current.engine = engine;
      const poll = setInterval(() => { void window.desktop.voiceStatus().then((st) => { setVstatus(st); if (st.whisper !== 'starting' || !v.current.engine) clearInterval(poll); }); }, 700);
    } catch (e) { if (gen === voiceGen.current) voiceWanted.current = false; setVoiceOn(false); setPhase('off'); setNote(t('app.voice.couldNotStart', { error: (e as Error).message })); void window.desktop.voiceOn(false, ears.current); }
  };
  useEffect(() => () => { v.current.engine?.stop(); v.current.engine = null; void window.desktop.voiceOn(false, ears.current); window.desktop.voiceState({ on: false, phase: 'off', level: 0, micMuted: false, speakerOff: false, muteIn: null }); }, []);
  // Auto-mute (a setting): after each spoken message, a countdown on the microphone, then muted; talking again cancels it. With the
  // wake phrase, the user mutes by staying quiet and comes back by saying it.
  const [muteIn, setMuteIn] = useState<number | null>(null); const muteTimer = useRef<ReturnType<typeof setInterval> | null>(null); const wakeBusy = useRef(false);
  const muteCut = useRef(false); // a sound stopped the countdown: if it turns out to be no words, the countdown starts again (T-127: a breath once stopped it for good)
  const cancelAutoMute = () => { if (muteTimer.current) clearInterval(muteTimer.current); muteTimer.current = null; setMuteIn(null); };
  // Never while the user is talking: held words went out as the next ones began, the countdown started when that send ended, with them already
  // talking, and muted them mid-sentence. Their next message starts it; a sound that turns out to be no words starts it again (muteCut).
  const startAutoMute = () => { muteCut.current = false; const c = v.current.cfg; if (!c.autoMute || !v.current.engine || v.current.engine.muted) return; cancelAutoMute();
    if (v.current.hearing) { muteCut.current = true; window.desktop.debugPush('note', 'auto-mute: not started, the user is talking: their next message starts it'); return; }
    let left = Math.max(1, Math.round(c.autoMuteSec || 5)); setMuteIn(left);
    muteTimer.current = setInterval(() => { left -= 1; if (left > 0) { setMuteIn(left); return; } cancelAutoMute(); if (v.current.hearing) { muteCut.current = true; window.desktop.debugPush('note', 'auto-mute: not muted, the user is talking'); return; } if (v.current.engine && !v.current.engine.muted) { window.desktop.debugPush('note', `auto-mute: muted ${c.autoMuteSec || 5} s after the last message${(c.wakePhrase ?? '').trim() ? `; "${c.wakePhrase}" unmutes` : ''}`); toggleMicRef.current(); } }, 1000); };
  const resumeAutoMute = () => { if (!muteCut.current || v.current.hearing) return; muteCut.current = false; window.desktop.debugPush('note', 'auto-mute: that sound had no words in it: the countdown starts again'); startAutoMute(); };
  // Push to talk (a voice setting; asked for 2026-09-26): the microphone hears only while its button, or the Option key, is held. A pause
  // while holding does not end anything; letting go ends what was said at once, a finished thought.
  const pttHeld = useRef(false);
  const pttPress = () => { const e = v.current.engine; if (!e || !v.current.cfg.pushToTalk || pttHeld.current) return; pttHeld.current = true; hushPlaying(); e.pauseMs = 60_000; e.muted = false; setMicMuted(false); };
  const pttRelease = () => { const e = v.current.engine; if (!e || !pttHeld.current) return; pttHeld.current = false; e.muted = true; e.pauseMs = v.current.cfg.pauseMs; setMicMuted(true); };
  useEffect(() => { if (!voiceOn || !cfg.pushToTalk) return; const down = (e: KeyboardEvent) => { if (e.key === 'Alt' && !e.repeat) pttPress(); }; const up = (e: KeyboardEvent) => { if (e.key === 'Alt') pttRelease(); };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', pttRelease); return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', pttRelease); }; }, [voiceOn, cfg.pushToTalk]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleMic = () => setMicMuted((m) => { const next = !m; cancelAutoMute(); muteCut.current = false; if (v.current.engine) v.current.engine.muted = next; if (next && thought.current.text) { window.desktop.debugPush('thought', 'mic muted with words held: sending them now'); void flushHeldRef.current(); } return next; });
  const toggleSpeaker = () => setSpeakerOff((o) => { const next = !o; v.current.speakerOff = next; if (next) { v.current.engine?.silence(); void window.desktop.cancelSpeech(); v.current.chain = Promise.resolve(); } return next; });
  // The orb's level, and the mirror the floating controller draws from (10 times a second while voice is on).
  // the auto-mute countdown with it, so the floating bar's microphone counts down with the app's
  const mirror = useRef({ phase, micMuted, speakerOff, muteIn }); mirror.current = { phase, micMuted, speakerOff, muteIn };
  useEffect(() => {
    if (!voiceOn) { window.desktop.voiceState({ on: false, phase: 'off', level: 0, micMuted: false, speakerOff: false, muteIn: null }); return; }
    let n = 0; const t = setInterval(() => { const e = v.current.engine; const out = e?.outputLevel() ?? 0; level.current = out > 0.004 ? out * 1.6 : micLevel.current;
      if (++n % 3 === 0) window.desktop.voiceState({ on: true, level: level.current, ...mirror.current }); }, 33);
    return () => clearInterval(t);
  }, [voiceOn]);
  // Left for another session: the turn keeps running here in the background, only the microphone goes (one voice at a time).
  const activeRef = useRef(active); activeRef.current = active;
  useEffect(() => { onBusy(running); }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (active) { pinned.current = true; toBottom(); } }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // One microphone in the whole app. It stays with this session while the user looks at or types into others; it only goes when
  // voice is started somewhere else (the app then names that chat as the listening one) or turned off here.
  const onListeningRef = useRef(onListening); onListeningRef.current = onListening;
  useEffect(() => { onListeningRef.current?.(voiceOn); }, [voiceOn]);
  const onVoiceUiRef = useRef(onVoiceUi); onVoiceUiRef.current = onVoiceUi;
  const hadVoice = useRef(false); // a chat that never had voice on says nothing: on mount, this effect would otherwise clear the sidebar orb of the chat that is listening
  useEffect(() => { if (!voiceOn && !hadVoice.current) return; hadVoice.current = voiceOn; onVoiceUiRef.current?.(voiceOn ? { muteIn, phase, level, micMuted, speakerOff, hush, toggleMic, toggleSpeaker, end: () => void toggleVoice() } : null); }, [voiceOn, phase, micMuted, speakerOff, muteIn]); // eslint-disable-line react-hooks/exhaustive-deps
  // A chat closed while its voice is on (a folder or agent taken out, the window's room for eight chats) tells the window it no longer listens:
  // nothing else did, and its card in the sidebar stayed for good, named "New session", its buttons tied to a chat that was gone.
  useEffect(() => () => { if (hadVoice.current) { onListeningRef.current?.(false); onVoiceUiRef.current?.(null); } }, []);
  useEffect(() => { if (voiceOn && mic === 'elsewhere') void toggleVoice(); }, [mic]); // eslint-disable-line react-hooks/exhaustive-deps
  const startedVoice = useRef(false);
  useEffect(() => { if (startVoice && active && !startedVoice.current && !voiceOn) { startedVoice.current = true; void toggleVoice(); } }, [startVoice, active]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleMicRef = useRef(toggleMic); toggleMicRef.current = toggleMic;
  // Mute when idle (a setting): nobody talking (the user or the voice) for that long mutes the microphone; the last 5 s count down on it.
  const lastActive = useRef(Date.now()); const idleCounting = useRef(false);
  useEffect(() => { lastActive.current = Date.now(); }, [phase, micMuted]);
  useEffect(() => { if (!voiceOn) return; lastActive.current = Date.now(); const t = setInterval(() => { const secs = v.current.cfg.idleMuteSec ?? 0; const e = v.current.engine;
    if (!secs || !e || e.muted || muteTimer.current) { if (idleCounting.current) { idleCounting.current = false; setMuteIn(null); } return; }
    if (['hearing', 'transcribing', 'speaking', 'wording'].includes(mirror.current.phase)) lastActive.current = Date.now();
    const left = Math.ceil((lastActive.current + secs * 1000 - Date.now()) / 1000);
    if (left <= 0) { idleCounting.current = false; setMuteIn(null); window.desktop.debugPush('note', `idle mute: muted after ${secs} s with nobody talking`); toggleMicRef.current(); }
    else if (left <= 5) { idleCounting.current = true; setMuteIn(left); } else if (idleCounting.current) { idleCounting.current = false; setMuteIn(null); } }, 1000);
    return () => clearInterval(t); }, [voiceOn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!voiceOn) { cancelAutoMute(); muteCut.current = false; } }, [voiceOn]); // eslint-disable-line react-hooks/exhaustive-deps
  const commands = useRef({ toggleMic, toggleSpeaker, toggleVoice, onNew }); commands.current = { toggleMic, toggleSpeaker, toggleVoice, onNew };
  useEffect(() => window.desktop.onVoiceType((text: string) => { if (!v.current.engine || !text.trim()) return; void sendRef.current(text, false); }), []); // from the tiny bar: the listening chat, typed (queued while a turn runs, like the composer)
  useEffect(() => window.desktop.onVoiceCmd((cmd: VoiceCommand) => { if (cmd === 'new') { if (activeRef.current) commands.current.onNew(); return; } if (!v.current.engine) return; /* the floating controller drives the one chat that is listening */ const c = commands.current; if (cmd === 'mic') c.toggleMic(); else if (cmd === 'speaker') c.toggleSpeaker(); else if (cmd === 'end') void c.toggleVoice(); }), []);

  const send = async (text: string, spoken = false, preparedAck?: Promise<Spoken | null>, fromQueue = false, images?: Attachment[], resend = false, dictated = spoken) => {
    const typed = text.trim(); if (!typed && !images?.length) return;
    if (!spoken && !dictated && !images?.length && /^\/compact(\s|$)/i.test(typed)) { // typed /compact: the app's own compaction, shown as it runs (as a plain message it ran unseen)
      if (v.current.running) { enqueueForMain(typed); return; }
      if (!sid.current) { setNote(t('app.compact.nothingYet')); return; }
      if (!resend) { setMessages((m) => [...m, { uuid: `local-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: typed }], meta: false }]); toBottom(); }
      startCompactRef.current('manual', typed); return; }
    if (!spoken && !fromQueue && thought.current.text) { window.desktop.debugPush('thought', 'a typed message while words were held: the held words go first'); await flushHeldRef.current(); } /* never erased by what is typed next */
    if (typed && !spoken && !fromQueue && v.current.engine && cmdRef.current.onCommand) { // typed while voice mode is on: an order for the app is still an order for the app
      const cmd1 = await window.desktop.command(typed, cmdRef.current.folders, project.id, { provider: speaker.current.provider, model: speaker.current.model, main: main.current, mainModel: model || mainModel.current || undefined }).catch(() => null);
      const cmd = cmd1 && cmd1.type === 'new-agent' && project.builtin === 'jauvex' ? null : cmd1; /* the Jauvex agent creates agents itself */
      if (cmd && cmd.type !== 'hold') { const said = [{ uuid: `local-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: typed }], meta: false }, { uuid: `local-note-${Date.now()}`, role: 'user', blocks: [{ type: 'text', text: `(from the app) ${cmd.say}` }], meta: false }] as ChatMessage[]; setMessages((m) => [...m, ...said]); toBottom(); await keepNotes(said); cmdRef.current.onCommand(cmd, speaker.current.provider); return; } } // typed "wait" is a message like any other
    if (v.current.running) { enqueueForMain(typed, images, dictated); return; }
    const voiced = spoken || v.current.engine !== null; // typed while voice mode is on: the reply is spoken too
    lastVoiced.current = voiced;
    if (voiced) {
      if (fromQueue) { /* the voice may still be summing up the turn that just ended: let it finish */ }
      else if (v.current.engine?.speaking) hush(); else { v.current.gen++; v.current.chain = Promise.resolve(); } // never kill the acknowledgment that is being prepared
      const gen = v.current.gen; v.current.asked = typed; v.current.answer = ''; v.current.mainStarted = false; v.current.speakTurn = true; setPhase('thinking');
      // the small model restates what was asked while the selected model thinks; dropped if the real answer gets there first
      if (spoken && v.current.cfg.ack && !v.current.speakerOff) {
        // Three stages. 1: the quick line, prepared during the pause when it could be, dropped only if the answer beat it.
        const stageOne = preparedAck ?? say(window.desktop.ack(typed)); enqueue(stageOne, gen, () => v.current.mainStarted);
        // 2: the understanding, worded from the context by the voice model, which is told what stage one said so it continues from it instead of
        // repeating it; said unless the turn is already over (the summary then covers it).
        if (typed.split(/\s+/).length >= 5) { const said = stageOne.then((s) => s?.text ?? '', () => ''); enqueue(say(said.then((s) => window.desktop.understand(typed, speaker.current.provider, speaker.current.model, main.current, recentRef.current, s))), gen, () => !v.current.running, 'response', undefined, 'understanding'); warmBridges(); }
        sayDeferred(gen);
      }
    }
    v.current.stopped = false;
    v.current.running = true; takenBack.current = false; turnSteers.current = [];
    pinned.current = true; setRunning(true); setNote(''); setLiveText(''); setDraft(null);
    const imageBlocks = (images ?? []).map((i): Block => ({ type: 'image', src: `data:${i.mediaType};base64,${i.data}`, name: i.name }));
    if (!resend) { setMessages((m) => [...m, { uuid: `local-${Date.now()}`, role: 'user', blocks: [...(typed ? [{ type: 'text', text: typed } as Block] : []), ...imageBlocks], meta: false }]); toBottom();
    record('user', typed, {}, images); }
    lastSent.current = { text: typed, images, at: Date.now(), resent: resend, dictated }; /* for a turn the provider swallows (see the turn's end) */
    const prelude = migrate.current ? replayPrelude(prevProvider.current ?? provider) : ''; migrate.current = false; /* the first message after a move carries the whole conversation */
    await window.desktop.chatStart({ chatId: chatId.current, projectId: project.id, sessionId: sid.current, provider, permissions, ...(embed ? { hidden: true } : {}), ...(project.builtin === 'jauvex' ? { steward: true } : {}), text: embed ? `${embed.context()}${dictated ? DICTATED_TAG : ''}${typed}` : `${prelude}${dictated ? DICTATED_TAG : ''}${typed}`, /* a dictated message says so, every time (T-76) */ ...(images?.length ? { images } : {}), ...(model ? { model } : {}), ...(effort && efforts.includes(effort) ? { effort } : {}), ...(voiced ? { voice: true, vocabulary: stt(v.current.cfg).vocabulary } : {}) });
  };
  sendRef.current = send; if (embed) embed.bridge.send = (text) => void send(text);
  const answer = (requestId: string, d: PermissionDecision) => { setAsks((a) => a.filter((x) => x.requestId !== requestId)); void window.desktop.chatAnswer(chatId.current, requestId, d); };
  /** The app's copy of the chat, as it loads: its latest messages shown, the rest kept for "Load earlier", and the agent's own session asked once
   *  for what came before the copy's start (T-272). */
  const showCopy = (all: ChatMessage[]) => {
    copyRest.current = all.slice(0, -COPY_PAGE); setMessages(all.slice(-COPY_PAGE)); setStart(0); fromSession.current = null; setCopyMore(copyRest.current.length);
    const own = all.filter((m) => !/^(jx-|local-|note-)/.test(m.uuid)).slice(0, 400).map((m) => m.uuid); const at = sid.current ?? sessionId;
    copyHead.current = all.slice(0, Math.max(0, all.findIndex((m) => !/^(jx-|local-|note-)/.test(m.uuid)))).filter((m) => m.role === 'user').map((m) => textOf(m)); // the copy's own records of the person's words before its first session message: the session has them too
    if (!own.length || !at) return; void api.sessionBefore(project.id, at, own).then((r) => { if (!r.messages.length) return; fromSession.current = r; const twice = r.messages.filter(seamOf(copyHead.current)).length; setCopyMore(copyRest.current.length + r.messages.length - twice + r.left); }).catch(() => {});
  };
  const earlier = async () => {
    const el = scroller.current; const prev = el?.scrollHeight ?? 0;
    if (copyMore > 0) { // the app's copy of the chat first, then the agent's own session (T-272)
      if (copyRest.current.length) { const page = copyRest.current.slice(-COPY_PAGE); copyRest.current = copyRest.current.slice(0, -COPY_PAGE); setMessages((m) => [...page, ...m]); }
      else if (fromSession.current) { const page = fromSession.current; fromSession.current = null; const seam = seamOf(copyHead.current);
        setMessages((m) => [...page.messages.filter((x) => !m.some((y) => y.uuid === x.uuid) && !seam(x)), ...m]); copyHead.current = [];
        if (page.left > 0 && sid.current && page.messages[0]) { const next = await api.sessionBefore(project.id, sid.current, [page.messages[0].uuid]).catch(() => null); if (next?.messages.length) fromSession.current = next; } }
      setCopyMore(copyRest.current.length + (fromSession.current ? fromSession.current.messages.length + fromSession.current.left : 0));
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prev; }); return; }
    if (!sid.current) return;
    const p = await api.messages(project.id, sid.current, start);
    setMessages((m) => [...p.messages, ...m]); setStart(p.start);
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prev; });
  };
  const results = useMemo(() => { const m = new Map<string, Extract<Block, { type: 'tool_result' }>>(); for (const msg of messages) for (const b of msg.blocks) if (b.type === 'tool_result') m.set(b.toolUseId, b); return m; }, [messages]);
  // Written in the last two minutes, since this chat was opened, and not by a turn of this chat: someone else may be in the session.
  const busyElsewhere = !running && info != null && info.lastModified > mountedAt.current && info.lastModified > ownWrite.current + 5000 && Date.now() - info.lastModified < 120_000;

  return (
    <>
      {/* Everything above the message box shares one area that gives way first (from the other edition, reported three times there): the
          dashboard and the messages shrink to their floors, then the area scrolls; the message box and its settings row stay whole under it
          at every window height (.chat-above) */}
      <div className="chat-above">
      {top}
      {state === 'loading' ? <div className="empty"><Mark busy /><p>{t('app.chat.loading')}</p></div>
        : state === 'error' ? <div className="empty"><h2>{t('app.chat.loadError')}</h2><p>{err}</p></div>
        : <div className={voiceOn ? 'scroll under-orb' : 'scroll'} ref={scroller} onScroll={(e) => { const el = e.currentTarget; const gap = el.scrollHeight - el.scrollTop - el.clientHeight; const up = el.scrollTop < lastTop.current - 2; lastTop.current = el.scrollTop; if (gap < 80) pinned.current = true; else if (up) pinned.current = false; /* content growing under a pinned view is not the user leaving the bottom */ }}>
            <div className="thread" onClick={(e) => { needsClick(e.target as HTMLElement, { send: (x) => void send(x), own: quote }); }} onInput={(e) => needsInput(e.target as HTMLElement)}>{/* an agent's answer buttons: a tap sends your answer, the pen quotes the question to answer in the message box */}
              {(start > 0 || copyMore > 0) && <button className="earlier" onClick={() => void earlier()}>{t('app.chat.loadEarlier', { n: copyMore > 0 ? copyMore : start })}</button>}
              {messages.length === 0 && !running && (embed ? <p className="jev-hint">{embed.hint ?? t('app.chat.jevHint', { provider: PROVIDER_LABEL[provider] })}</p>
                : <div className="empty inline"><Mark /><h2>{t('app.chat.newSessionIn', { provider: PROVIDER_LABEL[provider], folder: project.name })}</h2><p>{project.path}</p></div>)}
              {dev ? messages.map((m) => (m.voice && !cfg.showVoiceLines ? null : <Message key={m.uuid} m={m} showMeta={showMeta} results={results} base={project.path} reply={replies.get(m.uuid)} />))
                : (() => { const shownMsgs = messages.filter((m) => !(m.voice && !cfg.showVoiceLines));
                  // FB-14 (as Jauvex Pro): whose a message is, when it is agent-to-agent traffic: an agent's message to this one, or this one's answer
                  // to it (an answer to an agent's message goes back to that agent by itself), until the person writes again
                  const toAgent = new Map<string, string>(); let from: string | null = null;
                  for (const m of shownMsgs) { if (m.role === 'user') { const txt = textOf(m).replace(CONTEXT_TAG, '').trim(); from = /^\(from agent "([^"]+)"/.exec(txt)?.[1] ?? null; if (from) toAgent.set(m.uuid, from); } else if (m.role === 'assistant' && from) toAgent.set(m.uuid, from); }
                  const agentUnit = (u: ThreadUnit): string | null => (u.kind === 'msg' && !hasNeedsYou(u.m) /* a question for the user, even in a turn for an agent, stays in sight */ ? toAgent.get(u.m.uuid) ?? toAgent.get(u.m.uuid.split(':')[0]!) ?? null : null);
                  const units = foldAgents(threadUnits(shownMsgs, showMeta), agentUnit); /* not a developer: each run of tool calls as one Working row (T-247); agent-to-agent traffic as one line (FB-14) */
                  const one = (u: ThreadUnit, k: number, all: ThreadUnit[]): React.ReactNode => (u.kind === 'agents' ? <details key={u.key} className="agent-fold"><summary>{t('chat.agentTraffic', { count: u.units.filter((x) => x.kind === 'msg').length, names: u.names.join(', ') })}</summary>{u.units.map((x, j) => one(x, j, u.units))}</details>
                    : u.kind === 'msg' ? <Message key={u.key} m={u.m} showMeta={showMeta} results={results} base={project.path} reply={replies.get(u.m.uuid)} />
                    : u.kind === 'media' ? <div key={u.key} className="assistant"><a className="tool-media" href={u.src} title={t('app.chat.openBeside')}><img src={localSrc(u.src)} alt="" loading="lazy" /></a></div>
                    : <WorkRow key={u.key} parts={u.parts} results={results} showMeta={showMeta} live={running && all === units && k === units.length - 1} />);
                  return units.map((u, k) => one(u, k, units)); })()}
              {(() => { const id = unanswered(messages, running); const m = id ? messages.find((x) => x.uuid === id) : undefined; if (!m) return null; /* FB-50: a message nothing visible came back to says so, under it */
                const text = textOf(m).replace(CONTEXT_TAG, '').trim(); const images = m.blocks.filter((b) => b.type === 'image') as unknown as Attachment[];
                return <p className="silent-reply">{t('chat.noReply', { name: info?.customTitle || nameOnStart || PROVIDER_LABEL[provider] })} · <button type="button" onClick={() => { window.desktop.debugPush('note', `sent again from the "didn't reply" line: ${text.slice(0, 80)}`); void sendRef.current(text, false, undefined, false, images.length ? images : undefined, true); }}>{t('chat.sendAgain')}</button></p>; })()}
              {statusLine && <p className="chat-status" role="status">{statusLine}</p>}
              {liveText && <div className="assistant"><div className="prose" dangerouslySetInnerHTML={{ __html: md(withoutOutcome(liveText), project.path) }} /></div>}
              {asks.map((a) => (
                <div key={a.requestId} className="ask">
                  <div className="ask-head"><ShieldQuestion size={16} /><b>{a.toolName}</b><span>{toolHint(a.input)}</span></div>
                  <pre>{JSON.stringify(a.input, null, 2)}</pre>
                  <div className="ask-row"><button className="btn ghost" onClick={() => answer(a.requestId, 'deny')}>{t('app.ask.deny')}</button><button className="btn ghost" onClick={() => answer(a.requestId, 'always')}>{t('app.ask.always', { tool: a.toolName })}</button><button className="btn" onClick={() => answer(a.requestId, 'allow')}>{t('app.ask.once')}</button></div>
                </div>
              ))}
              {queued.some((q) => !q.shown) && <div className="user">{queued.map((q, i) => q.shown ? null : <div key={i} className="bubble queued" title={t('app.chat.queuedTitle')}><small>{t(compacting ? 'chat.queuedCompacting' : 'app.chat.queued')}</small>{q.text}{q.images.length > 0 && <div className="queued-imgs">{q.images.map((a, j) => <img key={j} src={`data:${a.mediaType};base64,${a.data}`} alt={a.name} title={a.name} />)}</div>}{!compacting /* a compaction takes nothing in: Send now only put it back at the end of the queue */ && <button className="steer-now" title={t('app.chat.sendNowTitle')} onClick={() => { queue.current.splice(i, 1); setQueued([...queue.current]); persistQueue(); void steer(q.text, q.images.length ? q.images : undefined); }}>{t('app.chat.sendNow')}</button>}</div>)}</div>}
              {draft !== null && <div className="user"><div className="bubble draft" title={t('app.chat.draftTitle')}><small>{t('app.chat.hearing')}</small>{draft ? <DraftText text={draft} /> : <span className="draft-dots"><i /><i /><i /></span>}</div></div>}
              <div className="thread-end"><Mark busy={running} />{note && <span>{note}</span>}</div>
            </div>
          </div>}
      </div>
      <Composer context={sid.current || ctx ? { usage: ctx, compacting, autoPct, hasSession: !!sid.current, last: lastCompact, onCompact: () => { if (!startCompactRef.current('manual')) setNote(v.current.running ? t('app.compact.afterTurn') : t('app.compact.nothingYet')); } } : undefined} draftKey={storeKey} signedIn={signedIn} usageTick={turns} usageModel={model || mainModel.current || ''} jev={jev} running={running} disabled={state !== 'ready'} provider={provider} onProvider={hybrid ? (running ? undefined : switchProvider) : !embed && !sessionId && !sid.current && messages.length === 0 && !running ? pickProvider : undefined}
        models={provider === 'claude' ? CLAUDE_MODELS : listedModels} model={model} onModel={(m) => { setModel(m); localStorage.setItem(modelKey(provider), m); keep({ model: m }); }}
        permissions={perm} permissionsLocked={!!providerModes[provider]} onPermissions={(p) => { setPermissions(p); localStorage.setItem('cvc.permissions', p); keep({ permissions: p }); }}
        efforts={efforts} effort={effort} onEffort={(e) => { setEffort(e); localStorage.setItem(effortKey(provider), e); keep({ effort: e }); }} onSend={(t, images) => void send(t, false, undefined, false, images)} onStop={() => { hush(); v.current.stopped = true; void window.desktop.chatStop(chatId.current); }}
        voice={{ ptt: cfg.pushToTalk ? { press: pttPress, release: pttRelease } : null, muteIn, on: voiceOn, phase, status: vstatus, cfg, level, micMuted, speakerOff, toggle: () => void toggleVoice(), toggleMic, toggleSpeaker, hush, save: saveCfg, test: () => { if (v.current.engine) enqueue(say(t('app.voice.testLine')), v.current.gen); } }}
        warning={busyElsewhere ? t('app.chat.busyElsewhere') : ''} takesQuotes={active && !embed} />
    </>
  );
}

/** What the voice said: not the session's own words, so it gets its own look, and it is typed at the pace it is spoken. */
function VoiceLine({ text, ms, cut }: { text: string; ms: number; cut: boolean }) {
  const [n, setN] = useState(0); const stop = useRef(false); stop.current = cut;
  useEffect(() => { const t0 = performance.now(); let raf = 0;
    const tick = () => { if (stop.current) return; const k = Math.min(text.length, Math.ceil(((performance.now() - t0) / Math.max(300, ms * 0.94)) * text.length)); setN(k); if (k < text.length) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [text, ms]);
  const typing = n < text.length && !cut;
  return <div className="voice-line"><span className="voice-tag"><AudioLines size={12} />{t('app.debug.voice')}</span><p>{text.slice(0, n)}{typing ? <i className="caret" /> : n < text.length ? '…' : ''}</p></div>;
}

function Message({ m, showMeta, results, base, reply }: { m: ChatMessage; showMeta: boolean; results: Map<string, Extract<Block, { type: 'tool_result' }>>; base: string; reply?: string /* what you answered it with: its questions show as answered */ }) {
  if (m.error) return <div className="chat-error" role="alert"><strong>{m.role === 'system' ? t('app.chat.turnFailedTitle') : t('app.chat.providerFailed')}</strong><span>{m.blocks.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n')}</span></div>;
  if (m.voice) return <VoiceLine text={m.blocks.map((b) => (b.type === 'text' ? b.text : '')).join(' ')} ms={m.voice.ms} cut={Boolean(m.voice.cut)} />;
  if (m.meta) {
    if (!showMeta) return null;
    const text = m.blocks.map((b) => (b.type === 'text' ? b.text : b.type === 'tool_result' ? `[result] ${b.text.slice(0, 400)}` : `[${b.type}]`)).join('\n');
    return <Fold label={m.role === 'system' ? t('app.chat.system') : t('app.chat.systemEvent')} icon={<Eye size={13} />} body={text} />;
  }
  if (m.role === 'user' && m.blocks.some((x) => x.type === 'text' && x.text.replace(CONTEXT_TAG, '').trim().startsWith('(from the app)'))) { const note = m.blocks[0]?.type === 'text' ? m.blocks[0].text.replace(CONTEXT_TAG, '').trim().replace('(from the app) ', '') : ''; return <p className="app-note">{!note ? t('app.chat.trainerNote') : note.length <= 240 ? note : `${note.slice(0, 240)}…`}</p>; }
  if (m.role === 'user') return <div className="user">{m.blocks.map((b, i) => { if (b.type !== 'text') return b.type === 'image' ? (b.src ? <img key={i} className="bubble-img" src={b.src} alt={b.name ?? t('app.chat.image')} title={b.name} /> : <div key={i} className="bubble muted">[{t('app.chat.image')}]</div>) : null; const raw = b.text.replace(CONTEXT_TAG, '').trim(); if (!raw) return null; const from = /^\(from agent "([^"]+)"(?: \[[0-9a-f]*\])?\)\s*/.exec(raw); const text = from ? raw.slice(from[0].length) : raw; return <div key={i} className={from ? 'bubble agent-msg' : m.steered || m.stopped ? 'bubble steered' : 'bubble'} title={from ? (m.steered ? t('app.chat.sentByAgentSteered', { name: from[1]! }) : t('app.chat.sentByAgent', { name: from[1]! })) : m.steered ? t('app.chat.steeredTitle') : undefined}>{from ? <small>{t('app.chat.fromAgent', { name: from[1]! })}</small> : m.stopped ? <small>{t('app.chat.stoppedTurn')}</small> : m.steered && <small>{t('app.chat.sentMidTurn')}</small>}<QuotedText text={text} /></div>; })}</div>; /* what it quotes drawn as a quote, a click on it going to the quoted message */
  return (
    <div className="assistant">
      {m.blocks.map((b, i) => {
        if (b.type === 'text') return <div key={i} className="prose" dangerouslySetInnerHTML={{ __html: md(withoutOutcome(b.text, t('chat.outcomeOnly')), base, '', reply) }} />; /* a trailing OUTCOME line is the runner's, not the person's */
        if (b.type === 'thinking') return <WorkFold key={i} b={b} results={results} />;
        if (b.type === 'tool_use') { const image = toolImage(b); // a picture the tool made (Grok's imagine): shown under its row, a click opens it beside the chat
          const fold = <WorkFold key={i} b={b} results={results} />;
          return image ? <div key={i} className="tool-with-media">{fold}<a className="tool-media" href={image} title={t('app.chat.openBeside')}><img src={localSrc(image)} alt="" loading="lazy" /></a></div> : fold; }
        return null;
      })}
    </div>
  );
}
/** A tool call or a thought, folded: its name and what it was about; open, everything. */
function WorkFold({ b, results }: { b: Block; results: Map<string, Extract<Block, { type: 'tool_result' }>> }) {
  if (b.type === 'thinking') return <Fold label={t('app.chat.thinking')} icon={<Brain size={13} />} body={b.text} />;
  if (b.type !== 'tool_use') return null; const r = results.get(b.id);
  return <Fold label={b.name} hint={toolHint(b.input)} icon={<Wrench size={13} />} error={r?.isError} body={`${JSON.stringify(b.input, null, 2)}${r ? `\n\n— ${t('app.chat.result')} —\n${r.text}` : ''}`} />;
}

/** The app's look (T-248): the Mac's own (the default: light, dark or auto as the Mac is set), or light or dark for this app; applied at once. */
/** The app's words (i18n): the system's language, or one chosen here. Picking one draws the window again in it. */
function LanguageSetting() {
  const [v, setV] = useState<LanguagePref>(savedLanguageSetting);
  const system = LANGUAGES[resolveLanguage('auto', navigator.language)];
  return <section className="settings-group"><strong>{t('settings.language')}</strong>
    <select className="model" aria-label={t('settings.language')} value={v} onChange={(e) => { const s = langSettingOf(e.target.value); setV(s); void chooseLanguage(s); }}>
      <option value="auto">{t('settings.language.auto', { lang: system })}</option>
      {(Object.entries(LANGUAGES) as [Language, string][]).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
    </select>
    <p className="muted">{t('settings.language.note')}</p>
  </section>;
}

function ThemeSetting({ onCustom }: { onCustom: () => void }) {
  const [t, setT] = useState<Theme>(() => { try { return themeOf(localStorage.getItem('cvc.theme')); } catch { return 'system'; } });
  useEffect(() => { void api.state().then((st) => setT(themeOf(st.ui?.theme))).catch(() => {}); const on = (e: Event) => setT(themeOf((e as CustomEvent).detail)); window.addEventListener('app-theme', on); return () => window.removeEventListener('app-theme', on); }, []);
  // Custom (T-278): the user's own colours, made in words with the Jauvex agent; its chat opens and it asks what they feel like
  const pick = (v: Theme) => { setT(v); applyTheme(v); void api.setUi({ theme: v }); if (v === 'custom') onCustom(); };
  return <section className="settings-group theme-setting"><strong>{tr('app.settings.appearance')}</strong>
    <div className="theme-picks">{([['system', tr('app.settings.theme.system')], ['light', tr('app.settings.theme.light')], ['dark', tr('app.settings.theme.dark')], ['custom', tr('app.settings.theme.custom')]] as const).map(([k, label]) => <button key={k} type="button" className={`theme-pick ${k}${t === k ? ' on' : ''}`} onClick={() => pick(k)}><i />{label}</button>)}</div>
  </section>;
}

/** Developer mode (T-247: tool calls kept out of sight of people who do not need them, shown
 *  as work under way until clicked): off by default, the glasses at the top right. */
const DevMode = createContext(false);
/** One run of the agent's work, for someone who is not a developer: "Working…" while it goes on, "Worked · 7 steps" after; a click shows it all. */
function WorkRow({ parts, results, showMeta, live }: { parts: WorkPart[]; results: Map<string, Extract<Block, { type: 'tool_result' }>>; showMeta: boolean; live: boolean }) {
  const [open, setOpen] = useState(false); const steps = parts.filter((p) => p.b?.type === 'tool_use').length;
  return <div className={`work-row${open ? ' open' : ''}`}>
    <button onClick={() => setOpen((v) => !v)} title={open ? t('app.chat.workHide') : t('app.chat.workShow')}>{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}<span>{live ? t('app.chat.working') : t('app.chat.worked')}</span>{steps > 0 && <small>{t('app.chat.steps', { count: steps })}</small>}</button>
    {open && <div className="work-parts">{parts.map((p, k) => (p.b ? <WorkFold key={k} b={p.b} results={results} /> : <Message key={k} m={p.m} showMeta={showMeta} results={results} base="" />))}</div>}
  </div>;
}
function toolHint(input: unknown): string {
  if (!input || typeof input !== 'object') return '';
  const o = input as Record<string, unknown>;
  const v = o.description ?? o.command ?? o.file_path ?? o.pattern ?? o.query ?? o.url ?? o.prompt ?? '';
  return String(v).split('\n')[0]!.slice(0, 140);
}
function Fold({ label, hint, icon, body, error }: { label: string; hint?: string; icon: React.ReactNode; body: string; error?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`fold${error ? ' err' : ''}`}>
      <button onClick={() => setOpen((v) => !v)}>{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{icon}<b>{label}</b>{hint && <span>{hint}</span>}</button>
      {open && <pre>{body.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '')}</pre>} {/* terminal colour codes in tool output would show as garbage */}
    </div>
  );
}

// The words being heard arrive in chunks (a transcript of the audio so far, every second or so). They are typed out, and when
// a newer transcript corrects earlier words only the part that changed is retyped.
function DraftText({ text }: { text: string }) {
  const [n, setN] = useState(0); const prev = useRef('');
  useEffect(() => { let keep = 0; while (keep < prev.current.length && keep < text.length && prev.current[keep] === text[keep]) keep++; prev.current = text; setN((cur) => Math.min(cur, keep));
    const timer = setInterval(() => setN((cur) => { if (cur >= text.length) { clearInterval(timer); return cur; } return Math.min(text.length, cur + 2); }), 16); return () => clearInterval(timer); }, [text]);
  return <>{text.slice(0, n)}<span className="draft-caret" /></>;
}
// Which speaker the voice comes out of. A screen recorder or a virtual audio device can leave the system default somewhere the
// user does not hear; here they pick the real one and try it.
/** The voice settings: under the orb of a chat, and in the main settings (Voice chat). They are one set for the whole app: a change in
 * either place reaches every open chat. */
function VoiceSettingsForm({ c, set, st, provider, models, onTest }: { c: VoiceSettings; set: (patch: Partial<VoiceSettings>) => void; st: VoiceStatus | null; provider: Provider; models: ModelOption[]; onTest?: () => void }) {
  const after = c.autoMute ? (c.autoMuteSec ?? 5) : 0; const idle = c.idleMuteSec ?? 0;
  return <>
          <label>{t('app.settings.voice.voice')}<select value={c.voice} onChange={(e) => set({ voice: e.target.value })}><option value="">{window.desktop.platform === 'darwin' ? t('app.settings.voice.systemVoice') : t('app.settings.voice.defaultVoice')}</option>{(st?.voices ?? []).map((x) => { const [n, loc] = x.split('|'); return <option key={x} value={n}>{n} · {loc}</option>; })}</select></label>
          <label><span className="lhead">{t('app.settings.voice.speed')}<em>{t('app.settings.voice.wpm', { n: c.rate })}</em></span><input type="range" min={140} max={260} step={5} value={c.rate} onChange={(e) => set({ rate: +e.target.value })} /></label>
          <label><span className="lhead">{t('app.settings.voice.pause')}<em>{(c.pauseMs / 1000).toFixed(1)} s</em></span><input type="range" min={400} max={PAUSE_MAX_MS} step={100} value={c.pauseMs} onChange={(e) => set({ pauseMs: +e.target.value, pauseSet: true })} /></label>
          <label>{t('app.settings.voice.language')}<select value={c.language} onChange={(e) => set({ language: e.target.value })}>{[['auto', t('app.settings.voice.detect')], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano']].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label><span className="lhead">{t('app.settings.voice.sttModel')}{st?.model ? <em>{st.model.replace(/^ggml-|\.bin$/g, '')}</em> : null}</span><select value={(st?.models ?? []).includes(c.sttModel) ? c.sttModel : ''} onChange={(e) => set({ sttModel: e.target.value })}><option value="">{t('app.settings.voice.sttAuto')}</option>{(st?.models ?? []).map((m) => <option key={m} value={m}>{m.replace(/^ggml-|\.bin$/g, '')}</option>)}</select></label>
          <label>{t('app.settings.voice.vocabulary')}<TextSetting value={c.vocabulary} placeholder="Jauvex, Codex, …" onSave={(x) => set({ vocabulary: x })} /></label>
          <label>{t('app.settings.voice.decisions')}<select value={c.decisions} onChange={(e) => set({ decisions: e.target.value as VoiceSettings['decisions'] })}><option value="jev">{t('app.settings.voice.decisionsJev')}</option><option value="model">{t('app.settings.voice.decisionsModel')}</option></select></label>
          <p className="vnote">{t('app.settings.voice.decidingNow')} <b>{st?.jev ? 'Jev' : t('app.settings.voice.theVoiceModel')}</b>{st?.jev ? t('app.settings.voice.withBackup') : c.decisions === 'jev' && !st?.jevKey ? t('app.settings.voice.noJevKey') : '.'}</p>
          <OutputPicker value={c.output ?? ''} onChange={(id) => set({ output: id })} onTest={onTest} />
          <label className="check"><input type="checkbox" checked={!!c.pushToTalk} onChange={(e) => set({ pushToTalk: e.target.checked })} />{t('app.settings.voice.ptt')}</label>
          <label className="check"><input type="checkbox" checked={c.wakeOn !== false} onChange={(e) => set({ wakeOn: e.target.checked })} />{t('app.settings.voice.wake')}</label>
    {c.wakeOn !== false && <label><TextSetting value={c.wakePhrase ?? ''} placeholder="Hey Jauvex" onSave={(x) => set({ wakePhrase: x.trim() })} /></label>}
          <label><span className="lhead">{t('app.settings.voice.muteAfter')}<em>{after ? `${after} s` : t('app.settings.voice.off')}</em></span><input type="range" min={0} max={20} step={1} value={after} onChange={(e) => { const n = +e.target.value; set(n < 2 ? { autoMute: false } : { autoMute: true, autoMuteSec: n }); }} /></label>
          <label><span className="lhead">{t('app.settings.voice.muteIdle')}<em>{idle ? (idle >= 60 ? '1 min' : `${idle} s`) : t('app.settings.voice.off')}</em></span><input type="range" min={0} max={60} step={5} value={idle} onChange={(e) => set({ idleMuteSec: +e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={c.showVoiceLines} onChange={(e) => set({ showVoiceLines: e.target.checked })} />{t('app.settings.voice.showLines')}</label>
          <label className="check"><input type="checkbox" checked={c.ack} onChange={(e) => set({ ack: e.target.checked })} />{t('app.settings.voice.ack')}</label>
          <VoiceModelPick provider={provider} value={c[ACK_MODEL_KEY[provider]] ?? ''} options={provider !== 'claude' ? (st?.voiceModels[provider].length ? st.voiceModels[provider] : models.map((m) => ({ id: m.id, label: m.label }))) : st?.voiceModels.claude ?? []} onChange={(id) => set({ [ACK_MODEL_KEY[provider]]: id })} />
  </>;
}
/** The main settings' Voice chat section: the same form, on the saved settings, told to every open chat. */
/** A text setting that saves as it is typed (after a short pause) and when it goes away: the settings under the orb close as soon as
 * the pointer leaves them, before the box loses focus, and a wake phrase typed there ("Hakuna Matata") was never saved. */
function TextSetting({ value, placeholder, onSave }: { value: string; placeholder?: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value); const saved = useRef(value); const timer = useRef<ReturnType<typeof setTimeout> | null>(null); const save = useRef(onSave); save.current = onSave;
  const flush = () => { if (timer.current) { clearTimeout(timer.current); timer.current = null; } setV((cur) => { if (cur !== saved.current) { saved.current = cur; save.current(cur); } return cur; }); };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (latest.current !== saved.current) save.current(latest.current); }, []); // closed while typing: the text still counts
  const latest = useRef(value); latest.current = v;
  return <input type="text" value={v} placeholder={placeholder} spellCheck={false} onChange={(e) => { setV(e.target.value); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flush, 600); }} onBlur={flush} onKeyDown={(e) => { if (e.key === 'Enter') flush(); }} />;
}
function VoiceChatSettings({ provider }: { provider: Provider }) {
  const [c, setC] = useState<VoiceSettings | null>(null); const [st, setSt] = useState<VoiceStatus | null>(null);
  useEffect(() => { void api.state().then((s) => setC(settledVoice({ ...VOICE_DEFAULTS, ...(s.ui?.voice ?? {}) }).voice)); void window.desktop.voiceStatus().then(setSt).catch(() => {}); }, []);
  if (!c) return null;
  const set = (patch: Partial<VoiceSettings>) => { const next = { ...c, ...patch }; setC(next); void api.setUi({ voice: next }); window.dispatchEvent(new CustomEvent('cvc-voice-settings', { detail: { cfg: next, from: '' } }));
    if (next.sttModel !== c.sttModel || next.vocabulary !== c.vocabulary) void window.desktop.sttConfig(next.sttModel, next.vocabulary); if (next.decisions !== c.decisions) void window.desktop.decisions(next.decisions === 'jev').then(setSt); };
  return <section className="settings-group vsettings-main"><strong>{t('app.settings.voiceChat')}</strong><VoiceSettingsForm c={c} set={set} st={st} provider={provider} models={[]} /></section>;
}
function OutputPicker({ value, onChange, onTest }: { value: string; onChange: (id: string) => void; onTest?: () => void }) {
  const [devices, setDevices] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => { let alive = true; const load = () => void navigator.mediaDevices.enumerateDevices().then((all) => { if (alive) setDevices(all.filter((d) => d.kind === 'audiooutput').map((d) => ({ id: d.deviceId, label: d.label || t('app.settings.voice.speakerN', { id: d.deviceId.slice(0, 6) }) }))); }).catch(() => {}); load(); navigator.mediaDevices.addEventListener('devicechange', load); return () => { alive = false; navigator.mediaDevices.removeEventListener('devicechange', load); }; }, []);
  return <label>{t('app.settings.voice.speaker')}<span className="row-inline"><select value={devices.some((d) => d.id === value) ? value : ''} onChange={(e) => onChange(e.target.value)}><option value="">{t('app.settings.voice.systemDefault')}</option>{devices.filter((d) => d.id !== 'default').map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>{onTest && <button type="button" className="mini-btn" onClick={onTest} title={t('app.settings.voice.testTitle')}>{t('app.settings.voice.test')}</button>}</span></label>;
}
type VoiceUi = { ptt?: { press: () => void; release: () => void } | null; /* push to talk: the mic button is held */ muteIn: number | null; test: () => void; on: boolean; phase: VoicePhase; status: VoiceStatus | null; cfg: VoiceSettings; level: React.RefObject<number>; micMuted: boolean; speakerOff: boolean; toggle: () => void; toggleMic: () => void; toggleSpeaker: () => void; hush: () => void; save: (c: VoiceSettings) => void };
const PHASE_LABEL = (): Record<VoicePhase, string> => ({ off: '', listening: t('app.voice.phase.listening'), hearing: t('app.chat.hearing'), transcribing: t('app.voice.phase.transcribing'), thinking: t('app.chat.thinking'), wording: t('app.voice.phase.wording'), speaking: t('app.voice.phase.speaking') });

/** The controller from ChatGPT's voice mode: mic | orb | speaker in one pill. Shared by the app and the floating window. */
export function VoicePill({ level, phase, micMuted, speakerOff, onMic, onOrb, onSpeaker, orbTitle, muteIn = null, ptt = null }: { level: React.RefObject<number>; phase: VoicePhase; micMuted: boolean; speakerOff: boolean; onMic: () => void; onOrb: () => void; onSpeaker: () => void; orbTitle: string; muteIn?: number | null; ptt?: { press: () => void; release: () => void } | null }) {
  return (
    <div className="pill">
      {ptt ? <button className={`ptt${micMuted ? ' muted' : ''}`} title={t('app.voice.holdToTalk')} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer that is not down (a synthetic one) */ } ptt.press(); }} onPointerUp={ptt.release} onPointerCancel={ptt.release} onLostPointerCapture={ptt.release}>{micMuted ? <MicOff size={18} /> : <Mic size={18} />}</button>
        : <button className={`${micMuted ? 'muted' : ''}${muteIn != null ? ' counting' : ''}`} title={muteIn != null ? t('app.voice.mutingInClick', { s: muteIn }) : micMuted ? t('app.voice.unmuteMic') : t('app.voice.muteMic')} onClick={onMic}>{micMuted ? <MicOff size={18} /> : <Mic size={18} />}{muteIn != null && <span className="mute-count" key={muteIn}>{muteIn}</span>}</button>}
      <i />
      <button className="pill-orb" title={orbTitle} onClick={onOrb}><Orb size={30} level={level} phase={phase} mute={micMuted} silent={speakerOff} /></button>
      <i />
      <button className={speakerOff ? 'muted' : ''} title={speakerOff ? t('app.voice.speakerOn') : t('app.voice.speakerOff')} onClick={onSpeaker}>{speakerOff ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
    </div>
  );
}

function Composer({ context, draftKey, signedIn, usageTick, usageModel, jev, permissions, permissionsLocked, onPermissions, running, disabled, provider, onProvider, models, model, onModel, efforts, effort, onEffort, onSend, onStop, warning, voice, takesQuotes }: { takesQuotes?: boolean /* the chat on screen: a quote (chatTools.ts) lands in its box */; context?: { usage: ContextUsage | null; compacting: boolean; autoPct: number; hasSession: boolean; last: LastCompact | null; onCompact: () => void }; draftKey?: string; signedIn?: Record<Provider, boolean>; usageTick: number; usageModel: string; jev?: () => void; permissions: Permissions; permissionsLocked?: boolean; onPermissions: (p: Permissions) => void; running: boolean; disabled: boolean; provider: Provider; onProvider?: (p: Provider) => void; models: ModelOption[]; model: string; onModel: (v: string) => void; efforts: string[]; effort: string; onEffort: (v: string) => void; onSend: (text: string, images?: Attachment[]) => void; onStop: () => void; warning: string; voice: VoiceUi }) {
  const dKey = draftKey ? `cvc.draft.${draftKey}` : ''; const [text, setTextState] = useState(() => (dKey ? localStorage.getItem(dKey) ?? '' : ''));
  const setText = (t: string) => { setTextState(t); if (dKey) { try { if (t) localStorage.setItem(dKey, t); else localStorage.removeItem(dKey); } catch { /* nothing */ } } }; // typed but not sent: kept across a reload
  const [settings, setSettings] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  // The box fits its text, a scrollbar only past the cap (a pixel of rounding showed the scrollbar's thumb in an empty box, T-130). The cap
  // follows the window (from the other edition: at about 880 px a picture attached and a long draft pushed the box's text and buttons under
  // the window's edge): up to 220 px, never more than 22% of the window's height, so the whole box stays in view; a shorter window, a shorter
  // cap. Measured only while it shows: a chat kept in the background is hidden and measures 0 px; it is measured again when it shows.
  const fitBox = useRef(() => {}); fitBox.current = () => { const el = ta.current; if (!el) return; if (!el.clientWidth) { el.style.height = ''; return; }
    const cap = Math.max(48, Math.min(220, Math.round(window.innerHeight * 0.22)));
    el.style.height = 'auto'; el.style.height = `${Math.min(cap, el.scrollHeight)}px`; el.style.overflowY = el.scrollHeight > cap ? 'auto' : 'hidden'; };
  useEffect(() => { fitBox.current(); }, [text]);
  useEffect(() => { const on = () => fitBox.current(); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  useEffect(() => { const el = ta.current; if (!el || typeof ResizeObserver === 'undefined') return; let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fitBox.current(); } }); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => { ta.current?.focus(); }, []);
  // Images: pasted (a screenshot from the clipboard), dropped on the composer, or picked with the clip. Shown as thumbnails until sent.
  const [files, setFiles] = useState<(Attachment & { src: string })[]>([]); const [over, setOver] = useState(false);
  const addFiles = (list: File[]) => { const imgs = list.filter((f) => /^image\/(png|jpe?g|gif|webp)$/.test(f.type)); if (!imgs.length) return;
    void Promise.all(imgs.map((f) => new Promise<Attachment & { src: string }>((res, rej) => { const r = new FileReader(); r.onload = () => { const src = String(r.result); res({ name: f.name || 'pasted image', mediaType: f.type, data: src.slice(src.indexOf(',') + 1), src }); }; r.onerror = () => rej(r.error); r.readAsDataURL(f); }))).then((got) => setFiles((x) => [...x, ...got])); };
  // Reply to part of the chat (1.8.0): one quote at a time, a card above the box with an ×, sent as a markdown quote before the words typed
  const [quoted, setQuoted] = useState<string | null>(null);
  useEffect(() => { if (!takesQuotes) return; const on = (e: Event) => { setQuoted((e as CustomEvent<string>).detail); ta.current?.focus(); }; window.addEventListener(QUOTE_EVENT, on); return () => window.removeEventListener(QUOTE_EVENT, on); }, [takesQuotes]);
  const submit = () => { if ((!text.trim() && !files.length && !quoted) || disabled) return; const said = quoted ? `${quoted.split('\n').map((l) => `> ${l}`).join('\n')}\n\n${text}`.trim() : text;
    onSend(said, files.length ? files.map(({ src: _src, ...a }) => a) : undefined); setText(''); setFiles([]); setQuoted(null); }; // while a turn runs, this queues the message
  const st = voice.status; const c = voice.cfg; const set = (patch: Partial<VoiceSettings>) => voice.save({ ...c, ...patch });
  return (
    <div className="composer-wrap">
      {warning && <p className="composer-warn">{warning}</p>}
      {voice.on && (
        <div className="voice-dock">
          <button className="orb-btn" title={t('app.voice.tapToHush')} onClick={voice.hush}><Orb size={132} level={voice.level} phase={voice.phase} mute={voice.micMuted} silent={voice.speakerOff} /></button>
          <p className="dock-phase">{st && st.whisper !== 'ready' ? (st.whisper === 'starting' ? t('app.voice.loadingWhisper') : st.detail) : voice.micMuted ? t('app.voice.muted') : PHASE_LABEL()[voice.phase]}</p>
        </div>
      )}
      {voice.on && (
        <div className="voice-controls">
          <button className="round" title={t('app.voice.end')} onClick={voice.toggle}><X size={18} /></button>
          <VoicePill muteIn={voice.muteIn} level={voice.level} phase={voice.phase} micMuted={voice.micMuted} speakerOff={voice.speakerOff} onMic={voice.toggleMic} onOrb={voice.hush} onSpeaker={voice.toggleSpeaker} orbTitle={t('app.voice.stopTalking')} ptt={voice.ptt} />
          <button className="round" title={t('app.voice.settings')} onClick={() => setSettings((x) => !x)}><Settings2 size={17} /></button>
          {settings && (
            <div className="vsettings" onMouseLeave={() => setSettings(false)}>
              <VoiceSettingsForm c={c} set={set} st={st} provider={provider} models={models} onTest={() => voice.test()} />
            </div>
          )}
        </div>
      )}
      <div className={`composer${disabled ? ' off' : ''}${over ? ' drop' : ''}`} onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.kind === 'file')) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); }}>
        {quoted && <div className="quote-card"><div className="quote-text">{quoted}</div><button type="button" title={t('chat.quoteRemove')} aria-label={t('chat.quoteRemove')} onClick={() => setQuoted(null)}><X size={12} /></button></div>}
        {files.length > 0 && <div className="attach-row">{files.map((f, i) => <div key={i} className="attach" title={f.name}><img src={f.src} alt={f.name} /><button title={t('app.composer.remove')} onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}><X size={11} /></button></div>)}</div>}
        <textarea ref={ta} rows={1} value={text} disabled={disabled} onPaste={(e) => { const fs = [...e.clipboardData.items].filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter((f): f is File => !!f); if (fs.length) { e.preventDefault(); addFiles(fs); } }} placeholder={voice.on ? t('app.composer.talkOrType') : running ? t('app.composer.working', { provider: PROVIDER_LABEL[provider] }) : t('app.composer.typeMessage')} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
        {running && <button className="send stop" title={t('app.composer.stop')} onClick={onStop}><Square size={13} fill="currentColor" /></button>}
        {!running && (text.trim() || files.length > 0) && <button className="send" title={t('app.composer.send')} disabled={disabled} onClick={submit}><ArrowUp size={16} /></button>}
        {!voice.on && !(text.trim() || files.length > 0) && <button className="voice-start" title={t('app.voice.start')} disabled={disabled} onClick={voice.toggle}><AudioLines size={16} /></button>} {/* also while a turn runs: voice can join the work in progress */}
      </div>
      <div className="composer-row"><button className="icon-btn sm" title={t('app.composer.attach')} disabled={disabled} onClick={() => void window.desktop.pickImages().then((got) => { if (got.length) setFiles((x) => [...x, ...got.map((a) => ({ ...a, src: `data:${a.mediaType};base64,${a.data}` }))]); })}><Paperclip size={16} /></button>
        <select className="model" value={permissions} disabled={permissionsLocked} onChange={(e) => onPermissions(e.target.value as Permissions)} title={`${provider === 'codex' ? t('app.composer.perm.codex') : provider === 'grok' ? t('app.composer.perm.grok') : t('app.composer.perm.claude')} ${t('app.composer.perm.yolo')}${permissionsLocked ? ` ${t('app.composer.perm.locked')}` : ''}`}><option value="ask">{t('app.composer.perm.ask')}</option><option value="auto">{t('app.composer.perm.auto')}</option><option value="yolo">{t('app.composer.perm.yoloOption')}</option></select>
        <span className="grow" />
        {context && <ContextMeter {...context} provider={provider} running={running} />}
        <UsageBattery provider={provider} model={usageModel} tick={usageTick} others={PROVIDERS.filter((p) => p !== provider && signedIn?.[p] !== false)} />
        {onProvider ? <select className="model" value={provider} onChange={(e) => (e.target.value === 'jev' ? jev?.() : onProvider(e.target.value as Provider))} title={t('app.composer.providerTitle')}>{PROVIDERS.map((p) => <option key={p} value={p} disabled={p !== provider && signedIn?.[p] === false}>{p !== provider && signedIn?.[p] === false ? (p === 'open' ? `${PROVIDER_LABEL[p]}: ${t('open.notSet')}` : t('app.composer.notSignedIn', { provider: PROVIDER_LABEL[p] })) : PROVIDER_LABEL[p]}</option>)}{jev && <option value="jev">{t('app.composer.jevAgent')}</option>}</select>
          : <span title={t('app.composer.providerFixed')}>{PROVIDER_LABEL[provider]}</span>}
        <select className="model" value={models.some((m) => m.id === model) ? model : ''} onChange={(e) => onModel(e.target.value)} title={t('app.composer.modelTitle')}><option value="">{t('app.composer.defaultModel')}</option>{models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
        {efforts.length > 0 && <select className="model" value={efforts.includes(effort) ? effort : ''} onChange={(e) => onEffort(e.target.value)} title={t('app.composer.effortTitle')}><option value="">{t('app.composer.defaultEffort')}</option>{efforts.map((e) => <option key={e} value={e}>{t('app.composer.effortOption', { level: EFFORT_LABEL()[e] ?? e })}</option>)}</select>}
      </div>
    </div>
  );
}

/** The floating controller: shown by the main process while voice is on and the app is in the background. */
export function Mini() {
  const [st, setSt] = useState({ on: false, phase: 'off' as VoicePhase, micMuted: false, speakerOff: false, muteIn: null as number | null });
  const level = useRef(0);
  // The typing box: the keyboard button slides an input open (the bar grows with it); Enter sends the text to the listening session
  // the way its composer would, without talking and without bringing the app forward; Escape or leaving the box closes it.
  const [typing, setTyping] = useState(false); const [text, setText] = useState(''); const box = useRef<HTMLInputElement>(null);
  const BAR = 268, BOX = 230;
  const openBox = () => { window.desktop.miniSize(BAR + BOX); setTyping(true); setTimeout(() => box.current?.focus(), 60); };
  const closeBox = () => { setTyping(false); setText(''); window.desktop.miniSize(BAR); };
  const submit = () => { const t = text.trim(); if (t) window.desktop.voiceType(t); closeBox(); };
  useEffect(() => window.desktop.onVoiceState((m) => { level.current = m.level; const muteIn = typeof m.muteIn === 'number' ? m.muteIn : null;
    setSt((cur) => (cur.on === m.on && cur.phase === m.phase && cur.micMuted === m.micMuted && cur.speakerOff === m.speakerOff && cur.muteIn === muteIn ? cur : { on: m.on, phase: m.phase as VoicePhase, micMuted: m.micMuted, speakerOff: m.speakerOff, muteIn })); }), []);
  return (
    <div className="mini">
      {/* The move handle: it appears when the bar is hovered (the bar never takes focus), and dragging it moves the bar; nothing else drags. */}
      <span className="mini-move" title={t('app.mini.dragMove')} onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); window.desktop.miniDrag(true); }} onPointerUp={() => window.desktop.miniDrag(false)} onPointerCancel={() => window.desktop.miniDrag(false)} onLostPointerCapture={() => window.desktop.miniDrag(false)}><Move size={14} /></span>
      <button className={`round${typing ? ' on' : ''}`} title={typing ? t('app.mini.closeBox') : t('app.mini.openBox')} onClick={() => (typing ? closeBox() : openBox())}><Keyboard size={17} /></button>
      <span className={`mini-type${typing ? ' open' : ''}`}><input ref={box} value={text} placeholder={t('app.mini.placeholder')} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } else if (e.key === 'Escape') closeBox(); }} onBlur={() => setTimeout(() => { if (document.activeElement !== box.current) closeBox(); }, 120)} /></span>
      <VoicePill level={level} phase={st.phase} micMuted={st.micMuted} speakerOff={st.speakerOff} muteIn={st.muteIn} onMic={() => window.desktop.voiceCmd('mic')} onOrb={() => window.desktop.voiceCmd('focus')} onSpeaker={() => window.desktop.voiceCmd('speaker')} orbTitle={t('app.mini.backToApp')} />
    </div>
  );
}

/** The app's own settings (the wheel in the sidebar's footer). Voice settings stay with the voice; accounts with the accounts panel. */
/** The app's permission mode per provider (Settings › Safety): it applies to every session's next turn, over the composer's pick. */
function useProviderPermissions() {
  const [modes, setModes] = useState<NonNullable<UiState['providerPermissions']>>({});
  useEffect(() => { void api.state().then((s) => setModes(s.ui?.providerPermissions ?? {}));
    const on = (e: Event) => setModes((e as CustomEvent).detail);
    window.addEventListener('provider-permissions', on); return () => window.removeEventListener('provider-permissions', on);
  }, []); return modes;
}
function ProviderPermissionSettings() {
  const modes = useProviderPermissions(); const [error, setError] = useState('');
  const pick = async (provider: Provider, value: string) => {
    try { const next = { ...(await api.state()).ui?.providerPermissions };
      if (value === 'session') delete next[provider]; else next[provider] = value as Permissions;
      await api.setUi({ providerPermissions: next }); window.dispatchEvent(new CustomEvent('provider-permissions', { detail: next })); setError('');
    } catch (e) { setError(String(e)); }
  };
  return <section className="settings-group"><strong>{t('app.settings.perm.title')}</strong>
    <p className="muted">{t('app.settings.perm.note')}</p>
    <p className="muted">{t('app.settings.perm.yoloNote')}</p>
    {PROVIDERS.map((p) => <label className="check" key={p}>{PROVIDER_LABEL[p]}<select className="model" aria-label={t('app.settings.perm.aria', { provider: PROVIDER_LABEL[p] })} value={modes[p] ?? 'session'} onChange={(e) => void pick(p, e.target.value)}><option value="session">{t('app.settings.perm.session')}</option><option value="ask">{t('app.composer.perm.ask')}</option><option value="auto">{t('app.composer.perm.auto')}</option><option value="yolo">{t('app.composer.perm.yoloOption')}</option></select></label>)}
    {error && <p role="alert">{error}</p>}
  </section>;
}

type SettingsTab = 'general' | 'voice' | 'context' | 'safety' | 'reset';
const SETTINGS_TABS = (): [SettingsTab, string][] => [['general', t('app.settings.tab.general')], ['voice', t('app.settings.tab.voice')], ['context', t('app.settings.tab.context')], ['safety', t('app.settings.tab.safety')], ['reset', t('app.settings.tab.reset')]];
/** The tries a new workflow is written with (the app's setting is the default for new workflows, each of which can
 *  have its own): past them, a loop between agents alone stops the run; a decision
 *  of the user's starts the count again. Each workflow keeps its own number in its file, and a step can say its own. */
function WorkflowTriesSetting() {
  const [n, setN] = useState<number>(DEFAULT_TRIES); const [missed, setMissed] = useState<MissedPolicy>(MISSED_DEFAULT);
  useEffect(() => { void api.state().then((st) => { setN(st.ui?.workflowTries ?? DEFAULT_TRIES); setMissed(st.ui?.workflowMissed ?? MISSED_DEFAULT); }).catch(() => {}); }, []);
  return <section className="settings-group"><strong>{t('app.sidebar.workflows')}</strong>
    {/* a schedule missed while the app was closed is at least asked about; run it, or nothing, if you say so */}
    <label className="check stack">{t('app.settings.wf.missed')}<select className="model" aria-label={t('app.settings.wf.missedAria')} value={missed} onChange={(e) => { const v = e.target.value as MissedPolicy; setMissed(v); void api.setUi({ workflowMissed: v }); }}>{MISSED_OPTIONS.map(([k]) => { const label = t(`app.settings.wf.missedOpt.${k}`); return <option key={k} value={k}>{k === MISSED_DEFAULT ? t('app.settings.withDefault', { label }) : label}</option>; })}</select></label>
    <p className="muted">{t('app.settings.wf.missedNote')}</p>
    <label><span className="lhead">{t('app.settings.wf.tries')}<em>{n}</em></span><input type="range" min={1} max={20} step={1} value={n} onChange={(e) => { const v = Number(e.target.value); setN(v); void api.setUi({ workflowTries: v }); }} /></label>
    <p className="muted">{t('app.settings.wf.triesNote1')}<code>tries:</code>{t('app.settings.wf.triesNote2')}</p></section>;
}
function SettingsPanel({ dashOn, onDashOn, onCustomTheme, signedIn, welcomeNext, onWelcomeNext, onOpenWelcome, defaultProvider, onDefaultProvider, showJauvex, onShowJauvex, jauvexMove, onJauvexMove, autoCompact, onAutoCompact, onClose }: { dashOn: boolean; onDashOn: (on: boolean) => void; onCustomTheme: () => void; autoCompact: number; onAutoCompact: (pct: number) => void; signedIn: Record<Provider, boolean>; welcomeNext: boolean; onWelcomeNext: (on: boolean) => void; onOpenWelcome: () => void; defaultProvider: Provider | null; onDefaultProvider: (p: Provider) => void; showJauvex: boolean; onShowJauvex: (on: boolean) => void; jauvexMove: 'unified' | 'handoff'; onJauvexMove: (m: 'unified' | 'handoff') => void; onClose: () => void }) {
  // One tab per kind of setting, a bar across the top (the settings had none).
  // The window keeps its size from tab to tab; a long tab scrolls under the bar.
  const [tab, setTab] = useState<SettingsTab>('general');
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal settings" role="dialog" aria-label={t('app.footer.settings')} onClick={(e) => e.stopPropagation()}>
        <h2>{t('app.footer.settings')}</h2>
        <div className="settings-tabs" role="tablist">{SETTINGS_TABS().map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={`settings-tab${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>{label}</button>)}</div>
        <div className="settings-body" role="tabpanel">
        {tab === 'general' && <>
          <p className="muted">{t('app.settings.generalNote')}</p>
          <ThemeSetting onCustom={onCustomTheme} />
          <LanguageSetting />
          <section className="settings-group">
            <strong>{t('app.settings.dashboard')}</strong>
            <label className="check"><input type="checkbox" checked={dashOn} onChange={(e) => onDashOn(e.target.checked)} />{t('app.settings.dashboardShow')}</label>
          </section>
          <section className="settings-group">
            <strong>{t('app.settings.defaultAgent')}</strong>
            <label className="check">{t('app.settings.defaultAgentLabel')}<select className="model" value={defaultProvider ?? ''} onChange={(e) => onDefaultProvider(e.target.value as Provider)}><option value="" disabled>{t('app.settings.notChosen')}</option>{PROVIDERS.map((p) => <option key={p} value={p} disabled={signedIn?.[p] === false}>{signedIn?.[p] === false ? t('app.composer.notSignedIn', { provider: PROVIDER_LABEL[p] }) : PROVIDER_LABEL[p]}</option>)}</select></label>
          </section>
          <section className="settings-group">
            <strong>{t('app.settings.jauvexAgent')}</strong>
            <label className="check"><input type="checkbox" checked={showJauvex} onChange={(e) => onShowJauvex(e.target.checked)} />{t('app.settings.showJauvex')}</label>
            <label className="check stack">{t('app.settings.jauvexMove')}<select className="model" value={jauvexMove} onChange={(e) => onJauvexMove(e.target.value as 'unified' | 'handoff')}><option value="unified">{t('app.settings.moveUnified')}</option><option value="handoff">{t('app.settings.moveHandoff')}</option></select></label>
          </section>
          <WorkflowTriesSetting />
          <section className="settings-group">
            <strong>{t('app.settings.welcome')}</strong>
            <label className="check"><input type="checkbox" checked={welcomeNext} onChange={(e) => onWelcomeNext(e.target.checked)} />{t('app.settings.welcomeNext')}</label>
            <div className="row-btns"><button onClick={onOpenWelcome}>{t('app.settings.welcomeOpen')}</button></div>
          </section>
        </>}
        {tab === 'voice' && <VoiceChatSettings provider={defaultProvider ?? 'claude'} />}
        {tab === 'context' && <>
          <section className="settings-group">
            <strong>{t('app.settings.tab.context')}</strong>
            <label className="check stack">{t('app.settings.autoCompact')}<select className="model" value={autoCompact} onChange={(e) => onAutoCompact(Number(e.target.value))}>{AUTO_COMPACT_CHOICES.map((p) => <option key={p} value={p}>{p === AUTO_COMPACT_DEFAULT ? t('app.settings.withDefault', { label: `${p} %` }) : `${p} %`}</option>)}{![0, ...AUTO_COMPACT_CHOICES].includes(autoCompact) && <option value={autoCompact}>{autoCompact} %</option>}<option value={0}>{t('app.settings.autoCompactProvider')}</option></select></label>
            {autoCompact > 0 && <p className="muted">{t('app.settings.autoCompactIdle', { idle: idleCompactPct(autoCompact), min: IDLE_COMPACT_MS / 60_000 })}</p>}{/* why a chat compacts before the set percentage */}
            <p className="muted">{t('app.settings.contextNote')}</p>
          </section>
        </>}
        {tab === 'safety' && <ProviderPermissionSettings />}
        {tab === 'reset' && <>
          <section className="settings-group danger">
            <strong>{t('app.settings.danger')}</strong>
            <p>{t('app.settings.resetNote')}</p>
            <div className="row-btns"><button className="btn-danger" onClick={() => void window.desktop.appReset()}>{t('app.settings.resetButton')}</button></div>
          </section>
        </>}
        </div>
        <div className="modal-foot"><span className="app-version">Jauvex Personal {__APP_VERSION__}</span><button onClick={onClose}>{t('common.close')}</button></div>
      </div>
    </div>
  );
}

/** The voice's model for a provider: the live list, "Automatic (the smallest)" by default, and the one really in use (a chosen id that is gone falls back to the smallest). */
function VoiceModelPick({ provider, value, options, onChange }: { provider: Provider; value: string; options: { id: string; label: string; resolved?: string }[]; onChange: (id: string) => void }) {
  const [inUse, setInUse] = useState(''); const [list, setList] = useState(options);
  useEffect(() => { let alive = true; void window.desktop.voiceModelInUse(provider, value).then((m) => { if (alive) setInUse(m); }).catch(() => {}); return () => { alive = false; }; }, [provider, value, list]);
  // The live list can still be on its way when the panel opens (it is asked once per run): keep looking for it a few seconds.
  useEffect(() => { if (options.length) { setList(options); return; } let alive = true; let tries = 0; const look = () => { void window.desktop.voiceStatus().then((st) => { if (!alive) return; const l = st.voiceModels[provider]; if (l.length) setList(l); else if (tries++ < 14) setTimeout(look, 700); }).catch(() => {}); }; look(); return () => { alive = false; }; }, [provider, options]);
  const shown = list.find((o) => o.id === value)?.id ?? list.find((o) => o.resolved === value)?.id ?? ''; const known = !!shown; /* a saved wire id (claude-sonnet-5) shows as the alias that stands for it (sonnet), so the selector never claims automatic while Sonnet is in use */
  return <label>{t('app.settings.voice.modelFor', { provider: PROVIDER_LABEL[provider] })}<em>{t('app.settings.voice.inUse', { model: inUse ? (list.find((o) => o.id === inUse) ?? list.find((o) => o.resolved === inUse))?.label ?? inUse : '…' })}</em>
    <select value={shown} onChange={(e) => onChange(e.target.value)}><option value="">{list.length ? t('app.settings.voice.modelAuto') : t('app.settings.voice.modelAutoLoading')}</option>{list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}{value && !known && list.length > 0 && <option value={value} disabled>{t('app.settings.voice.modelGone', { model: value })}</option>}</select></label>;
}

/** The in-app name question (Electron has no prompt()): a new board's name. */
function NameBox({ title, hint, placeholder, onDone }: { title: string; hint?: string; placeholder?: string; onDone: (name: string | null) => void }) {
  const [v, setV] = useState('');
  return (
    <div className="overlay" onClick={() => onDone(null)}>
      <form className="modal namebox" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (v.trim()) onDone(v.trim()); }}>
        <h2>{title}</h2>
        {hint && <p className="muted">{hint}</p>}
        <input autoFocus value={v} placeholder={placeholder} spellCheck={false} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') onDone(null); }} />
        <div className="namebox-btns"><button type="button" onClick={() => onDone(null)}>{t('common.cancel')}</button><button type="submit" className="go" disabled={!v.trim()}>{t('app.namebox.create')}</button></div>
      </form>
    </div>
  );
}
