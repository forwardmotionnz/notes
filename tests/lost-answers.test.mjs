/* What becomes of words and ticks whose save got no answer (the last fresh review of saving, 2026-12-24): nothing old is written over
   what is newer, nothing is written twice, and nobody is told of a conflict with their own words. */
import * as H from './harness.mjs';
import { tab, device, hold, gates, noSignal, API, PHONE, CORS, said, text, path, footer, until, at, go, drafts, tabs, none, type, saved, forget, agent, moves, reading, putting, fails, lose, edits } from './saving.mjs';
const t = H.suite('lost-answers'); await H.start();
const J = JSON.stringify, signal = p => p.evaluate(() => { dispatchEvent(new Event('online')); }), commits = gh => gh.commits.map(c => c.message);
// Each scene on its own: one that comes to a halt is a failure by its name, and the next ones run.
const scene = async (name, f) => { try { await f(); } catch (e) { t.check(name + ': runs to its end', false, String(e.message).split('\n')[0] + ' ' + (/lost-answers\S*:\d+:\d+/.exec(e.stack) || '')); } };

/* ===== a tick that fails, in a note that was written in before ===== */
const LIST = '# Shopping\n\n- [ ] Milk\n- [ ] Bread\n- [ ] Tea\n';
for (const [how, leave] of [['no signal', 'another note'], ['no signal', 'the cross of its tab'], ['GitHub in trouble', 'another note'], ['the answer lost', 'another note']]) await scene(`A tick that fails (${how}), and the note left by ${leave}`, async () => {
  const { gh, c, p } = await device({ 'B.md': '# B\n', 'Shopping.md': LIST }), bad = await fails(c, putting), lost = await lose(c, putting), cut = await noSignal(c); cut.back(); await go(p, 'B.md'); await go(p, 'Shopping.md'); await H.settle(p, 200);
  await type(p, 'for two'); await saved(p); await p.evaluate(() => previewView(true)); await H.tick(p, 'Milk'); await saved(p); edits(gh, 'Shopping.md', x => x + '\nA line of the agent\n'); await p.evaluate(() => refreshTree(true)); await until(p, async () => /agent/.test(await text(p))); await H.tick(p, 'Bread'); await saved(p); const was = gh.files['Shopping.md'];
  if (how === 'no signal') cut.lost(); else (how === 'the answer lost' ? lost : bad).next(1); await H.tick(p, 'Tea'); await until(p, async () => /Could not reach|temporarily/.test(await said(p))); await p.waitForTimeout(300); const foot = await footer(p);
  if (leave === 'another note') await go(p, 'B.md'); else { await p.click('#note-tabs [aria-label="Close Shopping.md"]'); await until(p, async () => await path(p) !== 'Shopping.md'); } await p.waitForTimeout(300); const kept = await drafts(p); cut.back(); await signal(p); await p.waitForTimeout(1500); await saved(p);
  const want = how === 'the answer lost' ? was.replace('[ ] Tea', '[x] Tea') : was;
  t.check(`a tick failed (${how}), and the note was left by ${leave}: no older text is written over the ticks and words that are on GitHub`, /\[x\] Milk\n- \[x\] Bread/.test(was) && gh.files['Shopping.md'] === want, J([was, gh.files['Shopping.md'], commits(gh)])); t.check('and nothing was said to be waiting: the tick was taken back', foot === 'Saved', foot); t.check('and nothing is kept as if it were unsaved', none(kept) && none(await drafts(p)), J([kept, await drafts(p)])); await c.close();
});
await scene('Ctrl+S after a tick that failed', async () => {
  const { gh, c, p } = await device({ 'B.md': '# B\n', 'Shopping.md': LIST }), cut = await noSignal(c); cut.back(); await go(p, 'Shopping.md'); await H.settle(p, 200); cut.lost(); await H.tick(p, 'Tea'); await until(p, async () => /Could not reach/.test(await said(p))); await p.waitForTimeout(300); await p.keyboard.press('Control+s'); await p.waitForTimeout(300); await go(p, 'B.md');
  t.check('Save pressed after a tick that failed: no draft without words is left behind', none(await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => [k, localStorage[k]])))), J(await p.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('notes.draft')).map(k => localStorage[k])))); await c.close();
});
await scene('Words that could not be saved, taken out again', async () => {
  const { gh, c, p } = await device({ 'A.md': '# A\n\n', 'B.md': '# B\n' }), bad = await fails(c, putting), cut = await noSignal(c); cut.back(); await go(p, 'A.md'); await H.settle(p, 200); bad.next(1); await type(p, 'a secret'); await until(p, () => bad.n > 0); await p.waitForFunction(() => !saving); cut.lost(); const typed = await drafts(p); await H.setEditor(p, '# A\n\n'); await go(p, 'B.md'); await p.waitForTimeout(300); const kept = await drafts(p);
  cut.back(); await signal(p); await p.waitForTimeout(1500); await saved(p); t.check('words that could not be saved are taken out again, and the note is left without a signal: they do not come back', /secret/.test(typed['A.md']) && none(kept) && gh.files['A.md'] === '# A\n\n' && !commits(gh).length, J([typed, kept, gh.files['A.md'], commits(gh)])); await c.close();
});
await H.stop(); t.finish();
