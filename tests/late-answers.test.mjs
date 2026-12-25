/* What becomes of words when GitHub's answers are behind what is written there, when an agent moves a new note before its first answer has
   come, when the day stands open in two tabs, and which text two versions are taken to go on from (the last fresh review, 2026-12-24). */
import * as H from './harness.mjs';
import { tab, device, hold, noSignal, API, PHONE, CORS, said, text, path, footer, until, at, go, drafts, none, type, saved, agent, moves, reading, putting, lose, signal, scenes, today, NEW, KINDS, FILES, times, better, clear } from './saving.mjs';
const t = H.suite('late-answers'), J = JSON.stringify, scene = scenes(t); await H.start();

/* ===== GitHub's answers may be some seconds behind what was written ===== */
// For `ms` after a write lands, reads of that file are answered as before it; writes are judged by what is really there.
async function behind(c, gh, ms) {
  const old = {}; let on = true;
  await c.route(API, r => {
    const q = r.request(), file = decodeURIComponent(/\/contents\/([^?]+)/.exec(q.url())?.[1] || ''), o = old[file]; if (!file) return r.fallback();
    if (q.method() === 'PUT') { if (on && !(o && Date.now() < o.until)) old[file] = { was: gh.files[file], until: Date.now() + ms }; return r.fallback(); } if (q.method() !== 'GET' || !o || Date.now() >= o.until) return r.fallback();
    const now = gh.files[file], had = file in gh.files; if (o.was === undefined) delete gh.files[file]; else gh.files[file] = o.was; const done = c.answers['api.github.com'](r); if (had) gh.files[file] = now; else delete gh.files[file]; return done;   // it reads the files at once
  });
  return { stop() { on = false; } };
}
for (const [kind, open, first] of KINDS) for (const [how, more] of [['nothing more typed', ''], ['typed on in the same line', ' and bread'], ['typed on in the next line', '\nCall Sam'], ['the word changed', null]]) for (const left of [false, true]) await scene(`GitHub is behind: ${kind}, ${how}, ${left ? 'left' : 'open'}`, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting); await open(p); await H.settle(p, 200); const late = await behind(c, gh, 1500); lost.next(1); await type(p, first); await until(p, () => lost.n > 0); late.stop(); const it = await path(p); if (more) await type(p, more); if (more === null) await H.setEditor(p, better(await text(p))); if (left) await go(p, 'B.md');
  t.check(`${kind}: the answer was lost, and GitHub shows the text from before for a moment; ${how}, ${left ? 'and left' : 'and open'}: saved once, and no conflict with oneself`, await until(p, async () => (gh.files[it] || '').endsWith('\n' + (more === null ? better(first) : first + more)) && await clear(p) && !await p.evaluate(() => saving || saveAgain.size), 9000) && times(gh.files[it], first.split(' ').pop()) === 1, J([gh.files[it], await drafts(p), await said(p)])); await c.close();
});
// GitHub has two answers for a new file whose name is taken, 409 and 422; which one it gives is not said: https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents
// Its history is behind too: there is nothing to tell this page that its own note is on its way.
for (const left of [false, true]) await scene('GitHub is behind, and says 422: ' + (left ? 'left' : 'open'), async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting); let n = 0, end = Infinity; await c.route(API, r => /commits\?.*path=Idea/.test(r.request().url()) && Date.now() < end ? r.fulfill({ headers: CORS, json: [] }) : r.fallback()); await c.route(API, r => putting(r.request()) && 'Idea.md' in gh.files && !r.request().postDataJSON().sha ? (n++, r.fulfill({ status: 422, headers: CORS, json: { message: 'Invalid request.' } })) : r.fallback()); await NEW(p); await H.settle(p, 200); const late = await behind(c, gh, 1500); lost.next(1); await type(p, 'my idea'); await until(p, () => lost.n > 0); late.stop(); end = Date.now() + 1500; if (left) await go(p, 'B.md');
  t.check(`a new note's answer was lost, GitHub does not show it yet and refuses it a second time with 422 (${left ? 'left' : 'open'}): saved once, and nobody is told of trouble`, await until(p, async () => none(await drafts(p)) && !await p.evaluate(() => saving || saveAgain.size || Object.keys(pinBusy).length), 9000) && n > 0 && gh.files['Idea.md'] === '# Idea\n\nmy idea' && !/Invalid|not saved|onflict|merged/i.test(await said(p) + await footer(p)), J([n, gh.files['Idea.md'], await drafts(p), await said(p), await footer(p)])); await c.close();
});

