/* N14: a save refused because the note changed on GitHub is merged with
   their version when the two changed different lines, and otherwise offers
   to keep both: theirs as the file, mine as a new note beside it. Nothing
   either side wrote is lost, and nothing is guessed. */
import * as H from './harness.mjs';
import { API, fails, hold, lose, noSignal, putting, reading, until, type } from './saving.mjs';

const t = H.suite('conflict');
await H.start();

const BASE = 'one\ntwo\nthree\nfour\nfive\n';

async function ready(files = { 'inbox.md': BASE }) {
  const gh = H.fakeGitHub({ files });
  const ctx = await H.context(gh);
  const p = await H.page(ctx);
  await H.signIn(p);
  await H.clickRow(p, 'inbox.md');
  return { gh, ctx, p };
}
// Someone else commits, from another device.
const elsewhere = (gh, text, path = 'inbox.md') => { gh.files[path] = text; gh.touch(); };
async function save(p) {
  await H.settle(p, 60);
  await p.click('#btn-save');
  await H.settle(p, 3000);
  // A merge ends in a second save; a quiet network alone can come before it on a slow engine (WebKit CI, 2026-09-30).
  await p.waitForFunction(() => !saving, null, { timeout: 5000 }).catch(() => {});
  await H.settle(p, 300);
}
const crumb = p => p.textContent('#crumb');
const status = p => p.textContent('#status');
const drafts = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('notes.draft.')));

/* ===== different lines: merged and saved ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'ONE (theirs)\ntwo\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo\nthree\nfour\nFIVE (mine)\n');
  await save(p);
  const want = 'ONE (theirs)\ntwo\nthree\nfour\nFIVE (mine)\n';
  t.check('different lines: both changes saved', gh.files['inbox.md'] === want, JSON.stringify(gh.files['inbox.md']));
  t.check('different lines: the editor shows the merged note', (await H.editorValue(p)) === want, JSON.stringify(await H.editorValue(p)));
  t.check('different lines: not left in conflict', !/conflict/i.test(await crumb(p)), await crumb(p));
  t.check('different lines: the person is told', /merged/i.test(await status(p)), await status(p));
  t.check('different lines: no draft left', (await drafts(p)).length === 0, JSON.stringify(await drafts(p)));
  t.check('different lines: Save off again', await p.isDisabled('#btn-save'));
  t.check('different lines: no copy made', Object.keys(gh.files).length === 1, JSON.stringify(Object.keys(gh.files)));
  t.check('no page errors', p.errors.filter(e => !/409|Conflict/.test(e)).length === 0, p.errors.join(' | '));
  await ctx.close();
}

/* ===== autosave merges too ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'one\ntwo\nthree (theirs)\nfour\nfive\n');
  await H.setEditor(p, 'one (mine)\ntwo\nthree\nfour\nfive\n');
  await p.waitForTimeout(3500);
  await H.settle(p, 2000);
  t.check('autosave: merged and saved', gh.files['inbox.md'] === 'one (mine)\ntwo\nthree (theirs)\nfour\nfive\n',
    JSON.stringify(gh.files['inbox.md']));
  await ctx.close();
}

/* ===== lines added and removed on each side ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'one\ntwo\nfour\nfive\nsix (theirs)\n');                 // removed three, added six
  await H.setEditor(p, 'zero (mine)\none\ntwo\nthree\nfour\nfive\n');   // added zero at the top
  await save(p);
  t.check('added and removed: combined', gh.files['inbox.md'] === 'zero (mine)\none\ntwo\nfour\nfive\nsix (theirs)\n',
    JSON.stringify(gh.files['inbox.md']));
  await ctx.close();
}

/* ===== the same change on both sides is not a conflict ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'one\ntwo (fixed)\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo (fixed)\nthree\nfour\nfive (mine)\n');
  await save(p);
  t.check('same change both sides: taken once', gh.files['inbox.md'] === 'one\ntwo (fixed)\nthree\nfour\nfive (mine)\n',
    JSON.stringify(gh.files['inbox.md']));
  await ctx.close();
}

/* ===== the same lines changed differently: never guessed ===== */
{
  const { gh, ctx, p } = await ready();
  const theirs = 'one\ntwo (theirs)\nthree\nfour\nfive\n';
  const mine = 'one\ntwo (mine)\nthree\nfour\nfive\n';
  elsewhere(gh, theirs);
  await H.setEditor(p, mine);
  await save(p);
  t.check('same lines: theirs left as it is', gh.files['inbox.md'] === theirs, JSON.stringify(gh.files['inbox.md']));
  t.check('same lines: no conflict markers written anywhere', !Object.values(gh.files).some(f => /<<<<<<<|>>>>>>>/.test(f)));
  t.check('same lines: marked as a conflict', /conflict/i.test(await crumb(p)), await crumb(p));
  t.check('same lines: my text still in the editor', (await H.editorValue(p)) === mine);
  t.check('same lines: and kept as a draft', (await drafts(p)).length === 1);
  t.check('same lines: keeping both is offered', await p.isVisible('#btn-copy'));
  t.check('same lines: the message says how', /copy/i.test(await status(p)) && !/copy your text/i.test(await status(p)),
    await status(p));
  await p.click('#btn-copy');
  await H.settle(p, 3000);
  t.check('keep both: mine saved as a new note beside it', gh.files['inbox (my copy).md'] === mine,
    JSON.stringify(Object.keys(gh.files)));
  t.check('keep both: theirs untouched', gh.files['inbox.md'] === theirs);
  t.check('keep both: the note now shows theirs', (await H.editorValue(p)) === theirs, JSON.stringify(await H.editorValue(p)));
  t.check('keep both: conflict over', !/conflict/i.test(await crumb(p)) && !(await p.isVisible('#btn-copy')), await crumb(p));
  t.check('keep both: no draft left', (await drafts(p)).length === 0, JSON.stringify(await drafts(p)));
  t.check('keep both: says where mine went', (await status(p)).includes('inbox (my copy).md'), await status(p));
  t.check('keep both: the copy is in the list', (await H.rows(p)).includes('inbox (my copy).md'), JSON.stringify(await H.rows(p)));
  await ctx.close();
}

