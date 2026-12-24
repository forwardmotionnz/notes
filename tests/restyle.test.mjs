// Safari's engine works out again only the styles that it thinks a change can have touched, and with some rules it is wrong: with a container query
// on the page, half of the header kept a phone's look after the phone was turned (found with WebKit 26.0, 2026-12-24). So: go through the app, and
// after every step compare what each element on the screen looks like with what it looks like once all styles have been worked out afresh.
import * as H from './harness.mjs';

const t = H.suite('restyle'); await H.start();
const NOTE = '# Jobs\n\n- [ ] Water the beans\n- [x] Sow peas\n  - [ ] and label them\n- plain\n\n==marked== and [a link](Plan.md), #garden\n\n> [!tip] Tip\n> words\n';
const files = { 'Jobs.md': NOTE, 'Plan.md': '---\npinned: true\n---\n# Plan\n', 'Garden/Beds.md': '# Beds\n' };
const LOOKS = ['display', 'visibility', 'position', 'color', 'backgroundColor', 'fontSize', 'paddingTop', 'paddingLeft', 'marginTop', 'marginLeft', 'minWidth', 'minHeight', 'transform', 'opacity', 'flexWrap', 'flexGrow', 'order', 'borderTopWidth', 'listStyleType', 'overflowY'];
const looks = p => p.evaluate(LOOKS => [...document.querySelectorAll('body, body *')].map(el => { const s = getComputedStyle(el); return el.checkVisibility() && !el.closest('#status, .CodeMirror-cursors') ? [el.tagName.toLowerCase() + (el.id && '#' + el.id) + (typeof el.className === 'string' && el.className ? '.' + el.className : ''), ...LOOKS.map(k => s[k])] : null; }), LOOKS);
const still = p => p.waitForFunction(() => document.getAnimations().every(a => a.playState === 'finished' || a.effect.getTiming().iterations === Infinity));
// Every rule of the page's own styles goes and comes back.
const afresh = p => p.evaluate(() => { const own = document.querySelector('style'); own.media = 'print'; void document.body.offsetTop; own.media = ''; void document.body.offsetTop; });
// (The pointer is kept off everything that lights up under it; messages come and go by themselves, and the cursor blinks.)
async function same(p, what) {
  await p.mouse.move(0, 0); await H.settle(p, 60); await still(p); const was = await looks(p); await afresh(p); await still(p); const is = await looks(p), off = [];
  for (let i = 0; i < Math.max(was.length, is.length); i++) if (JSON.stringify(was[i]) !== JSON.stringify(is[i])) off.push(`${(was[i] || is[i])[0]}: ${LOOKS.filter((k, n) => (was[i] || [])[n + 1] !== (is[i] || [])[n + 1]).map(k => `${k} ${(was[i] || [])[LOOKS.indexOf(k) + 1]} for ${(is[i] || [])[LOOKS.indexOf(k) + 1]}`).join(', ')}`);
  t.check(what, was.length > 50 && !off.length, `${off.length} of ${was.length}: ${off.slice(0, 3).join(' | ').slice(0, 500)}`);
}
const size = async (p, width, height) => { await p.setViewportSize({ width, height }); await p.waitForFunction(w => innerWidth === w, width); };
async function turns(p, where) { for (const [w, h, how] of [[844, 390, 'on its side'], [390, 844, 'back'], [1200, 800, 'as wide as a computer'], [390, 844, 'narrow again']]) { await size(p, w, h); await same(p, `${where}: ${how}`); } }

for (const phone of [true, false]) {
  const who = phone ? 'phone' : 'computer', gh = H.fakeGitHub({ files: { ...files } }), c = await H.context(gh, phone ? { viewport: { width: 390, height: 844 }, touch: true } : { viewport: { width: 1200, height: 800 } }), modes = await H.realEditor(c), p = await H.page(c);
  p.setDefaultTimeout(8000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.settle(p, 200);
  const press = at => p.click(at); // with the mouse: a tap leaves the button lit for a while
  await same(p, `${who}: home`); if (phone) await turns(p, 'home');
  // The pinned notes go, and their heading with them.
  await p.evaluate(() => { cfg.pins = []; renderPinTabs(); }); await same(p, `${who}: home, nothing pinned`); await p.evaluate(() => { renderPins(); });
  await H.preview(p, 'Jobs.md'); await same(p, `${who}: a note in Preview`); if (phone) await turns(p, 'Preview');
  await H.tick(p, 'Water the beans'); await same(p, `${who}: a tick`); await p.evaluate(() => { document.querySelector('#pin-list .task-more').click(); }); await same(p, `${who}: a task's menu`); await p.keyboard.press('Escape'); await same(p, `${who}: and closed`);
  await H.taskAction(p, 'Edit task: Water the beans'); await same(p, `${who}: a task's words being changed`); await p.keyboard.press('Escape'); await same(p, `${who}: and left as they were`);
  await press('#btn-preview'); await p.waitForFunction(() => !inPreview()); await same(p, `${who}: Edit`); await p.evaluate(() => { AUTOSAVE_MS = 60000; }); await p.keyboard.type('more '); await same(p, `${who}: words not saved yet`); if (phone) await turns(p, 'Edit, not saved');
  await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty()); await H.settle(p, 200); await same(p, `${who}: saved`);
  await p.evaluate(() => { current.conflict = true; setCrumb(current.path, '(conflict, not saved)'); showDiscard(true, true); }); await same(p, `${who}: a conflict`); await p.evaluate(() => { current.conflict = false; setCrumb(current.path); showDiscard(false); }); await same(p, `${who}: and settled`);
  await p.click('#btn-more'); await same(p, `${who}: the note's menu`); await p.keyboard.press('Escape'); await same(p, `${who}: and closed`);
  if (phone) await press('#btn-tree'); await same(p, `${who}: Files`); await p.fill('#filter', 'beds'); await same(p, `${who}: words in the find box`); if (phone) await turns(p, 'a search'); await p.fill('#filter', ''); await same(p, `${who}: and none`);
  await press('#side-tabs button'); await same(p, `${who}: a list above Files`);
  if (!phone) { // Its edge dragged: room for the words of New note, and no longer.
    const at = await p.locator('#sidebar-resize').boundingBox(), drag = async (from, to) => { await p.mouse.move(from + 2, 400); await p.mouse.down(); await p.mouse.move(to, 400, { steps: 4 }); await p.mouse.up(); }, words = () => p.locator('#btn-new span').isVisible();
    await drag(at.x, 420); await same(p, `${who}: a wide sidebar`); const wide = await words(); await drag((await p.locator('#sidebar-resize').boundingBox()).x, 250); await same(p, `${who}: a narrow one`); t.check('New note has its words while there is room for them', wide && !await words());
    await size(p, 700, 800); await same(p, `${who}: a narrow window`); await size(p, 1200, 800); await same(p, `${who}: and a wide one`); await size(p, 820, 800); await same(p, `${who}: 820`); await size(p, 821, 800); await same(p, `${who}: 821`); await size(p, 1200, 800);
  }
  await p.evaluate(() => { shutFiles(); openSettings(); }); await p.waitForFunction(() => document.getElementById('settings').open); await same(p, `${who}: Settings`); await p.evaluate(() => { document.getElementById('settings').close(); }); await same(p, `${who}: and closed`);
  for (const colorScheme of ['dark', 'light']) { await p.emulateMedia({ colorScheme }); await same(p, `${who}: ${colorScheme}`); }
  t.check(`${who}: no page errors`, !p.errors.length, p.errors.join(' | ')); await c.close();
}
await H.stop(); t.finish();
