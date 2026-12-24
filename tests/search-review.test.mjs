/* What the fresh review of N65 found, 2026-12-24. A search takes you to the place last chosen and nowhere later, shows the part of a line that
   was looked for, says what it did, and leaves saving its requests. */
import * as H from './harness.mjs';
const t = H.suite('search-review'); await H.start();
const API = 'https://api.github.com/**', PHONE = { viewport: { width: 390, height: 760 }, touch: true };
async function vault(files, opts = {}) {
  const gh = H.fakeGitHub({ files: { ...files }, raw: opts.raw || {}, repos: opts.repos }), c = await H.context(gh, opts), modes = opts.real && await H.realEditor(c), p = await H.page(c); p.setDefaultTimeout(8000); if (opts.before) await opts.before(c);
  await H.signIn(p, { remember: opts.remember !== false }); if (modes) await modes(p); if (opts.wait !== false) await p.waitForFunction(() => treeState === 'ok' && !pinScanning && !accessPending); return { gh, c, p };
}
const search = async (p, words) => { await p.fill('#filter', words); await p.press('#filter', 'Enter'); await p.waitForFunction(() => !searchRunning); };
const hits = p => p.$$eval('#tree .row', rows => rows.map(r => { const h = r.nextElementSibling?.matches('.hit') ? r.nextElementSibling : null; return [r.textContent.trim(), h ? h.textContent : '', h ? [...h.querySelectorAll('mark')].map(m => m.textContent).join('|') : '']; }));
const names = async p => (await hits(p)).map(h => h[0]), said = p => p.textContent('#search-status'), text = p => p.evaluate(() => editor.getValue());
const opened = (p, path) => p.waitForFunction(path => current?.path === path && !openingPath, path);
const pick = (p, name) => p.evaluate(name => { [...document.querySelectorAll('#tree .row')].find(r => r.textContent.trim() === name).nextElementSibling.click(); }, name);
const until = async (p, act, ms = 6000) => { for (let i = 0; i < ms / 50; i++) { if (await act()) return true; await p.waitForTimeout(50); } return false; };
const stay = p => p.evaluate(() => { window.scanPins = () => {}; }), forget = p => p.evaluate(async () => { noteReadCache.clear(); copied.clear(); await caches.delete('padgit-notes'); copyBox = null; });
// Is a word of the note on the page, and can it be seen?
const seen = (p, word) => p.evaluate(word => { const box = document.getElementById('preview').getBoundingClientRect(), w = document.createTreeWalker(document.getElementById('pin-list'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const i = n.data.indexOf(word); if (i < 0) continue; const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + word.length); const b = g.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1 && b.left >= box.left - 1 && b.right <= box.right + 1; } return null; }, word);
// The words of a result that show in its two lines.
const shows = (p, name) => p.evaluate(name => { const s = [...document.querySelectorAll('#tree .row')].find(r => r.textContent.trim() === name).nextElementSibling.firstChild, b = s.getBoundingClientRect(), w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let n, out = ''; while ((n = w.nextNode())) for (let i = 0; i < n.length; i++) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); if (r.getBoundingClientRect().bottom <= b.bottom + 1) out += n.data[i]; } return out; }, name);

