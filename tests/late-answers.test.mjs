/* What becomes of words when GitHub's answers are behind what is written there, when an agent moves a new note before its first answer has
   come, when the day stands open in two tabs, and which text two versions are taken to go on from (the last fresh review, 2026-12-24). */
import * as H from './harness.mjs';
import { tab, device, hold, noSignal, API, PHONE, CORS, said, text, path, footer, until, at, go, drafts, none, type, saved, agent, moves, edits, reading, putting, listing, lose, fails, killed, quick, real, signal, scenes, today, NEW, OLD, KINDS, FILES, times, better, clear } from './saving.mjs';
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
// Two saves close together: the first was confirmed, the second got there and its answer is lost. GitHub refuses the next try and still shows the text from before both: nobody has
// taken anything out (review of 05eb95a, 2026-12-25: a word that was "Saved" was gone from GitHub again).
for (const how of ['left', 'opened and left again', 'open', 'typed on in']) for (const long of [false, true]) await scene(`Two saves, and GitHub is behind: ${how}, ${long ? 'long' : 'short'}`, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), want = how === 'typed on in' ? ['WORD ONE', 'word two', 'three'] : ['WORD ONE', 'word two']; await go(p, 'A.md'); await behind(c, gh, 3700); await type(p, 'WORD ONE'); await until(p, () => p.evaluate(() => !saving && !dirty()));
  if (long) await p.evaluate(() => { written['A.md'].at -= 4e4; }); lost.next(1); await type(p, '\nword two'); if (/left/.test(how)) await p.evaluate(() => { goHome(); }); await until(p, () => lost.n > 0); if (/again/.test(how)) { await go(p, 'A.md'); await p.evaluate(() => { goHome(); }); } if (how === 'typed on in') await type(p, '\nthree'); if (!/left/.test(how)) await signal(p);
  const asks = long && how === 'typed on in', there = await until(p, async () => { const kept = await drafts(p); return want.every(w => (gh.files['A.md'] + (asks ? J(kept) : '')).includes(w)) && (asks ? /^Conflict/.test(await said(p)) : none(kept)); }, 12000); await p.waitForTimeout(700); const had = gh.history.map(x => /WORD ONE/.test(x.files['A.md'])), kept = had.lastIndexOf(false) < had.indexOf(true);
  t.check(`two saves close together, the second one's answer lost, GitHub ${long ? 'more than half a minute' : 'some seconds'} behind (${how}): what was saved is never gone from GitHub, and ${asks ? 'what was typed since is kept, if it has to ask' : 'no conflict with oneself'}`, there && kept && ['WORD ONE', 'word two'].every(w => times(gh.files['A.md'], w) === 1) && (asks || /left/.test(how) || await clear(p)), J([had, gh.files['A.md'], await drafts(p), await said(p)])); await c.close();
});
// GitHub refuses a save, and shows nothing but the text from before this page's own last one: it is late, or somebody has put that text back. Which of the two, it says half a minute later.
for (const left of [false, true]) for (const put of [false, true]) await scene(`Refused, and nothing new to see: ${put ? 'put back by an agent' : 'GitHub is late'}, ${left ? 'left' : 'open'}`, async () => {
  const { gh, c, p } = await device({ ...FILES, 'A.md': '# A\n\none' }, PHONE), lost = await (put ? fails : lose)(c, putting), heard = new Set(); await go(p, 'A.md'); if (!put) await behind(c, gh, 8000); await type(p, '\nWORD'); await until(p, () => p.evaluate(() => !saving && !dirty())); if (put) edits(gh, 'A.md', x => x.replace('\nWORD', ''));
  lost.next(1); await type(p, '\nthree'); if (left) await p.evaluate(() => { goHome(); }); await until(p, () => lost.n > 0); if (!left) await signal(p); const told = await until(p, async () => { heard.add(await said(p)); return /does not show your last save/.test(await said(p)); }, 9000), kept = Object.values(await drafts(p)), foot = left ? 'try Save again' : await footer(p); if (put) await p.evaluate(() => { written['A.md'].at -= 3e4; });
  const want = put ? '# A\n\none\nthree' : '# A\n\none\nWORD\nthree', good = await until(p, async () => { heard.add(await said(p)); return gh.files['A.md'] === want && await clear(p); }, 14000);
  t.check(`GitHub refuses a save and shows only the text from before the last one (${put ? 'an agent has put it back' : 'it is late'}, ${left ? 'left' : 'open'}): that is said, and it is saved when GitHub is clear about it`, told && /try Save again/.test(foot) && kept.some(x => x.endsWith('three')) && good && ![...heard].some(x => /onflict|same place/.test(x)), J([told, foot, kept, gh.files['A.md'], await drafts(p), [...heard]])); await c.close();
});
// An agent writes just before each of its tries: then it is GitHub that is ahead, not behind.
await scene('Refused again and again, by something newer each time', async () => {
  const { gh, c, p } = await device({ ...FILES, 'A.md': '# A\n\none' }, PHONE), heard = new Set(); let on = false, n = 0; await c.route(API, r => { if (on && putting(r.request())) edits(gh, 'A.md', x => x.replace('# A', '# A' + ++n)); return r.fallback(); });
  await go(p, 'A.md'); await type(p, '\nWORD'); await until(p, () => /WORD/.test(gh.files['A.md'])); await saved(p); on = true; await type(p, '\nthree'); const told = await until(p, async () => { heard.add(await said(p)); return /onflict/.test(await said(p)); }, 9000); on = false;
  t.check('an agent writes just before each try: that is not called GitHub being behind', told && n > 3 && ![...heard].some(x => /does not show/.test(x)), J([n, [...heard]])); await p.evaluate(() => { saveNow(); });
  t.check('and Save puts everything together', await until(p, async () => /^# A\d+\n\none\nWORD\nthree$/.test(gh.files['A.md']) && await clear(p)), J([gh.files['A.md'], await said(p)])); await c.close();
});
// Another repository is chosen while the page waits for GitHub: what it says there is about a note nobody sees any more.
for (const how of ['between two tries', 'before the first answer', 'before the first answer, and that is an error']) await scene('Another repository chosen during a save: ' + how, async () => {
  const repo = name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true }), { gh, c, p } = await device(FILES, { gh: { repos: [repo('obsidian-vault'), repo('team-notes')] } }), heard = new Set(), was = FILES['A.md']; let puts = 0; const bad = await fails(c, putting), put = how === 'between two tries' ? null : await hold(c, putting); if (/error/.test(how)) bad.next(1); await c.route(API, r => { if (putting(r.request())) puts++; if (put || !puts || !reading('A.md')(r.request())) return r.fallback(); const now = gh.files['A.md']; gh.files['A.md'] = was; const done = c.answers['api.github.com'](r); gh.files['A.md'] = now; return done; });
  const choose = async name => { if (!await H.dialogOpen(p)) await p.click('#btn-settings'); await p.waitForSelector('#f-save:not([disabled])'); await p.selectOption('#f-repo', { label: 'roldaof/' + name }); await p.click('#f-save'); await p.waitForFunction(name => cfg.repo === name && !document.getElementById('settings').open && treeState === 'ok', name); };
  await choose('obsidian-vault'); await go(p, 'A.md'); await H.settle(p, 200); await real(p); edits(gh, 'A.md', x => x + '\nfrom the agent'); await type(p, 'mine'); await until(p, () => put ? put.n > 0 : puts > 1); await choose('team-notes'); put?.free(); await until(p, async () => { heard.add(await said(p)); return false; }, 4000);
  t.check(`another repository is chosen while a save is being refused (${how}): it says what is not saved, and where, and speaks of no conflict`, [...heard].includes('Not saved: A.md in roldaof/obsidian-vault. Your text is kept there as a draft.') && ![...heard].some(x => /onflict|unavailable/.test(x)) && await p.evaluate(() => !unheard['A.md']), J([[...heard], await p.evaluate(() => unheard['A.md'])])); await choose('obsidian-vault'); await go(p, 'A.md'); await H.settle(p, 200);
  t.check('and back there the words are in the note', /mine/.test(await text(p)), J([await text(p), await said(p)])); await c.close();
});
for (const [what, start, find, keys, words] of [['a new paragraph', '# A\n\nFirst.\n\nLast.\n', 'First.', ['Enter', 'Enter'], 'In between.'], ['an empty line taken out', '# A\n\nFirst.\n\nLast.\n', '\nLast.', ['Backspace'], 'And ']]) await scene('GitHub is behind, and only an empty line was sent: ' + what, async () => {
  const { gh, c, p } = await device({ ...FILES, 'A.md': start }, PHONE), lost = await lose(c, putting); await go(p, 'A.md'); await H.settle(p, 200); const late = await behind(c, gh, 1500); await p.evaluate(x => { readView(false); editor.focus(); const ta = document.getElementById('cm-stub'), i = ta.value.indexOf(x) + x.length - (x[0] === '\n' ? 5 : 0); ta.setSelectionRange(i, i); }, find);
  lost.next(1); for (const k of keys) await p.keyboard.press(k); await until(p, () => lost.n > 0); late.stop(); const sent = gh.files['A.md']; await p.keyboard.type(words); const mine = await text(p); await signal(p);
  t.check(`${what}, the answer lost, and words written there while GitHub is behind: no conflict with oneself`, sent !== start && mine.includes(words) && await until(p, async () => gh.files['A.md'] === mine && await clear(p), 9000), J([sent, mine, gh.files['A.md'], await said(p)])); await c.close();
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

// The agent has written in it as well, in the same commit.
await scene('A new note, moved and written in at once', async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); lost.next(1); await NEW(p); await type(p, 'my idea\nfor the garden'); await until(p, () => lost.n > 0); cut.lost(); await p.waitForTimeout(200); moves(gh, 'Idea.md', 'Ideas/Idea.md', x => '#plan\n' + x); cut.back(); await signal(p);
  t.check('a new note whose first save got no answer is moved and added to by an agent, in one commit: it is followed', await until(p, async () => await path(p) === 'Ideas/Idea.md' && none(await drafts(p))) && !('Idea.md' in gh.files) && gh.files['Ideas/Idea.md'] === '#plan\n# Idea\n\nmy idea\nfor the garden', J([gh.files, await path(p), await drafts(p), await said(p)])); await c.close();
});

