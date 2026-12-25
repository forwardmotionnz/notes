/* Renaming or moving a note: every link still leads where it led, in the same commit. */
import * as H from './harness.mjs';

const t = H.suite('move-links');
await H.start();

const PIC = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64').toString('latin1');
async function ready(files, open, opts = {}) {
  const gh = H.fakeGitHub({ files, ...opts }), ctx = await H.context(gh, opts.ctx || {});
  if (opts.before) await opts.before(ctx, gh);
  const p = await H.page(ctx);
  p.setDefaultTimeout(8000);
  await H.signIn(p);
  await p.waitForFunction(() => treeState === 'ok');
  if (open) await p.evaluate(path => openFile(path), open);
  await H.settle(p, 200);
  return { gh, ctx, p, commits: gh.commits.length };
}
const over = p => p.waitForFunction(() => !moving && !Object.keys(notesMoving).length && !/^(Renaming|Moving|Loading|Saving)/.test(document.querySelector('#status').textContent));
async function rename(p, to) { const no = await H.moveNote(p, to); if (no) return no; await over(p); await H.settle(p, 400); return H.status(p); }

/* ===== every way of writing a link keeps its own form ===== */
const LINES = [
  ['a name', '[[Old plan]]', '[[New plan]]'],
  ['another case, with words of its own', '[[old PLAN|the plan]]', '[[New plan|the plan]]'],
  ['a heading', '[[Old plan#Week 2]]', '[[New plan#Week 2]]'],
  ['a block, with words of its own', '[[Old plan#^b1|that job]]', '[[New plan#^b1|that job]]'],
  ['with its ending', '[[Old plan.md]]', '[[New plan.md]]'],
  ['a whole note shown in another', '![[Old plan]] ![[Old plan#Week 2]]', '![[New plan]] ![[New plan#Week 2]]'],
  ['from the folder of the note', '[[./Old plan]]', '[[./Projects/New plan]]'],
  ['from the top', '[[/Old plan]]', '[[/Projects/New plan]]'],
  ['a cell of a table', '| [[Old plan\\|in a table]] | [x](Old%20plan.md) |', '| [[New plan\\|in a table]] | [x](Projects/New%20plan.md) |', '| a | b |\n|---|---|\n'],
  ['Markdown', '[md](Old%20plan.md)', '[md](Projects/New%20plan.md)'],
  ['Markdown between angle brackets', '[md](<Old plan.md>)', '[md](<Projects/New plan.md>)'],
  ['Markdown with a title and a part', '[md](./Old%20plan.md#week-2 "A title")', '[md](./Projects/New%20plan.md#week-2 "A title")'],
  ['Markdown from the top', '[md](/Old%20plan.md)', '[md](/Projects/New%20plan.md)'],
  ['by reference', '[the plan][r]\n\n[r]: Old%20plan.md \'Title\'', '[the plan][r]\n\n[r]: Projects/New%20plan.md \'Title\''],
  ['in a list in a quotation', '> - [a](Old%20plan.md)\n>   - [[Old plan]]', '> - [a](Projects/New%20plan.md)\n>   - [[New plan]]'],
  ['twice in a task', '- [ ] [[Old plan]] and [[Old plan]], again', '- [ ] [[New plan]] and [[New plan]], again'],
  ['inside bold and a highlight', '**[[Old plan]]** ==[[Old plan|marked]]==', '**[[New plan]]** ==[[New plan|marked]]=='],
  ['in a footnote', 'Words.[^1]\n\n[^1]: **[a](Old%20plan.md)** and _[[Old plan]]_', 'Words.[^1]\n\n[^1]: **[a](Projects/New%20plan.md)** and _[[New plan]]_'],
  ['around a picture', '[![a photo](pic.png)](Old%20plan.md)', '[![a photo](pic.png)](Projects/New%20plan.md)'],
];
const SAME = [
  ['code', 'Type `[[Old plan]]` or `[x](Old%20plan.md)`.'],
  ['a block of code', '```md\n[[Old plan]]\n[x](Old%20plan.md)\n```'],
  ['an indented block of code', 'Text.\n\n    [[Old plan]]'],
  ['a comment', '<!-- [[Old plan]] [x](Old%20plan.md) -->'],
  ['a comment of Obsidian', '%%[[Old plan]]%%'],
  ['brackets written as such', '\\[[Old plan]] \\[x](Old%20plan.md) [x] (Old%20plan.md)'],
  ['what only looks like one', '[a note]: Old%20plan.md is where it was\n\n[^2]: Old%20plan.md'],
  ['another site', '[web](https://example.com/Old%20plan.md)'],
  ['the words alone', 'The Old plan was long. Old plan.md'],
  ['other notes', '[[Old plans]] [[Plans/Old plan too]] [y](Old%20plans.md) [[Nowhere]]'],
];
const page = i => '# Links\n\n' + [...LINES.map(l => (l[3] || '') + l[i]), ...SAME.map(l => l[1])].join('\n\n') + '\n\nEnd';
const VAULT = () => ({
  'todo.md': '- [ ] one\n', 'Old plan.md': '# Plan\n\n## Week 2\n\nA job ^b1\n', 'Old plans.md': '# Others\n', 'links.md': page(1), 'pic.png': PIC,
  'windows.md': '\uFEFFOne  \r\n[[Old plan]]\t\r\n\r\nmixed\n[a](Old%20plan.md)\r\nlast [[Old plan]]',
  'Deep/er/below.md': '[up](../../Old%20plan.md) [[Old plan]]\n', 'Projects/beside.md': '[x](../Old%20plan.md)\n',
  'properties.md': '---\nup: "[[Old plan]]"\nrelated:\n  - "[[Old plan|shown]]"\n  - "[[Old plans]]"\n---\nNothing else.\n',
  'no.md': 'The old plan, without a link.\n', '.obsidian/private.md': '[[Old plan]]\n', 'data.json': '{"a":"[[Old plan]]"}',
});
{
  const { gh, ctx, p, commits } = await ready(VAULT(), 'Old plan.md', { raw: { 'pic.png': true } }), was = { ...gh.files };
  const said = await rename(p, 'Projects/New plan.md');
  t.check('the note is at its new place, its words as they were', gh.files['Projects/New plan.md'] === was['Old plan.md'] && !('Old plan.md' in gh.files));
  const got = (gh.files['links.md'] || '').split('\n\n'), want = page(2).split('\n\n');
  let i = 1;
  for (const [name, , after, head] of LINES) { const n = after.split('\n\n').length, one = got.slice(i, i + n).join('\n\n'); t.check('a link keeps its form: ' + name, one === (head || '') + after, one); i += n; }
  for (const [name, text] of SAME) { const n = text.split('\n\n').length, one = got.slice(i, i + n).join('\n\n'); t.check('left alone: ' + name, one === text, one); i += n; }
  t.check('and not a letter more', gh.files['links.md'] === page(2) && got.length === want.length);
  t.check('line endings, spaces and the mark at the start stay', gh.files['windows.md'] === was['windows.md'].replaceAll('[[Old plan]]', '[[New plan]]').replace('Old%20plan.md', 'Projects/New%20plan.md'), JSON.stringify(gh.files['windows.md']));
  t.check('from another folder', gh.files['Deep/er/below.md'] === '[up](../../Projects/New%20plan.md) [[New plan]]\n', gh.files['Deep/er/below.md']);
  t.check('from the folder it went to', gh.files['Projects/beside.md'] === '[x](New%20plan.md)\n', gh.files['Projects/beside.md']);
  t.check('in the properties', gh.files['properties.md'] === was['properties.md'].replaceAll('[[Old plan]]', '[[New plan]]').replace('[[Old plan|', '[[New plan|'), gh.files['properties.md']);
  t.check('nothing else is touched', ['todo.md', 'Old plans.md', 'no.md', '.obsidian/private.md', 'data.json'].every(f => gh.files[f] === was[f]) && gh.files['pic.png'] === PIC && Object.keys(gh.files).length === Object.keys(was).length);
  t.check('all in one commit, named for the move', gh.commits.length === commits + 1 && gh.commits.at(-1).message === 'Rename Old plan.md to Projects/New plan.md', gh.commits.slice(commits).map(c => c.message).join(' | '));
  t.check('and the person is told', said === 'Renamed to Projects/New plan.md. Links updated in 5 notes.', said);
  await p.evaluate(() => openFile('links.md')); await H.preview(p);
  await p.locator('#preview a', { hasText: 'the plan' }).first().click(); await p.waitForFunction(() => current.path === 'Projects/New plan.md');
  t.check('and the link leads there', true);
  t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  await ctx.close();
}

