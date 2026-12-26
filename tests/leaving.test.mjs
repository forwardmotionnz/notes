/* Words typed in a note that is left at once, or typed on an older version: they reach GitHub, put together with what changed there, or it says
   where they are. Nothing of the other version is written over. */
import * as H from './harness.mjs';
const t = H.suite('leaving'); await H.start();
const API = 'https://api.github.com/**', JOBS = '# Jobs\n\nTheir part.\n\nOne line.\n\nAnother line.\n\nMy part.\n';
async function open(files = {}) {
  const gh = H.fakeGitHub({ files: { 'Jobs.md': JOBS, 'Other.md': 'other\n', ...files } }), c = await H.context(gh), modes = await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(8000);
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'Jobs.md'); await H.edit(p); await H.settle(p, 200);
  const agent = change => { gh.files['Jobs.md'] = change(gh.files['Jobs.md']); gh.touch('agent'); };
  // As if the browser had been closed in between: a new page finds the draft, and nothing waits in it to be sent.
  const anew = async () => { await p.evaluate(() => { window.fetch = real; }); await p.reload(); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await slow(p); await H.settle(p, 200); };
  return { gh, c, p, agent, anew, errors: () => p.errors.filter(e => !/409|422|ERR_FAILED/.test(e)) };
}
const slow = p => p.evaluate(() => { AUTOSAVE_MS = 1e7; }), type = async (p, words, line = 8) => { await p.evaluate(line => { editor.focus(); editor.setCursor(line, editor.getLine(line).length); }, line); await p.waitForTimeout(60); await p.keyboard.type(words); };
const go = async (p, path) => { await p.evaluate(path => { openFile(path); }, path); await p.waitForFunction(path => current?.path === path && !opening, path); };
const done = async p => { await p.waitForFunction(() => !saving && [...saveAgain.keys()].every(d => d.again) && !Object.keys(pinBusy).length && !Object.keys(pinReading).length); await H.settle(p, 250); };
const drafts = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => JSON.parse(localStorage.getItem(k))));
const words = p => p.evaluate(() => editor.getValue()), MERGED = /^Merged with the changes made on GitHub, and saved\.$/;
// Holds back the first write until told.
async function hold(c) { let go; const gate = new Promise(r => { go = r; }), put = []; await c.route(API, async r => { const q = r.request(); if (q.method() !== 'PUT') return r.fallback(); put.push(Buffer.from(JSON.parse(q.postData()).content, 'base64').toString()); if (put.length === 1) await gate; return r.fallback(); }); return { put, go }; }
const sent = async (h, p, n = 1) => { for (let i = 0; i < 100 && h.put.length < n; i++) await p.waitForTimeout(20); };