/* ===== a copy never replaces an existing note ===== */
{
  const { gh, ctx, p } = await ready({ 'inbox.md': BASE, 'inbox (my copy).md': 'an older copy\n' });
  elsewhere(gh, 'one\ntwo (theirs)\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo (mine)\nthree\nfour\nfive\n');
  await save(p);
  await p.click('#btn-copy');
  await H.settle(p, 3000);
  t.check('name taken: the older copy kept', gh.files['inbox (my copy).md'] === 'an older copy\n');
  t.check('name taken: a new name used', gh.files['inbox (my copy 2).md'] === 'one\ntwo (mine)\nthree\nfour\nfive\n',
    JSON.stringify(Object.keys(gh.files)));
  await ctx.close();
}

/* ===== the copy fails to save: nothing is lost ===== */
{
  const { gh, ctx, p } = await ready();
  const mine = 'one\ntwo (mine)\nthree\nfour\nfive\n';
  elsewhere(gh, 'one\ntwo (theirs)\nthree\nfour\nfive\n');
  await H.setEditor(p, mine);
  await save(p);
  await ctx.route('https://api.github.com/repos/**/contents/**', r =>
    r.request().method() === 'PUT' ? r.fulfill({ status: 502, contentType: 'application/json', body: '{"message":"Server Error"}' }) : r.fallback());
  await p.click('#btn-copy');
  await H.settle(p, 3000);
  t.check('copy failed: my text still in the editor', (await H.editorValue(p)) === mine);
  t.check('copy failed: and in the draft', (await drafts(p)).length === 1);
  t.check('copy failed: still a conflict, still offered', /conflict/i.test(await crumb(p)) && await p.isVisible('#btn-copy'));
  t.check('copy failed: the error shown', (await p.getAttribute('#status', 'class')) === 'err');
  await ctx.close();
}

