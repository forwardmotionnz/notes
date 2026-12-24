/* N62: a copy of your notes on the device. The text of the repository's Markdown notes and the list of its files are kept in the
   browser's own storage (Cache API), so that notes open at once, and can be read and searched without a signal. GitHub is asked at
   the same time, always: what it holds takes the copy's place, but never the place of words just typed. */
import * as H from './harness.mjs';

const t = H.suite('device-copy');
await H.start();
const NAME = 'padgit-notes', API = 'https://api.github.com/**';

// What is kept in the browser: the list under `list`, each text under its version. null when there is nothing, not even the box.
const kept = p => p.evaluate(async name => {
  if (!(await caches.keys()).includes(name)) return null;
  const box = await caches.open(name), out = {};
  for (const k of await box.keys()) out[k.url.split('/').pop()] = await (await box.match(k)).json();
  return out;
}, NAME);
const texts = async p => { const k = await kept(p); return k && Object.keys(k).filter(n => n !== 'list').map(n => k[n]); };
const filled = p => p.waitForFunction(() => treeState === 'ok' && !pinScanning, null, { timeout: 20000 });
const open = (p, path) => p.waitForFunction(path => current?.path === path, path, { timeout: 4000 }).then(() => true, () => false);
const said = p => p.textContent('#status');
const words = p => p.evaluate(() => document.body.classList.contains('preview-view') ? document.getElementById('preview').innerText : editor.getValue());
const b64 = s => Buffer.from(s, 'utf-8').toString('base64');

// Holds GitHub's answers back until free(): a slow network. `match` chooses which.
async function hold(c, match = () => true) {
  let through = false; const waiting = [];
  await c.route(API, async r => { if (!through && match(r.request())) await new Promise(go => waiting.push(go)); return r.fallback().catch(() => {}); });
  return { get n() { return waiting.length; }, free() { through = true; waiting.splice(0).forEach(go => go()); } };
}
const reads = r => r.method() === 'GET';
const reading = path => r => r.method() === 'GET' && decodeURIComponent(r.url()).includes('/contents/' + path);
// No signal: every request fails, until back().
async function noSignal(c) {
  let off = true; await c.route(API, r => off ? r.abort() : r.fallback());
  return { back() { off = false; }, lost() { off = true; } };
}
// Counts the notes read from GitHub.
async function count(c) {
  const seen = []; await c.route(API, r => { if (reading('')(r.request())) seen.push(decodeURIComponent(r.request().url().split('/contents/')[1].split('?')[0])); return r.fallback(); });
  return seen;
}
async function device(files, opts = {}, gh = H.fakeGitHub({ files: { ...files } })) {
  const c = await H.context(gh, opts), p = await H.page(c); p.setDefaultTimeout(8000);
  await H.signIn(p, opts.sign); await filled(p);
  return { gh, c, p };
}

/* ===== what is kept, and a relaunch with GitHub silent ===== */
{
  const { gh, c, p } = await device({ 'a.md': '# Alpha\n\nfirst words\n', 'sub/b.md': '---\npinned: true\n---\n# Beta\n\nneedle here\n', 'c.txt': 'plain text',
    '.secret/x.md': 'hidden words', 'big.md': 'x'.repeat(1024 * 1024 + 1), 'pic.png': 'png' });
  let k = await kept(p); const got = await texts(p) || [];
  t.check('the text of every Markdown note is on the device, and of a text file whose first words the home screen shows; nothing else', got.length === 3 && ['a.md', 'sub/b.md', 'c.txt'].every(f => got.includes(gh.files[f])), JSON.stringify(got).slice(0, 200));
  t.check('each under its version, which names its content', !!k && k[gh.sha('a.md')] === gh.files['a.md']);
  t.check('and the list of files', !!k?.list && JSON.stringify(k.list).includes('sub/b.md'));
  await p.evaluate(() => openFile('a.md')); await open(p, 'a.md');
  const slow = await hold(c);
  await p.reload();
  const rowsNow = await H.rows(p);
  t.check('relaunch: the last note shows while GitHub has answered nothing', await open(p, 'a.md') && (await words(p)).includes('first words') && slow.n > 0, String(slow.n));
  t.check('relaunch: and the list of files', ['sub', 'a.md'].every(n => rowsNow.includes(n)), JSON.stringify(rowsNow));
  t.check('relaunch: and what is pinned', (await p.$$eval('#pin-tabs button', e => e.map(b => b.textContent))).includes('b.md'));
  await p.evaluate(() => { openFile('sub/b.md'); });
  t.check('another note shows as soon as it is chosen', await open(p, 'sub/b.md') && (await words(p)).includes('needle here'));
  slow.free(); await H.settle(p, 3000); await filled(p);
  t.check('GitHub\'s answers change nothing when nothing has changed', (await words(p)).includes('needle here') && await p.evaluate(() => !dirty() && !current.touched) && gh.commits.length === 0, await said(p));
  t.check('and nothing is said about it', !(await said(p)).trim(), await said(p));
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}