/* ===== the note that moves takes its own links with it ===== */
const DAY = '# Day\n\n[near](Near.md) ![photo](img/pic.png "The bay") ![[img/pic.png]] ![[./img/pic.png]]\n\n[[Near]] [[./Near|there]] [[../Top]] [top](../Top.md#one)\n\n[me](Day.md#later) [[Day#Later]] [[#Later]] [x](#later) [gone](Missing.md) [web](https://example.com/Near.md)\n\n[r]: Near.md\n\n## Later\n';
const MOVED = '# Day\n\n[near](../../Trips/Near.md) ![photo](../../Trips/img/pic.png "The bay") ![[img/pic.png]] ![[../../Trips/img/pic.png]]\n\n[[Near]] [[../../Trips/Near|there]] [[../../Top]] [top](../../Top.md#one)\n\n[me](Day.md#later) [[Day#Later]] [[#Later]] [x](#later) [gone](Missing.md) [web](https://example.com/Near.md)\n\n[r]: ../../Trips/Near.md\n\n## Later\n';
{
  const { gh, ctx, p, commits } = await ready({ 'todo.md': '', 'Top.md': '# One\n', 'Trips/Day.md': DAY, 'Trips/Near.md': '[day](Day.md)\n', 'Trips/img/pic.png': PIC }, 'Trips/Day.md', { raw: { 'Trips/img/pic.png': true } });
  const seen = []; await p.exposeFunction('sawStatus', s => seen.push(s)); await p.evaluate(() => new MutationObserver(() => window.sawStatus(document.querySelector('#status').textContent)).observe(document.querySelector('#status'), { childList: true, characterData: true, subtree: true }));
  const said = await rename(p, 'Archive/2026/Day.md');
  t.check('its own links and pictures lead where they led', gh.files['Archive/2026/Day.md'] === MOVED, gh.files['Archive/2026/Day.md']);
  t.check('the note beside it still finds it', gh.files['Trips/Near.md'] === '[day](../Archive/2026/Day.md)\n', gh.files['Trips/Near.md']);
  t.check('in one commit', gh.commits.length === commits + 1);
  t.check('the open note reads as GitHub has it', await H.editorValue(p) === MOVED && await p.evaluate(() => !dirty() && current.path === 'Archive/2026/Day.md'), await H.editorValue(p));
  t.check('without a word about a change by someone else', /^Renamed to Archive\/2026\/Day\.md\. Links updated in 2 notes\.$/.test(said) && !seen.some(s => /changed on GitHub/.test(s)), JSON.stringify(seen));
  await H.setEditor(p, MOVED + '\nMore.\n'); await H.settle(p, 60); await p.click('#btn-save'); await H.settle(p, 400);
  t.check('and goes on being saved', gh.files['Archive/2026/Day.md'] === MOVED + '\nMore.\n' && gh.commits.length === commits + 2 && !/changed|conflict/i.test(await H.status(p)), await H.status(p));
  t.check('no page errors in this one', p.errors.length === 0, p.errors.join(' | '));
  await ctx.close();
}

