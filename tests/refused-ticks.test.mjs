/* A box ticked, or a task changed, in Preview while GitHub already has a newer version of the note (an agent, another device).
   The change goes into that version, as a save does; where both changed the same line, theirs shows and nothing of theirs is lost. */
import * as H from './harness.mjs';
const t = H.suite('refused-ticks'); await H.start();
const LIST = ['# Jobs', '', 'Intro', '', '- [ ] one', '- [ ] two', '- [ ] three', '- [ ] four', '', 'End', ''].join('\n');
const API = 'https://api.github.com/**';
async function open(files = { 'Jobs.md': LIST }, opts = {}) {
  const gh = H.fakeGitHub({ files: { 'Other.md': '# Other\n', ...files } }), c = await H.context(gh, opts), modes = opts.real ? await H.realEditor(c) : null, p = await H.page(c);
  p.setDefaultTimeout(6000); await H.signIn(p); if (modes) await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'Jobs.md'); await H.settle(p, 300);
  const agent = change => { gh.files['Jobs.md'] = change(gh.files['Jobs.md']); gh.touch('agent'); };
  const box = name => p.getByRole('checkbox', { name, exact: true }), done = () => p.waitForFunction(() => !Object.keys(pinBusy).length && !Object.keys(pinReading).length && !saving);
  const text = () => p.evaluate(() => editor.getValue()), errors = () => p.errors.filter(e => !/409/.test(e));
  return { gh, c, p, agent, box, done, text, errors };
}
// Holds back writes (or answers) until told.
async function hold(c, method = 'PUT') { let go; const gate = new Promise(r => { go = r; }), seen = { n: 0 }; await c.route(API, async r => { if (r.request().method() !== method || !/\/contents\/Jobs\.md/.test(r.request().url())) return r.fallback(); seen.n++; await gate; return r.fallback(); }); return { seen, go: () => { go(); } }; }
const NEWS = '- [ ] from the agent';