/* ===== changed on GitHub since ===== */
{
  const para = n => `Paragraph ${n} ` + 'with some words in it to fill the line and a little more than that '.repeat(3);
  const long = '# Long\n\n' + Array.from({ length: 60 }, (_, i) => para(i)).join('\n\n') + '\n';
  const { gh, c, p } = await device({ 'long.md': long, 'other.md': '# Other\n' });
  await p.evaluate(() => openFile('long.md')); await open(p, 'long.md');
  const top = () => p.evaluate(() => { const box = document.getElementById('preview').getBoundingClientRect(); const el = [...document.querySelectorAll('#preview p')].find(e => e.getBoundingClientRect().bottom > box.top + 40); return el && [el.textContent.slice(0, 14), Math.round(el.getBoundingClientRect().top - box.top)]; });
  await p.evaluate(() => { document.getElementById('preview').scrollTop = 1800; }); await p.waitForTimeout(150);
  const before = await top();
  gh.files['long.md'] = long.replace('# Long\n\n', '# Long\n\n' + Array.from({ length: 8 }, (_, i) => 'Written by the agent ' + i).join('\n\n') + '\n\n'); gh.touch('agent');
  const slow = await hold(c, reads);
  await p.reload(); await open(p, 'long.md');
  const early = await top();
  t.check('changed elsewhere: the copy shows at once, where it was left', !(await words(p)).includes('Written by the agent') && early && before && early[0] === before[0], JSON.stringify([before, early]));
  slow.free(); await p.waitForFunction(() => editor.getValue().includes('Written by the agent'), null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(200);
  const late = await top();
  t.check('then the version on GitHub takes its place', (await words(p)).includes('Written by the agent 7') && await p.evaluate(() => !dirty()));
  t.check('and the page stays where it was', late && early && late[0] === early[0] && Math.abs(late[1] - early[1]) < 4, JSON.stringify([early, late]));
  t.check('it says so', /changed on GitHub/i.test(await said(p)), await said(p));
  await p.evaluate(() => previewView(false)); await p.evaluate(() => { editor.undo(); });
  t.check('Undo does not bring the old text back', (await H.editorValue(p)).includes('Written by the agent'));
  await filled(p); await H.settle(p, 1500);
  const k = await texts(p) || [];
  t.check('the device keeps the new version, and drops the one before it', k.length === 2 && k.includes(gh.files['long.md']) && !k.includes(long), k.map(x => x.length).join());
  t.check('nothing written', gh.commits.length === 0);
  await c.close();
}

/* ===== typing, ticking and saving before GitHub has answered ===== */
{
  const note = '# List\n\n- [ ] one\n- [ ] two\n\nmiddle\n\nlast line\n', { gh, c, p } = await device({ 'n.md': note, 'm.md': '# M\n' });
  await p.evaluate(() => openFile('n.md')); await open(p, 'n.md');
  // words typed into the copy, while the note has changed on GitHub
  gh.files['n.md'] = note.replace('middle', 'middle, by the agent'); gh.touch('agent');
  let slow = await hold(c, reads);
  await p.reload(); await open(p, 'n.md');
  await H.setEditor(p, note + 'typed at once\n');
  slow.free(); await H.settle(p, 1500);
  t.check('words typed before the answer stay', (await H.editorValue(p)).includes('typed at once'), await H.editorValue(p));
  await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 9000 }).catch(() => {});
  t.check('and are saved with the change made on GitHub', gh.files['n.md'].includes('typed at once') && gh.files['n.md'].includes('by the agent') && (await H.editorValue(p)) === gh.files['n.md'], JSON.stringify([gh.files['n.md'], await H.editorValue(p)]));
  // a box ticked in the copy
  slow = await hold(c, reads);
  await p.reload(); await open(p, 'n.md'); await H.tick(p, 'one');
  await p.waitForFunction(() => !Object.keys(pinBusy).length, null, { timeout: 5000 }).catch(() => {});
  slow.free(); await H.settle(p, 1500);
  t.check('a box ticked before the answer stays ticked, and is saved', gh.files['n.md'].includes('- [x] one') && (await H.editorValue(p)).includes('- [x] one'), gh.files['n.md']);
  // the answer to a question asked before a save comes after it
  await p.reload(); await open(p, 'n.md'); await H.settle(p, 1500); await filled(p);
  const old = gh.files['n.md'], answer = { path: 'n.md', sha: gh.sha('n.md'), size: Buffer.byteLength(old), encoding: 'base64', content: b64(old) };
  await p.evaluate(() => openFile('m.md')); await open(p, 'm.md'); await H.settle(p, 800);
  let late, asked = 0; const gate = new Promise(r => { late = r; });
  await c.route(API, async r => { if (!asked && reading('n.md')(r.request())) { asked++; await gate; return r.fulfill({ json: answer }); } return r.fallback(); });
  await p.evaluate(() => { openFile('n.md'); }); await open(p, 'n.md');
  await H.setEditor(p, old + 'saved meanwhile\n'); await p.click('#btn-save');
  await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 5000 }).catch(() => {});
  t.check('(the save lands first)', gh.files['n.md'].includes('saved meanwhile') && asked === 1, String(asked));
  late(); await H.settle(p, 1200);
  t.check('an answer older than a save does not undo it', (await H.editorValue(p)).includes('saved meanwhile') && await p.evaluate(() => !dirty()), await H.editorValue(p));
  await p.evaluate(() => openFile('m.md')); await open(p, 'm.md'); await H.settle(p, 500);
  const quiet = await hold(c, reading('n.md')); await p.evaluate(() => { openFile('n.md'); }); await open(p, 'n.md');
  t.check('nor on the device: the note comes back as saved', (await p.evaluate(() => editor.getValue())).includes('saved meanwhile'), await p.evaluate(() => editor.getValue()));
  quiet.free(); await H.settle(p, 800);
  // chosen, then left for another before the answer
  gh.files['m.md'] = '# M changed\n'; gh.touch('agent'); slow = await hold(c, reading('m.md'));
  await p.evaluate(() => { openFile('m.md'); }); await open(p, 'm.md'); await p.evaluate(() => { openFile('n.md'); }); await open(p, 'n.md');
  slow.free(); await H.settle(p, 1200);
  t.check('a late answer for a note that was left touches nothing', await p.evaluate(() => current.path === 'n.md' && !editor.getValue().includes('M changed')));
  const others = p.errors.filter(e => !/status of 409/.test(e));   // the conflict met on purpose above
  t.check('no page errors', others.length === 0, others.join(' | '));
  await c.close();
}