/* ===== a note that GitHub does not show yet, or not any more (the same review) ===== */
// GitHub shows neither the note nor its place in the list: what is there is answered as before it was made, until `show` is called. Every request is counted.
async function unseen(c, gh, file) {
  let on = false, n = 0; await c.route(API, r => { n++; if (!on || r.request().method() !== 'GET' || !(file in gh.files)) return r.fallback(); const now = gh.files[file]; delete gh.files[file]; const done = c.answers['api.github.com'](r); gh.files[file] = now; return done; });
  return { hide() { on = true; n = 0; }, show() { on = false; }, get n() { return n; } };
}
for (const how of ['the answer to the second save is lost', 'an agent writes in it']) await scene('A new note GitHub does not show yet: ' + how, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), not = await unseen(c, gh, 'Idea.md'); await NEW(p); await type(p, 'WORD ONE'); await until(p, () => /WORD ONE/.test(gh.files['Idea.md'] || '')); await saved(p); not.hide(); if (/agent/.test(how)) edits(gh, 'Idea.md', x => x.replace('# Idea', '# Idea #plan')); else lost.next(1); await type(p, '\nword two'); await p.waitForTimeout(400); for (let i = 0; i < 3; i++) { await signal(p); await p.waitForTimeout(500); }
  const n = not.n; not.show(); await signal(p); t.check(`a new note that GitHub does not show for two seconds (${how}): it is not asked for without a pause`, n < 60, String(n)); const all = (/agent/.test(how) ? '# Idea #plan' : '# Idea') + '\n\nWORD ONE\nword two';
  t.check(`and then everything is there, and no conflict with oneself (${how})`, await until(p, async () => gh.files['Idea.md'] === all && await text(p) === all && await path(p) === 'Idea.md' && await clear(p), 9000), J([gh.files, await text(p), await path(p), await drafts(p), await said(p)])); await c.close();
});
// It shows it only after five seconds: that is no reason to say it is gone, nor to wait half a minute.
await scene('A new note GitHub does not show for five seconds', async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), not = await unseen(c, gh, 'Idea.md'), heard = new Set(), all = '# Idea\n\nWORD ONE\nword two'; await NEW(p); await type(p, 'WORD ONE'); await until(p, () => /WORD ONE/.test(gh.files['Idea.md'] || '')); await saved(p); not.hide(); lost.next(1); await type(p, '\nword two'); await until(p, () => lost.n > 0); await real(p); await signal(p);
  await until(p, async () => { heard.add(await said(p)); return false; }, 5000); const n = not.n; not.show(); const T0 = Date.now(), good = await until(p, async () => { heard.add(await said(p)); return gh.files['Idea.md'] === all && await footer(p) === 'Saved' && await clear(p); }, 9000);
  t.check('a new note GitHub does not show for five seconds: it is not called gone, and is saved some seconds after GitHub shows it', good && n < 40 && !/no longer there|deleted|moved|onflict/.test([...heard].join()), J([Date.now() - T0, n, [...heard], await footer(p)])); await c.close();
});
for (const how of ['open', 'left', 'typed on in']) for (const got of [true, false]) await scene(`A note moved within the half minute after a save: ${how}, ${got}`, async () => {   // its next save got there or did not; there was no answer either way
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting), bad = await fails(c, putting); await go(p, 'A.md'); await type(p, 'WORD ONE'); await until(p, () => /WORD ONE/.test(gh.files['A.md'])); await saved(p); (got ? lost : bad).next(1); await type(p, '\nword two'); await until(p, () => lost.n + bad.n > 0); moves(gh, 'A.md', 'Sorted/A.md'); if (how === 'left') await go(p, 'B.md'); if (how === 'typed on in') await type(p, '\nthree'); await signal(p); const T0 = Date.now();
  const want = '# A\n\nWORD ONE\nword two' + (how === 'typed on in' ? '\nthree' : ''), good = await until(p, async () => gh.files['Sorted/A.md'] === want && none(await drafts(p)) && (how === 'left' || await path(p) === 'Sorted/A.md' && await text(p) === want), 8000);
  t.check(`an agent moves a note whose last save ${got ? 'got there without an answer' : 'did not get there'}, seconds after the one before (${how}): it is followed at once`, good && !('A.md' in gh.files), J([Date.now() - T0, gh.files, await path(p), await drafts(p), await said(p)])); await c.close();
});
// A move replaces nothing at the new place: what the list has there is GitHub's, not an old version (random session 9114, 2026-12-25).
for (const how of ['open', 'left']) await scene('Changed and moved by an agent, and the list says so already: ' + how, async () => {
  const { gh, c, p } = await device(FILES, PHONE), cut = await noSignal(c); cut.back(); await go(p, 'A.md'); await type(p, 'WORD ONE'); await until(p, () => /WORD ONE/.test(gh.files['A.md'])); await saved(p); cut.lost(); await type(p, '\nword two'); await until(p, () => p.evaluate(() => !!unheard['A.md'] && !saving)); if (how === 'left') { await go(p, 'B.md'); await p.waitForTimeout(300); }
  edits(gh, 'A.md', x => x.replace('# A', '# A #plan')); moves(gh, 'A.md', 'Sorted/A.md'); cut.back(); await signal(p);
  t.check(`an agent writes in a note and moves it while its last save has no answer (${how}): the words go into what the agent made of it, at once`, await until(p, async () => gh.files['Sorted/A.md'] === '# A #plan\n\nWORD ONE\nword two' && none(await drafts(p)), 6000) && !('A.md' in gh.files) && !/onflict|not saved/i.test(await said(p)), J([gh.files, await drafts(p), await said(p)])); await c.close();
});
for (const [kind, open, file] of [['a new note', NEW, 'Idea.md'], ['a note that was there', p => go(p, 'A.md'), 'A.md']]) await scene(`Left while its save looks for it: ${kind}`, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting); await open(p); lost.next(1); await type(p, 'my idea'); await until(p, () => lost.n > 0); moves(gh, file, 'Sorted/' + file); const ask = await hold(c, r => r.url().includes('/commits?') && r.url().includes(file)); await signal(p); await until(p, () => ask.n > 0); await go(p, 'B.md'); ask.free();
  t.check(`${kind} is moved by an agent before its last save was heard of, and left while Padgit looks for it: nothing stays behind under its old name`, await until(p, async () => none(await drafts(p)) && !await p.evaluate(() => saving || saveAgain.size)) && !(file in gh.files) && gh.files['Sorted/' + file].endsWith('\nmy idea'), J([gh.files, await drafts(p), await said(p)])); await c.close();
});
await scene('A note deleted within the half minute after a save', async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting); await go(p, 'A.md'); await type(p, 'WORD ONE'); await until(p, () => /WORD ONE/.test(gh.files['A.md'])); await saved(p); lost.next(1); await type(p, '\nword two'); await until(p, () => lost.n > 0); delete gh.files['A.md']; gh.touch('Tidy up', agent); await signal(p);
  t.check('an agent deletes a note whose last save got no answer, seconds after the one before: that is said at once, and the words stay', await until(p, async () => /deleted/.test(await said(p) + await p.textContent('#crumb')), 5000) && /word two/.test(await text(p)) && !('A.md' in gh.files), J([gh.files, await text(p), await said(p), await p.textContent('#crumb')])); await c.close();
});
// The page knows which version its save has replaced, also of a note that the list does not have yet.
await scene('A note the list does not have yet, and GitHub is behind', async () => {
  const { gh, c, p } = await device(FILES, PHONE); let old = null; await c.route(API, r => { if (!old || r.request().method() !== 'GET') return r.fallback(); const now = gh.files['New.md']; gh.files['New.md'] = old; const done = c.answers['api.github.com'](r); gh.files['New.md'] = now; return done; });
  gh.files['New.md'] = '# New\n\nfrom the agent'; gh.touch('Agent', agent); await go(p, 'New.md'); const listed = await p.evaluate(() => !!fileAt('New.md')); old = gh.files['New.md']; await type(p, '\nmine'); await until(p, () => /mine/.test(gh.files['New.md'])); await p.waitForTimeout(700); const all = '# New\n\nfrom the agent\nmine', shown = await text(p), told = await said(p);
  t.check('a note an agent has just made is written in before it is in the list, and GitHub still shows it as it was: the words stay on the screen', !listed && shown === all && !/changed on GitHub/.test(told), J([listed, shown, told])); old = null; await type(p, ' and more'); t.check('and typing on is no conflict with oneself', await until(p, async () => gh.files['New.md'] === all + ' and more' && await clear(p)), J([gh.files['New.md'], await said(p)])); await c.close();
});
// The phone is put away in the middle of a save, and hours later somebody has ticked the task.
for (const [kind, open] of KINDS) for (const [how, more] of [['nothing more typed', ''], ['one more typed', '\nCall Ana']]) await scene(`Ticked before its save was heard of: ${kind}, ${how}`, async () => {
  const { gh, c, p } = await device(FILES, PHONE), lost = await lose(c, putting); await open(p); await H.settle(p, 200); const it = await path(p); lost.next(1); await type(p, '- [ ] Buy milk'); await until(p, () => lost.n > 0); await killed(p); edits(gh, it, x => x.replace('[ ] Buy', '[x] Buy')); const q = await tab(c); await until(q, async () => await path(q) === it); if (more) await type(q, more); await q.evaluate(() => { saveNow(); });
  t.check(`a task whose save got no answer is ticked elsewhere (${kind}, ${how}): there is one task, and it is ticked`, await until(q, async () => gh.files[it].endsWith('\n- [x] Buy milk' + (more && '\n- [ ] Call Ana')) && await clear(q) && await text(q) === gh.files[it]) && times(gh.files[it], 'Buy milk') === 1, J([gh.files[it], await text(q), await said(q)])); await c.close();
});
// A day's note from a template, with tasks for every day.
for (const [where, how, mine, want] of [
  ['Today', 'ticked on both', x => x.replaceAll('[ ]', '[x]'), '- [x] Water the plants\n- [x] Read\n- [ ] Pay rent'], ['Today', 'ticked on both, and a line written on both', x => x.replaceAll('[ ]', '[x]').trimEnd() + '\n- [ ] Call Ana', '- [x] Water the plants\n- [x] Read\n- [ ] Pay rent\n- [ ] Call Ana'],
  ['Today', 'ticked, the answer lost', null, '- [x] Water the plants\n- [x] Read\n- [ ] Pay rent'], ['Today', 'ticked, the answer lost, and ticked off again', x => x, '- [ ] Water the plants\n- [ ] Read\n- [ ] Pay rent'],
  ['a note', 'ticked, the answer lost, and ticked off again', x => x, '- [ ] Water the plants\n- [ ] Read\n- [ ] Pay rent'], ['a note', 'ticked on both', x => x.replaceAll('[ ]', '[x]'), '- [x] Water the plants\n- [x] Read\n- [ ] Pay rent'],
]) await scene(`Tasks for every day: ${where}, ${how}`, async () => {
  const DAY = '- [ ] Water the plants\n- [ ] Read', { gh, c, p } = await device({ ...FILES, 'A.md': DAY, 'Templates/Day.md': DAY, '.obsidian/daily-notes.json': '{"folder":"Daily","template":"Templates/Day"}' }, PHONE), lost = await lose(c, putting), cut = await noSignal(c), both = /both/.test(how); cut.back(); await (where === 'Today' ? today : OLD)(p); await H.settle(p, 200); const it = await path(p), begun = await text(p), ticked = begun.replaceAll('[ ]', '[x]');
  if (both) { cut.lost(); gh.files[it] = ticked + '\n- [ ] Pay rent'; gh.touch('Computer', agent); await H.setEditor(p, mine(begun)); await until(p, () => p.evaluate(x => !!unheard[x], it)); cut.back(); } else { lost.next(1); await H.setEditor(p, ticked); await until(p, () => lost.n > 0); edits(gh, it, x => x + '\n- [ ] Pay rent'); if (mine) await H.setEditor(p, mine(begun)); } await signal(p);
  t.check(`tasks for every day (${where}, ${how}), and another device adds a line: each task is there once, as it was left here`, await until(p, async () => gh.files[it] === want && await text(p) === want && await clear(p)), J([gh.files[it], await text(p), await said(p)])); await c.close();
});
await scene('Today, nothing written, the app opened again, and the first save is not answered', async () => {
  const { gh, c, p } = await device(FILES, PHONE); await today(p); const it = await path(p); await p.waitForTimeout(200); await killed(p); const q = await tab(c), lost = await lose(c, putting); await until(q, async () => await path(q) === it); lost.next(1); await type(q, 'Buy milk'); await until(q, () => lost.n > 0); await type(q, '\nCall Ana'); await signal(q);
  t.check('Today opened and left alone, the app opened again, and the first save gets no answer: it goes on saving', await until(q, async () => (gh.files[it] || '').endsWith('\nBuy milk\nCall Ana') && await clear(q) && !await q.evaluate(() => saving)), J([gh.files[it], await said(q), await footer(q), q.errors])); await c.close();
});