/* ===== the last choice wins, and nothing jumps later ===== */
{ // A line chosen twice on a bad connection: the first answer comes when somebody is writing.
  const list = '# Beta\n\nThe needle is up here.\n\n' + 'Para.\n\n'.repeat(5) + 'My own list:\n\n- one\n', { gh, c, p } = await vault({ 'Alpha.md': '# Alpha\n', 'Beta.md': list }, { real: true }); await p.evaluate(() => { AUTOSAVE_MS = 400; }); await p.evaluate(() => openFile('Alpha.md')); await search(p, 'needle');
  gh.files['Beta.md'] = list + '- two\n'; gh.touch('agent'); await stay(p); let n = 0, free; const gate = new Promise(r => { free = r; }); await c.route('**/contents/Beta.md*', async r => { if (r.request().method() === 'GET' && ++n === 1) await gate; return r.fallback().catch(() => {}); }); await p.evaluate(() => refreshTree()); await H.settle(p, 200);
  await pick(p, 'Beta.md'); await until(p, () => n > 0); await pick(p, 'Beta.md'); await opened(p, 'Beta.md'); await H.edit(p); await p.evaluate(() => { editor.focus(); caret(1e9); }); await p.keyboard.type('- three, wri'); free(); await p.waitForTimeout(400); await p.keyboard.type('tten here');
  t.check('a line chosen twice: the answer to the first does not take the cursor away from somebody writing', await until(p, () => gh.files['Beta.md'] === list + '- two\n- three, written here'), JSON.stringify(gh.files['Beta.md'])); await c.close();
}
{ // A line in the open note, chosen while another note is still being opened.
  const { gh, c, p } = await vault({ 'Alpha.md': '# Alpha\n\nneedle in alpha\n', 'Beta.txt': 'needle in beta\n' }, { real: true }); await p.evaluate(() => { AUTOSAVE_MS = 400; }); await p.evaluate(() => openFile('Alpha.md')); await search(p, 'needle');
  gh.files['Beta.txt'] += 'more\n'; gh.touch('agent'); await stay(p); let n = 0, free; const gate = new Promise(r => { free = r; }); await c.route('**/contents/Beta.txt*', async r => { n++; await gate; return r.fallback().catch(() => {}); }); await p.evaluate(() => refreshTree()); await H.settle(p, 200);
  await pick(p, 'Beta.txt'); await until(p, () => n > 0); await pick(p, 'Alpha.md'); await p.waitForTimeout(200); await H.edit(p); await p.evaluate(() => { editor.focus(); caret(1e9); }); await p.keyboard.type('My words for al'); free(); await p.waitForTimeout(500); await p.keyboard.type('pha');
  t.check('a line in the open note calls off the note that was still being opened', await until(p, () => gh.files['Alpha.md'] === '# Alpha\n\nneedle in alpha\nMy words for alpha') && await p.evaluate(() => current.path === 'Alpha.md') && gh.files['Beta.txt'] === 'needle in beta\nmore\n', JSON.stringify([gh.files, await p.evaluate(() => [current.path, openingPath])])); await c.close();
}

for (const way of ['a link to a heading', 'the quick switcher', 'Today']) { // The same for whatever else happens once a note has opened.
  const { gh, c, p } = await vault({ 'Alpha.md': '# Alpha\n\nSee [[Beta#Part two]].\n', 'Beta.md': '# Beta\n' }, { real: true }), path = way === 'Today' ? await p.evaluate(() => 'Daily/' + dailyDate('YYYY-MM-DD', new Date()) + '.md') : 'Beta.md'; await p.evaluate(() => { AUTOSAVE_MS = 400; }); await p.evaluate(() => openFile('Alpha.md')); await opened(p, 'Alpha.md');
  const body = '# Beta\n\nFirst part.\n\n' + 'Para.\n\n'.repeat(30) + '## Part two\n\nThe end.\n'; gh.files[path] = body; gh.touch('agent'); await stay(p); let n = 0, free; const gate = new Promise(r => { free = r; }); await c.route('**/contents/' + path + '*', async r => { if (r.request().method() === 'GET' && ++n === 1) await gate; return r.fallback().catch(() => {}); }); await p.evaluate(() => refreshTree()); await H.settle(p, 200);
  const go = () => way === 'Today' ? p.evaluate(() => { todayNote(); }) : way === 'the quick switcher' ? p.evaluate(() => { quickScope = recentScope(); quickMatches = ['Beta.md']; quickIndex = 0; quickChoose(); }) : p.click('#pin-list a'); await go(); await until(p, () => n > 0); await go(); await opened(p, path); await H.settle(p, 200);
  if (way === 'the quick switcher') { await p.focus('#filter'); await p.keyboard.type('some'); free(); await p.waitForTimeout(400); await p.keyboard.type('thing'); t.check(`${way}, used twice: the answer to the first does not take the cursor out of the find box`, await p.inputValue('#filter') === 'something' && await text(p) === body, JSON.stringify([await p.inputValue('#filter'), (await text(p)).slice(0, 60)])); }
  else { if (way !== 'Today') t.check(`(${way} goes there)`, await p.evaluate(() => document.activeElement.textContent) === 'Part two', await p.evaluate(() => document.activeElement.textContent.slice(0, 60))); await H.edit(p); await p.evaluate(() => { editor.focus(); editor.setCursor(2, 11); }); await p.keyboard.type(' My wo'); free(); await p.waitForTimeout(400); await p.keyboard.type('rds.'); t.check(`${way}, pressed twice: the answer to the first does not take the cursor away from somebody writing`, await until(p, () => /^First part\. My words\.$/m.test(gh.files[path])), JSON.stringify(gh.files[path])); }
  await c.close();
}