{
  // An answer that holds someone else's version, but older than a save made here since: the save put that version in already.
  const { gh, c, p } = await device({ 'n.md': '# N\n\ntop\n\nmiddle\n\n- [ ] milk\n\nend\n', 'm.md': '# M\n' }), first = gh.files['n.md'];
  gh.files['n.md'] = first.replace('top', 'top, by the agent'); gh.touch('agent');
  const theirs = { path: 'n.md', sha: gh.sha('n.md'), size: Buffer.byteLength(gh.files['n.md']), encoding: 'base64', content: b64(gh.files['n.md']) };
  let late, asked = 0; const gate = new Promise(r => { late = r; });
  await c.route(API, async r => { if (!asked && reading('n.md')(r.request())) { asked++; await gate; return r.fulfill({ json: theirs }); } return r.fallback(); });
  await p.evaluate(() => { openFile('n.md'); }); await open(p, 'n.md');
  await H.setEditor(p, first + 'mine\n'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 5000 }).catch(() => {});
  t.check('(both are saved)', /by the agent[\s\S]*mine/.test(gh.files['n.md']) && asked === 1, gh.files['n.md']);
  late(); await H.settle(p, 1000);
  t.check('their version, answered late, does not take the place of both', /by the agent[\s\S]*mine/.test(await p.evaluate(() => editor.getValue())) && await p.evaluate(() => !dirty()), await p.evaluate(() => editor.getValue()));
  // a tick on its way when the list brings a newer version: the box stays ticked
  await filled(p); await H.preview(p); await H.settle(p, 500);
  gh.files['n.md'] = gh.files['n.md'].replace('end', 'end, by the agent too'); gh.touch('agent');
  let slow = await hold(c, reading('n.md')), put = await hold(c, r => r.method() === 'PUT');
  await p.evaluate(() => { refreshTree(); }); for (let i = 0; i < 40 && !slow.n; i++) await p.waitForTimeout(100);
  await H.tick(p, 'milk'); await p.waitForTimeout(200);
  const ticked = () => p.evaluate(() => document.querySelector('#pin-list .task input')?.checked);
  slow.free(); await p.waitForTimeout(500);
  t.check('a newer version arrives while a tick is on its way: the box does not jump back', put.n === 1 && await ticked() === true, JSON.stringify([put.n, await ticked()]));
  put.free(); await p.waitForFunction(() => !Object.keys(pinBusy).length, null, { timeout: 6000 }).catch(() => {}); await H.settle(p, 1000);
  // a note left with words on their way, and chosen again: never what it was before them
  await p.evaluate(() => openFile('m.md')); await open(p, 'm.md'); await H.settle(p, 800);
  put = await hold(c, r => r.method() === 'PUT');
  await p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/draft/.test(k)) throw new Error('full'); return set.call(this, k, v); }; window.drafts = () => { Storage.prototype.setItem = set; }; });   // no room for a draft
  await H.setEditor(p, '# M\n\nwords on their way\n');
  await p.evaluate(() => { openFile('n.md'); }); await open(p, 'n.md');
  await p.evaluate(() => { window.seen = []; const was = editor.setValue; editor.setValue = function (v) { if (openingPath === 'm.md') window.seen.push(v); return was.call(this, v); }; openFile('m.md'); });
  await p.waitForTimeout(500); put.free(); await open(p, 'm.md'); await H.settle(p, 1000);
  const seen = await p.evaluate(() => { window.drafts(); return window.seen; });
  t.check('a note chosen again while its save is on its way never shows the version before', seen.length > 0 && seen.every(v => v.includes('words on their way')), JSON.stringify(seen));
  // GitHub answers with the words of the very save that is on its way, while more are typed: that is no one else's change
  await H.settle(p, 500); const m1 = '# M\n\nwords on their way\nmore\n'; await p.evaluate(() => openFile('n.md')); await open(p, 'n.md'); await H.settle(p, 800);
  let answer; const wait = new Promise(r => { answer = r; }); let once = 0;
  await c.route(API, async r => { if (!once && reading('m.md')(r.request())) { once++; await wait; return r.fulfill({ json: { path: 'm.md', sha: 'f'.repeat(40), size: Buffer.byteLength(m1), encoding: 'base64', content: b64(m1) } }); } return r.fallback(); });
  await p.evaluate(() => { openFile('m.md'); }); await open(p, 'm.md'); put = await hold(c, r => r.method() === 'PUT');
  await H.setEditor(p, m1); await p.click('#btn-save'); await p.waitForFunction(() => saving); await H.setEditor(p, m1 + 'and more\n');
  answer(); await p.waitForTimeout(500);
  t.check('the answer holds the words being saved, and more were typed: nobody else changed it', once === 1 && put.n === 1 && !/also changed/.test(await said(p)), JSON.stringify([once, put.n, await said(p)]));
  put.free(); await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 8000 }).catch(() => {});
  t.check('and all of them are saved', gh.files['m.md'] === m1 + 'and more\n', gh.files['m.md']);
  // an answer that comes while the note is being moved
  await p.evaluate(() => openFile('n.md')); await open(p, 'n.md'); await H.settle(p, 1000);
  const read = await hold(c, reading('m.md')), post = await hold(c, r => /POST|PATCH/.test(r.method()));
  await p.evaluate(() => { openFile('m.md'); }); await open(p, 'm.md'); const was = await p.evaluate(() => [current.sha, editor.getValue()].join());
  await p.evaluate(() => { moveCurrent(current, 'moved.md'); }); for (let i = 0; i < 40 && !post.n; i++) await p.waitForTimeout(100);
  gh.files['m.md'] += 'by the agent\n'; gh.touch('agent'); read.free(); await p.waitForTimeout(500);
  t.check('nor does an answer change a note that is being moved', await p.evaluate(() => !!moving) && await p.evaluate(() => [current.sha, editor.getValue()].join()) === was, await p.evaluate(() => [!!moving, current.sha].join()));
  post.free(); await p.waitForFunction(() => !moving, null, { timeout: 8000 }).catch(() => {}); await H.settle(p, 1500);
  t.check('and what the agent wrote is still there', Object.values(gh.files).some(f => f.includes('and more\nby the agent')), JSON.stringify(gh.files));
  // the same with a tick on its way
  await p.evaluate(() => openFile('n.md')); await open(p, 'n.md'); await H.settle(p, 800); const boxed = /\[x\] milk/.test(gh.files['n.md']);
  put = await hold(c, r => r.method() === 'PUT'); await H.tick(p, 'milk'); await p.waitForTimeout(100);
  await p.evaluate(() => { openFile('m.md'); }); await open(p, 'm.md'); await p.evaluate(() => { window.seen = []; const was = editor.setValue; editor.setValue = function (v) { if (openingPath === 'n.md') window.seen.push(v); return was.call(this, v); }; openFile('n.md'); });
  await p.waitForTimeout(500); put.free(); await open(p, 'n.md'); await H.settle(p, 1000);
  const again = await p.evaluate(() => window.seen);
  t.check('nor one whose tick is on its way', again.length > 0 && again.every(v => /\[x\] milk/.test(v) !== boxed), JSON.stringify([boxed, again]));
  await c.close();
}

/* ===== deleted or moved on GitHub ===== */
{
  const { gh, c, p } = await device({ 'gone.md': '# Gone\n\nold words\n', 'stay.md': '# Stay\n' });
  await p.evaluate(() => openFile('gone.md')); await open(p, 'gone.md');
  delete gh.files['gone.md']; gh.touch('agent');
  let slow = await hold(c);
  await p.reload(); await open(p, 'gone.md');
  t.check('deleted elsewhere: the copy shows until GitHub answers', (await words(p)).includes('old words'));
  slow.free(); await p.waitForFunction(() => !current, null, { timeout: 6000 }).catch(() => {}); await H.settle(p, 1500);
  t.check('then the note closes, and it says why', await p.evaluate(() => !current && !editor.getValue()) && /gone\.md.*(deleted|moved)/i.test(await said(p)), await said(p));
  t.check('and leaves the list', !(await H.rows(p)).includes('gone.md'));
  t.check('it is not put back', !('gone.md' in gh.files) && gh.commits.length === 0);
  gh.files['later.md'] = '# Later\n'; await p.evaluate(() => refreshTree()); await filled(p); await H.settle(p, 500);
  delete gh.files['later.md']; await p.evaluate(() => { openFile('later.md'); }); await H.settle(p, 1200);
  t.check('deleted since the list was read, and chosen: it closes, and leaves the list', await p.evaluate(() => !current) && !(await H.rows(p)).includes('later.md') && /later\.md/.test(await said(p)), await said(p));
  await p.evaluate(() => openFile('stay.md')); await open(p, 'stay.md'); await H.settle(p, 500);
  delete gh.files['stay.md']; gh.files['x.md'] = 'x'; gh.touch('agent'); slow = await hold(c);
  await p.reload(); await open(p, 'stay.md'); await H.setEditor(p, '# Stay\n\nmy words\n');
  slow.free(); await H.settle(p, 2500);
  t.check('with words typed into it, they stay', (await H.editorValue(p) || '').includes('my words'), await said(p));
  t.check('and wait to be saved on purpose', !('stay.md' in gh.files), JSON.stringify(gh.files));
  await c.close();
}
{
  // What was typed here is what GitHub holds by now (saved from another device, or a save whose answer never came): nothing is unsaved.
  const { gh, c, p } = await device({ 'same.md': '# Same\n\nold\n' }), mine = '# Same\n\nold\nand new\n';
  await p.evaluate(() => openFile('same.md')); await open(p, 'same.md'); await H.settle(p, 500);
  await c.route(API, r => r.request().method() === 'PUT' ? r.abort('internetdisconnected') : r.fallback());
  await H.setEditor(p, mine); await H.settle(p, 300);
  gh.files['same.md'] = mine; gh.touch('phone');
  const slow = await hold(c); p.removeAllListeners('dialog'); p.on('dialog', d => d.accept()); await p.reload(); await open(p, 'same.md');
  t.check('a draft shows at once, marked unsaved', (await p.evaluate(() => editor.getValue())) === mine && !await p.isDisabled('#btn-save') && /draft/.test(await p.textContent('#crumb')), await p.textContent('#crumb'));
  slow.free(); await H.settle(p, 1500);
  t.check('GitHub holds the same words already: nothing is unsaved any more', await p.isDisabled('#btn-save') && !/draft/.test(await p.textContent('#crumb')) && !await p.isVisible('#btn-discard') &&
    await p.evaluate(() => !readDraft('same.md') && !dirty() && !/also changed/.test(document.getElementById('status').textContent)), JSON.stringify([await p.textContent('#crumb'), await said(p)]));
  t.check('and nothing is sent', gh.commits.length === 0 && gh.files['same.md'] === mine);
  await c.close();
}