/* ===== a new note whose first save never got there (review of 05eb95a) ===== */
for (const [kind, open, first] of KINDS.slice(0, 2)) for (const how of ['open', 'left', 'opened again']) await scene(`An empty repository: ${kind}, ${how}`, async () => {
  const { gh, c, p } = await device({}, { ...PHONE, gh: { empty: true } }), bad = await fails(c, putting); let q = p; await open(p); await H.settle(p, 200); bad.next(1); await type(p, first); const it = await path(p); await until(p, () => bad.n > 0); if (how === 'left') await p.evaluate(() => { goHome(); });
  if (how === 'opened again') { await killed(p); q = await tab(c); await until(q, async () => await path(q) === it); if (!(it in gh.files)) await q.evaluate(() => saveNow()); }
  t.check(`the first note of an empty repository (${kind}), and its first save failed (${how}): the next one goes through, and there is no talk of a conflict`, await until(q, async () => (gh.files[it] || '').endsWith(first) && await clear(q)), J([gh.files, await path(q), await drafts(q), await said(q)])); await c.close();
});
for (const how of ['open', 'left', 'left for another note', 'opened again']) for (const words of ['- eggs', '- bread']) await scene(`An older note had this name: ${words}, ${how}`, async () => {
  const OLD = '# Shopping\n\n- eggs\n- flour\n', THERE = 'Archive/Shopping 2025.md', { gh, c, p } = await device({ ...FILES, 'Shopping.md': OLD }, PHONE), cut = await noSignal(c); let q = p; cut.back(); moves(gh, 'Shopping.md', THERE); await p.evaluate(() => refreshTree(true)); await saved(p);
  await H.newNote(p, 'Shopping'); await at(p, 'Shopping.md'); cut.lost(); await type(p, words); await until(p, () => p.evaluate(() => !!unheard['Shopping.md'])); if (how === 'left') await p.evaluate(() => { goHome(); }); if (how === 'left for another note') { await until(p, () => p.evaluate(() => !saving)); await go(p, 'B.md'); await p.waitForTimeout(300); }
  if (how === 'opened again') { await killed(p); cut.back(); q = await tab(c); await until(q, async () => await path(q) === 'Shopping.md'); if (!('Shopping.md' in gh.files)) await q.evaluate(() => saveNow()); } else { cut.back(); await signal(p); }
  t.check(`a new note (${words}) has the name of one that was moved long ago, and its first save did not get through (${how}): it is saved under its own name, and the old one is left alone`, await until(q, async () => gh.files['Shopping.md'] === '# Shopping\n\n' + words && await clear(q)) && gh.files[THERE] === OLD && (how.startsWith('left') || await path(q) === 'Shopping.md'), J([gh.files, await path(q), await drafts(q), await said(q)])); await c.close();
});