/* ===== notes of one name ===== */
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'a/b/Plan.md': 'deep\n', 'x/Plan.md': 'near\n', 'one.md': '[[Plan]] [[b/Plan]]\n', 'y/Old.md': 'old\n', 'two.md': '[[Old]] [z](y/Old.md)\n' }, 'a/b/Plan.md');
  await rename(p, 'Plan.md');
  t.check('a name that now leads to the moved note is written out for the other', gh.files['one.md'] === '[[x/Plan]] [[Plan]]\n' || gh.files['one.md'] === '[[x/Plan]] [[/Plan]]\n', gh.files['one.md']);
  await p.evaluate(() => openFile('y/Old.md')); await rename(p, 'y/Plan.md');
  t.check('a new name that another note has is written with its folder', gh.files['two.md'] === '[[y/Plan]] [z](y/Plan.md)\n', gh.files['two.md']);
  await ctx.close();
}

/* ===== names that need care ===== */
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'one.md': '[[Old]] [m](Old.md) [n](<Old.md>)\n', 'two.md': '| [m](Old.md) |\n|---|\n', 'three.md': '---\nup: "[[Old]]"\nby: \'[[Old]]\'\n---\n[[Old]]\n' }, 'Old.md');
  let said = await rename(p, 'C# (50%) a|b.md');
  t.check('a name that cannot stand between [[ ]] is not forced there', gh.files['one.md'] === '[[Old]] [m](C%23%20%2850%25%29%20a%7cb.md) [n](<C%23 (50%25) a%7cb.md>)\n', gh.files['one.md']);
  t.check('nor breaks a table', gh.files['two.md'] === '| [m](C%23%20%2850%25%29%20a%7cb.md) |\n|---|\n', gh.files['two.md']);
  t.check('and the person is told which way it went', /^Renamed to C# \(50%\) a\|b\.md\. Links updated in 2 notes\. 4 links could not be updated\.$/.test(said), said);
  await p.evaluate(() => openFile('one.md')); await H.preview(p); await p.locator('#preview a', { hasText: 'm' }).first().click(); await p.waitForFunction(() => current.path.startsWith('C#'));
  t.check('and its links open it', true);
  await ctx.close();
}
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'a/three.md': '---\nup: "[[Old]]"\nby: \'[[Old]]\'\n---\n[[Old]] [m](../Old.md)\n' }, 'Old.md');
  await rename(p, "Dan's plan.md");
  t.check('a quotation mark never breaks the properties', gh.files['a/three.md'] === '---\nup: "[[Dan\'s plan]]"\nby: \'[[Old]]\'\n---\n[[Dan\'s plan]] [m](../Dan\'s%20plan.md)\n', gh.files['a/three.md']);
  await rename(p, 'Note: one.md');
  t.check('a colon does not make it an address', /\[m\]\(\.\.\/Note:%20one\.md\)/.test(gh.files['a/three.md']), gh.files['a/three.md']);
  await ctx.close();
}

