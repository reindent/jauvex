// The spoken voice on Linux (macOS speaks with `say`): Kokoro-82M through kokoro-js, kept warm in a process of its own, as whisper-server
// keeps Whisper. The app starts it with Electron's own Node (ELECTRON_RUN_AS_NODE=1 <electron> kokoro/server.mjs <models folder>) and talks
// to it in JSON lines on stdin and stdout, not over a port: two copies of an app on one machine, or two apps, never meet on a taken port,
// and the process ends with its pipe when the app does.
//   in:  {"id":1,"text":"...","voice":"af_heart","speed":1}   a line to render, of any length (voice '' = the default, af_heart)
//        {"cancel":true}                                       the user spoke: every line still waiting is dropped, and the one being
//                                                               rendered stops at its next sentence
//   out: {"ready":true,"voices":["af_heart|en_US",...]}         once, when the model is loaded and has rendered one word
//        {"id":1,"wav":"<base64>"}                              24 kHz mono WAV (32-bit float; the window decodes it as it does `say`'s)
//        {"id":1,"error":"..."}                                 that line could not be rendered, or was dropped
//        {"error":"..."}                                        the model could not be loaded; the process then ends
// The model is read from <models folder>/kokoro (scripts/models.sh fetches it, checked), never from the network; the voices come with
// the kokoro-js package.
import { KokoroTTS, TextSplitterStream } from 'kokoro-js';
import { env, RawAudio, StyleTextToSpeech2Model, AutoTokenizer } from '@huggingface/transformers';
import { createInterface } from 'node:readline';
import { speakable } from './speakable.mjs';

const out = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
// Only the protocol on stdout: the libraries' own messages go to stderr.
console.log = console.info = console.warn = (...a) => process.stderr.write(`${a.join(' ')}\n`);

const DEFAULT_VOICE = 'af_heart';
env.localModelPath = process.argv[2] || 'models';
env.allowRemoteModels = false;
// onnxruntime keeps a memory arena that never shrinks and grows by doubling its next block, and here malloc is Chromium's (Electron's Node,
// ELECTRON_RUN_AS_NODE), which stops the process on purpose (SIGTRAP) when asked for 2 GiB or more at once, where Node's would hand it over:
// after minutes of sentences the arena could ask for its next block, exactly 2 GiB, and the voice process would die with a crash report
// in the app's name. Without the arena, and without the memory pattern's one block per render, each tensor is
// allocated as a render needs it and freed after. KokoroTTS.from_pretrained passes no session options: the same two loads, with them.
const SESSION = { enableCpuMemArena: false, enableMemPattern: false };
let tts;
try {
  const [model, tokenizer] = await Promise.all([StyleTextToSpeech2Model.from_pretrained('kokoro', { dtype: 'fp32', device: 'cpu', session_options: SESSION }), AutoTokenizer.from_pretrained('kokoro')]);
  tts = new KokoroTTS(model, tokenizer);
  await tts.generate('Hi.', { voice: DEFAULT_VOICE }); // the first render is slow: done before the app counts on it
} catch (e) { out({ error: `Kokoro could not load its model from ${env.localModelPath}/kokoro: ${e?.message ?? e}` }); process.exit(1); }
const voices = Object.entries(tts.voices).map(([id, v]) => `${id}|${v.language === 'en-gb' ? 'en_GB' : 'en_US'}`);
out({ ready: true, voices });

// A line a sentence at a time: one generate() reads at most 510 tokens and drops the rest without a word, and the app hands over a whole spoken
// line, so a long voice summary stopped halfway. kokoro-js's own splitter cuts the line into sentences, which its stream() renders one by one,
// joined with a short silence; a sentence still too long for the model is said a few clauses at a time (a clause still too long, a few words
// at a time). A barge-in stops the line at its next sentence, so what is said next does not wait behind the rest of it.
const SENTENCE_GAP = 0.28, CLAUSE_GAP = 0.1; // seconds of silence after a sentence, and between the parts of a long one
const MAX_PHONEMES = 400; // Kokoro reads at most 510 tokens, about one a phoneme
const silence = (seconds) => new Float32Array(Math.round(24000 * seconds));
async function english(text, voice, speed) {
  const at = cancels; const parts = []; const split = new TextSplitterStream(); split.push(text); split.close();
  for await (const { text: sentence, phonemes, audio } of tts.stream(split, { voice, speed })) {
    if (cancels !== at) return null;
    if (tts.tokenizer(phonemes).input_ids.dims.at(-1) <= 512) { parts.push(audio.audio, silence(SENTENCE_GAP)); continue; } // whole, as rendered
    const fit = Math.max(20, Math.floor((MAX_PHONEMES * sentence.length) / phonemes.length)); // the characters that fit, at this sentence's rate
    const words = (c) => c.split(/\s+/).reduce((all, w) => { const last = all.at(-1); if (last !== undefined && last.length + 1 + w.length <= fit) all[all.length - 1] = `${last} ${w}`; else all.push(w); return all; }, []);
    let group = ''; // the sentence's clauses, together while they fit the model
    for (const c of sentence.split(/(?<=[,;:])\s+/).flatMap((c) => (c.length <= fit ? [c] : words(c)))) {
      if (group && group.length + 1 + c.length > fit) { if (cancels !== at) return null; parts.push((await tts.generate(group, { voice, speed })).audio, silence(CLAUSE_GAP)); group = c; } else group = group ? `${group} ${c}` : c;
    }
    if (group) parts.push((await tts.generate(group, { voice, speed })).audio, silence(SENTENCE_GAP));
  }
  return joined(parts);
}
/** A line's parts, each followed by its silence, as one sound: none after the last, and a moment of silence for a line with nothing to say. */
function joined(parts) {
  parts.pop(); // no silence after the last sentence
  if (!parts.length) parts.push(silence(0.05)); // nothing to say (only marks, or empty): a moment of silence, never an empty sound
  const all = new Float32Array(parts.reduce((k, p) => k + p.length, 0)); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  return new RawAudio(all, 24000);
}

// One line at a time, in order; a cancel empties the queue, and the line being rendered stops at its next sentence (the app drops it).
let queue = [];
let cancels = 0; // how many times the user spoke over the voice: a line rendering when it changes stops
let busy = false;
async function next() {
  if (busy) return; const job = queue.shift(); if (!job) return; busy = true;
  try {
    const voice = job.voice && tts.voices[job.voice] ? job.voice : DEFAULT_VOICE;
    const speed = Math.min(2, Math.max(0.5, Number(job.speed) || 1));
    const audio = await english(speakable(job.text ?? ''), voice, speed); // "Mmm" said as a sound, not spelled (speakable.mjs)
    out(audio ? { id: job.id, wav: Buffer.from(audio.toWav()).toString('base64') } : { id: job.id, error: 'cancelled' });
  } catch (e) { out({ id: job.id, error: String(e?.message ?? e) }); }
  busy = false; void next();
}
createInterface({ input: process.stdin }).on('line', (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.cancel) { cancels++; for (const j of queue) out({ id: j.id, error: 'cancelled' }); queue = []; return; }
  queue.push(m); void next();
}).on('close', () => process.exit(0));