// A weak line and thousands of notes: the list of files is cut off each time, small answers come through.
for (const [kind, open, first] of KINDS.slice(0, 2)) for (const left of [false, true]) await scene(`No list of files: ${kind}, ${left ? 'left' : 'open'}`, async () => {
  const { gh, c, p } = await device(FILES, PHONE), bad = await fails(c, putting); let cut = false; await c.route(API, r => cut && listing(r.request()) ? r.abort() : r.fallback()); await open(p); await H.settle(p, 200); cut = true; bad.next(1); await type(p, first); const it = await path(p); await until(p, async () => bad.n > 0 && !await p.evaluate(() => saving)); if (left) { await p.evaluate(() => { goHome(); }); await p.waitForTimeout(300); await go(p, it); await p.evaluate(() => { saveNow(); }); } else await type(p, ', and more');
  t.check(`${kind}: its first save failed, and the list of files does not come through (${left ? 'left, opened again, Save pressed' : 'typed on'}): it is saved`, await until(p, async () => (gh.files[it] || '').endsWith(first + (left ? '' : ', and more')) && none(await drafts(p))), J([gh.files[it], await drafts(p), await said(p)])); await c.close();
});
// The page asks GitHub first, and another repository is chosen before the answer.
for (const how of ['open', 'open, and it had got there', 'left', 'left for another note']) await scene('Another repository while a note asks GitHub first: ' + how, async () => {
  const repos = ['one', 'two'].map(n => ({ owner: { login: 'roldaof' }, name: n, full_name: 'roldaof/' + n, default_branch: 'main', private: true })), gh = H.fakeGitHub({ files: { ...FILES }, repos }), c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p, {}); const choose = async n => { if (!await p.isVisible('#f-repo')) await p.evaluate(() => { openSettings(); }); await p.waitForFunction(() => !document.getElementById('f-repo').disabled); await p.selectOption('#f-repo', { label: 'roldaof/' + n }); await p.click('#f-save'); await p.waitForFunction(n => cfg.repo === n && treeState === 'ok', n); };
  await choose('one'); await quick(p); const bad = await (/got there/.test(how) ? lose : fails)(c, putting); await go(p, 'A.md'); const still = n => until(p, async () => bad.n >= n && !await p.evaluate(() => saving)); bad.next(2); await type(p, 'half a thought'); await still(1);
  if (/^open/.test(how)) bad.next(0); else { if (how === 'left') await p.evaluate(() => { goHome(); }); else await go(p, 'B.md'); await still(2); } const ask = await hold(c, reading('A.md')); await signal(p); const asked = await until(p, () => ask.n > 0); await choose('two'); const heard = new Set(); ask.free(); for (let i = 0; i < 30; i++) { heard.add(await said(p)); await p.waitForTimeout(40); }
  t.check(`another repository is chosen while a note (${how}) asks GitHub what it has: no message for programmers, and the words are kept`, asked && ![...heard].some(x => /undefined|object|null/i.test(x)) && Object.values(await drafts(p)).some(x => x.endsWith('half a thought')), J([asked, [...heard], await drafts(p)]));
  t.check(`and nothing of it is taken for the note of that name in the other repository (${how})`, await p.evaluate(() => !written['A.md'] && !unheard['A.md']), J(await p.evaluate(() => [written['A.md'], unheard['A.md']]))); await c.close();
});