/* ===== another repository while a search runs ===== */
for (const where of ['this tab', 'another tab']) {
  const repos = ['old-notes', 'new-notes'].map(name => ({ owner: { login: 'roldaof' }, name, full_name: 'roldaof/' + name, default_branch: 'main', private: true })), ready = p => p.waitForFunction(() => document.querySelector('#f-repo').options.length > 1 && !document.querySelector('#f-repo').disabled);
  const { gh, c, p } = await vault({ 'Divorce plan.md': '# x\n\nneedle\n', 'todo.md': '# todo\n' }, { repos, wait: false }); await ready(p); await p.selectOption('#f-repo', { label: 'roldaof/old-notes' }); await p.click('#f-save'); await p.waitForFunction(() => treeState === 'ok' && !pinScanning && !accessPending); const q = where === 'this tab' ? p : await H.page(c); await q.waitForFunction(() => treeState === 'ok' && !pinScanning && !accessPending);
  await stay(p); await forget(p); let free; const gate = new Promise(r => { free = r; }); await p.route('**/contents/**', async r => { await gate; return r.fallback().catch(() => {}); }); await p.fill('#filter', 'plan'); await p.press('#filter', 'Enter'); await p.waitForFunction(() => searchRunning);
  await q.click('#btn-settings'); await ready(q); for (const k of Object.keys(gh.files)) delete gh.files[k]; Object.assign(gh.files, { 'Work agenda.md': '# w\n', 'Budget plan.md': '# b\n' }); gh.touch('other'); await q.selectOption('#f-repo', { label: 'roldaof/new-notes' }); await q.click('#f-save'); await p.waitForFunction(() => cfg.repo === 'new-notes' && treeState === 'ok'); free(); await H.settle(p, 500);
  t.check(`the repository changed in ${where} while a search runs: Files shows the new one`, (await names(p)).join() === 'Budget plan.md' && await said(p) === '' && await p.evaluate(() => !searchRunning) && (await p.textContent('#side-repo')).includes('new-notes'), JSON.stringify([await names(p), await said(p), await p.textContent('#side-repo')]));
  await p.fill('#filter', ''); t.check(`and all of it, with nothing in the find box (${where})`, (await names(p)).join() === 'Budget plan.md,Work agenda.md', JSON.stringify(await names(p))); await c.close();
}

