/* Two texts that go on from the same one become one: which one that is, whose line comes first, what stands there once and what twice
   (the last fresh reviews, 2026-12-24 and 2026-12-25). Each line is somebody's: none may go, and none may come back. */
import * as H from './harness.mjs';
import { tab, device, noSignal, PHONE, said, text, path, until, go, type, saved, agent, edits, putting, lose, killed, signal, scenes, today, OLD, KINDS, FILES, times, clear } from './saving.mjs';
const t = H.suite('two-texts'), J = JSON.stringify, scene = scenes(t); await H.start();

/* ===== ticked on both sides ===== */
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
for (const [name, keys, begin, laptop, rest, want, back = 0] of [
  ['Enter pressed last', 'Call Ana\n', 'Call Ana\n', x => x + 'Buy milk', ' and bread', 'Call Ana\nBuy milk and bread'],
  ['an item begun', '- [ ] Call Ana\n', '- [ ] Call Ana\n- [ ] ', x => x + 'Buy milk', ' and bread', '- [ ] Call Ana\n- [ ] Buy milk and bread'],
  ['the same, and a word changed above', '- [ ] Call Ana\n', '- [ ] Call Ana\n- [ ] ', x => x.replace('Ana', 'Anna') + 'Buy milk', ' and bread', '- [ ] Call Anna\n- [ ] Buy milk and bread'],
  ['a whole line', 'Call Ana', 'Call Ana', x => x + '\nBuy milk', ' today', 'Call Ana today\nBuy milk'],
  ['the cursor put into the line', 'Call Ana', 'Call Ana', x => x + ' tomorrow\nBuy milk', ' or text', 'Call or text Ana tomorrow\nBuy milk', 4],
]) await scene('Back on the phone: ' + name, async () => {
  const { gh, c, p } = await device(FILES, PHONE); await go(p, 'A.md'); await H.settle(p, 200); await type(p, keys); await until(p, () => gh.files['A.md'].endsWith(begin)); await saved(p); for (let i = 0; i < back; i++) await p.keyboard.press('ArrowLeft'); edits(gh, 'A.md', laptop); await p.evaluate(() => refreshTree(true)); const came = await until(p, async () => await text(p) === gh.files['A.md']); await p.keyboard.type(rest);
  t.check(`gone on with on the laptop, and back on the phone (${name}): what is typed there next does not go in front of the laptop's words`, came && await until(p, () => gh.files['A.md'] === '# A\n\n' + want), J([came, gh.files['A.md'], await text(p)])); await c.close();
});