/* ===== without a signal ===== */
{
  const { gh, c, p } = await device({ 'a.md': '# Alpha\n\nsee [[sub/b]] #tagged\n', 'sub/b.md': '# Beta\n\nneedle here\n', 'c.md': '# C\n' });
  await p.evaluate(() => openFile('a.md')); await open(p, 'a.md');
  const net = await noSignal(c);
  await p.evaluate(() => { openFile('sub/b.md'); });
  t.check('no signal: a note not opened before can be read', await open(p, 'sub/b.md') && (await words(p)).includes('needle here'));
  await H.settle(p, 500);
  t.check('and it says it is the copy', /could not reach GitHub.*kept on this device/i.test(await said(p)), await said(p));
  await p.reload();
  t.check('relaunched without a signal: the last note shows', await open(p, 'sub/b.md') && (await words(p)).includes('needle here'), await said(p));
  await H.settle(p, 1000);
  t.check('and the list of files', (await H.rows(p)).includes('c.md'), JSON.stringify(await H.rows(p)));
  t.check('and it says it is the copy', /could not reach GitHub.*kept on this device/i.test(await said(p)), await said(p));
  await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter'); await p.waitForFunction(() => !searchRunning);
  t.check('contents can be searched', JSON.stringify(await H.rows(p)) === '["sub/b.md"]' && !/incomplete/i.test(await p.textContent('#search-status')), JSON.stringify([await H.rows(p), await p.textContent('#search-status')]));
  await p.fill('#filter', '');
  await p.evaluate(() => { document.getElementById('backlinks').open = true; });
  t.check('Linked from works', await p.waitForFunction(() => document.getElementById('backlinks-list').textContent === 'a.md', null, { timeout: 4000 }).then(() => true, () => false), await p.textContent('#backlinks-status'));
  await p.evaluate(() => { document.getElementById('tags-panel').open = true; });
  t.check('Tags work', await p.waitForFunction(() => document.getElementById('tag-counts').textContent.includes('#tagged (1)'), null, { timeout: 4000 }).then(() => true, () => false), await p.textContent('#tags-status'));
  // written without a signal: kept, and saved once it is back
  await H.setEditor(p, '# Beta\n\nneedle here\n\nwritten on the train\n'); await p.click('#btn-save'); await H.settle(p, 1000);
  t.check('what is written stays on the device', await p.evaluate(() => readDraft('sub/b.md')?.text.includes('on the train')));
  net.back(); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 5000 }).catch(() => {});
  t.check('and is saved when the signal is back', gh.files['sub/b.md'].includes('on the train'));
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}

/* ===== the bytes of a note survive the copy ===== */
{
  const odd = '\uFEFF# Windows\r\n\r\nline one\r\nline two\n\nmixed\r\n', { gh, c, p } = await device({ 'odd.md': odd, 'm.md': '# M\n' });
  await p.evaluate(() => openFile('odd.md')); await open(p, 'odd.md');
  const slow = await hold(c, reads);
  await p.reload(); await open(p, 'odd.md');
  t.check('odd line endings open clean from the copy', await p.evaluate(() => !dirty() && !readDraft('odd.md')) && (await p.evaluate(() => editor.getValue())) === '# Windows\n\nline one\nline two\n\nmixed\n');
  await H.setEditor(p, '# Windows\n\nline one\nline two, more\n\nmixed\n'); await p.click('#btn-save');
  await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 5000 }).catch(() => {});
  t.check('and only what was typed changes in the file', gh.files['odd.md'] === odd.replace('line two', 'line two, more'), JSON.stringify(gh.files['odd.md']));
  slow.free(); await H.settle(p, 500); await c.close();
}

/* ===== Discard loads what GitHub holds ===== */
{
  const { gh, c, p } = await device({ 'd.md': '# D\n\nfirst\n' });
  await p.evaluate(() => openFile('d.md')); await open(p, 'd.md'); await H.settle(p, 500);
  await H.setEditor(p, '# D\n\nmine\n'); gh.files['d.md'] = '# D\n\ntheirs\n'; gh.touch('agent');
  await p.evaluate(() => { current.touched = false; clearTimeout(autosaveTimer); syncDraft(); showDiscard(true); });
  const slow = await hold(c, reading('d.md')); await p.click('#btn-discard'); await p.waitForTimeout(300);
  t.check('Discard waits for GitHub, not the copy', (await H.editorValue(p)).includes('mine'));
  slow.free(); await H.settle(p, 1500);
  t.check('and shows what is there now', await p.evaluate(() => editor.getValue()) === gh.files['d.md'], await p.evaluate(() => editor.getValue()));
  await c.close();
}