/* ===== typing while their version is fetched is kept ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'ONE (theirs)\ntwo\nthree\nfour\nfive\n');
  let hold = false;
  await ctx.route('https://api.github.com/repos/**/contents/**', async r => {
    if (hold && r.request().method() === 'GET') await new Promise(res => setTimeout(res, 800));
    return r.fallback();
  });
  await H.setEditor(p, 'one\ntwo\nthree\nfour\nfive (mine)\n');
  hold = true;
  await H.settle(p, 60);
  await p.click('#btn-save');
  await p.waitForTimeout(400);                            // the refusal is in, their version on its way
  await H.setEditor(p, 'one\ntwo\nthree\nfour\nfive (mine)\nsix (typed meanwhile)\n');
  await H.settle(p, 4000);
  hold = false;
  if (await p.isEnabled('#btn-save')) await p.click('#btn-save');   // whatever is left unsaved
  await H.settle(p, 3000);
  t.check('typing meanwhile: kept, and merged', gh.files['inbox.md'] === 'ONE (theirs)\ntwo\nthree\nfour\nfive (mine)\nsix (typed meanwhile)\n',
    JSON.stringify(gh.files['inbox.md']));
  await ctx.close();
}

/* ===== line endings and a byte-order mark are theirs to keep ===== */
{
  const crlf = '﻿one\r\ntwo\r\nthree\r\nfour\r\nfive\r\n';
  const { gh, ctx, p } = await ready({ 'inbox.md': crlf });
  elsewhere(gh, '﻿ONE (theirs)\r\ntwo\r\nthree\r\nfour\r\nfive\r\n');
  await H.setEditor(p, 'one\ntwo\nthree\nfour\nFIVE (mine)\n');
  await save(p);
  t.check('CRLF: merged with Windows line endings kept', gh.files['inbox.md'] === '﻿ONE (theirs)\r\ntwo\r\nthree\r\nfour\r\nFIVE (mine)\r\n',
    JSON.stringify(gh.files['inbox.md']));
  await ctx.close();
}

/* ===== a draft restored over an older version is merged only if that version is to be had ===== */
for (const where of ['device', 'GitHub', 'nowhere']) {
  // Where the version it started from is not known (only its sha), merging
  // against GitHub's text instead would quietly undo their change. N62: with
  // the copy on the device it is known; N347: GitHub is asked for it by its sha.
  const { gh, ctx, p } = await ready({ 'inbox.md': BASE, 'other.md': 'x\n' });
  const key = await p.evaluate(() => keyOf(current.path));
  const sha = await p.evaluate(() => current.sha);
  await H.clickRow(p, 'other.md');
  const theirs = 'ONE (theirs)\ntwo\nthree\nfour\nfive\n';
  elsewhere(gh, theirs);
  await p.evaluate(([k, sha]) => localStorage.setItem(k, JSON.stringify({ text: 'one\ntwo\nthree\nfour\nFIVE (mine)\n', sha, at: Date.now() })), [key, where === 'nowhere' ? 'sha000000000000' : sha]);
  if (where !== 'device') await p.evaluate(() => resetReads());
  await H.clickRow(p, 'inbox.md');
  await save(p);
  if (where !== 'nowhere') {
    t.check(`draft over a version that the ${where === 'device' ? 'copy on the device' : where} still has: both changes kept`, gh.files['inbox.md'] === 'ONE (theirs)\ntwo\nthree\nfour\nFIVE (mine)\n', JSON.stringify(gh.files['inbox.md']));
    await ctx.close(); continue;
  }
  t.check('stale draft: theirs not overwritten', gh.files['inbox.md'] === theirs, JSON.stringify(gh.files['inbox.md']));
  t.check('stale draft: keeping both offered instead', await p.isVisible('#btn-copy') && /conflict/i.test(await crumb(p)));
  await ctx.close();
}

/* ===== changed again while merging: a few merges (one until N347), then keep both ===== */
{
  const { gh, ctx, p } = await ready();
  let puts = 0;
  await ctx.route('https://api.github.com/repos/**/contents/**', r => {
    if (r.request().method() === 'PUT') { puts++; elsewhere(gh, 'one\ntwo\nthree\nfour (' + puts + ')\nfive\n'); }
    return r.fallback();
  });
  await H.setEditor(p, 'one (mine)\ntwo\nthree\nfour\nfive\n');
  await save(p);
  t.check('changing under us: tries four times more, then stops', puts === 5, String(puts));
  t.check('changing under us: theirs kept', /four \(5\)/.test(gh.files['inbox.md']));
  t.check('changing under us: mine kept, keeping both offered', /one \(mine\)/.test(await H.editorValue(p)) && await p.isVisible('#btn-copy'));
  await ctx.close();
}

/* ===== deleted on GitHub: kept, never recreated behind their back ===== */
{
  const { gh, ctx, p } = await ready();
  delete gh.files['inbox.md']; gh.touch();
  await H.setEditor(p, 'one\ntwo (mine)\nthree\nfour\nfive\n');
  await save(p);
  t.check('deleted elsewhere: not recreated', !('inbox.md' in gh.files));
  t.check('deleted elsewhere: my text kept', (await H.editorValue(p)) === 'one\ntwo (mine)\nthree\nfour\nfive\n' && (await drafts(p)).length === 1);
  await ctx.close();
}

