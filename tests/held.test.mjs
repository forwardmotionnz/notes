/* What can hold the page: ordinary long notes, and texts made up to be slow in a note, a commit message or a file (fresh review of the
   whole change, 2026-12-24). Each took from three seconds to minutes here before, some of them again at every start of the app, and
   takes a small part of a second now; the limit lies in between, with room for a slower machine. GitHub's own takes two and a half
   seconds in WebKit for the page of links, which is what as many links in short paragraphs take there as well: for that page the
   limit is three times the time of those, where that is more. */
import * as H from './harness.mjs';
const t = H.suite('held'); await H.start();
const LIMIT = 2000, many = (n, line) => Array.from({ length: n }, (_, i) => line(i)).join('');
const links = every => '# Links\n\n' + many(13000, i => `see [[note ${i}]] and ` + (i % every ? '' : '\n\n')) + '\n\n- [ ] read them\n', PAGE = links(1e9), SHORT = links(10), LIST = many(30000, i => `- line ${i}\n`);
const gh = H.fakeGitHub({ files: { 'links.md': PAGE, 'short.md': SHORT, 'list.md': LIST, 'mine.md': '# Mine\n', 'other.md': 'To [[mine]].\n', 'guest.md': '[a](mine.md)\n\n' + '> '.repeat(20000) + 'x\n' } });
const c = await H.context(gh), p = await H.page(c); p.setDefaultTimeout(60000);
// The longest time in which the page did nothing else while something was done.
const held = async act => { await p.evaluate(() => { let last = performance.now(); window.gap = 0; clearInterval(window.beat); window.beat = setInterval(() => { const now = performance.now(); window.gap = Math.max(window.gap, now - last); last = now; }, 10); }); await act(); await H.settle(p, 300); return Math.round(await p.evaluate(() => window.gap)); };
await H.signIn(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning && !recentLoading); await H.settle(p, 300);

const open = async path => { await p.evaluate(path => openFile(path), path); await p.waitForFunction(path => current?.path === path && !opening, path); await H.preview(p); };
const short = await held(() => open('short.md')), most = Math.max(LIMIT, 3 * short);
let ms = await held(() => open('links.md')); t.check('a page of links, 300 KB in one paragraph, opens without holding the page', ms < most, `${ms} ms, ${short} in short paragraphs`); t.check('and is all there', await p.locator('#pin-list a').count() === 13000);
ms = await held(async () => { await H.tick(p, 'read them'); await p.waitForFunction(() => !Object.keys(pinBusy).length); }); t.check('a tick in it neither', ms < most && gh.files['links.md'].includes('- [x] read them'), `${ms} ms, ${short} in short paragraphs`);

// One style rule asked every element of a list whether one of those before it was the box shown when no note is open.
await open('list.md'); ms = await p.evaluate(() => { const all = new CSSStyleSheet(); all.replaceSync('*{--any:1}'); document.body.offsetHeight; const from = performance.now(); document.adoptedStyleSheets = [all]; document.body.offsetHeight; const ms = Math.round(performance.now() - from); document.adoptedStyleSheets = []; return ms; });
t.check('a list of 30,000 lines is given its styles at once', ms < LIMIT && await p.locator('#pin-list li').count() === 30000, ms + ' ms');

const took = await p.evaluate(() => {
  const at = act => { const from = performance.now(); act(); return Math.round(performance.now() - from); }, read = text => parserFor(text).lexer(text);
  return {
    'a line of brackets': at(() => read('['.repeat(6e4))),
    'a paragraph full of equals signs': at(() => read('a=b *c* '.repeat(4e4))),
    'spaces in a commit message': at(() => whoOf({ commit: { message: 'Tidy up\n\nCo-authored-by:' + ' '.repeat(4500) + 'x' } })),
    'signs that open nothing, at a rename': at(() => linksIn('[a](mine.md)\n\n<div>\n' + '<'.repeat(2e5))),
    'code that is never closed, at a rename': at(() => linksIn('[a](mine.md)\n\n' + '<pre>'.repeat(6e4))),
    'a deep quote, at Undo': at(() => untick('- [ ] one\n' + '> '.repeat(29) + 'x\n')),
    'blank lines, at Undo': at(() => putBack({ left: '- [ ] a\n' + '\n'.repeat(1e5) + 'x', gone: [{ index: 0, line: '- [ ] b' }] }, 'other')),
    'many short paragraphs': at(() => checklistLines('words of a paragraph\n\n'.repeat(3e4))),
    'a line of code marks, in the editor': at(() => codeLines(['`'.repeat(2e5) + ')`'])),
  };
});
Object.entries(took).forEach(([what, ms]) => t.check(what + ': read at once', ms < LIMIT, ms + ' ms'));

// Home reads the notes changed last by itself, at every start.
gh.files['new.md'] = 'Words.\n' + '\n'.repeat(1e5) + 'More.\n* [X] done\n'; gh.touch('blank lines'); ms = await held(async () => { await p.evaluate(async () => { listedAt = 0; await refreshTree(true); goHome(); await loadRecent(); }); await p.waitForFunction(() => /new\.md · Words\. More\. ☑ done/.test(document.querySelector('#home-list').textContent)); });
t.check('a file of blank lines among the last changes: Home is there at once', ms < LIMIT, ms + ' ms ' + (await p.textContent('#home-list')).slice(0, 80));

// A tag with very many levels made a button for each of them, with all of its words.
gh.files['deep.md'] = '#a' + '/a'.repeat(10000) + ' and #work/plans\n'; gh.touch('a deep tag'); await p.evaluate(() => { listedAt = 0; return refreshTree(true); });
ms = await held(async () => { await p.evaluate(() => { document.querySelector('#tags-panel').open = true; }); await p.waitForFunction(() => /#work\/plans/.test(document.querySelector('#tag-counts').textContent)); });
t.check('a tag of 10,000 levels: the list of tags opens', ms < LIMIT, ms + ' ms'); t.check('and has its first levels', await p.locator('#tag-counts button', { hasText: /^#a(\/a)* / }).count() === 9, await p.locator('#tag-counts button').count());

// One note that cannot be read (here for its depth: WebKit reads 6,000 levels on some days, and 12,000 never) does not take Rename away from the others.
await open('mine.md'); await H.moveNote(p, 'ours.md'); const said = await p.waitForFunction(() => /^(Not r|R)enamed/.test(document.querySelector('#status').textContent) && document.querySelector('#status').textContent, null, { timeout: 8000 }).then(h => h.jsonValue(), () => '');
t.check('a note that cannot be read does not stop a rename', 'ours.md' in gh.files && gh.files['other.md'] === 'To [[ours]].\n', said); t.check('and is counted as not checked', /1 note could not be checked for links/.test(said), said);
t.check('no page errors', p.errors.length === 0, p.errors.join(' | '));
await H.stop(); t.finish();