/* ===== what someone else writes meanwhile is never lost ===== */
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'log.md': '[[Old]]\n', 'later.md': '-\n' }, 'Old.md');
  let once = true;
  await p.route('https://api.github.com/**/git/refs/heads/**', r => {
    if (once && r.request().method() === 'PATCH') { once = false; gh.files['log.md'] = '[[Old]]\n\nWritten by the agent just now.\n'; gh.files['later.md'] = 'See [[Old]].\n'; gh.touch('agent'); }
    return r.fallback();
  });
  const said = await rename(p, 'New.md');
  t.check('a note written to in between keeps those words and gets its link', gh.files['log.md'] === '[[New]]\n\nWritten by the agent just now.\n', JSON.stringify(gh.files['log.md']));
  t.check('and so does a link made in between', gh.files['later.md'] === 'See [[New]].\n' && /Links updated in 2 notes/.test(said), gh.files['later.md'] + said);
  // The list on this page is older than GitHub.
  gh.files['log.md'] = '[[New]] and more\n'; gh.files['fresh.md'] = '[[New]]\n'; gh.touch('agent');
  await rename(p, 'Newer.md');
  t.check('the version on GitHub is the one that counts', gh.files['log.md'] === '[[Newer]] and more\n' && gh.files['fresh.md'] === '[[Newer]]\n', gh.files['log.md']);
  await ctx.close();
}

/* ===== the other notes on this device ===== */
{
  const { gh, ctx, p, commits } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'open.md': '# Open\n\n[[Old]]\n\nEnd.\n' }, 'open.md');
  await p.evaluate(() => moveNote('Old.md', 'Box/New.md')); await over(p); await H.settle(p, 400);
  t.check('moved from Files: the links follow, in one commit', gh.files['open.md'] === '# Open\n\n[[New]]\n\nEnd.\n' && gh.files['Box/New.md'] === 'x\n' && gh.commits.length === commits + 1, gh.files['open.md']);
  t.check('and the person is told so', (await H.status(p)) === 'Moved to Box/New.md. Links updated in 1 note.', await H.status(p));
  await p.waitForFunction(() => editor.getValue().includes('[[New]]')); t.check('an open note shows it', await p.evaluate(() => !dirty() && current.path === 'open.md'));
  await p.evaluate(() => clearTimeout(saveTimer)); await H.setEditor(p, '# Open\n\n[[New]]\n\nEnd, and words not saved yet.\n');
  await p.evaluate(() => { clearTimeout(saveTimer); return moveNote('Box/New.md', 'Newest.md'); }); await over(p); await H.settle(p, 300);
  await p.evaluate(() => saveNow()); await H.settle(p, 600);
  t.check('and words not saved yet go in beside it', gh.files['open.md'] === '# Open\n\n[[Newest]]\n\nEnd, and words not saved yet.\n', JSON.stringify(gh.files['open.md']));
  await ctx.close();
}