/* ===== the list and the open note keep up with GitHub ===== */
{
  const long = t => '# Plan\n\n' + Array.from({ length: 50 }, (_, i) => t + ' ' + i + ' and some more words to fill the line').join('\n\n') + '\n';
  const files = { 'plan.md': long('Line'), 'other.md': '# Other\n', ...Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['z' + String(i).padStart(2, '0') + '.md', '# Z' + i + '\n'])) };
  const { gh, c, p } = await device(files);
  const show = on => p.evaluate(on => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => on ? 'visible' : 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  const asked = []; await c.route(API, r => { asked.push(r.request().method() + ' ' + decodeURIComponent(r.request().url().replace(/^.*obsidian-vault/, ''))); return r.fallback(); });
  await p.evaluate(() => openFile('plan.md')); await open(p, 'plan.md'); await H.settle(p, 500);
  // ↻ brings the open note up to date
  gh.files['plan.md'] = long('By the agent'); gh.touch('agent'); await p.click('#btn-refresh');
  t.check('\u21bb brings the open note up to date', await p.waitForFunction(() => editor.getValue().includes('By the agent 3'), null, { timeout: 4000 }).then(() => true, () => false));
  t.check('and says so', await p.waitForFunction(() => /changed on GitHub/.test(document.getElementById('status').textContent), null, { timeout: 2000 }).then(() => true, () => false), await said(p));
  // a moment after a save of one's own, too
  await H.setEditor(p, long('Mine')); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await H.settle(p, 300);
  gh.files['plan.md'] = long('The agent again'); gh.touch('agent'); await p.click('#btn-refresh');
  t.check('also a moment after a save made here', await p.waitForFunction(() => editor.getValue().includes('The agent again 3'), null, { timeout: 4000 }).then(() => true, () => false));
  await H.settle(p, 1500); await filled(p);
  // coming back to the page
  await p.evaluate(() => { document.getElementById('tree').scrollTop = 700; }); const at = await p.evaluate(() => document.getElementById('tree').scrollTop);
  asked.length = 0; await show(false); await show(true); await p.waitForTimeout(500);
  t.check('back on the page after a moment: nothing is asked', asked.length === 0, asked.join());
  gh.files['plan.md'] = long('While you were away'); gh.files['new.md'] = '# New\n'; gh.touch('agent');
  await show(false); await p.evaluate(() => { listedAt = Date.now() - 60000; }); await show(true);
  t.check('back after a while: the open note is up to date', await p.waitForFunction(() => editor.getValue().includes('While you were away 3'), null, { timeout: 4000 }).then(() => true, () => false));
  t.check('and the list, where it was scrolled to', (await H.rows(p)).includes('new.md') && at > 500 && await p.evaluate(() => document.getElementById('tree').scrollTop) === at, JSON.stringify([at, await p.evaluate(() => document.getElementById('tree').scrollTop)]));
  // no signal on the way back: it says so, and nothing is lost
  await H.settle(p, 1500); await p.evaluate(() => flash('')); const net = await noSignal(c);
  await show(false); await p.evaluate(() => { listedAt = 0; }); await show(true); await H.settle(p, 500);
  t.check('back without a signal: it says that these are the notes kept here, and all is still there', /^Could not reach GitHub\..* These are the notes kept on this device\.$/.test(await said(p)) && (await H.rows(p)).includes('new.md') && await p.evaluate(() => current.path === 'plan.md'), await said(p));
  // the signal comes back: what was typed is saved by itself
  await H.setEditor(p, long('Typed in the tunnel')); await p.waitForFunction(() => current.saveError === 'offline', null, { timeout: 6000 }).catch(() => {});
  net.back(); await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 6000 }).catch(() => {});
  t.check('the signal is back: what was typed is saved by itself', gh.files['plan.md'] === long('Typed in the tunnel'), await said(p));
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
{
  // What GitHub said before a save or a new note is not news after it.
  const { gh, c, p } = await device({ 'a.md': '# A\n\nfirst\n', 'b.md': '# B\n' });
  await p.evaluate(() => openFile('a.md')); await open(p, 'a.md'); await H.settle(p, 500);
  let go; const gate = new Promise(r => { go = r; }), old = await p.evaluate(() => files.map(f => ({ ...f })));
  await c.route('**/git/trees/**', async r => { await gate; return r.fulfill({ json: { sha: 'x', truncated: false, tree: old } }); }, { times: 1 });
  await p.click('#btn-refresh');
  await H.setEditor(p, '# A\n\nfirst\nsecond\n'); await p.waitForFunction(() => !accessPending); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
  await p.evaluate(() => openFile('b.md')); await open(p, 'b.md');   // left before the list arrives
  go(); await H.settle(p, 800);
  const slow = await hold(c, reading('a.md')); await p.evaluate(() => { openFile('a.md'); }); await open(p, 'a.md');
  t.check('a list older than a save: the note comes back as it was saved', (await p.evaluate(() => editor.getValue())).includes('second'), await p.evaluate(() => editor.getValue()));
  slow.free(); await H.settle(p, 500);
  // GitHub's list a moment behind: without the note just made
  await H.newNote(p, 'fresh'); await H.setEditor(p, '# Fresh\n\njust written\n');
  await c.route('**/git/trees/**', r => r.fulfill({ json: { sha: 'y', truncated: false, tree: old } }), { times: 2 });
  await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await H.settle(p, 500); await p.click('#btn-refresh'); await H.settle(p, 800);
  t.check('a list without the note just made here does not close it', await p.evaluate(() => current?.path === 'fresh.md' && editor.getValue().includes('just written')), await said(p));
  await c.close();
}
{
  // Search, Tags, Linked from and Recent ask for the list first when it is not fresh; the search it was asked for goes on.
  const { gh, c, p } = await device({ 'a.md': '# A\n', 'b.md': '# B\n' });
  gh.files['b.md'] = '# B\n\nnewly needled\n'; gh.touch('agent'); await p.evaluate(() => { listedAt = 0; });
  await p.fill('#filter', 'needled'); await p.press('#filter', 'Enter'); await H.settle(p, 800); await p.waitForFunction(() => !searchRunning);
  t.check('search finds what was written on GitHub since', JSON.stringify(await H.rows(p)) === '["b.md"]', JSON.stringify([await H.rows(p), await p.textContent('#search-status')]));
  // the list arrives while a search is running
  let go; const gate = new Promise(r => { go = r; }); await c.route('**/git/trees/**', async r => { await gate; return r.fallback(); }, { times: 1 });
  await p.fill('#filter', ''); await p.evaluate(() => { resetNoteReads(); refreshTree(); }); const slow = await hold(c, reading(''));
  await p.fill('#filter', 'needled'); await p.press('#filter', 'Enter'); await p.waitForTimeout(200);
  go(); await p.waitForTimeout(500); slow.free(); await p.waitForFunction(() => !searchRunning);
  t.check('the list arriving does not end a search', JSON.stringify(await H.rows(p)) === '["b.md"]', JSON.stringify([await H.rows(p), await p.textContent('#search-status')]));
  // with no answer at all, it searches what is here after two seconds
  await p.evaluate(() => { listedAt = 0; }); await filled(p); await p.evaluate(() => { listedAt = 0; });
  const stuck = await hold(c); await p.fill('#filter', 'newly'); await p.press('#filter', 'Enter');
  t.check('GitHub silent: the search goes on without it', await p.waitForFunction(() => !searchRunning && searchResult?.hits.map(h => h[0]).join() === 'b.md', null, { timeout: 4000 }).then(() => true, () => false), await p.textContent('#search-status'));
  stuck.free(); await c.close();
}
{
  // Grown too large on GitHub, or no longer text: what is open is closed or rescued, never saved over it.
  const { gh, c, p } = await device({ 'big.md': '# Small yet\n', 'big2.md': '# Small yet too\n', 'c.md': '# C\n' });
  gh.files['big.md'] = gh.files['big2.md'] = 'x'.repeat(1024 * 1024 + 1); gh.touch('agent');
  await p.evaluate(() => { openFile('big.md'); }); await H.settle(p, 1200);
  t.check('too large now: closed, and it says why', await p.evaluate(() => !current) && /1 MB/.test(await said(p)), await said(p));
  const slow = await hold(c, reading('big2.md')); await p.evaluate(() => { openFile('big2.md'); }); await open(p, 'big2.md'); await H.setEditor(p, '# Small yet too\n\nmy words\n');
  slow.free(); await H.settle(p, 1200);
  t.check('with words typed into it: they are kept as a new note', await p.evaluate(() => /unsaved copy/.test(current?.path) && editor.getValue().includes('my words')) && /1 MB/.test(await said(p)), await said(p));
  t.check('and the large file is left alone', gh.files['big2.md'].length > 1024 * 1024 && gh.commits.length === 0);
  await c.close();
}
{
  // Whether the repository can be changed is remembered: a box can be ticked before GitHub has answered anything.
  const { gh, c, p } = await device({ 't.md': '- [ ] milk\n- [ ] bread\n' });
  await p.evaluate(() => openFile('t.md')); await open(p, 't.md'); await H.settle(p, 500);
  const slow = await hold(c, reads); await p.reload(); await open(p, 't.md'); await H.tick(p, 'milk');
  t.check('ticked at once after a launch', await p.waitForFunction(() => !Object.keys(pinBusy).length && current.sha !== null, null, { timeout: 4000 }).then(() => true, () => false) && gh.files['t.md'].includes('[x] milk'), await said(p));
  slow.free(); await H.settle(p, 1000); await c.close();
}
{
  // Read-only as it was: locked from the start, and unlocked by GitHub's answer.
  const repos = [{ owner: { login: 'roldaof' }, name: 'obsidian-vault', full_name: 'roldaof/obsidian-vault', default_branch: 'main', private: true, archived: true }];
  const { gh, c, p } = await device(null, {}, H.fakeGitHub({ files: { 'a.md': '# A\n' }, repos }));
  await p.evaluate(() => openFile('a.md')); await open(p, 'a.md'); await H.settle(p, 500);
  gh.repos[0].archived = false; const slow = await hold(c); await p.reload(); await open(p, 'a.md');
  t.check('read-only last time: locked at launch', await p.evaluate(() => /archived/.test(readOnly) && document.body.classList.contains('read-only')));
  slow.free(); t.check('and unlocked once GitHub says so', await p.waitForFunction(() => !readOnly && !document.body.classList.contains('read-only'), null, { timeout: 4000 }).then(() => true, () => false));
  await c.close();
}