{
  // An empty note deleted elsewhere: "deleted" reads as empty text, which a
  // merge alone would accept. It is still never recreated.
  const { gh, ctx, p } = await ready({ 'inbox.md': '' });
  delete gh.files['inbox.md']; gh.touch();
  await H.setEditor(p, 'typed into the empty note\n');
  await save(p);
  t.check('empty note deleted elsewhere: not recreated', !('inbox.md' in gh.files), JSON.stringify(Object.keys(gh.files)));
  t.check('empty note deleted elsewhere: my text kept', (await H.editorValue(p)) === 'typed into the empty note\n');
  await ctx.close();
}

/* ===== review: Undo after a merge cannot bring their lines back out ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'ONE (theirs)\ntwo\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo\nthree\nfour\nFIVE (mine)\n');
  await save(p);
  const merged = gh.files['inbox.md'];
  await p.evaluate(() => editor.undo && editor.undo());
  await p.waitForTimeout(3500);                              // any autosave would have run
  await H.settle(p, 1500);
  t.check('undo after a merge: their line stays', gh.files['inbox.md'] === merged && (await H.editorValue(p)) === merged,
    JSON.stringify(gh.files['inbox.md']) + ' / ' + JSON.stringify(await H.editorValue(p)));
  await ctx.close();
}

/* ===== review: the caret stays where you were typing ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'zero (theirs)\none\ntwo\nthree\nfour\nfive\n');   // a line added above
  await H.setEditor(p, 'one\ntwo\nthree (mine)\nfour\nfive\n');
  await p.evaluate(() => { const ta = document.querySelector('#cm-stub'); const i = ta.value.indexOf('(mine)') + 6; ta.setSelectionRange(i, i); });
  await save(p);
  const after = await p.evaluate(() => { const ta = document.querySelector('#cm-stub'); return ta.value.slice(0, ta.selectionStart); });
  t.check('caret: still just after what I typed', after.endsWith('three (mine)'), JSON.stringify(after));
  await ctx.close();
}

{
  // The same in the plain editor (no CDN): the caret is the textarea's own.
  const gh = H.fakeGitHub({ files: { 'inbox.md': BASE } });
  const ctx = await H.context(gh, { noCdn: true });
  const p = await H.page(ctx);
  await H.signIn(p);
  await H.clickRow(p, 'inbox.md');
  elsewhere(gh, 'zero (theirs)\none\ntwo\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo\nthree (mine)\nfour\nfive\n');
  await p.evaluate(() => { const ta = document.querySelector('.fallback-editor'); const i = ta.value.indexOf('(mine)') + 6; ta.setSelectionRange(i, i); });
  await save(p);
  const after = await p.evaluate(() => { const ta = document.querySelector('.fallback-editor'); return ta.value.slice(0, ta.selectionStart); });
  t.check('caret, plain editor: still just after what I typed', after.endsWith('three (mine)'), JSON.stringify(after));
  t.check('caret, plain editor: merged and saved', gh.files['inbox.md'] === 'zero (theirs)\none\ntwo\nthree (mine)\nfour\nfive\n');
  await ctx.close();
}

/* ===== review: nothing typed while the copy saves is lost ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'one\ntwo (theirs)\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo (mine)\nthree\nfour\nfive\n');
  await save(p);
  await ctx.route('https://api.github.com/repos/**/contents/**', async r => {
    if (r.request().method() === 'PUT') await new Promise(res => setTimeout(res, 1200));
    return r.fallback();
  });
  await p.click('#btn-copy');
  await p.waitForTimeout(300);
  t.check('copy saving: the note takes no typing meanwhile', await p.evaluate(() => document.querySelector('#cm-stub').readOnly));
  await H.settle(p, 4000);
  t.check('copy saving: then it takes typing again', await p.evaluate(() => !document.querySelector('#cm-stub').readOnly));
  await ctx.close();
}

/* ===== review (2026-12-24): another note is opened before the copy is made ===== */
{
  const { gh, ctx, p } = await ready({ 'inbox.md': BASE, 'other.md': 'other\n' });
  elsewhere(gh, 'one\ntwo (theirs)\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo (mine)\nthree\nfour\nfive\n');
  await save(p);
  let go; const gate = new Promise(r => { go = r; });
  await ctx.route('https://api.github.com/repos/**/contents/**', async r => { if (r.request().method() === 'PUT') await gate; return r.fallback(); });
  await p.click('#btn-copy'); await p.waitForFunction(() => moving); await H.clickRow(p, 'other.md'); await p.waitForFunction(() => current?.path === 'other.md' && !opening);
  go(); await p.waitForFunction(() => !moving); await H.settle(p, 500);
  t.check('left before the copy is made: it is made all the same', gh.files['inbox (my copy).md'] === 'one\ntwo (mine)\nthree\nfour\nfive\n', JSON.stringify(Object.keys(gh.files)));
  t.check('and the person is told, and stays where they are', /^Your version is saved as inbox \(my copy\)\.md; inbox\.md shows theirs\./.test(await status(p)) && await p.evaluate(() => current.path) === 'other.md', await status(p));
  t.check('the note is not left in conflict', !(await drafts(p)).length, JSON.stringify(await drafts(p)));
  await H.clickRow(p, 'inbox.md'); await H.settle(p, 300); t.check('opened again, it shows theirs', await H.editorValue(p) === 'one\ntwo (theirs)\nthree\nfour\nfive\n' && !await p.locator('#btn-copy').isVisible(), await H.editorValue(p));
  await ctx.close();
}

