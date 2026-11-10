// Which text a stretch of speech keeps (shared/transcript.ts): the pass over the whole stretch, unless it heard nothing (the pass with the most
// words used to win, a retry at a higher temperature included, and invented words won with it); then its fullest earlier pass.
let failed = 0; const check = (name: string, ok: boolean, got = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${got ? `: ${got}` : ''}`); if (!ok) failed++; };
const { pickTranscript, wakeMatch } = await import('../shared/transcript.ts');
const earlier = "We can wait. And if we open a second shop that is maybe in the north, then we'll keep the same prices for now.";
check('the pass over the whole stretch is kept, even with fewer words than an earlier pass of it', pickTranscript('We can wait.', earlier).text === 'We can wait.');
check('...and never loses to an earlier pass for having fewer words', pickTranscript('I', earlier).by === 'final pass');
check('a whole-stretch pass that heard nothing keeps the earlier pass', pickTranscript('', earlier).by === 'earlier pass' && pickTranscript(' ', earlier).text === earlier);
check('nothing heard in either: nothing kept', pickTranscript('', null).text === '' && pickTranscript('', '').text === '');
const yes = ['Hey Jauvex.', 'Hey, Jev, X.', 'hey javex', 'Hey Jovex!', 'Hey, Jauvex', 'Hey Jauvex, are you there?'];
const no = ['Hey, how are you?', 'Hey there.', 'Okay.', 'Jauvex is great, now please fix the failing build in the homepage', 'Hey Jeff.', ''];
check('the wake phrase is heard by sound, the way the small model spells it', yes.every((h) => wakeMatch(h, 'Hey Jauvex')), JSON.stringify(yes.filter((h) => !wakeMatch(h, 'Hey Jauvex'))));
check('and other words are not', no.every((h) => !wakeMatch(h, 'Hey Jauvex')), JSON.stringify(no.filter((h) => wakeMatch(h, 'Hey Jauvex'))));
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