{ // On a slow network: words typed while a save is on its way, then another note.
  const { gh, c, p, errors } = await open(), h = await hold(c); await p.evaluate(() => { AUTOSAVE_MS = 300; }); await type(p, ' First words.'); await sent(h, p); await p.keyboard.type(' Last words.'); await p.waitForTimeout(60); await go(p, 'Other.md'); h.go(); await done(p);
  t.check('words typed while a save is on its way, then another note opened: they are saved too', gh.files['Jobs.md'] === JOBS.replace('My part.', 'My part. First words. Last words.') && h.put.length === 2, JSON.stringify([h.put.length, gh.files['Jobs.md']]));
  t.check('no draft is left, and it says Saved', (await drafts(p)).length === 0 && await H.status(p) === 'Saved', JSON.stringify([await drafts(p), await H.status(p)]));
  t.check('the other note is as it was', await words(p) === 'other\n' && gh.files['Other.md'] === 'other\n' && await p.evaluate(() => !dirty())); t.check('no page errors', errors().length === 0, errors().join(' | ')); await c.close();
}
{ // The same, and the note opened again before they are there.
  const { gh, c, p } = await open(), h = await hold(c); await p.evaluate(() => { AUTOSAVE_MS = 300; }); await type(p, ' First words.'); await sent(h, p); await p.keyboard.type(' Last words.'); await p.waitForTimeout(60); await go(p, 'Other.md'); await p.evaluate(() => { openFile('Jobs.md'); }); await p.waitForTimeout(100); h.go();
  await p.waitForFunction(() => current?.path === 'Jobs.md' && !opening); await done(p); t.check('opened again at once: every word is there, saved, once', await words(p) === JOBS.replace('My part.', 'My part. First words. Last words.') && gh.files['Jobs.md'] === await words(p) && await p.evaluate(() => !dirty() && current.sha === fileAt('Jobs.md').sha), JSON.stringify([await words(p), gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // Left at once while GitHub has a newer version, changed in another place.
  const { gh, c, p, agent, errors } = await open(); await slow(p); agent(s => s.replace('Their part.', 'Their part, longer.')); await type(p, ' And mine.'); await go(p, 'Other.md'); await done(p);
  t.check('left while GitHub had a newer version: both are kept', gh.files['Jobs.md'] === JOBS.replace('Their part.', 'Their part, longer.').replace('My part.', 'My part. And mine.'), JSON.stringify(gh.files['Jobs.md']));
  t.check('and it says so', MERGED.test(await H.status(p)) && (await drafts(p)).length === 0, JSON.stringify([await H.status(p), await drafts(p)])); t.check('no page errors either', errors().length === 0, errors().join(' | ')); await c.close();
}
{ // The same place changed: nothing is written over, and the words are kept.
  const { gh, c, p, agent } = await open(); await slow(p); agent(s => s.replace('My part.', 'My part, theirs.')); const theirs = gh.files['Jobs.md']; await type(p, ' And mine.'); await go(p, 'Other.md'); await done(p);
  t.check('left while the same line was changed on GitHub: theirs stays, and it says where the words are', gh.files['Jobs.md'] === theirs && /^Not saved: Jobs\.md has changed on GitHub in the same place\. Your words are kept: open the note again to get them back\.$/.test(await H.status(p)), JSON.stringify([gh.files['Jobs.md'], await H.status(p)]));
  await go(p, 'Jobs.md'); await done(p); t.check('opened again, they are there', (await words(p)).includes('My part. And mine.') && await p.isVisible('#btn-discard'), JSON.stringify(await words(p)));
  await p.click('#btn-save'); await done(p); t.check('Save asks, and still writes over nothing', gh.files['Jobs.md'] === theirs && /^Conflict: Jobs\.md changed on GitHub where you edited it\. Save yours as a copy/.test(await H.status(p)) && await p.isVisible('#btn-copy'), await H.status(p)); await c.close();
}
{ // A draft on an older version, found again when the note has moved on.
  const { gh, c, p, agent, anew } = await open(); await slow(p); await p.evaluate(() => { window.real = fetch; window.fetch = (u, o) => o && o.method === 'PUT' ? Promise.reject(TypeError('no signal')) : real(u, o); }); await type(p, ' And mine.'); await go(p, 'Other.md'); await done(p); const kept = await drafts(p);
  t.check('the save of a note left failed: the open one, with nothing to save, does not offer Save', await p.evaluate(() => !dirty()) && await p.isDisabled('#btn-save'));
  agent(s => s.replace('Their part.', 'Their part, longer.')); agent(s => s.replace('One line.', 'One line, longer.')); await anew(); await go(p, 'Jobs.md'); await done(p); const said = await H.status(p);
  t.check('(a draft on an older version is shown, and says what Save will do)', kept.length === 1 && (await words(p)).includes('And mine.') && /has also changed on GitHub\. Saving puts the two versions together, or asks if they clash\.$/.test(said), said);
  await p.click('#btn-save'); await done(p); t.check('Save does put the two together', gh.files['Jobs.md'] === JOBS.replace('Their part.', 'Their part, longer.').replace('One line.', 'One line, longer.').replace('My part.', 'My part. And mine.') && await words(p) === gh.files['Jobs.md'] && MERGED.test(await H.status(p)), JSON.stringify([gh.files['Jobs.md'], await H.status(p)]));
  t.check('and nothing is left over', (await drafts(p)).length === 0 && !await p.isVisible('#btn-discard') && await p.evaluate(() => !dirty())); await c.close();
}
{ // The same page, and the signal is back: they go in by themselves, put together with what is there by now.
  const { gh, c, p, agent } = await open(); await slow(p); await p.evaluate(() => { window.real = fetch; window.fetch = (u, o) => o && o.method === 'PUT' ? Promise.reject(TypeError('no signal')) : real(u, o); }); await type(p, ' And mine.'); await go(p, 'Other.md'); await done(p);
  agent(s => s.replace('Their part.', 'Their part, longer.')); await p.evaluate(() => { window.fetch = real; return refreshTree(); }); await p.waitForFunction(() => !saveAgain.size); await done(p);
  t.check('the signal is back: words of a note that was left go in by themselves, with what changed there meanwhile', gh.files['Jobs.md'] === JOBS.replace('Their part.', 'Their part, longer.').replace('My part.', 'My part. And mine.') && (await drafts(p)).length === 0 && await words(p) === 'other\n', JSON.stringify([gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // The older version cannot be read, or is no longer there: it asks.
  const { gh, c, p, agent, anew } = await open(); await slow(p); await p.evaluate(() => { window.real = fetch; window.fetch = (u, o) => o && o.method === 'PUT' ? Promise.reject(TypeError('no signal')) : real(u, o); }); await type(p, ' And mine.'); await go(p, 'Other.md'); await done(p);
  agent(s => s.replace('Their part.', 'Their part, longer.')); const theirs = gh.files['Jobs.md']; await c.route(/\/git\/blobs\//, r => r.fulfill({ status: 404, json: { message: 'Not Found' } })); await anew(); await go(p, 'Jobs.md'); await done(p); await p.click('#btn-save'); await done(p);
  t.check('what it was typed on is no longer to be had: it asks, and nothing is written over', gh.files['Jobs.md'] === theirs && /^Conflict/.test(await H.status(p)) && (await words(p)).includes('And mine.') && await p.isVisible('#btn-copy'), await H.status(p)); await c.close();
}
{ // An agent at work: a newer version each time.
  const { gh, c, p, agent } = await open(); await slow(p); let n = 0; await c.route(API, r => { if (r.request().method() === 'PUT' && n < 3) { n++; agent(s => s.replace('Their part', 'Their part ' + n)); } return r.fallback(); }); await type(p, ' And mine.'); await p.click('#btn-save'); await done(p);
  t.check('GitHub has a newer version three times running: Save still puts them together', n === 3 && gh.files['Jobs.md'] === JOBS.replace('Their part', 'Their part 3 2 1').replace('My part.', 'My part. And mine.') && MERGED.test(await H.status(p)), JSON.stringify([n, gh.files['Jobs.md'], await H.status(p)]));
  await type(p, ' More.'); await p.click('#btn-save'); await done(p); t.check('the next save is an ordinary one', await H.status(p) === 'Saved' && gh.files['Jobs.md'].includes('And mine. More.'), await H.status(p)); await c.close();
}
{ // Refused for a while, and in the end it goes in. An hour later the same again: the half minute begins anew.
  const { gh, c, p } = await open(); await slow(p); let bad = true; await c.route(API, r => bad && r.request().method() === 'PUT' ? r.fulfill({ status: 409, json: { message: 'Jobs.md does not match' } }) : r.fallback());
  await type(p, ' And mine.'); await p.click('#btn-save'); await done(p); const first = await H.status(p); bad = false; await p.click('#btn-save'); await done(p); const there = /And mine/.test(gh.files['Jobs.md']); await p.evaluate(() => { if (current.late) current.late -= 36e5; }); bad = true; await type(p, ' More.'); await p.click('#btn-save'); await done(p);
  t.check('refused for a while, then saved, and an hour later refused again: it says once more that GitHub is behind, and asks nothing', there && [first, await H.status(p)].every(x => /does not show the latest version/.test(x)), JSON.stringify([first, there, await H.status(p)])); await c.close();
}
{ // For ever: it stops and asks. In the first half a minute GitHub may only be behind with what it shows (N654): that is said, and tried again.
  const { gh, c, p } = await open(); await slow(p); let n = 0; await c.route(API, r => { if (r.request().method() !== 'PUT') return r.fallback(); n++; return r.fulfill({ status: 409, json: { message: 'Jobs.md does not match' } }); }); await type(p, ' And mine.'); await p.click('#btn-save'); await done(p); const few = n, told = await H.status(p); await p.evaluate(() => { current.late -= 3e4; }); await p.click('#btn-save'); await done(p);
  t.check('refused for ever: a few tries, then it says that GitHub is behind; a few more after half a minute, then it asks', few > 1 && few < 8 && n > few && n - few < 8 && /does not show the latest version/.test(told) && gh.files['Jobs.md'] === JOBS && /^Conflict/.test(await H.status(p)), JSON.stringify([few, told, n, await H.status(p)])); await c.close();
}
{ // The very same words are there already.
  const { gh, c, p, agent } = await open(); await slow(p); agent(s => s.replace('My part.', 'My part. And mine.')); await type(p, ' And mine.'); await p.click('#btn-save'); await done(p);
  t.check('the same words are on GitHub already: saved, and it says so', /^(Saved|Merged)/.test(await H.status(p)) && await p.evaluate(() => !dirty()) && !await p.isVisible('#btn-discard') && (await drafts(p)).length === 0 && !/unsaved|conflict/.test(await p.textContent('#crumb')), JSON.stringify([await H.status(p), await p.textContent('#crumb')])); await c.close();
}
{ // While the words of one note are on their way, the pencil of another works.
  const { c, p } = await open(), h = await hold(c); await p.evaluate(() => { AUTOSAVE_MS = 300; }); await type(p, ' First words.'); await sent(h, p); await p.keyboard.type(' Last words.'); await p.waitForTimeout(60); await go(p, 'Other.md'); h.go(); let late; const gate = new Promise(r => { late = r; });
  await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); h.put.push('second'); await gate; return r.fallback(); }); await sent(h, p, 2); const busy = await p.evaluate(() => Object.keys(pinBusy)); await p.evaluate(() => { readView(true); }); await p.click('#btn-preview'); await p.waitForTimeout(150);
  t.check('the pencil waits for the open note only', busy.join() === 'Jobs.md' && !await p.evaluate(() => inPreview()), JSON.stringify(busy)); late(); await done(p); await c.close();
}
await H.stop(); t.finish();