/* ===== a long paragraph is one line ===== */
const DAY = 'Woke early and walked round the harbour before the others were up. The wind had dropped and the water was flat; a heron stood on the slipway as it does most mornings. Back for breakfast, then the long drive to see Mum, who is much better and wants to be in the garden again by the weekend. On the way home the tap in the kitchen was dripping worse than ever, so tomorrow first thing: call the plumber about it before he goes away.';
const ZH = '今天早上我们在办公室讨论了明年的工作安排和人员调整的问题大家都提出了很多不同的意见然后下午又去了客户那里谈合同的细节最后决定下周一召开预算会议并请财务部准备材料。';
for (const [name, opts] of [['computer', {}], ['phone', PHONE]]) {
  const files = { 'Diary.md': '# Diary\n\n' + DAY + '\n', 'Long.md': '# Long\n\n' + (DAY.replace('call the plumber', 'ring someone') + ' ').repeat(6) + 'Must call the plumber.\n\n' + 'After.\n\n'.repeat(40), 'Trip.md': '# Trip\n\nThe boiler came up over breakfast again. ' + DAY.repeat(4) + ' Before bed we agreed that the boiler warranty ends in March.\n\n' + 'After.\n\n'.repeat(40), 'Short.md': '# s\n\nThe the the.\n\nA plumber called.\n\nCalled the shop.\n', 'zh.md': '# 一\n\n' + ZH + '\n', 'url.md': '# u\n\nhttps://example.com/' + 'averylongpathwithoutspaces/'.repeat(6) + '预算会议\n' };
  const { c, p } = await vault(files, opts); if (name === 'phone') { await p.click('#btn-tree'); await H.still(p); } await search(p, 'call the plumber');
  t.check(`${name}: a long paragraph: the result shows the place where the words stand together`, /call the plumber/.test(await shows(p, 'Diary.md')) && /call the plumber/.test(await shows(p, 'Long.md')), JSON.stringify([await shows(p, 'Diary.md'), await shows(p, 'Long.md')]));
  t.check(`${name}: of several lines the one with the rarer word, not the one with "the"`, (await hits(p)).find(h => h[0] === 'Short.md')[1] === 'A plumber called.', JSON.stringify((await hits(p)).find(h => h[0] === 'Short.md')));
  await pick(p, 'Long.md'); await opened(p, 'Long.md'); await H.settle(p, 300); await H.still(p); t.check(`${name}: and it opens there`, await seen(p, 'plumber'), String(await seen(p, 'plumber'))); if (name === 'phone') { await p.click('#btn-tree'); await H.still(p); }
  await search(p, 'boiler warranty'); t.check(`${name}: two words that stand together only at its end`, /boiler warranty/.test(await shows(p, 'Trip.md')), await shows(p, 'Trip.md')); await pick(p, 'Trip.md'); await opened(p, 'Trip.md'); await H.settle(p, 300); await H.still(p); t.check(`${name}: and that opens there too`, await seen(p, 'warranty'), String(await seen(p, 'warranty'))); if (name === 'phone') { await p.click('#btn-tree'); await H.still(p); }
  await search(p, '预算会议'); t.check(`${name}: a line without spaces: what was looked for can be seen`, /预算会议/.test(await shows(p, 'zh.md')) && /预算会议/.test(await shows(p, 'url.md')), JSON.stringify([await shows(p, 'zh.md'), await shows(p, 'url.md')])); await c.close();
}

/* ===== the requests kept for saving ===== */
{
  const files = {}; for (let i = 0; i < 350; i++) files['n' + i + '.md'] = '# n' + i + '\n\nneedle ' + i + '\n';
  const { gh, c, p } = await vault(files, { remember: false }); await stay(p); await p.evaluate(() => openFile('n0.md')); await opened(p, 'n0.md'); await H.settle(p, 200); await p.evaluate(() => { noteReadCache.clear(); copied.clear(); }); gh.allowance = 1040; await p.evaluate(() => refreshTree(true)); await H.settle(p, 200); let reads = 0; await c.route('**/contents/**', r => { if (r.request().method() === 'GET') reads++; return r.fallback(); }); await search(p, 'needle');
  t.check('near GitHub\u2019s limit a search leaves the last thousand requests alone, and says that it left notes out', reads <= 45 && gh.allowance >= 990 && /3\d\d skipped/.test(await said(p)), JSON.stringify([reads, gh.allowance, await said(p)]));
  await H.edit(p); await H.setEditor(p, '# n0\n\nneedle 0\ntyped after it\n'); await p.click('#btn-save'); t.check('what is typed after it is saved', await until(p, () => /typed after it/.test(gh.files['n0.md'])), await H.status(p));
  gh.allowance = 5000; await p.evaluate(() => refreshTree(true)); await H.settle(p, 200); await p.evaluate(() => { noteReadCache.clear(); }); gh.allowance = 1010; reads = 0; await search(p, 'needle'); // used up by another device meanwhile: the first answer says so
  t.check('nor does it take them when that is known only from the answers', reads <= 20 && gh.allowance >= 990 && /unreadable/.test(await said(p)), JSON.stringify([reads, gh.allowance, await said(p)]));
  gh.allowance = 5000; await p.evaluate(() => refreshTree(true)); await H.settle(p, 200); let n = 0; await c.route('**/contents/**', r => ++n > 20 ? r.fulfill({ status: 403, headers: { 'retry-after': '60', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'retry-after' }, json: { message: 'You have exceeded a secondary rate limit.' } }) : r.fallback()); await p.evaluate(() => { noteReadCache.clear(); }); await search(p, 'needle');
  t.check('stopped by GitHub\u2019s limit it says so', /unreadable/.test(await said(p)) && /GitHub is limiting requests\. Wait \d+ seconds/.test(await said(p)), await said(p)); await c.close();
}

