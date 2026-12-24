/* Putting two versions of a note together (merge3, N175): what both sides wrote is there, once and in order, or it is refused
   and the person is asked. First by example, then on random texts, each judged by what each side did to every line. */
import * as H from './harness.mjs';
const t = H.suite('merge'); await H.start();
const c = await H.context(), p = await H.page(c);
const merge = (...x) => p.evaluate(x => merge3(...x), x), L = (...x) => x.join('\n');
const BASE = L('# Jobs', '', '- [ ] milk', '- [ ] bread', '- [ ] eggs', '', 'last');
const cases = [
  ['nothing changed', BASE, BASE, BASE, BASE],
  ['only one side changed', BASE, BASE.replace('milk', 'oat milk'), BASE, BASE.replace('milk', 'oat milk')],
  ['lines far apart', BASE, BASE.replace('# Jobs', '# Shop'), BASE.replace('last', 'the end'), BASE.replace('# Jobs', '# Shop').replace('last', 'the end')],
  ['lines next to each other', BASE, BASE.replace('[ ] milk', '[x] milk'), BASE.replace('[ ] bread', '[x] bread'), BASE.replace('[ ] milk', '[x] milk').replace('[ ] bread', '[x] bread')],
  ['the same line, the same way', BASE, BASE.replace('[ ] milk', '[x] milk'), BASE.replace('[ ] milk', '[x] milk'), BASE.replace('[ ] milk', '[x] milk')],
  ['the same line in two ways', BASE, BASE.replace('milk', 'oat milk'), BASE.replace('milk', 'soya milk'), null],
  ['one removes a line, the other changes the next', BASE, BASE.replace('- [ ] milk\n', ''), BASE.replace('[ ] bread', '[x] bread'), BASE.replace('- [ ] milk\n', '').replace('[ ] bread', '[x] bread')],
  ['one removes the line the other changed', BASE, BASE.replace('- [ ] milk\n', ''), BASE.replace('[ ] milk', '[x] milk'), null],
  ['a line added under one the other changed', BASE, BASE.replace('- [ ] milk', '- [ ] milk\n- [ ] rice'), BASE.replace('[ ] milk', '[x] milk'), BASE.replace('- [ ] milk', '- [x] milk\n- [ ] rice')],
  ['both add in the same place', BASE, BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread'), BASE.replace('- [ ] bread', '- [ ] peas\n- [ ] bread'), null],
  ['both add the same line there: once', BASE, BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread'), BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread'), BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread')],
  ['both add in different places', BASE, BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread'), BASE.replace('- [ ] eggs', '- [ ] peas\n- [ ] eggs'), BASE.replace('- [ ] bread', '- [ ] rice\n- [ ] bread').replace('- [ ] eggs', '- [ ] peas\n- [ ] eggs')],
  ['one line made into two, the next one changed', BASE, BASE.replace('- [ ] milk', '- [ ] oat milk\n- [ ] rice'), BASE.replace('[ ] bread', '[x] bread'), BASE.replace('- [ ] milk', '- [ ] oat milk\n- [ ] rice').replace('[ ] bread', '[x] bread')],
  ['two lines made into three, one of them changed there', BASE, BASE.replace('- [ ] milk\n- [ ] bread', 'one\ntwo\nthree'), BASE.replace('[ ] bread', '[x] bread'), null],
  ['two lines made into three, a line added between them', BASE, BASE.replace('- [ ] milk\n- [ ] bread', 'one\ntwo\nthree'), BASE.replace('- [ ] bread', '- [ ] peas\n- [ ] bread'), null],
  ['both write on at the end', BASE, BASE + '\nmine', BASE + '\ntheirs', null],
  ['one writes on at the end, the other at the start', BASE, BASE + '\nmine', 'theirs\n' + BASE, 'theirs\n' + BASE + '\nmine'],
  ['a note emptied there, changed here', BASE, BASE.replace('milk', 'oat milk'), '', null],
  ['a note emptied there, untouched here', BASE, BASE, '', ''],
  ['written into an empty note', '', 'mine', '', 'mine'],
  ['both take one of several equal lines away: which one, nobody knows', L('a', 'x', 'x', 'x', 'b'), L('a', 'x', 'x', 'B'), L('a', 'x', 'x', 'b'), null],
  ['both end up with the very same words', L('a', 'x', 'x', 'x', 'b'), L('a', 'x', 'x', 'b'), L('a', 'x', 'x', 'b'), L('a', 'x', 'x', 'b')],
  ['more lines than were taken out, and one added right after them', L('a', 'b', 'c', 'd'), L('a', 'x', 'y', 'z', 'd'), L('a', 'b', 'c', 'n', 'd'), null],
  ['the same words twice, a change to one of them', L('- a', '- a', 'end'), L('- a', '- b', 'end'), L('- a', '- a', 'END'), L('- a', '- b', 'END')],
  ['blank lines between', L('a', '', 'b', '', 'c'), L('a', '', 'B', '', 'c'), L('a', '', 'b', '', 'C'), L('a', '', 'B', '', 'C')],
];
for (const [name, base, mine, theirs, want] of cases) {
  const got = await merge(base, mine, theirs), back = await merge(base, theirs, mine);
  t.check(name + (want === null ? ': asked' : ''), got === want, JSON.stringify(got)); if (back !== want) t.check(name + ', the other way round', false, JSON.stringify(back));
}
{ // Far too much changed on both sides to compare every line with every other: asked, and quickly.
  const lines = w => Array.from({ length: 6000 }, (_, i) => w + i).join('\n'), began = Date.now(), got = await merge(lines('a'), lines('b'), lines('c'));
  t.check('two texts with nothing in common: asked at once', got === null && Date.now() - began < 3000, `${Date.now() - began} ms`);
}
const { bad, together } = await p.evaluate(() => {
  let s = 20261224, together = 0; const bad = [], rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; }, say = (why, x) => { if (bad.length < 5) bad.push([why, x]); };
  for (let k = 0; k < 40000; k++) {
    let id = 0; const blank = rnd(3) ? 6 : 2, base = Array.from({ length: 1 + rnd(8) }, (_, i) => rnd(blank) ? 'line ' + i : ''), change = who => { // lines changed, taken out, put in, made into two
      const at = base.map(x => [x]), pre = [...base, 0].map(() => []);
      for (let n = 1 + rnd(3); n--;) { const i = rnd(base.length), what = rnd(5); if (what < 2) at[i] = [who + ++id]; else if (what === 2) at[i] = []; else if (what === 3) pre[rnd(base.length + 1)].push(who + ++id); else at[i] = [who + ++id, who + ++id]; }
      return base.flatMap((_, i) => [...pre[i], ...at[i]]).concat(pre[base.length]);
    };
    const a = change('mine '); let b = change('theirs '); if (!rnd(12)) b = [...a]; if (!a.length || !b.length) continue;
    const x = [base, a, b].map(l => l.join('\n')), now = merge3(...x), all = { base, a, b, now }; if (now !== merge3(x[0], x[2], x[1])) say('not the same the other way round', all); if (now === null) continue;
    together++; const got = now.split('\n'), count = (l, y) => l.filter(z => z === y).length;
    for (const y of new Set([...a, ...b, ...base])) { if (y === '') continue; const o = count(base, y), m = count(a, y); if (count(got, y) !== (m !== o ? m : count(b, y))) say('lost or doubled: ' + y, all); }
    for (const y of got) if (y !== '' && !a.includes(y) && !b.includes(y)) say('made up: ' + y, all);
    for (const side of [a, b]) { const own = side.filter(y => y !== '' && got.includes(y)); let n = 0; for (const y of got) if (y === own[n]) n++; if (n !== own.length) say('out of order', all); }
  }
  return { bad, together };
});
t.check('40,000 random pairs: nothing lost, doubled, made up or out of order', bad.length === 0, JSON.stringify(bad[0] || together)); t.check('and many of them go together', together > 15000, String(together));
await c.close(); await H.stop(); t.finish();