/* ===== a line taken out ===== */
for (const [where, off] of [['Edit', false], ['Preview', false], ['Edit', true]]) await scene(`A line taken out in ${where}, and changed by an agent meanwhile${off ? ', without a signal' : ''}`, async () => {
  const LIST = '# Jobs\n\n- [ ] Post the letter\n- [ ] Call Ana\n- [ ] Buy milk\n', { gh, c, p } = await device({ ...FILES, 'Jobs.md': LIST }); await go(p, 'Jobs.md'); await H.settle(p, 200); if (where === 'Preview') await H.preview(p); const cut = await noSignal(c); if (!off) cut.back(); edits(gh, 'Jobs.md', x => x.replace('[ ] Call Ana', '[x] Call Ana'));
  if (where === 'Edit') await H.setEditor(p, LIST.replace('- [ ] Call Ana\n', '')); else await H.taskAction(p, 'Remove task: Call Ana'); if (off) { await until(p, () => p.evaluate(() => !!unheard['Jobs.md'])); cut.back(); await signal(p); } await until(p, async () => /onflict|same place/.test(await said(p)));
  t.check(`a task is taken out in ${where}${off ? ' without a signal' : ''} while an agent ticks it: that is said, and not passed over`, /onflict|same place/.test(await said(p)) && gh.files['Jobs.md'] === LIST.replace('[ ] Call Ana', '[x] Call Ana') && await p.evaluate(() => document.getElementById('pin-undo').hidden), J([gh.files['Jobs.md'], await text(p), await said(p)])); await c.close();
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

await scene('Two tabs: one has only the note open', async () => {   // what the other one saves comes in by itself, with its number: what is typed next goes on from it
  const { gh, c, p: a } = await device(FILES), b = await tab(c); for (const p of [a, b]) { await go(p, 'A.md'); await H.settle(p, 200); } await type(b, 'Call Ana'); await until(b, () => /Ana/.test(gh.files['A.md'])); const same = await until(a, () => a.evaluate(sha => current.sha === sha && !dirty(), gh.sha('A.md')), 3000);
  t.check('a note is open in two tabs, and saved in one: the other one shows it, and not as unsaved', same && await text(a) === gh.files['A.md'], J([await text(a), await said(a), await a.evaluate(() => [current.sha, dirty()]), gh.sha('A.md')])); await c.close();
});
await scene('Two tabs: words are being typed in one while the other saves', async () => {
  const { gh, c, p: a } = await device(FILES), heard = new Set(); await go(a, 'A.md'); await H.settle(a, 200); await a.evaluate(() => { AUTOSAVE_MS = 9e5; }); await type(a, 'mine'); const b = await tab(c), n = await a.evaluate(() => { window.asked = 0; const read = readNote; readNote = (...x) => { asked++; return read(...x); }; return 0; });
  edits(gh, 'A.md', x => x.replace('# A', '# A\n\nTheirs')); await b.evaluate(sha => { wrote('A.md', sha); }, gh.sha('A.md')); for (let i = 0; i < 12; i++) { await a.waitForTimeout(50); heard.add(await said(a)); } const asked = await a.evaluate(() => asked); await a.evaluate(() => { saveNow(); });
  t.check('words are being typed in a note that another tab saves: nothing is said about it, and the two are put together when these are saved', asked === n && ![...heard].some(x => /changed/.test(x)) && await until(a, async () => gh.files['A.md'] === '# A\n\nTheirs\n\nmine' && await clear(a)), J([asked, [...heard], gh.files['A.md']])); await c.close();
});
await scene('Two tabs: the day, begun in one, written in by both in the same place', async () => {   // to this tab it is still the day it has begun
  const { gh, c, p: a } = await device(FILES), b = await tab(c); await today(a); await today(b); await H.settle(b, 200); const day = await path(a); await type(a, 'Call Ana'); await until(a, () => /Ana/.test(gh.files[day])); await until(b, async () => /Ana/.test(await text(b)) && !await b.evaluate(() => dirty())); await b.evaluate(() => { AUTOSAVE_MS = 9e5; }); await type(b, '\nPay rent'); await b.waitForTimeout(100); await a.evaluate(() => { const at = keyOf(current.path); localStorage.removeItem(at); });
  edits(gh, day, x => x + '\nBuy milk'); await b.evaluate(() => { saveNow(); }); t.check('the day is open in two tabs, saved in the first, and a line is written in the same place here and elsewhere: both are there, and nobody is asked', await until(b, async () => /Buy milk/.test(gh.files[day]) && /Pay rent/.test(gh.files[day]) && await clear(b)) && times(gh.files[day], 'Ana') === 1, J([gh.files[day], await said(b)])); await c.close();
});

/* ===== what both sides go on from ===== */
// Every note of up to three lines, each of them empty or a task; on either side any of them ticked or taken out, and on one of them a line written anywhere.
await scene('All small notes', async () => {
  const { c, p } = await device(FILES), wrong = await p.evaluate(() => {
    const out = [], ways = L => L.reduce((all, l) => all.flatMap(x => [[...x, l], [...x], ...l ? [[...x, l.replace('[ ]', '[x]')]] : []]), [[]]), write = x => [...x, 0].map((_, i) => x.toSpliced(i, 0, 'Call Ana'));
    for (let n = 1; n < 4; n++) for (let bits = 0; bits < 2 ** n; bits++) for (const end of ['', '\n']) {
      const was = Array.from({ length: n }, (_, i) => bits >> i & 1 ? '- [ ] Water ' + i : ''), sides = ways(was), text = x => x.join('\n') + end;
      for (const x of sides) for (const mine of write(x)) for (const y of sides) for (const [a, b] of [[mine, y], [y, mine]]) {
        const got = together(text(was), text(a), text(b)); if (got === null) continue;
        const lines = got.split('\n'); if (lines.filter(l => l === 'Call Ana').length !== 1 || !lines.every(l => !l || was.includes(l) || a.includes(l) || b.includes(l))) out.push([text(was), text(a), text(b), got]);
      }
    }
    return out;
  });
  t.check('every small note, ticked or shortened on both sides and written in on one: what was written is there once and whole, and no line is there that nobody wrote', !wrong.length, `${wrong.length}: ${J(wrong[0])}`); await c.close();
});
// The same in the page: an agent ticks the task and writes the file without the end of its last line.
await scene('An agent leaves out the end of the last line', async () => {
  const { gh, c, p } = await device({ ...FILES, 'Jobs.md': '# Jobs\n\n- [ ] Call Ana\n' }), cut = await noSignal(c); cut.back(); await go(p, 'Jobs.md'); await H.settle(p, 200); cut.lost(); edits(gh, 'Jobs.md', x => x.replace('[ ]', '[x]').trimEnd());
  const want = '# Jobs\n\n- [x] Call Ana\n\nShe was out'; await H.edit(p); await H.setEditor(p, want); await until(p, () => p.evaluate(() => !!unheard['Jobs.md'])); cut.back(); await signal(p);
  t.check('an agent has ticked the same task and left out the end of the last line: what was written under it is saved to the last letter', await until(p, async () => gh.files['Jobs.md'] === want && await text(p) === want && await clear(p)), J([gh.files['Jobs.md'], await text(p), await said(p)])); await c.close();
});

// The first text is the one both go on from: what was here before, or what was sent without an answer, if GitHub's history has it (got-there plays those).
await scene('Two texts out of one', async () => {
  const { c, p } = await device(FILES), way = (...x) => p.evaluate(x => together(...x), x);
  const is = async (name, want, ...x) => { const got = await way(...x); t.check(name, got === want, J(got)); };
  await is('words that were sent and then taken out again do not come back with somebody else’s', 'a\ntheirs\n', 'a\nmine\n', 'a\n', 'a\nmine\ntheirs\n');
  await is('something else in the same place: it is asked', null, 'a\n', 'a\nmine\nmore\n', 'a\n!\n');
  await is('words written into an empty line of a template, and an empty line that somebody else put there: they are there once', '# D\n\n## Notes\nBuy milk and bread\n\nAgent\n## Tasks\n', '# D\n\n## Notes\nBuy milk\n## Tasks\n', '# D\n\n## Notes\nBuy milk and bread\n## Tasks\n', '# D\n\n## Notes\nBuy milk\n\nAgent\n## Tasks\n');
  await is('an empty template', 'Buy milk\nAgent\nCall Sam', 'Buy milk', 'Buy milk\nCall Sam', 'Buy milk\nAgent\n', true);
  await is('a line replaced by another here, and one added there', 'a\nc\nd\n', 'a\nb\n', 'a\nc\n', 'a\nb\nd\n');
  await is('the day, begun on two devices: a line that was written on in stays whole', '# D\n\nBuy milk and bread\nCall Sam\nAgent', '# D\n\nBuy milk', '# D\n\nBuy milk and bread\nCall Sam', '# D\n\nBuy milk\nAgent\n', true);
  await is('the same line written on in on both: it is there twice, whole, and nobody is asked', '# D\n\nBuy milk, eggs\nBuy milk and bread', '# D\n\nBuy milk', '# D\n\nBuy milk and bread', '# D\n\nBuy milk, eggs\n', true);
  await is('two empty lines at the end of the template, one used by each', '# D\n\nAgent\nBuy milk', '# D\n\n', '# D\n\nBuy milk', '# D\n\nAgent', true);
  await is('a task for every day, the next one above it here, and under another one there: each is there once', 'e\n- [x] a\n- [ ] b\n- [ ] a', 'e\n- [x] a\n', 'e\n- [ ] a\n\n- [x] a', 'e\n- [x] a\n- [ ] b\n- [ ] a');
  await is('the same task twice, one ticked on both sides and the other taken out here: the ticked one is left', '- [x] a', '- [ ] a\n- [ ] a', '- [x] a', '- [ ] a\n- [x] a', true);
  await is('the same task ticked and not ticked, changed round here, and the second one ticked there as well', '- [x] a\n- [x] a', '- [x] a\n- [ ] a\n', '- [ ] a\n- [x] a', '- [x] a\n- [x] a');
  await is('two tasks are taken out there, and one of them is ticked here: it is asked', null, '- [ ] a\n- [ ] c\n', '- [x] a\ne\n\n- [ ] c', 'e\n');
  await is('a line is written a second time there: it is there twice', 'e\n- [ ] c\nd\nd', 'd\n', 'e\n- [ ] c\n\nd', 'd\nd');
  await is('everything is taken out there, and Enter is pressed here: nobody is asked', '\n', 'd', 'd\n', '');
  await is('a new note on two devices, an item begun here and one written there: the one begun goes under it', '- [ ] Buy milk\n- [ ] ', '\u0000', '- [ ] ', '- [ ] Buy milk');
  await is('a new note, and somebody else has made one of that name: it is asked', null, '\u0000', '# Idea\n\nmine', '# Idea\n\ntheirs', true);
  await is('Enter alone, while somebody else put in an empty line elsewhere: the line one is on stays', 'x\n\na\nb\n\n', 'a\nb\n', 'a\nb\n\n', 'x\n\na\nb\n');
  await is('an empty line that was only taken out is not taken for one that GitHub has taken out too', 'a\nb\nc\nAgent\n', 'a\n\nb\nc\n', 'a\nb\nc\n', 'a\n\nb\nc\nAgent\n');
  await is('all that stands here is on GitHub, below a line of somebody else’s: there is nothing left to save', 'a\nAgent\nmine\n', 'a\n', 'a\nmine\n', 'a\nAgent\nmine\n');
  await is('one version begins with the other, and both go on from that: the longer one has everything', 'a\nBuy milk and bread\n', 'a\nBuy milk', 'a\nBuy milk', 'a\nBuy milk and bread\n');
  await is('the same, if what stands here is the longer one', 'a\nBuy milk and bread', 'a\n', 'a\nBuy milk and bread', 'a\nBuy milk');
  await is('it was never sent: that their line begins the same way is chance, and mine goes under it', 'a\nBuy milk and bread\nBuy', 'a\n', 'a\nBuy', 'a\nBuy milk and bread\n');
  await is('a line just begun with Enter: it goes under theirs', 'a\n- [ ] Buy milk\n- [ ] ', 'a', 'a\n- [ ] ', 'a\n- [ ] Buy milk');
  await is('the same with a heading', 'a\n## Notes\n## ', 'a', 'a\n## ', 'a\n## Notes');
  await is('the same with a number', 'a\n2. Buy milk\n2. ', 'a', 'a\n2. ', 'a\n2. Buy milk');
  await is('Enter alone: the empty line goes under theirs', 'a\nBuy milk\n', 'a', 'a\n', 'a\nBuy milk');
  await is('Enter alone, where they put an empty line and more under it: theirs, to the letter', 'a\n\nBuy milk', 'a', 'a\n', 'a\n\nBuy milk');
  await is('they have only begun a line: mine does not go into it', 'a\n- [ ] \n- [ ] Call Ana', 'a', 'a\n- [ ] Call Ana', 'a\n- [ ] ');
  await is('a line with words that both sides had, written on in on both, and theirs begins with mine: it is asked, and not there twice', null, 'a\nBuy', 'a\nBuy milk', 'a\nBuy milk and bread');
  await is('the same, and they went on below it: theirs has everything', 'a\nBuy milk\nbread', 'a\nBuy', 'a\nBuy milk', 'a\nBuy milk\nbread');
  await is('the same, and mine is the longer one', 'a\nBuy milk and bread', 'a\nBuy', 'a\nBuy milk and bread', 'a\nBuy milk');
  await is('but in an item without a word that both sides had, it is chance: mine goes under theirs', 'a\n- [ ] Buy milk\n- [ ] B', 'a\n- [ ] ', 'a\n- [ ] B', 'a\n- [ ] Buy milk');
  await is('but a line that both sides had already is written on in', 'a\n- [ ] Call Ana', 'a\n- [ ] ', 'a\n- [ ] Call Ana', 'a\n- [ ] ');
  await is('mine is a whole line of theirs: nothing is there twice', 'a\nBuy milk\nPay rent', 'a', 'a\nBuy milk', 'a\nBuy milk\nPay rent');
  await is('a line without words, begun where they added one, and a change elsewhere: nobody is asked', 'A\nb\n- [ ] Buy milk\n- [ ] ', 'a\nb', 'a\nb\n- [ ] ', 'A\nb\n- [ ] Buy milk');
  await is('the same the other way round', 'A\nb\n- [ ] \n- [ ] Call Ana', 'a\nb', 'a\nb\n- [ ] Call Ana', 'A\nb\n- [ ] ');
  await is('the same in an empty line that was there', 'A\nBuy milk\n- [ ] \nz', 'a\n\nz', 'a\n- [ ] \nz', 'A\nBuy milk\nz');
  await is('but two lines with words in the same place are asked about', null, 'a\nb', 'a\nb\nCall Ana', 'A\nb\nBuy milk');
  await is('and so is a line that they emptied while it was written on in here', null, 'a\nBuy milk\nz', 'a\nBuy milk and bread\nz', 'a\n\nz');
  await is('but not if that is because something was taken out', null, 'a\nb\nc\n', 'a\nb\nc, too\nd\n', 'a\n');
  await is('the same in a quotation', 'a\n> - [ ] Buy milk\n> - [ ] ', 'a', 'a\n> - [ ] ', 'a\n> - [ ] Buy milk');
  await is('a new note with nothing but its heading, and somebody else has made one of that name: theirs, to the letter', '# Idea\n\ntheirs', '\u0000', '# Idea\n\n', '# Idea\n\ntheirs');
  await is('two lines put together into one here, and a line added between them there: it is asked', null, 'a\nb\nc\nd', 'a\nbc\nd', 'a\nb\n\nc\nd');
  await is('half a word is not the beginning of another one', 'a\nBuy milk\nB', 'a\n', 'a\nB', 'a\nBuy milk\n');
  await is('a line taken out here, and changed there: it is asked', null, 'a\n- [ ] Call Ana\nb\n', 'a\nb\n', 'a\n- [x] Call Ana\nb\n');
  await is('taken out on both: only what is new there comes in', 'a\nb\nc\n', 'a\nb\n', 'a\nb\n', 'a\nb\nc\n');
  await is('the same, and a line that both have added', null, 'a\n- [ ] Call Ana\nb\n', 'a\nb\nc\n', 'a\n- [x] Call Ana\nb\nc\n');
  await is('taken out on both, and put back here (Undo): it stays', 'a\n- [ ] Call Ana\nb\nc\n', 'a\nb\n', 'a\n- [ ] Call Ana\nb\n', 'a\nb\nc\n');
  await is('an empty line on both: what was written in it here goes under their line', 'a\nBuy milk\nCall Ana', 'a\n', 'a\nCall Ana', 'a\nBuy milk\n');
  await is('a line replaced here by one that they have added as well: the old one does not come back', 'a\nCall Sam', 'a\nBuy milk', 'a\nCall Sam', 'a\nBuy milk\nCall Sam');
  await is('a tick and a box with words, and somebody else has begun a box too: the tick stays', '- [x] Water\n- [ ] Read\n- [ ] \n- [ ] Call Ana', '- [ ] Water\n- [ ] Read', '- [x] Water\n- [ ] Read\n- [ ] Call Ana', '- [ ] Water\n- [ ] Read\n- [ ] ');
  await is('a line taken out on both sides is gone', 'a\nb\nc\n', 'a\n- [ ] Call Ana\nb\n', 'a\nb\n', 'a\nb\nc\n');
  for (const begun of [true, false]) { const where = begun ? 'the day begun on two devices' : 'a note', DAY = '# D\n\n- [ ] Water\n- [ ] Read', BOTH = DAY.replaceAll('[ ]', '[x]');
    await is(`${where}: the same tasks ticked on both, and a line added there: each task once`, BOTH + '\n- [ ] Pay rent', DAY, BOTH, BOTH + '\n- [ ] Pay rent', begun);
    await is(`${where}: and a line added here`, BOTH + '\n- [ ] Pay rent', DAY, BOTH + '\n- [ ] Pay rent', BOTH, begun);
    await is(`${where}: one ticked on both, the other one there, the same line added on both`, BOTH + '\nCall Ana', DAY, BOTH.replace('[x] Read', '[ ] Read') + '\nCall Ana', BOTH + '\nCall Ana', begun);
    await is(`${where}: a task ticked on both, and the next one taken out here and ticked there: ${begun ? 'it stays, as it is there' : 'it is asked'}`, begun ? BOTH : null, DAY, '# D\n\n- [x] Water', BOTH, begun); }
  await is('the day begun on two devices: the same tasks ticked on both, and a line added on both: each task once', '# D\n\n- [x] Water\n- [x] Read\n- [ ] Pay rent\n- [ ] Call Ana', '# D\n\n- [ ] Water\n- [ ] Read', '# D\n\n- [x] Water\n- [x] Read\n- [ ] Call Ana', '# D\n\n- [x] Water\n- [x] Read\n- [ ] Pay rent', true);
  await is('the same, and one more line above them here: it stays above', '# D\n\n- [ ] Call Ana\n- [x] Water\n- [ ] Pay rent\n- [ ] Read', '# D\n\n- [ ] Water', '# D\n\n- [ ] Call Ana\n- [x] Water\n- [ ] Read', '# D\n\n- [x] Water\n- [ ] Pay rent', true);
  await is('the day begun on two devices: what stands under a line is not taken from it, though the other side has the same', '# D\n- [ ] Bread\n  - organic\n- [ ] Milk\n  - organic', '# D', '# D\n- [ ] Milk\n  - organic', '# D\n- [ ] Bread\n  - organic', true);
  await is('ticked on both, a line added there: ticked once', '- [x] Water\n- [ ] Pay rent', '- [x] Water', '- [x] Water', '- [x] Water\n- [ ] Pay rent', true);
  await is('the same, and the tick taken back here', '- [ ] Water\n- [ ] Pay rent', '- [x] Water', '- [ ] Water', '- [x] Water\n- [ ] Pay rent');
  await is('the same, and the task taken out here', 'a\n- [ ] Pay rent', 'a\n- [x] Water', 'a', 'a\n- [x] Water\n- [ ] Pay rent', true);
  await is('ticked here, a line added there: the tick stays', 'a\n- [x] Water\n- [ ] Pay rent', 'a\n- [ ] Water', 'a\n- [x] Water', 'a\n- [ ] Water\n- [ ] Pay rent');
  for (const mark of ['+', '1.', '2)']) await is(`a task that begins with ${mark} on both, ticked there since: it is there once`, `a\n${mark} [x] Buy milk\nCall Ana`, `a\n${mark} [ ] Buy milk`, `a\n${mark} [ ] Buy milk\nCall Ana`, `a\n${mark} [x] Buy milk`, true);
  await is('ticked and an empty line taken out on both, and that task written on here: it is there once', '# D\n- [x] Water the plants\n- [ ] Pay rent', '# D\n- [x] Water', '# D\n- [x] Water the plants', '# D\n- [x] Water\n- [ ] Pay rent', true);
  const long = who => Array.from({ length: 2100 }, (_, i) => who + i).join('\n'), pasted = await way(long('b'), long('c'), long('b')); t.check('a long text pasted over another one, and nothing new there: no conflict with oneself', pasted === long('c'), String(pasted).length);
  await is('an empty paragraph on both, and what was written there since', 'a\n\nIn between.\n\nb', 'a\n\n\n\nb', 'a\n\nIn between.\n\nb', 'a\n\n\n\nb');
  await is('an empty line taken out on both, and what was written there since', 'a\nAnd b', 'a\nb', 'a\nAnd b', 'a\nb');
  const heard = await p.evaluate(() => { for (let i = 0; i < 26; i++) unanswered({}, 'x.md', i ? 'two' : 'one'); const same = unheard['x.md'].join(); for (let i = 0; i < 30; i++) unanswered({}, 'x.md', 'try ' + i); const many = unheard['x.md']; delete unheard['x.md']; return [same === [markOf('one'), markOf('two')].join(), many.length, many.at(-1) === markOf('try 29')]; });
  t.check('the same text sent again and again is one text, and only the last twenty are remembered', J(heard) === J([true, 20, true]), J(heard));
  await is('a line that stands there already, written a second time here: it is kept', 'bread\nmilk\nmilk\n', 'milk\n', 'milk\nmilk\n', 'bread\nmilk\n');
  // Ticked on both, and one side has taken out the empty line behind it, or the end of the last line: nothing is cut off, and two lines stay two (N682).
  for (const begun of [false, true]) { const day = begun ? ' (a day begun on two devices)' : '', A = '# J\n\n- [ ] Ana\n', B = '# J\n\n- [x] Ana', C = B + '\n\nShe was out';
    await is('ticked on both, no end of line there, and a line written here: it is whole' + day, C, A, C, B, begun);
    await is('the same the other way round' + day, C, A, B, C, begun);
    await is('ticked on both, no end of line there, and a line written right under it here: nobody is asked' + day, B + '\nShe was out', A, B + '\nShe was out', B, begun);
    await is('ticked on both, the empty line under it taken out there, and a task written below that here: they are two tasks' + day, B + '\n\n- [ ] Milk\n- [ ] Rent\n', A + '\n- [ ] Rent\n', B + '\n\n- [ ] Milk\n- [ ] Rent\n', B + '\n- [ ] Rent\n', begun); }
  // Both have added the same line, and what is around it has changed on both sides: whose it is cannot be told. Then it is asked, rather than put there twice (random session 1155, N676).
  await is('the same line added on both, the one above it taken out there, and one more written under it here: it is asked, and nothing is there twice', null, '- [ ] Buy milk\n', '- [ ] Buy milk\n- [ ] Call Ana\n- [ ] Pay rent\n', '- [ ] Call Ana\n');
  await is('the same the other way round', null, '- [ ] Buy milk\n', '- [ ] Call Ana\n', '- [ ] Buy milk\n- [ ] Call Ana\n- [ ] Pay rent\n');
  // A task that comes back: whoever ticks it writes the next one beside it, with the same words. Ticked on both sides, that tick is common ground, and the next one stays to be done (N672).
  const W = '- [ ] Water\n', X = '- [x] Water\n', L = '- [ ] Call Ana\n';
  for (const begun of [false, true]) { const day = begun ? ' (a day begun on two devices)' : '';
    await is('ticked on both, and the next one written below it there' + day, X + W + L, W + L, X + L, X + W + L, begun);
    await is('and above it' + day, W + X + L, W + L, X + L, W + X + L, begun);
    await is('the next one written below it here' + day, X + W + L, W + L, X + W + L, X + L, begun);
    await is('and above it here' + day, W + X + L, W + L, W + X + L, X + L, begun);
    await is('yesterday’s stands there ticked, today’s is ticked on both, and tomorrow’s written there' + day, X + X + W, X + W, X + X, X + X + W, begun);
    await is('yesterday’s cleared away here, today’s ticked and tomorrow’s written there' + day, X + W, X + W, W, X + X + W, begun);
    await is('ticked here, and one with the same words, ticked, added there far below' + day, X + 'a\nb\n' + X, W + 'a\nb\n', X + 'a\nb\n', W + 'a\nb\n' + X, begun);
    await is('unticked on both, and a ticked one added there' + day, W + X, X, W, W + X, begun); }
  await c.close();
});

await H.stop(); t.finish();