{
  // Linked from looks closer only at notes that can hold the link, however its name is written there.
  const links = {
    'Caf\u00e9 au lait.md': ['[[Caf\u00e9 au lait]]', '[x](Caf%C3%A9%20au%20lait.md)', '[x](<../Caf\u00e9 au lait.md#Milk>)', '[[CAF\u00c9 AU LAIT|x]]'],
    '\u65e5\u672c\u8a9e.md': ['[[\u65e5\u672c\u8a9e]]', '[x](%E6%97%A5%E6%9C%AC%E8%AA%9E.md)'],
    'R&D (old)_2.md': ['[[R&D (old)_2]]', '[x](<R&D (old)_2.md>)', '[x](R%26D%20\\(old\\)\\_2.md)'],
    'v1.2 plan.md': ['[[v1.2 plan]]', '[x][r]\n\n[r]: v1.2%20plan.md'],
  };
  const files = { 'none.md': '# Old plan, v2, r d\n' }; let n = 0;
  for (const [name, ways] of Object.entries(links)) { files[name] = '# It\n'; ways.forEach(w => { files[(w.includes('../') ? 'sub/' : '') + 'from' + n++ + '.md'] = w + '\n'; }); }
  const { c, p } = await device(files); await p.evaluate(() => { document.getElementById('backlinks').open = true; });
  let at = 0;
  for (const [name, ways] of Object.entries(links)) {
    const want = ways.map(() => 'from' + at++ + '.md');
    await p.evaluate(n => openFile(n), name); await p.waitForFunction(n => current?.path === n && /linking notes|No linking/.test(document.getElementById('backlinks-status').textContent), name, { timeout: 5000 }).catch(() => {});
    const got = await p.locator('#backlinks-list button').allTextContents();
    t.check('Linked from finds every way to write ' + name, JSON.stringify(got.map(g => g.replace('sub/', '')).sort()) === JSON.stringify(want.sort()), JSON.stringify([got, await p.textContent('#backlinks-status')]));
  }
  await c.close();
}
{
  // A list GitHub cuts short says nothing about the notes left out: an open one stays open. What is on the device is what the list has.
  const { gh, c, p } = await device({ 'a.md': '# A\n', 'b.md': '# B\n' }); await p.evaluate(() => openFile('b.md')); await open(p, 'b.md');
  gh.truncate = ['b.md']; gh.files['a.md'] = '# A2\n'; gh.touch('agent'); await p.click('#btn-refresh'); await H.settle(p, 500); await filled(p); await H.settle(p, 500);
  t.check('a list cut short: the open note is not called deleted', await p.evaluate(() => current?.path === 'b.md'), await said(p));
  t.check('and old versions go from the device all the same', JSON.stringify((await texts(p)).sort()) === '["# A2\\n"]', JSON.stringify(await texts(p)));
  gh.truncate = null; gh.touch('agent'); await p.click('#btn-refresh'); await H.settle(p, 500); await filled(p); await H.settle(p, 500);
  t.check('a whole one again: only what is there now', JSON.stringify((await texts(p)).sort()) === '["# A2\\n","# B\\n"]', JSON.stringify(await texts(p)));
  await c.close();
}

{
  // A slow device: GitHub's list is there before the one kept here has been read. That one is old by now.
  const { gh, c, p } = await device({ 'a.md': '# A\n', 'b.md': '# B\n' });
  await p.addInitScript(() => { const open = CacheStorage.prototype.open, held = new Promise(r => { window.letGo = r; }); CacheStorage.prototype.open = async function (n) { await held; return open.call(this, n); }; });
  delete gh.files['b.md']; gh.files['c.md'] = '# C\n'; gh.touch('agent'); await p.reload(); await p.waitForFunction(() => treeState === 'ok');
  await p.evaluate(() => { window.letGo(); }); await filled(p); await H.settle(p, 500);
  await p.evaluate(async n => { (await caches.open(n)).put('list', new Response(JSON.stringify({ scope: 'someone/else@main', files: [{ path: 'foreign.md', type: 'blob', sha: 'x', size: 3 }], truncated: false }))); }, NAME);
  const other = await c.newPage(); await other.route(API, () => {}); await other.goto(H.APP()); await other.waitForTimeout(700);
  t.check('nor one of another repository, left by another tab', !(await H.rows(other)).includes('foreign.md'), JSON.stringify(await H.rows(other))); await other.close();
  t.check('the list kept here never takes the place of the one from GitHub', JSON.stringify(await H.rows(p)) === '["a.md","c.md"]', JSON.stringify(await H.rows(p)));
  await c.close();
}

{
  // a note opened and typed into while a search still waits for its text
  const { c, p } = await device({ 'a.md': '# A\n', 'b.md': '# B\n' }); await p.evaluate(() => openFile('b.md')); await open(p, 'b.md'); await H.settle(p, 500); await p.evaluate(() => resetNoteReads());   // nothing kept: the search has to ask
  let go, held = 0; const gate = new Promise(r => { go = r; }); await c.route(API, async r => { if (!held && reading('a.md')(r.request())) { held++; await gate; } return r.fallback(); });
  await p.fill('#filter', 'zebra'); await p.press('#filter', 'Enter'); for (let i = 0; i < 40 && !held; i++) await p.waitForTimeout(100);
  await p.evaluate(() => { openFile('a.md'); }); await open(p, 'a.md'); await H.setEditor(p, '# A\n\nzebra\n'); go();
  await p.waitForFunction(() => !searchRunning);
  t.check('a note opened and typed into while a search waits for it: the search sees the words', held === 1 && (await H.rows(p)).join() === 'a.md', JSON.stringify([held, await H.rows(p), await p.textContent('#search-status')]));
  await c.close();
}