/* ===== review: one of several identical lines removed on both sides ===== */
{
  // Which copy each side meant is unknowable (git keeps two here, a naive
  // merge one): not guessed.
  const { gh, ctx, p } = await ready({ 'inbox.md': 'Title\nIntro\n\n\n\nBody\n' });
  const theirs = 'Intro\n\n\n\nBody\n'.replace('\n\n\n\n', '\n\n\n');
  elsewhere(gh, theirs);
  await H.setEditor(p, 'Title\nIntro\n\n\nBody\n');
  await save(p);
  t.check('repeated lines: theirs untouched', gh.files['inbox.md'] === theirs, JSON.stringify(gh.files['inbox.md']));
  t.check('repeated lines: keeping both offered', await p.isVisible('#btn-copy'));
  await ctx.close();
}

/* ===== review: a copy name taken since the list was loaded ===== */
{
  const { gh, ctx, p } = await ready();
  elsewhere(gh, 'one\ntwo (theirs)\nthree\nfour\nfive\n');
  await H.setEditor(p, 'one\ntwo (mine)\nthree\nfour\nfive\n');
  await save(p);
  gh.files['inbox (my copy).md'] = 'made on another device\n'; gh.touch();
  await p.click('#btn-copy');
  await H.settle(p, 3000);
  t.check('name taken meanwhile: never overwritten', gh.files['inbox (my copy).md'] === 'made on another device\n');
  t.check('name taken meanwhile: says so', /exists already/.test(await p.textContent('#status')), await p.textContent('#status'));
  await p.click('#btn-copy');
  await H.settle(p, 3000);
  t.check('name taken meanwhile: the next try uses a free name', gh.files['inbox (my copy 2).md'] === 'one\ntwo (mine)\nthree\nfour\nfive\n',
    JSON.stringify(Object.keys(gh.files)));
  await ctx.close();
}