/* ===== what cannot be read, and what cannot be reached ===== */
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'one.md': '[[Old]]\n', 'latin.md': '[[Old]] caf\xe9\n', 'lfs.md': 'version https://git-lfs.github.com/spec/v1\noid sha256:1\nsize 1\n', 'big.md': '[[Old]]\n' + 'x'.repeat(1.1e6), 'link.md': 'Old.md' }, 'Old.md', { raw: { 'latin.md': true } });
  gh.modes = { 'one.md': '100755', 'link.md': '120000' };
  await p.evaluate(() => { resetReads(); });
  await p.route('https://api.github.com/**/contents/one.md?**', r => r.abort());
  let said = await rename(p, 'New.md');
  t.check('a note that cannot be reached: nothing is renamed', 'Old.md' in gh.files && !('New.md' in gh.files) && gh.files['one.md'] === '[[Old]]\n' && /^Not renamed: /.test(said), said);
  await p.unroute('https://api.github.com/**/contents/one.md?**');
  let sent; p.on('request', r => { if (/\/git\/trees$/.test(r.url())) sent = r.postDataJSON(); });
  said = await rename(p, 'New.md');
  t.check('notes that are not text, or too large, do not stand in the way', gh.files['one.md'] === '[[New]]\n' && gh.files['latin.md'] === '[[Old]] caf\xe9\n' && 'New.md' in gh.files, said);
  t.check('and the person is told they were not looked through', said === 'Renamed to New.md. Links updated in 1 note. 3 notes could not be checked for links.', said);
  t.check('each file keeps its mode', sent && sent.tree.find(e => e.path === 'one.md').mode === '100755', JSON.stringify(sent && sent.tree));
  t.check('a file that points to another is not written to', !sent.tree.some(e => e.path === 'link.md'));
  await ctx.close();
}
{
  const files = Object.fromEntries(Array.from({ length: 305 }, (_, i) => ['n' + i + '.md', '[[Old]] ' + i + '\n'])); files['Old.md'] = 'x\n';
  const { gh, ctx, p } = await ready(files, 'Old.md', { before: c => c.addInitScript(() => localStorage.setItem('notes.nocopy', '1')) });
  await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.evaluate(() => resetReads()); // none of them at hand
  const said = await rename(p, 'New.md'); await p.waitForFunction(() => !moving, null, { timeout: 30000 });
  t.check('at most 300 notes are fetched for it, and the rest are named', Object.values(gh.files).filter(f => f.startsWith('[[New]]')).length === 300 && /5 notes could not be checked for links\.$/.test(said), said);
  // Near GitHub's limit saving comes first, as in search: a few renames in a row could use up what was left of the hour (fresh review, 2026-12-24).
  await p.evaluate(() => { resetReads(); allowance = 1040; }); const near = await rename(p, 'Newer.md'), read = Object.values(gh.files).filter(f => f.startsWith('[[Newer]]')).length;
  t.check('near the hour\u2019s limit only as many as leave room for saving', 'Newer.md' in gh.files && read > 10 && read <= 40 && new RegExp(`${305 - read} notes could not be checked for links\\.$`).test(near), read + ' ' + near);
  await ctx.close();
}
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'one.md': '[[Old]]\n' }, 'Old.md');
  gh.truncate = ['one.md']; const said = await rename(p, 'New.md');
  t.check('a list that GitHub cut short is not taken for the whole', 'New.md' in gh.files && /^Renamed to New\.md\..*part of/.test(said), said);
  await ctx.close();
}
{
  const { gh, ctx, p } = await ready({ 'todo.md': '', 'Old.md': 'x\n', 'one.md': '[[Old]]\n' }, 'Old.md');
  await p.evaluate(() => { window.marked = null; }); const said = await rename(p, 'New.md');
  t.check('without the Markdown library the note moves and the person is told', 'New.md' in gh.files && gh.files['one.md'] === '[[Old]]\n' && said === 'Renamed to New.md. Links to it were not updated: the Markdown library could not load.', said);
  await ctx.close();
}

await H.stop();
t.finish();