/* ===== nothing left behind ===== */
{
  const files = { 'a.md': '# Alpha\n\nprivate words\n', 'b.md': '# Beta\n' }, gone = async (p, n) => {   // asked from here: waitForFunction does not wait for an async question, it takes the promise for a yes
    let k = [NAME]; for (let i = 0; i < 40 && k.includes(NAME); i++) { k = await p.evaluate(() => caches.keys()).catch(() => k); await p.waitForTimeout(100); }
    t.check(n, !k.includes(NAME), JSON.stringify(await kept(p)));
  };
  {
    const { c, p } = await device(files);
    t.check('(kept to begin with)', (await texts(p) || []).length === 2);
    await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]);
    await gone(p, 'Sign out removes the copy'); await c.close();
  }
  {   // a tab asleep, told of nothing, in the middle of reading notes
    const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh), p = await H.page(c); await H.signIn(p); await filled(p);
    const q = await c.newPage(); await q.addInitScript(() => addEventListener('storage', e => e.stopImmediatePropagation(), true));
    gh.files['a.md'] = '# Alpha\n\nnewer private words\n'; gh.files['c.md'] = '# C\n'; gh.touch('agent');
    const slow = await hold(c, reading('')); await q.goto(H.APP()); await q.waitForFunction(() => pinScanning, null, { timeout: 5000 });
    await p.bringToFront(); await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]);
    await gone(p, '(signed out in the other tab)');
    slow.free(); await q.waitForTimeout(800);
    t.check('a tab asleep at Sign out writes nothing back', JSON.stringify(await kept(p)) === 'null' || !(await texts(p)).length && !(await kept(p)).list, JSON.stringify(await kept(p)));
    await q.evaluate(() => { resetNoteReads(); return refreshTree().catch(() => {}); }); await q.waitForTimeout(800);   // as after a change in Settings: it opens the storage anew
    t.check('nor when it is used again', JSON.stringify(await kept(p)) === 'null' || !(await texts(p)).length && !(await kept(p)).list, JSON.stringify(await kept(p)));
    await c.close();
  }
  for (const way of ['signed out in another tab', 'another repository chosen']) {   // while a slow device is still opening the storage
    const repos = ['obsidian-vault', 'other'].map(name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true }));
    const gh = H.fakeGitHub({ files: { ...files }, repos }), c = await H.context(gh), p = await H.page(c); await H.signIn(p); await p.waitForSelector('#f-save:not([disabled])');
    await p.selectOption('#f-repo', { label: 'roldaof/obsidian-vault' }); await p.click('#f-save'); await filled(p); await H.settle(p, 300);
    const q = await c.newPage(); await q.addInitScript(() => {
      addEventListener('storage', e => e.stopImmediatePropagation(), true);
      const open = CacheStorage.prototype.open; let first = true; window.held = new Promise(r => { window.letGo = r; });
      CacheStorage.prototype.open = async function (n) { if (first) { first = false; await window.held; } return open.call(this, n); };
    });
    await q.goto(H.APP()); await q.waitForFunction(() => treeState === 'ok');
    if (way[0] === 's') { await p.bringToFront(); await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); }
    else {
      gh.files = { 'z.md': '# Zed\n' }; gh.touch(); await q.evaluate(() => { const changed = pointAt('roldaof', 'other', 'main', []); saveCfg(); showPointed(changed); refreshTree(); });
      await q.waitForFunction(() => treeState === 'ok' && files.length === 1 && !pinScanning); await H.settle(q, 500);
    }
    await q.evaluate(() => { window.letGo(); }); await q.waitForTimeout(600);
    const after = await kept(q), all = JSON.stringify(after) || '';
    t.check(way + ' while the storage opens: nothing of before is written into it', way[0] === 's' ? !after || !Object.keys(after).length : all.includes('z.md') && all.includes('# Zed') && !/a\.md|private words/.test(all), all);
    await c.close();
  }
  {
    const { gh, c, p } = await device(files);
    gh.expireAll(); for (const r of gh.refresh.values()) r.used = true;
    await p.click('#btn-refresh'); await p.waitForFunction(() => document.getElementById('settings').open);
    await gone(p, 'GitHub no longer accepts the sign-in: the copy goes'); await c.close();
  }
  { // the same while nobody asked for anything: no window opens, but the copy goes at once
    const { gh, c, p } = await device(files);
    gh.expireAll(); for (const r of gh.refresh.values()) r.used = true;
    await p.evaluate(() => { request('/user').catch(() => {}); });
    await gone(p, 'refused in the background: the copy goes too'); await c.close();
  }
  { // Sign out without a signal: the page cannot load again, and the copy is gone all the same
    const { c, p } = await device(files), q = await c.newPage(); await q.goto(H.APP() + 'icon.svg');   // same origin, but not the app: it only looks
    await c.setOffline(true); await p.click('#btn-settings'); await p.click('#f-forget'); await p.waitForTimeout(1500);
    t.check('signed out without a signal: the copy goes', !(await q.evaluate(() => caches.keys())).includes(NAME), JSON.stringify(await q.evaluate(() => caches.keys()))); await c.close();
  }
  { // a sign-in that went another way (its storage cleared, the copy not): nothing of it is kept
    const { c, p } = await device(files); await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForFunction(() => document.getElementById('settings').open);
    await gone(p, 'not signed in at launch: a copy left behind goes'); await c.close();
  }
  {
    const { c, p } = await device(files, { sign: { remember: false } });
    t.check('Forget me when I close the browser: no copy is made', await kept(p) === null, JSON.stringify(await kept(p))); await c.close();
  }
  {
    const { c, p } = await device(files);
    await p.click('#btn-settings'); const shown = await p.isVisible('#f-copy'); await p.check('#f-session');
    t.check('Forget me ticked: no copy is offered', shown && !await p.isVisible('#f-copy'));
    await p.uncheck('#f-session'); t.check('unticked: it is again', await p.isVisible('#f-copy'));
    await p.check('#f-session'); await p.click('#f-save');
    await gone(p, 'choosing it later removes the copy'); await filled(p); await H.settle(p, 1000);
    t.check('and none is made again', await kept(p) === null, JSON.stringify(await kept(p))); await c.close();
  }
  {
    const { c, p } = await device(files);
    await p.click('#btn-settings');
    t.check('Settings has a switch for the copy, on', await p.isChecked('#f-copy').catch(() => false));
    t.check('and says how many notes are here', (await p.textContent('#copy-count')) === '2 of 2 notes are here now.', await p.textContent('#copy-count'));
    await p.uncheck('#f-copy').catch(() => {}); await p.click('#f-save'); await gone(p, 'turned off: the copy goes'); await filled(p); await H.settle(p, 1000);
    t.check('turned off: none is made again', await kept(p) === null);
    await p.reload(); await filled(p); await H.settle(p, 800);
    t.check('nor after a relaunch', await kept(p) === null, JSON.stringify(await kept(p)));
    await p.click('#btn-settings'); await Promise.all([p.waitForNavigation(), p.click('#f-forget')]); await H.signIn(p); await filled(p); await H.settle(p, 500);
    t.check('nor after signing out and in: it stays off on this device', await kept(p) === null, JSON.stringify(await kept(p)));
    await p.evaluate(() => { if (!document.getElementById('settings').open) document.getElementById('btn-settings').click(); }); await p.waitForSelector('#f-save:not([disabled])', { state: 'visible' });
    await p.check('#f-copy').catch(() => {}); await p.click('#f-save'); await H.settle(p, 1500); await filled(p);
    t.check('turned on again: it is made', (await texts(p) || []).length === 2, JSON.stringify(await kept(p))); await c.close();
  }
  {
    const gh = H.fakeGitHub({ files: { ...files }, repos: ['obsidian-vault', 'other'].map(name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true })) });
    const c = await H.context(gh), p = await H.page(c); await H.signIn(p); await p.waitForSelector('#f-save:not([disabled])');
    await p.selectOption('#f-repo', { label: 'roldaof/obsidian-vault' }); await p.click('#f-save'); await filled(p); await H.settle(p, 500);
    t.check('(the first repository is kept)', (await texts(p) || []).length === 2);
    gh.files = { 'z.md': '# Zed\n' }; gh.touch();
    await p.click('#btn-settings'); await p.waitForFunction(() => document.querySelectorAll('#f-repo option').length === 2);
    await p.selectOption('#f-repo', { label: 'roldaof/other' }); await p.click('#f-save'); await p.waitForFunction(() => cfg.repo === 'other'); await filled(p); await H.settle(p, 800);
    const k = await kept(p);
    t.check('another repository: only its notes are on the device', !!k && JSON.stringify(await texts(p)) === '["# Zed\\n"]' && !JSON.stringify(k.list).includes('a.md') && JSON.stringify(k.list).includes('z.md'), JSON.stringify(k));
    gh.gone = true; await p.click('#btn-refresh');
    await gone(p, 'a repository that can no longer be reached: its copy goes'); await c.close();
  }
  {
    const { c, p } = await device(files), before = JSON.stringify(await kept(p)), q = await c.newPage();
    await q.goto(H.APP() + '?demo'); await q.waitForFunction(() => treeState === 'ok' && !pinScanning); await q.waitForTimeout(300);
    t.check('the demo neither reads, writes nor removes the copy', JSON.stringify(await kept(p)) === before && !(await H.rows(q)).includes('a.md'), JSON.stringify(await kept(p)));
    await q.click('#btn-settings'); await q.waitForSelector('#f-save', { state: 'visible' });
    t.check('nor is one offered there', !await q.isVisible('#f-copy'));
    await q.check('#f-session'); await q.click('#f-save'); await q.waitForTimeout(500);
    t.check('what is chosen there leaves the copy alone', JSON.stringify(await kept(p)) === before, JSON.stringify(await kept(p)));
    await c.close();
  }
}