/* ===== a line just begun, and somebody else's in the same place (the same review) ===== */
for (const [name, start, begin, theirs, rest, want] of [
  ['in a list, after Enter', '- [ ] Post the letter', '\n', '\n- [ ] Buy milk', 'Call Ana', '- [ ] Post the letter\n- [ ] Buy milk\n- [ ] Call Ana'],
  ['the same, and an item is ticked above', '- [ ] Post the letter\n- [ ] Ring Sam', '\n', '\n- [ ] Buy milk', 'Call Ana', '- [x] Post the letter\n- [ ] Ring Sam\n- [ ] Buy milk\n- [ ] Call Ana'],
  ['in plain text, after Enter', 'Post the letter', '\n', '\nBuy milk', 'Call Ana', 'Post the letter\nBuy milk\nCall Ana'],
  ['half a word', 'Post the letter', '\nB', '\nBuy milk\n', 'ring the plumber', 'Post the letter\nBuy milk\nBring the plumber'],
]) for (const off of [false, true]) await scene(`A line just begun: ${name}${off ? ', without a signal' : ''}`, async () => {
  const { gh, c, p } = await device({ ...FILES, 'Jobs.md': start }), cut = await noSignal(c); cut.back(); await go(p, 'Jobs.md'); await H.settle(p, 200); if (off) cut.lost(); edits(gh, 'Jobs.md', x => (name.startsWith('the same') ? x.replace('[ ]', '[x]') : x) + theirs); await type(p, begin);
  if (off) { await until(p, () => p.evaluate(() => !!unheard['Jobs.md'])); cut.back(); await signal(p); } await until(p, async () => /milk/.test(await text(p))); await saved(p); await p.keyboard.type(rest);
  t.check(`a line just begun, ${name}, while somebody else added one in the same place${off ? ' (without a signal)' : ''}: each keeps a line of its own, and nobody is asked`, await until(p, async () => gh.files['Jobs.md'] === want && await clear(p)), J([gh.files['Jobs.md'], await text(p), await said(p)])); await c.close();
});

