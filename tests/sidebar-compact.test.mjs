/* N57: the sidebar above Files takes less room (the owner's screenshot: about half
   of a laptop's sidebar went on controls before the first file). New note and Today
   sit beside the find box, Refresh in the Files heading, and Recent, Tags and
   Recently deleted are one row of tabs, one list open at a time. */
import * as H from './harness.mjs';
const t = H.suite('sidebar-compact');
await H.start();

const FILES = { 'Plans.md': '---\npinned: true\n---\n# Plans\n\n#travel\n' };
for (let i = 0; i < 20; i++) FILES['n' + String(i).padStart(2, '0') + '.md'] = '# n\n';
// Measured on main before N57, from the top of the find box to the first file row.
const BEFORE = { 1280: 359, 390: 379 };

async function setup(w, h, touch) {
  const gh = H.fakeGitHub({ files: { ...FILES } });
  const ctx = await H.context(gh, { noCdn: true, viewport: { width: w, height: h }, ...(touch ? { touch } : {}) });
  const p = await H.page(ctx); await H.signIn(p); p.setDefaultTimeout(5000);
  await p.waitForFunction(() => !accessPending && treeState === 'ok');
  if (w <= 820) { await p.click('#btn-tree'); await H.still(p); }
  return { ctx, p };
}
const box = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height, mid: r.top + r.height / 2, shown: r.width > 0 && r.height > 0 }; }, sel);
const tab = name => `#side-tabs button[aria-controls="${name}"]`;
const state = p => p.evaluate(() => ({ recent: document.getElementById('recent-notes').open, tags: document.getElementById('tags-panel').open, deleted: document.getElementById('deleted-notes').open,
  expanded: [...document.querySelectorAll('#side-tabs button')].map(b => b.getAttribute('aria-controls') + '=' + b.getAttribute('aria-expanded')).join(' ') }));