/* ===== storage that fails ===== */
{
  const files = { 'a.md': '# Alpha\n\nwords\n', 'b.md': '# Beta\n\nneedle\n', 'c.md': '# C\n' };
  const faults = {
    'refused (a private window)': () => { CacheStorage.prototype.open = () => Promise.reject(new DOMException('no', 'SecurityError')); },
    'missing': () => { Object.defineProperty(window, 'caches', { get() { return undefined; } }); },
    'full': () => { Cache.prototype.put = () => Promise.reject(new DOMException('full', 'QuotaExceededError')); },
    'never answering': () => { CacheStorage.prototype.open = () => new Promise(() => {}); },
  };
  for (const [name, fault] of Object.entries(faults)) {
    const gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh); await c.addInitScript(fault);
    const p = await H.page(c), reads = await count(c); p.setDefaultTimeout(8000); await H.signIn(p);
    await p.evaluate(() => { openFile('a.md'); });
    t.check(`storage ${name}: notes open`, await open(p, 'a.md') && (await words(p)).includes('words'));
    await filled(p).catch(() => {});
    await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter');
    t.check(`storage ${name}: search works`, await p.waitForFunction(() => !searchRunning && searchResult?.hits.map(h => h[0]).join() === 'b.md', null, { timeout: 8000 }).then(() => true, () => false));
    await p.fill('#filter', ''); await H.setEditor(p, '# Alpha\n\nwords and more\n'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty(), null, { timeout: 5000 }).catch(() => {});
    t.check(`storage ${name}: notes save`, gh.files['a.md'].includes('and more'));
    const n = reads.length; await p.reload(); await filled(p).catch(() => {}); await H.settle(p, 1000);
    t.check(`storage ${name}: a relaunch does not read every note again`, reads.slice(n).filter(x => x === 'c.md' || x === 'b.md').length === 0, reads.slice(n).join());
    t.check(`storage ${name}: no page errors`, p.errors.length === 0, p.errors.join(' | '));
    await c.close();
  }
}

/* ===== a big repository, and GitHub's allowance ===== */
{
  const files = Object.fromEntries(Array.from({ length: 640 }, (_, i) => ['n/' + String(i).padStart(3, '0') + '.md', '# Note ' + i + '\n\nbody of ' + i + (i > 636 ? ' needle\n' : '\n')]));
  const gh = H.fakeGitHub({ files }), c = await H.context(gh), p = await H.page(c), reads = await count(c); p.setDefaultTimeout(60000);
  // Nearly spent: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api (x-ratelimit-remaining)
  gh.allowance = 1040; await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  t.check('GitHub\'s allowance nearly spent: filling the copy stops and leaves the rest of it to the person', gh.allowance >= 990 && gh.allowance <= 1000 && reads.length < 60, gh.allowance + ' left, ' + reads.length + ' read');
  await p.evaluate(() => { openFile('n/639.md'); });
  t.check('and notes still open', await open(p, 'n/639.md'));
  await p.evaluate(() => { setInterval(() => localStorage.setItem('notes.pace', '{"at":0,"n":0}'), 100); }); // minutes go by quickly (N345)
  gh.allowance = 5000; const n = reads.length; await p.click('#btn-refresh'); await H.settle(p, 500); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  t.check('later it carries on where it stopped', new Set(reads).size === 640 && reads.slice(n).length <= 640 - n + 3, reads.length + ' reads for ' + new Set(reads).size + ' notes');
  t.check('every note is on the device', (await texts(p) || []).length === 640, String((await texts(p) || []).length));
  const m = reads.length; await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter'); await p.waitForFunction(() => !searchRunning);
  t.check('search finds notes past the 300th, and leaves none out', (await H.rows(p)).length === 3 && !/incomplete/i.test(await p.textContent('#search-status')), await p.textContent('#search-status'));
  t.check('and asks GitHub nothing', reads.length === m, String(reads.length - m));
  await p.evaluate(() => { document.getElementById('tags-panel').open = true; }); await p.waitForFunction(() => !/Finding/.test(document.getElementById('tags-status').textContent));
  t.check('Tags look through every note too', !/incomplete/i.test(await p.textContent('#tags-status')), await p.textContent('#tags-status'));
  const pause = await p.evaluate(async () => { // all of it is in memory by now: how long does anything else wait while it is looked through?
    const real = noteTags; noteTags = text => { const t = performance.now(); while (performance.now() - t < 2); return real(text); };   // a slower device
    const began = performance.now(); let last = began, longest = 0; const beat = () => { longest = Math.max(longest, performance.now() - last); last = performance.now(); };
    const timer = setInterval(beat, 1); await loadTags(); beat(); clearInterval(timer); noteTags = real; return [longest, performance.now() - began].map(Math.round);
  });
  t.check('and the page still answers while they do', pause[1] > 1000 && pause[0] < pause[1] / 2, 'waited ' + pause.join(' of ') + ' ms');
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}

await H.stop();
t.finish();