// Written on the phone, gone on with on the laptop, and back to the phone, which has the note open with the cursor where it was left.
for (const [name, keys, begin, laptop, rest, want] of [
  ['Enter pressed last', 'Call Ana\n', 'Call Ana\n', x => x + 'Buy milk', ' and bread', 'Call Ana\nBuy milk and bread'],
  ['an item begun', '- [ ] Call Ana\n', '- [ ] Call Ana\n- [ ] ', x => x + 'Buy milk', ' and bread', '- [ ] Call Ana\n- [ ] Buy milk and bread'],
  ['the same, and a word changed above', '- [ ] Call Ana\n', '- [ ] Call Ana\n- [ ] ', x => x.replace('Ana', 'Anna') + 'Buy milk', ' and bread', '- [ ] Call Anna\n- [ ] Buy milk and bread'],
  ['a whole line', 'Call Ana', 'Call Ana', x => x + '\nBuy milk', ' today', 'Call Ana today\nBuy milk'],
]) await scene('Back on the phone: ' + name, async () => {
  const { gh, c, p } = await device(FILES, PHONE); await go(p, 'A.md'); await H.settle(p, 200); await type(p, keys); await until(p, () => gh.files['A.md'].endsWith(begin)); await saved(p); edits(gh, 'A.md', laptop); await p.evaluate(() => refreshTree(true)); const came = await until(p, async () => await text(p) === gh.files['A.md']); await p.keyboard.type(rest);
  t.check(`gone on with on the laptop, and back on the phone (${name}): what is typed there next does not go in front of the laptop's words`, came && await until(p, () => gh.files['A.md'] === '# A\n\n' + want), J([came, gh.files['A.md'], await text(p)])); await c.close();
});