/* ===== and back to Edit ===== */
{
  const paras = (n, w) => Array.from({ length: n }, (_, i) => `${w} ${i} with some words in it.\n\n`).join(''), { c, p } = await vault({ 'Long.md': '# Long\n\nTop words.\n\n' + paras(60, 'Early') + '## The quokka chapter\n\nHere is the wombat line.\n\n' + paras(60, 'Later') }, { real: true });
  const at = () => p.evaluate(() => { const q = editor.cursorCoords(null, 'window'), b = editor.getWrapperElement().getBoundingClientRect(); return [editor.getLine(editor.getCursor().line), q.top >= b.top && q.bottom <= b.bottom]; }), top = async () => { await p.evaluate(() => { previewView(false); editor.setCursor(2, 0); editor.scrollTo(null, 0); editor.focus(); }); await p.click('#btn-preview'); await H.settle(p, 200); };
  await p.evaluate(() => openFile('Long.md')); await opened(p, 'Long.md'); await search(p, 'wombat'); await top(); await pick(p, 'Long.md'); await H.settle(p, 300); await p.click('#btn-preview'); await H.settle(p, 200); let now = await at();
  t.check('Edit, Preview, a line found, Edit: at that line, not where the cursor was before', now[0] === 'Here is the wombat line.' && now[1], JSON.stringify(now)); await top(); await p.evaluate(() => { goLine(editor.getValue().split('\n').findIndex(l => /quokka/.test(l))); }); await H.settle(p, 200); await p.click('#btn-preview'); await H.settle(p, 200); now = await at();
  t.check('the same from the outline', now[0] === '## The quokka chapter' && now[1], JSON.stringify(now)); await c.close();
}

/* ===== a connection that takes requests and does not answer ===== */
{
  const files = {}; for (let i = 0; i < 30; i++) files['n' + i + '.md'] = '# n' + i + '\n\nneedle ' + i + '\n'; const { gh, c, p } = await vault(files); await until(p, () => p.evaluate(() => noteFiles().every(f => copied.has(f.sha))));
  gh.files['new.md'] = '# new\n\nneedle, written elsewhere\n'; gh.touch('agent'); await stay(p); let free; const gate = new Promise(r => { free = r; }); await c.route('**/contents/new.md*', async r => { await gate; return r.fallback().catch(() => {}); }); await p.evaluate(() => refreshTree()); await H.settle(p, 200);
  await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter'); t.check('what the device has shows while the rest is still being read', await until(p, async () => (await names(p)).length === 30, 4000) && await p.evaluate(() => searchRunning), JSON.stringify([(await names(p)).length, await said(p)]));
  t.check('it says that it is still searching', /Searching/.test(await said(p)), await said(p)); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); const on = await p.evaluate(() => document.activeElement.textContent); free(); await p.waitForFunction(() => !searchRunning); await H.settle(p, 100);
  t.check('the rest joins it, and the arrow keys go on from where they were', (await names(p)).length === 31 && /^31 matches/.test(await said(p)) && await p.evaluate(() => document.activeElement.matches('.hit')) && on.includes('needle'), JSON.stringify([on, await p.evaluate(() => document.activeElement.textContent), await said(p)])); await c.close();
}