{ // Another line changed: the tick goes in with it.
  const { gh, c, p, agent, box, done, text, errors } = await open(undefined, { real: true }); agent(s => s.replace('Intro', 'Intro\n\nNew words above.').replace('- [ ] four', '- [ ] four\n' + NEWS));
  await p.evaluate(() => { window.shown = []; const list = document.getElementById('pin-list'); new MutationObserver(() => { const b = [...list.querySelectorAll('input')].find(x => x.ariaLabel === 'two'); if (b) shown.push(b.checked); }).observe(list, { childList: true, subtree: true }); });
  await box('two').click(); await done(); await H.settle(p, 200);
  t.check('a box ticked over a newer version: both are kept', gh.files['Jobs.md'] === LIST.replace('Intro', 'Intro\n\nNew words above.').replace('- [ ] two', '- [x] two').replace('- [ ] four', '- [ ] four\n' + NEWS), JSON.stringify(gh.files['Jobs.md']));
  t.check('the box never jumps back', (await p.evaluate(() => shown)).every(Boolean) && await box('two').isChecked(), JSON.stringify(await p.evaluate(() => shown)));
  t.check('and the new version shows', await box('from the agent').count() === 1 && (await p.textContent('#preview')).includes('New words above.'));
  t.check('the message says so', /Merged with the changes made on GitHub/.test(await H.status(p)), await H.status(p));
  await H.tick(p, 'one'); await done(); t.check('the next tick is an ordinary one', /- \[x\] one\n- \[x\] two/.test(gh.files['Jobs.md']) && /^Saved$/.test(await H.status(p)), await H.status(p));
  await H.edit(p); await p.evaluate(() => editor.focus()); for (let i = 0; i < 4; i++) await p.keyboard.press('Control+z'); await H.settle(p, 100);
  t.check('Undo in Edit takes ticks back, never the other person\'s lines', (await text()).includes(NEWS) && (await text()).includes('New words above.') && (await text()).includes('- [ ] two'), JSON.stringify(await text()));
  t.check('no page errors', errors().length === 0, errors().join(' | ')); await c.close();
}
{ // The very next line changed there: two people at one list.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('- [ ] two', '- [x] two').replace('- [ ] four', '- [ ] four, or five')); await box('three').click(); await done(); await H.settle(p, 200);
  t.check('a box ticked between lines changed there: all of it goes together', gh.files['Jobs.md'] === LIST.replace('- [ ] two', '- [x] two').replace('- [ ] three', '- [x] three').replace('four', 'four, or five') && await box('two').isChecked() && await box('three').isChecked(), JSON.stringify([gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // Several, quickly, the first refused while the others wait.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('End', 'The end')); const h = await hold(c);
  await box('one').click(); await H.settle(p, 100); await box('three').click(); await box('four').click(); h.go(); await done(); await H.settle(p, 200);
  t.check('boxes ticked while the first is on its way go in too', gh.files['Jobs.md'] === LIST.replace('one', '%').replace(/- \[ \] (%|three|four)/g, '- [x] $1').replace('%', 'one').replace('End', 'The end'), JSON.stringify(gh.files['Jobs.md']));
  t.check('and show', await box('one').isChecked() && await box('three').isChecked() && await box('four').isChecked() && !await box('two').isChecked()); await c.close();
}
{ // Again and again: an agent at work on the same note.
  const { gh, c, p, agent, box, done } = await open(); let n = 0;
  await c.route(API, async r => { if (r.request().method() === 'PUT' && n < 2) { n++; agent(s => s.replace('End', 'End ' + n)); } return r.fallback(); });
  await box('two').click(); await done(); t.check('refused twice in a row, it still goes in', /- \[x\] two/.test(gh.files['Jobs.md']) && /End 2 1/.test(gh.files['Jobs.md']) && n === 2, JSON.stringify([n, gh.files['Jobs.md']])); await c.close();
}
{ // GitHub refuses for ever: it stops, says so, and shows what is there.
  const { gh, c, p, box, done } = await open(); let n = 0; await c.route(API, r => { if (r.request().method() !== 'PUT') return r.fallback(); n++; return r.fulfill({ status: 409, json: { message: 'Jobs.md does not match' } }); });
  await box('two').click(); await done(); await H.settle(p, 300);
  t.check('refused for ever: a few tries, then the box shows what GitHub has', n > 1 && n < 8 && !await box('two').isChecked() && gh.files['Jobs.md'] === LIST && (await H.status(p)) !== 'Saved', JSON.stringify([n, await H.status(p)])); await c.close();
}
{ // An agent that is faster every time: GitHub shows what it has, so nobody is told that it is behind.
  const { gh, c, p, agent, box, done } = await open(); let n = 0; await c.route(API, r => { if (r.request().method() === 'PUT') { n++; agent(s => s.replace('End', 'End ' + n)); } return r.fallback(); });
  await box('two').click(); await done(); await H.settle(p, 300);
  t.check('an agent is faster every time: a few tries, then it says so, and not that GitHub is behind', n > 1 && n < 8 && !await box('two').isChecked() && /^- \[ \] two$/m.test(gh.files['Jobs.md']) && /^Not saved/.test(await H.status(p)) && !/does not show/.test(await H.status(p)), JSON.stringify([n, await H.status(p), gh.files['Jobs.md']])); await c.close();
}
{ // The same line on both sides: theirs, and Undo cannot take it away.
  const { gh, c, p, agent, box, done, text } = await open(undefined, { real: true }); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.replaceRange('typed before ', { line: 2, ch: 0 }); saveNow(); }); await done(); await H.preview(p);
  agent(s => s.replace('- [ ] two', '- [ ] two, by noon').replace('End', 'End\n\nTheir last words.')); await box('two').click(); await done(); await H.settle(p, 300);
  t.check('a tick that cannot be put together with theirs is refused with the reason', /^Not saved: Jobs\.md has changed on GitHub in the same place\. This is the version there\.$/.test(await H.status(p)), await H.status(p));
  t.check('both changed the same line: theirs shows, unticked', await box('two, by noon').count() === 1 && !await box('two, by noon').isChecked() && /two, by noon/.test(gh.files['Jobs.md']));
  await H.edit(p); await p.evaluate(() => editor.focus()); for (let i = 0; i < 4; i++) await p.keyboard.press('Control+z'); await H.settle(p, 100);
  t.check('and Undo in Edit cannot take their words away', (await text()).includes('Their last words.') && (await text()).includes('two, by noon'), JSON.stringify(await text())); await c.close();
}
{ // An answer in between: what GitHub had is counted from the last tick that went in.
  const { gh, c, p, agent, box, done } = await open(), h = await hold(c); let n = 0;
  await c.route(API, async r => { if (r.request().method() === 'PUT' && ++n === 2) agent(s => s.replace('- [x] one', '- [ ] one')); return r.fallback(); });
  await box('one').click(); await H.settle(p, 100); await box('two').click(); h.go(); await done(); await H.settle(p, 200);
  t.check('a box ticked here, then unticked there before the next tick goes: it stays unticked', gh.files['Jobs.md'] === LIST.replace('- [ ] two', '- [x] two') && !await box('one').isChecked() && n === 3, JSON.stringify([n, gh.files['Jobs.md']])); await c.close();
}
{ // The list knows of a newer version, the note is pressed in Files and ticked before GitHub has answered: that answer is old by then.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('Intro', 'Intro, longer')); let late, asked = 0, sent = 0; const gate = new Promise(r => { late = r; }), theirs = gh.files['Jobs.md'];
  const answer = { path: 'Jobs.md', sha: gh.sha('Jobs.md'), size: Buffer.byteLength(theirs), encoding: 'base64', content: Buffer.from(theirs).toString('base64') };
  await c.route(API, async r => { const how = r.request().method(); if (how === 'PUT') sent++; if (!sent && how === 'GET' && r.request().url().includes('/contents/Jobs.md')) { asked++; await gate; return r.fulfill({ json: answer }); } return r.fallback(); });
  await p.evaluate(() => { refreshTree(); }); for (let i = 0; i < 60 && !asked; i++) await p.waitForTimeout(50); await p.evaluate(() => { openFile('Jobs.md'); }); await H.settle(p, 300); const opening = await p.evaluate(() => opening);
  await box('two').click(); await p.waitForFunction(() => !Object.keys(pinBusy).length); const saved = gh.files['Jobs.md']; late(); await p.waitForFunction(() => !opening); await done(); await H.settle(p, 300);
  t.check('a tick made while a newer version was being read stays', opening === 'Jobs.md' && sent === 2 && saved === theirs.replace('- [ ] two', '- [x] two') && gh.files['Jobs.md'] === saved && await box('two').isChecked() && (await p.textContent('#preview')).includes('longer'), JSON.stringify([opening, sent, gh.files['Jobs.md'], await box('two').isChecked()])); await c.close();
}
{ // On to Edit while a tick is on its way, and typed there: the words stay, and both go in.
  const { gh, c, p, agent, box, done, text } = await open(undefined, { real: true }); agent(s => s.replace('Intro', 'Intro, longer')); const h = await hold(c); await box('two').click(); await H.settle(p, 100);
  await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.setCursor(editor.lineCount(), 0); }); await p.keyboard.type('Typed meanwhile.'); h.go(); await done(); await H.settle(p, 300);
  t.check('words typed in Edit while a refused tick goes in again stay', (await text()).includes('Typed meanwhile.'), JSON.stringify(await text()));
  await p.evaluate(() => { saveNow(); }); await done(); await H.settle(p, 300);
  t.check('and are saved with it', gh.files['Jobs.md'] === LIST.replace('Intro', 'Intro, longer').replace('- [ ] two', '- [x] two') + 'Typed meanwhile.', JSON.stringify(gh.files['Jobs.md'])); await c.close();
}
{ // GitHub cannot be reached: nothing typed before is lost to Undo.
  const { c, p, box, done, text } = await open(undefined, { real: true }); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.replaceRange('typed before ', { line: 2, ch: 0 }); saveNow(); }); await done(); await H.preview(p);
  await c.route(API, r => r.request().method() === 'PUT' ? r.abort() : r.fallback()); await box('two').click(); await done(); await H.settle(p, 200);
  await H.edit(p); await p.evaluate(() => editor.focus()); await p.keyboard.press('Control+z'); await H.settle(p, 100);
  t.check('a tick that did not get through leaves Undo in Edit as it was', await text() === LIST, JSON.stringify(await text())); await c.close();
}
// Words being typed into a task stay there, whatever comes in meanwhile.
const field = p => p.locator('.task-edit'), typing = async (p, name, words) => { await H.taskAction(p, 'Edit task: ' + name); await field(p).fill(words); await field(p).evaluate(el => { el.setSelectionRange(3, 3); }); };
const still = async p => await field(p).count() === 1 && await field(p).evaluate(el => [el.value, el.selectionStart, document.activeElement === el]);
for (const [what, clash] of [['goes in', false], ['is refused', true]]) {
  const { gh, c, p, agent, box, done, errors } = await open(); agent(s => clash ? s.replace('- [ ] one', '- [ ] one, first') : s.replace('End', 'The end')); const h = await hold(c);
  await box('one').click(); await H.settle(p, 100); await typing(p, 'three', 'three words of mine'); h.go(); await done(); await H.settle(p, 300);
  t.check(`words typed into a task while an earlier tick ${what} stay`, JSON.stringify(await still(p)) === '["three words of mine",3,true]', JSON.stringify(await still(p)));
  if (await field(p).count()) { await field(p).press('Enter'); await done(); await H.settle(p, 200); }
  t.check('and Enter saves them into the version of now', gh.files['Jobs.md'].includes('- [ ] three words of mine') && gh.files['Jobs.md'].includes(clash ? 'one, first' : '- [x] one') && gh.files['Jobs.md'].includes(clash ? 'End' : 'The end') && await field(p).count() === 0, JSON.stringify(gh.files['Jobs.md']));
  t.check('no page errors', errors().length === 0, errors().join(' | ')); await c.close();
}
{ // The open note follows GitHub (coming back to the page): the same.
  const { gh, c, p, agent, done } = await open(); await typing(p, 'three', 'three words of mine'); agent(s => s.replace('Intro', 'Intro, longer')); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok' && current.saved.includes('longer')); await H.settle(p, 300);
  t.check('words typed into a task stay when the note follows GitHub', JSON.stringify(await still(p)) === '["three words of mine",3,true]', JSON.stringify(await still(p)));
  if (await field(p).count()) { await field(p).press('Enter'); await done(); await H.settle(p, 200); } t.check('and go in', gh.files['Jobs.md'] === LIST.replace('three', 'three words of mine').replace('Intro', 'Intro, longer') && (await p.textContent('#preview')).includes('longer'), JSON.stringify(gh.files['Jobs.md']));
  // The very task was changed there: the words stay in the field, and it says why.
  await typing(p, 'four', 'four of mine'); agent(s => s.replace('- [ ] four', '- [ ] four of theirs')); await p.evaluate(() => refreshTree()); await p.waitForFunction(() => treeState === 'ok' && current.saved.includes('theirs')); await field(p).press('Enter'); await H.settle(p, 300);
  t.check('the same task changed there: the words stay in the field, with a reason', await field(p).count() === 1 && await field(p).inputValue() === 'four of mine' && /changed on GitHub/.test(await H.status(p)) && gh.files['Jobs.md'].includes('four of theirs'), JSON.stringify([await field(p).count(), await H.status(p)]));
  await field(p).press('Escape'); await H.settle(p, 100); t.check('Escape then shows theirs', await field(p).count() === 0 && await p.getByRole('checkbox', { name: 'four of theirs' }).count() === 1);
  // Another note, and back: no field left behind, and that note shows.
  await typing(p, 'one', 'x'); await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md'); await H.settle(p, 200); t.check('another note shows whatever was being typed', (await p.textContent('#preview h1')) === 'Other'); await c.close();
}
{ // Undo after Remove, when the note had a newer version.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('Intro', 'Intro, longer')); await H.taskAction(p, 'Remove task: two'); await done(); await H.settle(p, 200);
  t.check('a task removed over a newer version', gh.files['Jobs.md'] === LIST.replace('- [ ] two\n', '').replace('Intro', 'Intro, longer'), JSON.stringify(gh.files['Jobs.md']));
  await p.locator('#pin-undo button').click(); await done(); await H.settle(p, 200);
  t.check('Undo puts it back in its place', gh.files['Jobs.md'] === LIST.replace('Intro', 'Intro, longer'), JSON.stringify([gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // Removed behind a tick that is refused, and then nothing gets through: nothing was removed, so there is nothing to undo.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('Intro', 'Intro, longer')); const h = await hold(c); let n = 0;
  await c.route(API, r => r.request().method() === 'PUT' && ++n > 1 ? r.abort() : r.fallback());
  await box('one').click(); await H.settle(p, 100); await H.taskAction(p, 'Remove task: two'); const shown = await p.isVisible('#pin-undo'); h.go(); await done(); await H.settle(p, 300);
  t.check('a task removed behind a refused tick, and not saved: the task is there, and no Undo', shown && n > 1 && gh.files['Jobs.md'].includes('- [ ] two') && await box('two').count() === 1 && !await p.isVisible('#pin-undo'), JSON.stringify([shown, n, gh.files['Jobs.md'], await p.isVisible('#pin-undo')])); await c.close();
}
// The words of a task are kept as a draft until they are saved, put together with a newer version as well.
const drafts = p => p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => JSON.parse(localStorage.getItem(k))));
{
  const { gh, c, p, agent, done } = await open(); agent(s => s.replace('Intro', 'Intro, longer')); let go, n = 0; const gate = new Promise(r => { go = r; });
  await c.route(API, async r => { if (r.request().method() === 'PUT' && ++n === 2) await gate; return r.fallback(); });
  await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); for (let i = 0; i < 60 && n < 2; i++) await p.waitForTimeout(50); const both = LIST.replace('Intro', 'Intro, longer').replace('three', 'three words of mine'), kept = await drafts(p);
  t.check('while they go in the draft holds both, on the newer version', kept.length === 1 && kept[0].text === both && kept[0].sha === gh.sha('Jobs.md'), JSON.stringify(kept));
  go(); await done(); await H.settle(p, 200); t.check('saved, no draft is left', gh.files['Jobs.md'] === both && (await drafts(p)).length === 0, JSON.stringify([gh.files['Jobs.md'], await drafts(p)])); await c.close();
}
{ // Not to be put together, or too large once they are: the words stay in the note as changes that are not saved yet, with the choices those have.
  for (const [what, theirs, reason] of [['changed there as well', s => s.replace('- [ ] three', '- [ ] three of theirs'), /^Conflict: Jobs\.md changed on GitHub where you edited it\. Save yours as a copy/], ['too large together', s => s.replace('Intro', 'Intro' + ' more'.repeat(60)), /over 1 MB, too large to save here\. It is kept as a draft\.$/]]) {
    const { gh, c, p, agent, done } = await open(undefined, { real: true }); agent(theirs); if (/large/.test(what)) await p.evaluate(() => { MAX_BYTES = editor.getValue().length + 200; }); await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); await done(); await H.settle(p, 300);
    t.check(`a task's new words, ${what}: not saved, and it says so`, gh.files['Jobs.md'] === theirs(LIST) && reason.test(await H.status(p)), JSON.stringify([gh.files['Jobs.md'].length, await H.status(p)]));
    t.check('they show in the note', (await p.textContent('#preview')).includes('three words of mine') && (!/there/.test(what) || await p.isVisible('#btn-copy') && await p.isVisible('#btn-discard')));
    await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.setCursor(editor.lineCount(), 0); }); await p.waitForTimeout(60); await p.keyboard.type('x'); await H.settle(p, 200);
    t.check('and writing on in Edit does not take them away', (await drafts(p)).some(d => d.text.includes('- [ ] three words of mine') && d.text.endsWith('x')), JSON.stringify(await drafts(p)));
    await p.evaluate(() => openFile('Other.md')); await p.waitForFunction(() => current?.path === 'Other.md'); await p.evaluate(() => openFile('Jobs.md')); await p.waitForFunction(() => current?.path === 'Jobs.md'); await H.settle(p, 200);
    t.check('and opened again, they are there', (await p.evaluate(() => editor.getValue())).includes('- [ ] three words of mine'), await H.status(p)); await c.close();
  }
}
{ // Gone there: the box says what is.
  const { gh, c, p, box, done } = await open(); delete gh.files['Jobs.md']; gh.touch('agent'); await box('two').click(); await done(); await H.settle(p, 300);
  t.check('the note was deleted there: it is not made again by a tick', !('Jobs.md' in gh.files) && (await H.status(p)) !== 'Saved', await H.status(p));
  t.check('and it says so', /Jobs\.md was deleted or moved on GitHub\./.test(await H.status(p)), await H.status(p)); await c.close();
}
{ // The same with a task's words: they are not thrown away with it.
  const { gh, c, p, done } = await open(); delete gh.files['Jobs.md']; gh.touch('agent'); await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); await done(); await H.settle(p, 300);
  t.check('the note was deleted there: a task\'s new words stay, not saved', !('Jobs.md' in gh.files) && (await p.evaluate(() => editor.getValue())).includes('- [ ] three words of mine') && (await drafts(p)).length === 1, JSON.stringify([await H.status(p), await drafts(p)])); await c.close();
}
{ // A rule of the repository refuses the write. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
  const { gh, c, p, box, done } = await open(); let n = 0; await c.route(API, r => { if (r.request().method() !== 'PUT') return r.fallback(); n++; return r.fulfill({ status: 409, json: { message: 'Repository rule violations found' } }); });
  await box('two').click(); await done(); await H.settle(p, 300); t.check('refused by a rule: tried once, and it says that it was a rule', n === 1 && /repository rules refused this change/.test(await H.status(p)) && !await box('two').isChecked() && gh.files['Jobs.md'] === LIST, JSON.stringify([n, await H.status(p)])); await c.close();
}
const PINNED = '---\npinned: true\n---\n', star = p => p.click('#btn-pin');
{ // The star pressed while a task's words are on their way, and a box after it: one after the other, whoever is first at GitHub.
  const { gh, c, p, box, done } = await open(), h = await hold(c); await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); await H.settle(p, 60); await star(p); await H.settle(p, 60); await box('one').click(); await H.settle(p, 60); const sent = h.seen.n; h.go(); await done(); await H.settle(p, 200);
  t.check('a task\'s words, the star and a box, quickly: all of them are saved', gh.files['Jobs.md'] === PINNED + LIST.replace('three', 'three words of mine').replace('- [ ] one', '- [x] one') && sent === 1 && await H.status(p) === 'Saved' && (await drafts(p)).length === 0 && await p.evaluate(() => isPinned('Jobs.md') && !dirty()), JSON.stringify([sent, gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // The same after an agent changed another line.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('End', 'The end')); const h = await hold(c); await box('two').click(); await H.settle(p, 60); await star(p); h.go(); await done(); await H.settle(p, 200);
  t.check('a tick and the star over a newer version: both go in', gh.files['Jobs.md'] === PINNED + LIST.replace('- [ ] two', '- [x] two').replace('End', 'The end') && /^Merged/.test(await H.status(p)) && await box('two').isChecked(), JSON.stringify([gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // Neither gets through: the star says what is.
  const { gh, c, p, box, done } = await open(), h = await hold(c); await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); await new Promise(d => setTimeout(d, 300)); return r.abort(); }); await box('two').click(); await H.settle(p, 60); await star(p); const on = await p.evaluate(() => isPinned('Jobs.md')); h.go(); await done(); await H.settle(p, 300);
  t.check('a tick and the star, and neither gets through: neither shows', on && !await p.evaluate(() => isPinned('Jobs.md')) && !await box('two').isChecked() && gh.files['Jobs.md'] === LIST, JSON.stringify([on, await H.status(p)])); await c.close();
}
{ // Undo pressed while the removal is on its way, and it does not get through: the task is there, once, and there is nothing to undo.
  const { gh, c, p, box, done } = await open(); await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); await new Promise(d => setTimeout(d, 300)); return r.abort(); });
  await H.taskAction(p, 'Remove task: four'); await p.locator('#pin-undo button').click(); await done(); await H.settle(p, 300);
  t.check('a removal and its Undo, and neither gets through: the task is there once, and no Undo', await box('four').count() === 1 && !await p.isVisible('#pin-undo') && gh.files['Jobs.md'] === LIST, JSON.stringify([await box('four').count(), await p.isVisible('#pin-undo')])); await c.close();
}
{ // The same, but the removal did get there and only its answer was lost: then the task is gone, and Undo is offered again.
  const { gh, c, p, box, done } = await open(); let n = 0; await c.route(API, async r => { if (r.request().method() !== 'PUT' || n) return r.fallback(); n++; const lost = r.fulfill; r.fulfill = async () => { r.fulfill = lost; await new Promise(d => setTimeout(d, 300)); return r.abort(); }; return r.fallback(); });
  await H.taskAction(p, 'Remove task: four'); await p.locator('#pin-undo button').click(); await done(); await H.settle(p, 300); const gone = await box('four').count(), offered = await p.isVisible('#pin-undo');
  t.check('a removal whose answer was lost, and its Undo: what GitHub has shows, and Undo is offered again', gone === 0 && offered && gh.files['Jobs.md'] === LIST.replace('- [ ] four\n', ''), JSON.stringify([gone, offered, gh.files['Jobs.md'], await H.status(p)]));
  await p.locator('#pin-undo button').click({ timeout: 2000 }).catch(() => {}); await done(); await H.settle(p, 200); t.check('and puts it back', gh.files['Jobs.md'] === LIST && await box('four').count() === 1, JSON.stringify(gh.files['Jobs.md'])); await c.close();
}
{ // No signal at Undo: it is offered again, and works then.
  const { gh, c, p, box, done } = await open(); await H.taskAction(p, 'Remove task: two'); await done(); let off = true; await c.route(API, r => off ? r.abort() : r.fallback()); await p.locator('#pin-undo button').click(); await done(); await H.settle(p, 300); const offered = await p.isVisible('#pin-undo'); off = false;
  await p.locator('#pin-undo button').click({ timeout: 2000 }).catch(() => {}); await done(); await H.settle(p, 200); t.check('Undo without a signal is offered again, and works once it is back', offered && gh.files['Jobs.md'] === LIST && await box('two').count() === 1, JSON.stringify([offered, gh.files['Jobs.md']])); await c.close();
}
{ // The removal went in, its Undo does not, and by then another note is open: that note shows no Undo.
  const { c, p, done } = await open(); await H.taskAction(p, 'Remove task: two'); await done(); await c.route(API, async r => { if (r.request().method() !== 'PUT') return r.fallback(); await new Promise(d => setTimeout(d, 400)); return r.abort(); });
  await p.locator('#pin-undo button').click(); await H.settle(p, 60); await p.evaluate(() => { openFile('Other.md'); }); await p.waitForFunction(() => current?.path === 'Other.md'); await done(); await H.settle(p, 300); t.check('an Undo that fails after another note was opened is not offered over that one', !await p.isVisible('#pin-undo')); await c.close();
}
{ // Windows line endings and what is under them stay.
  const { gh, c, p, agent, box, done } = await open({ 'Jobs.md': '\uFEFF' + LIST.replace(/\n/g, '\r\n') }); agent(s => s.replace('Intro', 'Intro\r\nmore')); await box('two').click(); await done();
  t.check('line endings and a byte order mark are kept', gh.files['Jobs.md'] === '\uFEFF' + LIST.replace(/\n/g, '\r\n').replace('- [ ] two', '- [x] two').replace('Intro', 'Intro\r\nmore'), JSON.stringify(gh.files['Jobs.md'])); await c.close();
}
{ // Another note opened while the tick is on its way.
  const { gh, c, p, agent, box, done } = await open(); agent(s => s.replace('End', 'The end')); const h = await hold(c); await box('two').click(); await H.settle(p, 100); await p.evaluate(() => { openFile('Other.md'); }); await p.waitForFunction(() => current?.path === 'Other.md'); h.go(); await done(); await H.settle(p, 200);
  t.check('it goes in although another note is open by then', /- \[x\] two/.test(gh.files['Jobs.md']) && /The end/.test(gh.files['Jobs.md']) && await p.evaluate(() => editor.getValue()) === '# Other\n', JSON.stringify([gh.files['Jobs.md'], await p.evaluate(() => editor.getValue())])); await c.close();
}
{ // A box that cannot be ticked just now does not stay ticked.
  const { gh, c, p, box } = await open(); await p.evaluate(() => { checking = true; }); await box('two').click(); await H.settle(p, 100);
  t.check('a tick that is not taken does not show', !await box('two').isChecked() && gh.files['Jobs.md'] === LIST && /Checking whether/.test(await H.status(p)), await H.status(p)); await c.close();
}
{ // A task's new words are on their way while more is typed in Edit: whatever becomes of either, nothing typed goes.
  for (const [what, saved, fails] of [['there late, after more was saved', true, false], ['not there at all, after more was saved', true, true], ['not there at all, while more is being typed', false, true]]) {
    const { gh, c, p, done, text } = await open(undefined, { real: true }); let go, n = 0; const gate = new Promise(r => { go = r; });
    await c.route(API, async r => { if (r.request().method() !== 'PUT' || n++) return r.fallback(); await gate; return fails ? r.fulfill({ status: 503, json: { message: 'Unavailable' } }) : r.fallback(); });
    await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); await H.settle(p, 100); await H.edit(p);
    await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.setCursor(editor.lineCount(), 0); }); await p.waitForTimeout(60); await p.keyboard.type('Typed meanwhile.');
    if (saved) { await p.evaluate(() => { saveNow(); }); await p.waitForFunction(() => !saving); t.check(`(${what}: the words typed after them are saved)`, gh.files['Jobs.md'] === LIST + 'Typed meanwhile.', JSON.stringify(gh.files['Jobs.md'])); }
    go(); await done(); await H.settle(p, 300); if (!saved) { await p.evaluate(() => { saveNow(); }); await done(); await H.settle(p, 200); }
    const both = LIST.replace('three', 'three words of mine') + 'Typed meanwhile.'; t.check(`a task's words ${what}: both are kept`, gh.files['Jobs.md'] === both && await text() === both, JSON.stringify([gh.files['Jobs.md'], await text(), await H.status(p)])); await c.close();
  }
}
{ // No signal: the words go by themselves when it is back.
  const { gh, c, p, done } = await open(); let off = true; await c.route(API, r => off && r.request().method() === 'PUT' ? r.abort() : r.fallback()); await typing(p, 'three', 'three words of mine'); await field(p).press('Enter'); await done(); await H.settle(p, 200);
  const before = gh.files['Jobs.md']; off = false; await p.evaluate(() => refreshTree(true)); await done(); await H.settle(p, 300);
  t.check('a task\'s words without a signal go by themselves once it is back', before === LIST && gh.files['Jobs.md'] === LIST.replace('three', 'three words of mine') && await H.status(p) === 'Saved', JSON.stringify([gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
{ // GitHub has the tick, but its answer is slow; words typed in Edit, and on to another note: the tick is not taken back by them.
  const { gh, c, p, box, done } = await open(undefined, { real: true }); await p.evaluate(() => { var real = fetch, first = true; window.fetch = async (u, o) => { var r = await real(u, o); if (o && o.method === 'PUT' && first) { first = false; await new Promise(go => { window.go = go; }); } return r; }; });
  await box('two').click(); await p.waitForFunction(() => window.go); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; editor.focus(); editor.setCursor(editor.lineCount(), 0); }); await p.waitForTimeout(60); await p.keyboard.type('Typed meanwhile.');
  await p.evaluate(() => { openFile('Other.md'); }); await p.waitForFunction(() => current?.path === 'Other.md'); await p.waitForFunction(() => !saving); await H.settle(p, 200); await p.evaluate(() => { go(); }); await done(); await H.settle(p, 300); const kept = await drafts(p);
  t.check('words left while a tick waits for its answer: the tick stays on GitHub', gh.files['Jobs.md'].includes('- [x] two'), JSON.stringify(gh.files['Jobs.md'])); t.check('and the words are there, or kept here', gh.files['Jobs.md'].includes('Typed meanwhile.') || kept.some(d => d.text.includes('Typed meanwhile.')), JSON.stringify([gh.files['Jobs.md'], kept, await H.status(p)])); await c.close();
}
{ // Undo, twice over: the same task twice, and one added below what went.
  const TWICE = '# Jobs\n\n- [ ] milk\n- [ ] milk\n', { gh, c, p, done } = await open({ 'Jobs.md': TWICE }); await c.route(API, r => r.request().method() === 'PUT' ? r.fulfill({ status: 503, json: { message: 'Unavailable' } }) : r.fallback());
  await p.locator('.task').first().hover(); await p.locator('.task').first().locator('.task-more').click(); await p.locator('.task').first().getByRole('menuitem', { name: /^Remove/ }).click(); await done(); await H.settle(p, 300);
  t.check('one of two like tasks could not be removed: both are there, and no Undo', gh.files['Jobs.md'] === TWICE && await p.locator('#pin-list .task').count() === 2 && !await p.isVisible('#pin-undo'), JSON.stringify([await p.locator('#pin-list .task').count(), await p.isVisible('#pin-undo')])); await c.close();
}
{
  const { gh, c, p, agent, done } = await open({ 'Jobs.md': '# Jobs\n\n- [ ] one\n- [ ] two\n' }); await H.taskAction(p, 'Remove task: two'); await done(); agent(s => s + '- [ ] new\n'); await p.evaluate(() => refreshTree(true)); await p.waitForFunction(() => /new/.test(document.getElementById('pin-list').textContent)); await done();
  const offered = await p.isVisible('#pin-undo'); await p.locator('#pin-undo button').click({ timeout: 2000 }).catch(() => {}); await done(); await H.settle(p, 200); t.check('the last task removed, one added there since: Undo puts it back in its place', offered && gh.files['Jobs.md'] === '# Jobs\n\n- [ ] one\n- [ ] two\n- [ ] new\n', JSON.stringify([offered, gh.files['Jobs.md'], await H.status(p)])); await c.close();
}
await H.stop(); t.finish();