/* ===== a new note that an agent moves before this page has heard of its first save ===== */
for (const how of ['nothing more typed', 'more typed', 'left']) await scene('A new note, moved: ' + how, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await NEW(p); await type(p, 'my idea'); await until(p, () => lost.n > 0); cut.lost(); await p.waitForTimeout(200); if (how === 'more typed') await type(p, ', and more'); if (how === 'left') await go(p, 'B.md'); await p.waitForTimeout(200); moves(gh, 'Idea.md', 'Ideas/Idea.md'); cut.back(); await signal(p);
  const want = how === 'more typed' ? 'my idea, and more' : 'my idea', good = await until(p, async () => (gh.files['Ideas/Idea.md'] || '').endsWith(want) && none(await drafts(p)) && (how === 'left' || await path(p) === 'Ideas/Idea.md')); await p.waitForTimeout(500);
  t.check(`a new note whose first save got no answer is moved by an agent (${how}): it is followed, and not made a second time`, good && !('Idea.md' in gh.files) && times(gh.files['Ideas/Idea.md'], 'my idea') === 1, J([gh.files, await path(p), await drafts(p), await said(p)])); await c.close();
});

await scene('A new note, moved, while the next one is on its way', async () => {   // its save asks GitHub first, finds it moved, and another note has been chosen meanwhile
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await NEW(p); await type(p, 'my idea'); await until(p, () => lost.n > 0); cut.lost(); await p.waitForTimeout(200); moves(gh, 'Idea.md', 'Ideas/Idea.md'); gh.files['New.md'] = '# New\n'; gh.touch('Agent', agent); const next = await hold(c, reading('New.md')), ask = await hold(c, reading('Idea.md')); cut.back(); await signal(p); await until(p, () => ask.n > 0);
  await p.evaluate(() => { openFile('New.md'); }); await until(p, () => next.n > 0); ask.free(); await p.waitForTimeout(400); next.free(); const there = await at(p, 'New.md'); await saved(p); const kept = await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => [k, localStorage[k]]));
  t.check('a new note was moved before its first answer, and another note is chosen while its save looks for it: saved once in its new place, and nothing is left under its old name', there && none(kept) && !('Idea.md' in gh.files) && gh.files['Ideas/Idea.md'] === '# Idea\n\nmy idea', J([gh.files, kept, await path(p), await said(p)])); await c.close();
});

/* ===== Today in two tabs ===== */
for (const more of [' and bread', '\nPay rent']) await scene('Two tabs, begun without a signal: ' + J(more), async () => {
  const { gh, c, p: a } = await device(FILES), b = await tab(c), cut = await noSignal(c); await today(a); await type(a, 'Buy milk'); await a.waitForTimeout(300); await today(b); await b.waitForTimeout(300); const day = await path(a); cut.back(); await signal(a); await until(a, () => /milk/.test(gh.files[day])); await saved(a); await signal(b); await type(b, more);
  t.check(`the day begun in one tab without a signal, and gone on with in another (${J(more)}): every word once`, await until(b, async () => (gh.files[day] || '').endsWith('Buy milk' + more) && !await b.evaluate(() => dirty() || saving)) && times(gh.files[day], 'Buy milk') === 1, J([gh.files[day], await said(b)])); await c.close();
});
await scene('Two tabs, with a signal', async () => {
  const { gh, c, p: a } = await device(FILES), b = await tab(c); await a.evaluate(() => { AUTOSAVE_MS = 900; }); await today(a); await type(a, 'Call Ana'); await today(b); await H.settle(b, 200); const day = await path(a); await until(a, () => /Ana/.test(gh.files[day])); await type(a, '\nBuy milk'); await until(a, () => /milk/.test(gh.files[day])); await saved(a); await type(b, '\nPay rent');
  t.check('the day open in two tabs, words in both: every word once', await until(b, () => gh.files[day].endsWith('\n\nCall Ana\nBuy milk\nPay rent')), J([gh.files[day], await said(b)])); await c.close();
});