/* ===== line ends ===== */
{
  const lf = '# Relaunch plan\n\nFirst words about it here.\n\n' + 'Nothing here.\n\n'.repeat(60) + 'A last aside on the relaunch day.\n', files = { 'lf.md': lf, 'crlf.md': lf.replace(/\n/g, '\r\n'), 'bom.md': '\uFEFF' + lf, 'cr.md': lf.replace(/\n/g, '\r') }, { c, p } = await vault(files, { real: true });
  for (const [words, line, tag] of [['relaunch', 'Relaunch plan', 'H1'], ['relaunch day', 'A last aside on the relaunch day.', 'P']]) { await search(p, words); for (const name of Object.keys(files)) { const hit = (await hits(p)).find(h => h[0] === name); await pick(p, name); await opened(p, name); await H.settle(p, 200); const el = await p.evaluate(() => [document.activeElement.tagName, document.activeElement.textContent.trim()]); t.check(`${name}, "${words}": the line shown is the line opened`, hit?.[1] === line && el[0] === tag && el[1] === line, JSON.stringify([hit, el])); } } await c.close();
}

/* ===== keys, and what a screen reader is told ===== */
{
  const files = { 'Work/Plan.md': '# Plan\n\nneedle\n', 'One.md': '# One\n\nA line with a needle in it.\n' }, { c, p } = await vault(files); const row = name => p.evaluate(name => { const r = [...document.querySelectorAll('#tree .row')].find(r => r.textContent.trim() === name); return [r.getAttribute('role'), r.getAttribute('aria-expanded'), document.getElementById('tree').getAttribute('role')]; }, name);
  t.check('a note and a folder in Files say what they are, and whether it is open', JSON.stringify([await row('One.md'), await row('Work')]) === '[["treeitem",null,"tree"],["treeitem","false","tree"]]', JSON.stringify([await row('One.md'), await row('Work')]));
  await p.locator('#tree .row', { hasText: 'Work' }).click(); t.check('(open)', (await row('Work'))[1] === 'true'); t.check('Playwright, as a screen reader, finds them by name', await p.getByRole('treeitem', { name: 'One.md' }).count() === 1 && await p.getByRole('treeitem', { name: 'Work' }).count() >= 1);
  t.check('and says how deep each lies', JSON.stringify(await p.$$eval('#tree .row', rows => rows.map(r => [r.textContent.trim(), r.ariaLevel]))) === '[["Work","1"],["Plan.md","2"],["One.md","1"]]', JSON.stringify(await p.$$eval('#tree .row', rows => rows.map(r => [r.textContent.trim(), r.ariaLevel]))));
  const on = () => p.evaluate(() => [document.activeElement.textContent.trim(), document.querySelectorAll('#tree .row').length]); await p.focus('#filter'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowRight'); const open = await on(); await p.keyboard.press('ArrowLeft'); const shut = await on(); await p.keyboard.press('ArrowLeft'); const still = await on(); await p.keyboard.press('ArrowRight'); const again = await on();
  t.check('the right and left arrows open and close a folder, and the cursor stays on it', JSON.stringify([open, shut, still, again]) === '[["Work",3],["Work",2],["Work",2],["Work",3]]', JSON.stringify([open, shut, still, again]));
  await search(p, 'needle'); const told = await p.evaluate(async () => { let n = 0; new MutationObserver(() => { n++; }).observe($('search-status'), { childList: true, characterData: true, subtree: true }); renderTree(); renderTree(); await wait(50); return n; }); t.check('a list drawn again is not said again', told === 0 && /^2 matches/.test(await said(p)), String(told)); await c.close();
}
{
  const { c, p } = await vault({ 'One.md': '# One\n\nneedle\n', 'Two.md': '# Two\n\nneedle\n' }, { viewport: { width: 1180, height: 820 }, touch: true }); await p.focus('#filter'); await p.keyboard.type('needle'); await p.keyboard.press('Enter'); await p.waitForFunction(() => !searchRunning); await H.settle(p, 100);
  t.check('a tablet with a keyboard: the keys on its screen go', await p.evaluate(() => document.activeElement.id !== 'filter')); await p.keyboard.press('ArrowDown'); t.check('and the arrow keys go to what was found', await p.evaluate(() => document.activeElement.matches('#tree .row') && document.activeElement.textContent.trim()) === 'One.md', await p.evaluate(() => document.activeElement.outerHTML.slice(0, 100))); await c.close();
}

/* ===== the line under the find box stays true ===== */
{
  const { gh, c, p } = await vault({ 'One.md': '# One\n\nneedle\n', 'Two.md': '# Two\n\nneedle\n', 'Three.md': '# Three\n\nneedle\n' }); await search(p, 'needle'); await p.evaluate(() => openFile('One.md')); await opened(p, 'One.md'); await H.settle(p, 200); await H.noteAction(p, '#btn-delete'); await p.waitForFunction(() => !current && treeState === 'ok'); await H.settle(p, 300);
  t.check('a note deleted: one match fewer', (await names(p)).length === 2 && /^2 matches/.test(await said(p)), JSON.stringify([await names(p), await said(p)])); delete gh.files['Two.md']; delete gh.files['Three.md']; gh.touch('agent'); await p.click('#btn-refresh'); await p.waitForFunction(() => treeState === 'ok' && !fileAt('Two.md')); await H.settle(p, 300);
  t.check('and none left', (await names(p)).length === 0 && /^No matches/.test(await said(p)), JSON.stringify([await names(p), await said(p)])); await c.close();
}
{
  let free; const gate = new Promise(r => { free = r; }), { c, p } = await vault({ 'One.md': '# One\n\nneedle\n' }, { wait: false, before: c => c.route('**/git/trees/**', async r => { await gate; return r.fallback().catch(() => {}); }) }); await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter'); await p.waitForTimeout(2600); const early = await said(p); free(); await p.waitForFunction(() => treeState === 'ok');
  t.check('Enter while the list is still loading: it searches as soon as that is there', await until(p, async () => (await names(p)).join() === 'One.md' && /^1 match\b/.test(await said(p))), JSON.stringify([early, await names(p), await said(p)])); await c.close();
}
{ // The list cannot be had: Files says so, rather than that it is loading, and so does the line under the find box.
  let free; const gate = new Promise(r => { free = r; }), { c, p } = await vault({ 'One.md': '# One\n\nneedle\n' }, { wait: false, before: c => c.route('**/git/trees/**', async r => { await gate; return r.fulfill({ status: 502, headers: { 'access-control-allow-origin': '*' }, body: '{}' }).catch(() => {}); }) }); await p.fill('#filter', 'needle'); await p.press('#filter', 'Enter'); await H.settle(p, 200); free(); await p.waitForFunction(() => treeState === 'failed');
  const shown = () => p.textContent('#tree'); t.check('and if the list cannot be had, both say so', await until(p, async () => /Refresh the file list/.test(await said(p)) && !/Loading/.test(await shown()) && /unavailable|Could not/.test(await shown())), JSON.stringify([await said(p), await shown()])); await c.close();
}
{ // The repository goes out of reach under the results of a search: Files says that, not that nothing matches.
  const { gh, c, p } = await vault({ 'One.md': '# One\n\nneedle\n' }); await search(p, 'needle'); gh.gone = true; await p.click('#btn-refresh'); await p.waitForFunction(() => treeState === 'failed'); await H.settle(p, 200); const shown = await p.textContent('#tree');
  t.check('a repository out of reach: Files says so, not that nothing matches', /can no longer be reached/.test(shown) && !/match/.test(await said(p)) && !(await names(p)).length, JSON.stringify([shown, await said(p)])); await c.close();
}

/* ===== letters that come apart ===== */
{
  const { c, p } = await vault({ 'bridge.md': '# 橋\n\nはしをわたる\n', 'begin.md': '# 始め\n\nはじめまして、はし\n', 'key.md': '# x\n\nかぎをなくした\n', 'persimmon.md': '# y\n\nかきをたべた\n', 'river.md': '# 강\n\n한강 공원\n', 'branch.md': '# 나무\n\n가지 볶음\n', 'cafe.md': '# c\n\nThe Caf\u0065\u0301 Zo\u00eb likes.\n' });
  for (const [words, want] of [['はし', 'begin.md,bridge.md'], ['かき', 'persimmon.md'], ['かぎ', 'key.md'], ['가', 'branch.md'], ['강', 'river.md'], ['cafe zoe', 'cafe.md'], ['café', 'cafe.md']]) { await search(p, words); t.check(`"${words}" finds the letters it is made of, and no others`, (await names(p)).join() === want, JSON.stringify(await hits(p))); }
  await search(p, 'はし'); t.check('and marks the right ones', (await hits(p)).find(h => h[0] === 'begin.md')[2] === 'はし', JSON.stringify(await hits(p))); await search(p, 'かぎ'); t.check('whole letters', (await hits(p))[0][2] === 'かぎ', JSON.stringify(await hits(p))); await search(p, 'cafe zoe'); t.check('accents and all', (await hits(p))[0][2].normalize() === 'Café|Zoë', JSON.stringify(await hits(p))); await c.close();
}

/* ===== names in deep folders, phrases over two lines, and what is too long or too wide ===== */
for (const [name, opts] of [['computer', {}], ['phone', PHONE]]) {
  const deep = 'Work/Projects 2026/Kitchen renovation/Quotes from the builders.md', { c, p } = await vault({ [deep]: '# Quotes\n\nneedle\n', 'One.md': '# One\n' }, opts); if (name === 'phone') { await p.click('#btn-tree'); await H.still(p); }
  const whole = () => p.evaluate(() => { const b = document.getElementById('sidebar').getBoundingClientRect(), r = document.querySelector('#tree .row'), g = document.createRange(), w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n, ok = true; while ((n = w.nextNode())) { g.selectNodeContents(n); for (const x of g.getClientRects()) ok = ok && x.right <= b.right && x.left >= b.left; } return ok; });
  await p.fill('#filter', 'quotes'); const typed = await whole(); await search(p, 'needle'); t.check(`${name}: a name in deep folders is not cut off`, typed && await whole() && (await names(p))[0] === deep, JSON.stringify([typed, await whole(), await names(p)])); await c.close();
}
{
  const { c, p } = await vault({ 'Minutes.md': '# Minutes\n\nA meeting, and who was there.\n\nThe chair opened the board\nmeeting at nine and thanked\neveryone.\n', 'Nbsp.md': '# n\n\nThe board\u00a0meeting is on Monday.\n', 'Two.md': '# t\n\nThe board  meeting, two spaces.\n', 'Not.md': '# x\n\nThe meeting of the board.\n' }); await search(p, '"board meeting"');
  t.check('a phrase is found over the end of a line, and over any kind of space', (await names(p)).sort().join() === 'Minutes.md,Nbsp.md,Two.md', JSON.stringify(await hits(p))); const got = Object.fromEntries((await hits(p)).map(h => [h[0], h.slice(1)])); t.check('with its line, or the one it begins in', got['Minutes.md'].join('/') === 'The chair opened the board/board' && /board.meeting/.test(got['Nbsp.md'][1]) && got['Two.md'][1] === 'board  meeting', JSON.stringify(got));
  await pick(p, 'Minutes.md'); await opened(p, 'Minutes.md'); t.check('and opens there', await p.evaluate(() => document.activeElement.textContent).then(x => x.startsWith('The chair opened')), await p.evaluate(() => document.activeElement.outerHTML.slice(0, 80))); await c.close();
}
{
  const cells = i => Array.from({ length: 30 }, (_, n) => n === i ? 'quokka' : 'value ' + n).join(' | '), { c, p } = await vault({ 'A.md': '# A\n\n' + 'x'.repeat(60000) + ' end\n', 'Wide.md': '# W\n\n' + 'Before.\n\n'.repeat(40) + '| ' + cells(-1) + ' |\n|' + '---|'.repeat(30) + '\n| ' + cells(28) + ' |\n\n' + 'After.\n\n'.repeat(40) });
  await p.evaluate(() => { const f = document.getElementById('filter'); f.value = 'x'.repeat(20000); f.dispatchEvent(new Event('input', { bubbles: true })); }); await p.press('#filter', 'Enter'); t.check('a word of twenty thousand letters does not stop it', await until(p, async () => (await names(p)).join() === 'A.md' && /^1 match/.test(await said(p))), JSON.stringify([await names(p), await said(p), p.errors]));
  await search(p, 'quokka'); await pick(p, 'Wide.md'); await opened(p, 'Wide.md'); await H.settle(p, 300); t.check('a cell far to the right in a wide table comes into view', await seen(p, 'quokka'), String(await seen(p, 'quokka'))); t.check('no page errors', !p.errors.length, p.errors.join(' | ')); await c.close();
}
await H.stop(); t.finish();