for (const [w, h, touch] of [[1280, 800, false], [390, 844, true]]) {
  const where = w <= 820 ? `${w} (phone drawer)` : `${w} (computer)`;
  const { ctx, p } = await setup(w, h, touch);

  // 1. One row for the find box, New note and Today; Refresh in the Files heading.
  const find = await box(p, '#filter'), add = await box(p, '#btn-new'), today = await box(p, '#btn-today'), refresh = await box(p, '#btn-refresh');
  t.check(`${where}: New note and Today are on the find box's row`, add?.shown && today?.shown && Math.abs(add.mid - find.mid) <= 3 && Math.abs(today.mid - find.mid) <= 3, JSON.stringify({ find, add, today }));
  t.check(`${where}: the find box keeps room for its placeholder`, find.w >= 150 && await p.evaluate(() => { const f = document.getElementById('filter'), c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(f); c.font = s.fontSize + ' ' + s.fontFamily; return c.measureText(f.placeholder).width <= f.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth) + 1; }), JSON.stringify(find));
  t.check(`${where}: Refresh is in the Files heading`, refresh?.shown && await p.evaluate(() => !!document.getElementById('btn-refresh').closest('#files-row')));
  t.check(`${where}: New note, Today and Refresh keep their names`, await p.evaluate(() => ['btn-new', 'btn-today', 'btn-refresh'].map(id => document.getElementById(id)).every(b => (b.getAttribute('aria-label') || b.textContent).trim() && b.title)));
  if (touch) t.check(`${where}: they are big enough to tap`, [add, today, refresh].every(b => b.h >= 36 && b.w >= 36), JSON.stringify([add, today, refresh]));

  // 2. Recent, Tags and Recently deleted: one row of tabs.
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#side-tabs button')].map(b => { const r = b.getBoundingClientRect(); return { c: b.getAttribute('aria-controls'), text: b.textContent.trim(), mid: r.top + r.height / 2, h: r.height, shown: r.width > 0 }; }));
  t.check(`${where}: Recent, Tags and Deleted are one row of tabs`, tabs.length === 3 && tabs.map(x => x.c).join() === 'recent-notes,tags-panel,deleted-notes' && tabs.every(x => x.shown && Math.abs(x.mid - tabs[0].mid) <= 2), JSON.stringify(tabs));
  if (touch) t.check(`${where}: the tabs are big enough to tap`, tabs.every(x => x.h >= 36), JSON.stringify(tabs));
  t.check(`${where}: all closed at first`, JSON.stringify(await state(p)) === JSON.stringify({ recent: false, tags: false, deleted: false, expanded: 'recent-notes=false tags-panel=false deleted-notes=false' }), JSON.stringify(await state(p)));
  await p.click(tab('recent-notes')); await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="recent-notes"]').getAttribute('aria-expanded') === 'true');
  let s = await state(p);
  t.check(`${where}: Recent opens its list`, s.recent && !s.tags && !s.deleted && await p.evaluate(() => document.getElementById('recent-list').getBoundingClientRect().height > 0 || document.getElementById('recent-status').textContent !== ''), JSON.stringify(s));
  await p.click(tab('tags-panel')); await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="tags-panel"]').getAttribute('aria-expanded') === 'true');
  s = await state(p);
  t.check(`${where}: Tags opens and Recent closes, one list at a time`, s.tags && !s.recent && !s.deleted && s.expanded === 'recent-notes=false tags-panel=true deleted-notes=false', JSON.stringify(s));
  await p.click(tab('tags-panel')); await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="tags-panel"]').getAttribute('aria-expanded') === 'false');
  t.check(`${where}: tapping the open tab again closes it`, JSON.stringify(await state(p)) === JSON.stringify({ recent: false, tags: false, deleted: false, expanded: 'recent-notes=false tags-panel=false deleted-notes=false' }));
  await p.click(tab('deleted-notes')); await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="deleted-notes"]').getAttribute('aria-expanded') === 'true');
  t.check(`${where}: Deleted opens Recently deleted`, (await state(p)).expanded === 'recent-notes=false tags-panel=false deleted-notes=true');
  await p.click(tab('deleted-notes')); await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="deleted-notes"]').getAttribute('aria-expanded') === 'false');

  // 3. Altogether: at least 100 px more of Files.
  const gap = await p.evaluate(() => Math.round(document.querySelector('#tree .row').getBoundingClientRect().top - document.getElementById('filter').getBoundingClientRect().top));
  t.check(`${where}: the first file row is at least 100 px higher than before (${BEFORE[w]} px)`, gap <= BEFORE[w] - 100, String(gap));
  await ctx.close();
}
{
  // Opening Tags from elsewhere (an inline #tag in a note) marks its tab, and closes the others.
  const { ctx, p } = await setup(1280, 800, false);
  await p.click(tab('recent-notes')); await p.waitForFunction(() => document.getElementById('recent-notes').open);
  await p.evaluate(() => openFile('Plans.md')); await p.waitForFunction(() => current?.path === 'Plans.md' && current.sha);
  await p.evaluate(() => [...document.querySelectorAll('#tag-chips button')].find(b => b.textContent === '#travel').click());
  await p.waitForFunction(() => document.querySelector('#side-tabs [aria-controls="tags-panel"]').getAttribute('aria-expanded') === 'true');
  const s = await state(p);
  t.check('an inline #tag opens Tags, marks its tab and closes Recent', s.tags && !s.recent && s.expanded === 'recent-notes=false tags-panel=true deleted-notes=false', JSON.stringify(s));
  // A wide sidebar has room for New note's label.
  t.check('at the default width, New note is its + (named for screen readers)', await p.evaluate(() => { const b = document.getElementById('btn-new'); return b.getAttribute('aria-label') === 'New note' && getComputedStyle(b.querySelector('span')).display === 'none'; }));
  await p.evaluate(() => document.documentElement.style.setProperty('--side-w', '420px')); await H.settle(p, 100);
  const wide = await p.evaluate(() => { const b = document.getElementById('btn-new'), f = document.getElementById('filter').getBoundingClientRect(), r = b.getBoundingClientRect(); return { label: getComputedStyle(b.querySelector('span')).display !== 'none', row: Math.abs((r.top + r.bottom) / 2 - (f.top + f.bottom) / 2) <= 3 }; });
  t.check('a wide sidebar shows the label "New note", still on the find box\'s row', wide.label && wide.row, JSON.stringify(wide));
  await ctx.close();
}
await H.stop();
t.finish();