/* ===== review (2026-12-24): the copy is made, but not everything after it goes well; and Discard on a slow line ===== */
const MINE = 'one\ntwo (mine)\nthree\nfour\nfive\n', THEIRS = 'one\ntwo (theirs)\nthree\nfour\nfive\n', COPY = 'inbox (my copy).md', writable = p => p.evaluate(() => !document.querySelector('#cm-stub').readOnly);
const clash = async () => { const d = await ready(); elsewhere(d.gh, THEIRS); await H.setEditor(d.p, MINE); await save(d.p); return d; };
{
  const { gh, ctx, p } = await clash(), lost = await lose(ctx, putting); lost.next(1);
  await p.click('#btn-copy'); await until(p, () => lost.n > 0); await p.waitForFunction(() => !moving); await H.settle(p, 500); if (await p.isVisible('#btn-copy')) { await p.click('#btn-copy'); await H.settle(p, 600); }
  t.check('the copy is made, but the answer is lost: it is found, and no second one is made', Object.keys(gh.files).sort().join() === COPY + ',inbox.md' && gh.files[COPY] === MINE && gh.files['inbox.md'] === THEIRS, JSON.stringify(gh.files));
  t.check('and it says so, with theirs in the note', await H.editorValue(p) === THEIRS && /^Your version is saved as inbox \(my copy\)\.md; inbox\.md shows theirs\./.test(await status(p)) && !(await drafts(p)).length && await writable(p), JSON.stringify([await H.editorValue(p), await status(p), await drafts(p)])); await ctx.close();
}
{
  const { gh, ctx, p } = await clash(); let cut, once = true; await ctx.route(API, r => { if (once && putting(r.request())) { once = false; cut.lost(); } return r.fallback(); }); cut = await noSignal(ctx); cut.back();   // the signal goes with the answer to the copy
  await p.click('#btn-copy'); await until(p, () => COPY in gh.files); await p.waitForFunction(() => !moving); await until(p, async () => /Could not reach/.test(await status(p))); await H.settle(p, 200);
  t.check('the copy is made, and then there is no signal: it says both, and does not say that the note shows theirs', /Could not reach GitHub.* Your version is saved as inbox \(my copy\)\.md\.$/.test(await status(p)) && !/shows theirs/.test(await status(p)) && await H.editorValue(p) === MINE, JSON.stringify([await status(p), await H.editorValue(p)]));
  t.check('and the note can be written in', await writable(p) && await p.isVisible('#btn-copy')); cut.back(); await p.evaluate(() => { dispatchEvent(new Event('online')); }); await H.settle(p, 500); t.check('with the signal back it still can', await writable(p)); if (await p.isVisible('#btn-copy')) await p.click('#btn-copy'); await until(p, async () => await H.editorValue(p) === THEIRS); await H.settle(p, 300);
  t.check('Save as copy again: the one that is there will do', Object.keys(gh.files).sort().join() === COPY + ',inbox.md' && gh.files[COPY] === MINE && await H.editorValue(p) === THEIRS && await writable(p) && !(await drafts(p)).length, JSON.stringify([gh.files, await status(p)])); await ctx.close();
}
{
  const { gh, ctx, p } = await clash(), lost = await lose(ctx, putting), read = await fails(ctx, reading(COPY)); lost.next(1); read.next(1); await p.click('#btn-copy'); await until(p, () => read.n > 0); await p.waitForFunction(() => !moving); await H.settle(p, 200);
  const waits = await p.isVisible('#btn-copy') && COPY in gh.files; await p.evaluate(() => refreshTree(true)); const named = await p.evaluate(x => !!fileAt(x), COPY); await p.click('#btn-copy'); await until(p, async () => await H.editorValue(p) === THEIRS); await H.settle(p, 300);
  t.check('the copy is made, but its answer is lost and it cannot be read; it is in the list when Save as copy is pressed again: that one will do', waits && named && Object.keys(gh.files).sort().join() === COPY + ',inbox.md' && gh.files[COPY] === MINE && await H.editorValue(p) === THEIRS && !(await drafts(p)).length, JSON.stringify([waits, named, gh.files, await status(p)])); await ctx.close();
}
{
  const { gh, ctx, p } = await clash(), read = await hold(ctx, reading('inbox.md')); await p.click('#btn-discard'); await until(p, () => read.n > 0); const shut = !await writable(p); await type(p, 'A NEW PARAGRAPH'); const then = await H.editorValue(p); read.free(); await until(p, async () => await H.editorValue(p) === THEIRS); await H.settle(p, 300);
  t.check('Discard on a slow line: nothing can be typed that would go with it', shut && then === MINE, JSON.stringify([shut, then])); t.check('and once their version is there, it can be written in', await writable(p) && await H.editorValue(p) === THEIRS && gh.files['inbox.md'] === THEIRS && !(await drafts(p)).length, JSON.stringify([await H.editorValue(p), await drafts(p)])); await ctx.close();
}
{
  const { gh, ctx, p } = await clash(); await noSignal(ctx); await p.click('#btn-discard'); await until(p, async () => /Could not reach/.test(await status(p))); await H.settle(p, 300);
  t.check('Discard without a signal: mine is still there, and can be written in', await writable(p) && await H.editorValue(p) === MINE && (await drafts(p)).length === 1 && await p.isVisible('#btn-copy') && gh.files['inbox.md'] === THEIRS, JSON.stringify([await H.editorValue(p), await status(p), await drafts(p)])); await ctx.close();
}

await H.stop();
t.finish();