/* ===== a line taken out, a long time without a save, and the editor after Discard (the same review) ===== */
for (const [where, off] of [['Edit', false], ['Preview', false], ['Edit', true]]) await scene(`A line taken out in ${where}, and changed by an agent meanwhile${off ? ', without a signal' : ''}`, async () => {
  const LIST = '# Jobs\n\n- [ ] Post the letter\n- [ ] Call Ana\n- [ ] Buy milk\n', { gh, c, p } = await device({ ...FILES, 'Jobs.md': LIST }); await go(p, 'Jobs.md'); await H.settle(p, 200); if (where === 'Preview') await H.preview(p); const cut = await noSignal(c); if (!off) cut.back(); edits(gh, 'Jobs.md', x => x.replace('[ ] Call Ana', '[x] Call Ana'));
  if (where === 'Edit') await H.setEditor(p, LIST.replace('- [ ] Call Ana\n', '')); else await H.taskAction(p, 'Remove task: Call Ana'); if (off) { await until(p, () => p.evaluate(() => !!unheard['Jobs.md'])); cut.back(); await signal(p); } await until(p, async () => /onflict|same place/.test(await said(p)));
  t.check(`a task is taken out in ${where}${off ? ' without a signal' : ''} while an agent ticks it: that is said, and not passed over`, /onflict|same place/.test(await said(p)) && gh.files['Jobs.md'] === LIST.replace('[ ] Call Ana', '[x] Call Ana') && await p.evaluate(() => document.getElementById('pin-undo').hidden), J([gh.files['Jobs.md'], await text(p), await said(p)])); await c.close();
});
await scene('Twenty tries to save a long note, none answered', async () => {
  const LONG = '# Diary\n\n' + Array.from({ length: 1200 }, (_, i) => 'Line ' + i + ' of the diary, and what happened on that day.').join('\n') + '\n', { gh, c, p } = await device({ ...FILES, 'Diary.md': LONG }), bad = await fails(c, putting); await go(p, 'Diary.md'); await H.settle(p, 200); bad.next(1e9);
  for (let i = 0; i < 20; i++) { const n = bad.n; await type(p, 'x'); await until(p, async () => bad.n > n && !await p.evaluate(() => saving)); } await type(p, ' the last words'); await p.waitForTimeout(100); const [size, one, sent] = await p.evaluate(() => { const d = localStorage.getItem(keyOf('Diary.md')); return [d.length, edited().length, JSON.parse(d).sent.map(x => /x*$/.exec(x)[0].length)]; });
  t.check('what the draft says was sent are the last tries, the latest one last', sent.length > 1 && sent.at(-1) >= 20 && sent.every((n, i) => !i || n > sent[i - 1]), J(sent));
  t.check('a long note, and twenty saves without an answer: what was sent does not fill the browser\u2019s store', bad.n >= 20 && size < one * 2 + 2.5e5, J([bad.n, size, one])); await killed(p); const q = await tab(c); await go(q, 'Diary.md'); t.check('and the last words are kept', (await text(q)).endsWith('x the last words'), (await text(q)).slice(-40));
  bad.next(0); await q.evaluate(() => saveNow()); t.check('GitHub takes it again: saved, and no conflict', await until(q, async () => gh.files['Diary.md'].endsWith('x the last words') && await clear(q)), J([gh.files['Diary.md'].slice(-40), await said(q)])); await c.close();
});
await scene('Discard on a slow line, and Today, which cannot open', async () => {
  const { gh, c, p } = await device({ ...FILES, '.obsidian/daily-notes.json': '{"folder":"Days","template":"Gone"}' }), cut = await noSignal(c); await go(p, 'A.md'); await type(p, 'half a thought'); await go(p, 'B.md'); await go(p, 'A.md'); cut.back(); const wait = await hold(c, r => r.method() === 'GET'); await p.evaluate(() => { readCache.clear(); copied.clear(); });
  await p.click('#btn-discard'); await until(p, () => wait.n > 0); await p.evaluate(() => { todayNote(); }); await p.waitForTimeout(200); cut.lost(); wait.free(); await until(p, async () => /Today could not open/.test(await said(p))); await type(p, ' and more');
  t.check('Discard, then Today, which cannot open: the note that is still there can be written in', /Today could not open/.test(await said(p)) && (await text(p)).endsWith('half a thought and more') && await p.evaluate(() => ![...document.querySelectorAll('#format-toolbar button')].some(b => b.disabled)), J([await text(p), await said(p)])); await c.close();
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
  await is('one version begins with the other, and it was sent: the longer one has everything', 'a\nBuy milk and bread\n', 'a\n', ['a\nBuy milk'], 'a\nBuy milk', 'a\nBuy milk and bread\n');
  await is('the same, if what stands here is the longer one', 'a\nBuy milk and bread', 'a\n', [], 'a\nBuy milk and bread', 'a\nBuy milk');
  await is('it was never sent: that their line begins the same way is chance, and mine goes under it', 'a\nBuy milk and bread\nBuy', 'a\n', [], 'a\nBuy', 'a\nBuy milk and bread\n');
  await is('a line just begun with Enter: it goes under theirs', 'a\n- [ ] Buy milk\n- [ ] ', 'a', [], 'a\n- [ ] ', 'a\n- [ ] Buy milk');
  await is('the same after it was sent without an answer', 'a\n- [ ] Buy milk\n- [ ] ', 'a', ['a\n- [ ] '], 'a\n- [ ] ', 'a\n- [ ] Buy milk');
  await is('the same with a heading', 'a\n## Notes\n## ', 'a', ['a\n## '], 'a\n## ', 'a\n## Notes');
  await is('the same with a number', 'a\n2. Buy milk\n2. ', 'a', ['a\n2. '], 'a\n2. ', 'a\n2. Buy milk');
  await is('Enter alone: the empty line goes under theirs', 'a\nBuy milk\n', 'a', [], 'a\n', 'a\nBuy milk');
  await is('Enter alone, where they put an empty line and more under it: theirs, to the letter', 'a\n\nBuy milk', 'a', [], 'a\n', 'a\n\nBuy milk');
  await is('they have only begun a line: mine does not go into it', 'a\n- [ ] \n- [ ] Call Ana', 'a', [], 'a\n- [ ] Call Ana', 'a\n- [ ] ');
  await is('but a line that both sides had already is written on in', 'a\n- [ ] Call Ana', 'a\n- [ ] ', [], 'a\n- [ ] Call Ana', 'a\n- [ ] ');
  await is('mine is a whole line of theirs: nothing is there twice', 'a\nBuy milk\nPay rent', 'a', [], 'a\nBuy milk', 'a\nBuy milk\nPay rent');
  await is('a line without words, begun where they added one, and a change elsewhere: nobody is asked', 'A\nb\n- [ ] Buy milk\n- [ ] ', 'a\nb', [], 'a\nb\n- [ ] ', 'A\nb\n- [ ] Buy milk');
  await is('the same the other way round', 'A\nb\n- [ ] \n- [ ] Call Ana', 'a\nb', [], 'a\nb\n- [ ] Call Ana', 'A\nb\n- [ ] ');
  await is('the same in an empty line that was there', 'A\nBuy milk\n- [ ] \nz', 'a\n\nz', [], 'a\n- [ ] \nz', 'A\nBuy milk\nz');
  await is('but two lines with words in the same place are asked about', null, 'a\nb', [], 'a\nb\nCall Ana', 'A\nb\nBuy milk');
  await is('and so is a line that they emptied while it was written on in here', null, 'a\nBuy milk\nz', [], 'a\nBuy milk and bread\nz', 'a\n\nz');
  await is('but not if that is because something was taken out', null, 'a\nb\nc\n', [], 'a\nb\nc, too\nd\n', 'a\n');
  await is('the same in a quotation', 'a\n> - [ ] Buy milk\n> - [ ] ', 'a', ['a\n> - [ ] '], 'a\n> - [ ] ', 'a\n> - [ ] Buy milk');
  await is('a new note with nothing but its heading, and somebody else has made one of that name: theirs, to the letter', '# Idea\n\ntheirs', '\u0000', [], '# Idea\n\n', '# Idea\n\ntheirs');
  await is('two lines put together into one here, and a line added between them there: it is asked', null, 'a\nb\nc\nd', [], 'a\nbc\nd', 'a\nb\n\nc\nd');
  await is('half a word that was sent is not the beginning of another one', 'a\nBuy milk\nB', 'a\n', ['a\nB'], 'a\nB', 'a\nBuy milk\n');
  await is('a line taken out here, and changed there: it is asked', null, 'a\n- [ ] Call Ana\nb\n', [], 'a\nb\n', 'a\n- [x] Call Ana\nb\n');
  await is('the same after it was sent without an answer', null, 'a\n- [ ] Call Ana\nb\n', ['a\nb\n'], 'a\nb\n', 'a\n- [x] Call Ana\nb\n');
  await is('taken out, and that save did arrive: only what is new there comes in', 'a\nb\nc\n', 'a\n- [ ] Call Ana\nb\n', ['a\nb\n'], 'a\nb\n', 'a\nb\nc\n');
  await is('the same, and a line that both have added', null, 'a\n- [ ] Call Ana\nb\n', [], 'a\nb\nc\n', 'a\n- [x] Call Ana\nb\nc\n');
  await is('taken out, that save did arrive, and put back here (Undo): it stays', 'a\n- [ ] Call Ana\nb\nc\n', 'a\n- [ ] Call Ana\nb\n', ['a\nb\n'], 'a\n- [ ] Call Ana\nb\n', 'a\nb\nc\n');
  await is('Enter was all that was sent, and arrived: what was written after it goes under their line', 'a\nBuy milk\nCall Ana', 'a', ['a\n'], 'a\nCall Ana', 'a\nBuy milk\n');
  await is('a line replaced here by one that they have added as well: the old one does not come back', 'a\nCall Sam', 'a\nBuy milk', [], 'a\nCall Sam', 'a\nBuy milk\nCall Sam');
  await is('a tick and an empty box, not arrived, and somebody else has begun a box too: the tick stays', '- [x] Water\n- [ ] Read\n- [ ] \n- [ ] Call Ana', '- [ ] Water\n- [ ] Read', ['- [x] Water\n- [ ] Read\n- [ ] '], '- [x] Water\n- [ ] Read\n- [ ] Call Ana', '- [ ] Water\n- [ ] Read\n- [ ] ');
  await is('a line taken out on both sides is gone', 'a\nb\nc\n', 'a\n- [ ] Call Ana\nb\n', [], 'a\nb\n', 'a\nb\nc\n');
  for (const begun of [true, false]) { const where = begun ? 'the day begun on two devices' : 'a note', DAY = '# D\n\n- [ ] Water\n- [ ] Read', BOTH = DAY.replaceAll('[ ]', '[x]');
    await is(`${where}: the same tasks ticked on both, and a line added there: each task once`, BOTH + '\n- [ ] Pay rent', DAY, [], BOTH, BOTH + '\n- [ ] Pay rent', begun);
    await is(`${where}: and a line added here`, BOTH + '\n- [ ] Pay rent', DAY, [], BOTH + '\n- [ ] Pay rent', BOTH, begun);
    await is(`${where}: one ticked on both, the other one there, the same line added on both`, BOTH + '\nCall Ana', DAY, [], BOTH.replace('[x] Read', '[ ] Read') + '\nCall Ana', BOTH + '\nCall Ana', begun);
    await is(`${where}: a task ticked on both, and the next one taken out here and ticked there: ${begun ? 'it stays, as it is there' : 'it is asked'}`, begun ? BOTH : null, DAY, [], '# D\n\n- [x] Water', BOTH, begun); }
  await is('the day begun on two devices: the same tasks ticked on both, and a line added on both: each task once', '# D\n\n- [x] Water\n- [x] Read\n- [ ] Pay rent\n- [ ] Call Ana', '# D\n\n- [ ] Water\n- [ ] Read', [], '# D\n\n- [x] Water\n- [x] Read\n- [ ] Call Ana', '# D\n\n- [x] Water\n- [x] Read\n- [ ] Pay rent', true);
  await is('the same, and one more line above them here', '# D\n\n- [x] Water\n- [ ] Pay rent\n- [ ] Call Ana\n- [ ] Read', '# D\n\n- [ ] Water', [], '# D\n\n- [ ] Call Ana\n- [x] Water\n- [ ] Read', '# D\n\n- [x] Water\n- [ ] Pay rent', true);
  await is('the day begun on two devices: what stands under a line is not taken from it, though the other side has the same', '# D\n- [ ] Bread\n  - organic\n- [ ] Milk\n  - organic', '# D', [], '# D\n- [ ] Milk\n  - organic', '# D\n- [ ] Bread\n  - organic', true);
  await is('ticked, that save arrived, a line added there: ticked once', '- [x] Water\n- [ ] Pay rent', '- [ ] Water', ['- [x] Water'], '- [x] Water', '- [x] Water\n- [ ] Pay rent', true);
  await is('the same, and the tick taken back here', '- [ ] Water\n- [ ] Pay rent', '- [ ] Water', ['- [x] Water'], '- [ ] Water', '- [x] Water\n- [ ] Pay rent');
  await is('the same, and the task taken out here', 'a\n- [ ] Pay rent', 'a\n- [ ] Water', ['a\n- [x] Water'], 'a', 'a\n- [x] Water\n- [ ] Pay rent', true);
  await is('ticked, and that save did not arrive: the tick stays', 'a\n- [x] Water\n- [ ] Pay rent', 'a\n- [ ] Water', ['a\n- [x] Water'], 'a\n- [x] Water', 'a\n- [ ] Water\n- [ ] Pay rent');
  for (const mark of ['+', '1.', '2)']) await is(`a task that begins with ${mark} was sent, and has been ticked since: it is there once`, `a\n${mark} [x] Buy milk\nCall Ana`, 'a', [`a\n${mark} [ ] Buy milk`], `a\n${mark} [ ] Buy milk\nCall Ana`, `a\n${mark} [x] Buy milk`, true);
  await is('ticked, an empty line taken out, sent, and that task written on: it is there once', '# D\n- [x] Water the plants\n- [ ] Pay rent', '# D\n\n- [ ] Water', ['# D\n- [x] Water'], '# D\n- [x] Water the plants', '# D\n- [x] Water\n- [ ] Pay rent', true);
  const long = who => Array.from({ length: 2100 }, (_, i) => who + i).join('\n'), pasted = await way(long('a'), [long('b')], long('c'), long('b')); t.check('a long text pasted over another one, sent, no answer, and a third one pasted over that: no conflict with oneself', pasted === long('c'), String(pasted).length);
  await is('GitHub has exactly what was sent, an empty paragraph too: what was written there since', 'a\n\nIn between.\n\nb', 'a\n\nb', ['a\n\n\n\nb'], 'a\n\nIn between.\n\nb', 'a\n\n\n\nb');
  await is('GitHub has exactly what was sent, an empty line taken out: what was written there since', 'a\nAnd b', 'a\n\nb', ['a\nb'], 'a\nAnd b', 'a\nb');
  const heard = await p.evaluate(() => { for (let i = 0; i < 26; i++) unanswered({}, 'x.md', i ? 'two' : 'one'); const same = unheard['x.md'].join(); for (let i = 0; i < 30; i++) unanswered({}, 'x.md', 'try ' + i); const many = unheard['x.md']; delete unheard['x.md']; return [same, many.length, many.at(-1)]; });
  t.check('the same text sent again and again is one text, and only the last twenty are remembered', J(heard) === J(['one,two', 20, 'try 29']), J(heard));
  t.check('the later of two texts that were sent, if both are there', await way('a\n', ['a\none\n', 'a\none\ntwo\n'], 'a\none\ntwo\nthree\n', 'a\none\ntwo\ntheirs\n', true) === 'a\none\ntwo\ntheirs\nthree\n', await way('a\n', ['a\none\n', 'a\none\ntwo\n'], 'a\none\ntwo\nthree\n', 'a\none\ntwo\ntheirs\n', true));
  t.check('the earlier one, if only that got there', await way('a\n', ['a\none\n', 'a\ntwo\n'], 'a\ntwo, too\n', 'a\none\n') === 'a\ntwo, too\n', await way('a\n', ['a\none\n', 'a\ntwo\n'], 'a\ntwo, too\n', 'a\none\n'));
  t.check('a line that stands there already is no proof: written a second time, it is kept', await way('milk\n', [], 'milk\nmilk\n', 'bread\nmilk\n') === 'bread\nmilk\nmilk\n', await way('milk\n', [], 'milk\nmilk\n', 'bread\nmilk\n')); await c.close();
});

await H.stop(); t.finish();