/* ===== what both sides go on from ===== */
await scene('Which text both sides go on from', async () => {
  const { c, p } = await device(FILES), way = (was, sent, mine, theirs, begun) => p.evaluate(([was, sent, mine, theirs, begun]) => { unheard['x.md'] = sent; const r = together('x.md', was, mine, theirs, begun); delete unheard['x.md']; return r; }, [was, sent, mine, theirs, begun]);
  t.check('words that were sent and then taken out again do not come back with somebody else’s', await way('a\n', ['a\nmine\n'], 'a\n', 'a\nmine\ntheirs\n') === 'a\ntheirs\n', await way('a\n', ['a\nmine\n'], 'a\n', 'a\nmine\ntheirs\n'));
  const is = async (name, want, ...x) => { const got = await way(...x); t.check(name, got === want, J(got)); };
  await is('if GitHub shows no trace of what was sent, and something else in its place, it is asked', null, 'a\n', ['a\nmine\n'], 'a\nmine\nmore\n', 'a\n!\n');
  await is('words written into an empty line of a template, and an empty line that somebody else put there: they are there once', '# D\n\n## Notes\nBuy milk and bread\n\nAgent\n## Tasks\n', '# D\n\n## Notes\n\n## Tasks\n', ['# D\n\n## Notes\nBuy milk\n## Tasks\n'], '# D\n\n## Notes\nBuy milk and bread\n## Tasks\n', '# D\n\n## Notes\nBuy milk\n\nAgent\n## Tasks\n');
  await is('an empty template', 'Buy milk\nAgent\nCall Sam', '', ['Buy milk'], 'Buy milk\nCall Sam', 'Buy milk\nAgent\n', true);
  await is('a line taken out, and GitHub still has it: that save has not arrived', 'a\nc\nd\n', 'a\nb\n', ['a\n'], 'a\nc\n', 'a\nb\nd\n');
  await is('the day, begun on two devices: a line that was written on in stays whole', '# D\n\nBuy milk and bread\nCall Sam\nAgent', '# D\n\n', ['# D\n\nBuy milk'], '# D\n\nBuy milk and bread\nCall Sam', '# D\n\nBuy milk\nAgent\n', true);
  await is('the same line written on in on both: it is there twice, whole, and nobody is asked', '# D\n\nBuy milk, eggs\nBuy milk and bread', '# D\n\n', ['# D\n\nBuy milk'], '# D\n\nBuy milk and bread', '# D\n\nBuy milk, eggs\n', true);
  await is('two empty lines at the end of the template, one used by each', '# D\n\nAgent\nBuy milk', '# D\n\n', [], '# D\n\nBuy milk', '# D\n\nAgent', true);
  await is('a new note, and somebody else has made one of that name: it is asked', null, '\u0000', [], '# Idea\n\nmine', '# Idea\n\ntheirs', true);
  await is('Enter alone, while somebody else put in an empty line elsewhere: the line one is on stays', 'x\n\na\nb\n\n', 'a\nb\n', [], 'a\nb\n\n', 'x\n\na\nb\n');
  await is('an empty line that was only taken out is not taken for one that GitHub has taken out too', 'a\nb\nc\nAgent\n', 'a\n\nb\nc\n', [], 'a\nb\nc\n', 'a\n\nb\nc\nAgent\n');
  await is('all that stands here is on GitHub, below a line of somebody else’s: there is nothing left to save', 'a\nAgent\nmine\n', 'a\n', [], 'a\nmine\n', 'a\nAgent\nmine\n');
  await is('one version begins with the other: the longer one has everything', 'a\nBuy milk and bread\n', 'a\n', [], 'a\nBuy milk', 'a\nBuy milk and bread\n');
  await is('but not if that is because something was taken out', null, 'a\nb\nc\n', [], 'a\nb\nc, too\nd\n', 'a\n');
  t.check('the later of two texts that were sent, if both are there', await way('a\n', ['a\none\n', 'a\none\ntwo\n'], 'a\none\ntwo\nthree\n', 'a\none\ntwo\ntheirs\n', true) === 'a\none\ntwo\ntheirs\nthree\n', await way('a\n', ['a\none\n', 'a\none\ntwo\n'], 'a\none\ntwo\nthree\n', 'a\none\ntwo\ntheirs\n', true));
  t.check('the earlier one, if only that got there', await way('a\n', ['a\none\n', 'a\ntwo\n'], 'a\ntwo, too\n', 'a\none\n') === 'a\ntwo, too\n', await way('a\n', ['a\none\n', 'a\ntwo\n'], 'a\ntwo, too\n', 'a\none\n'));
  t.check('a line that stands there already is no proof: written a second time, it is kept', await way('milk\n', [], 'milk\nmilk\n', 'bread\nmilk\n') === 'bread\nmilk\nmilk\n', await way('milk\n', [], 'milk\nmilk\n', 'bread\nmilk\n')); await c.close();
});

await H.stop(); t.finish();
