/* Hostile names and contents: nothing from a repository or from GitHub may execute. */
import * as H from './harness.mjs';
import { readFileSync } from 'fs';

const t = H.suite('hostile');
await H.start();

/* ===== the source has no HTML sinks at all ===== */
{
  const src = readFileSync(new URL('../index.html', import.meta.url), 'utf-8');
  const sinks = [...src.matchAll(/\.(?:innerHTML|outerHTML)\s*[+]?=|\[\s*["'](?:inner|outer)HTML["']\s*\]|["'](?:inner|outer)["']\s*\+\s*["']HTML|insertAdjacentHTML|document\.write/g)]
    .map(m => src.slice(0, m.index).split('\n').length);
  t.check('no innerHTML, outerHTML, insertAdjacentHTML or document.write', sinks.length === 0,
    'lines ' + sinks.join(', '));
}

// Each payload sets the tripwire if it ever runs. None contains a slash
// except where a slash is legal (a branch name), because a slash in a path
// is a folder separator.
const TRIP = 'window.__pwned=(window.__pwned||0)+1';
const IMG = `<img src=x onerror="${TRIP}">`;
const SVG = `"><svg onload=${TRIP}>`;
const IFR = `<iframe srcdoc=x onload=${TRIP}>`;
const BODY = [
  `# <svg onload=${TRIP}> heading`,
  '',
  `<script>${TRIP}</script>`,
  IMG,
  `- [ ] ${IMG} task`,
  `- [x] <a href="javascript:${TRIP}">link</a>`,
  '',
].join('\n');

const FILES = {
  [`${IMG}.md`]: BODY,
  [`${SVG}.md`]: 'plain\n',
  [`${IFR}/inside.md`]: 'nested\n',
  // Names that are also properties of every JavaScript object.
  'constructor/a.md': 'a\n',
  '__proto__/b.md': 'b\n',
  'notes/toString/c.md': 'c\n',
  'valueOf/d.md': 'd\n',
  'hasOwnProperty': '- [ ] pinned by an awkward name\n',
  [`${IMG}.png`]: 'binary',
  'todo.md': BODY,
  'inbox.md': 'safe\n',
};

const BRANCH = `<svg/onload=${TRIP}>`;
const REPOS = [{ owner: { login: 'roldaof' }, name: 'vault', full_name: 'roldaof/vault',
                 default_branch: BRANCH, private: true }];

const dangerous = p => p.evaluate(() => {
  const inside = ['tree', 'crumb', 'status', 'pin-list', 'pin-tabs', 'who-login', 'f-repo', 'signin-error'];
  let n = 0;
  inside.forEach(id => {
    const el = document.getElementById(id);
    // N38: the app's own icons (an <svg class="i"> holding one <use href="#i-name">) are not payloads.
    const ours = e => e.localName === 'svg' && e.getAttribute('class') === 'i' && e.attributes.length === 3 &&
      e.getAttribute('aria-hidden') === 'true' && e.getAttribute('viewBox') === '0 0 24 24' && e.children.length === 1 && e.firstElementChild.localName === 'use' &&
      e.firstElementChild.attributes.length === 1 && /^#i-[a-z]+$/.test(e.firstElementChild.getAttribute('href') || '');
    if (el) n += [...el.querySelectorAll('img, svg, script, iframe, a[href^="javascript"]')].filter(e => !ours(e)).length;
  });
  return n;
});
const pwned = p => p.evaluate(() => window.__pwned || 0);

{
  // N58: a pin shows only when its note is in the list, so these two are there when the list is read.
  const gh = H.fakeGitHub({ files: { ...FILES, [`${SVG}-missing.md`]: 'soon gone\n', [`${IFR}-broken.md`]: 'cannot be read\n' }, repos: REPOS });
  gh.user.login = IMG;
  const ctx = await H.context(gh);
  const p = await H.page(ctx);
  await H.signIn(p);
  await H.settle(p, 300);

  // pins, including a hostile pinned name
  await p.click('#btn-settings');
  await p.waitForSelector('#f-save:not([disabled])');
  t.check('hostile login shown as text', (await p.textContent('#who-login')) === '@' + IMG);
  await H.setPins(p, `todo.md, ${IMG}.md, hasOwnProperty, ${SVG}-missing.md, ${IFR}-broken.md`);
  await p.click('#f-save');
  await H.settle(p, 500);
  t.check('hostile branch shown as text in the header', (await p.textContent('#crumb')).includes(BRANCH));
  await p.locator('#pin-tabs button').nth(2).click();
  await H.settle(p, 300);
  // N37: a pin is a shortcut that opens the note like any other.
  await p.waitForFunction(() => current?.path === 'hasOwnProperty', null, { timeout: 5000 }).catch(() => {});
  t.check('a pin named like an object property opens at once',
    (await H.editorValue(p) || '').includes('awkward name'), await H.editorValue(p));
  await p.locator('#pin-tabs button').nth(0).click();

  const rows = await H.rows(p);
  t.check('hostile names listed as text', rows.includes(`${IMG}.md`) && rows.includes(`${SVG}.md`) &&
    rows.includes(IFR), JSON.stringify(rows));
  t.check('folders named like object properties are listed',
    ['constructor', '__proto__', 'notes'].every(n => rows.includes(n)), JSON.stringify(rows));
  await H.expand(p, '__proto__');
  await H.expand(p, 'constructor');
  const inner = await H.rows(p);
  t.check('and open', inner.includes('a.md') && inner.includes('b.md'), JSON.stringify(inner));
  await p.reload({ waitUntil: 'load' });
  await H.settle(p, 700);
  const again = await H.rows(p);
  t.check('and stay open after a reload', again.includes('a.md') && again.includes('b.md'), JSON.stringify(again));
  t.check('an untouched folder named like one stays closed', !again.includes('d.md'), JSON.stringify(again));
  await H.expand(p, '__proto__');
  t.check('and close again', !(await H.rows(p)).includes('b.md'));
  await H.expand(p, IFR);
  t.check('hostile folder opens', (await H.rows(p)).includes('inside.md'));
  await H.clickRow(p, 'inside.md');
  t.check('hostile folder is text in the header', (await p.textContent('#crumb .dir')) === IFR + '/');

  await p.fill('#filter', '<');
  await H.settle(p, 100);
  t.check('filter results render as text', (await H.rows(p)).length >= 3);
  await p.fill('#filter', '');

  await p.locator('#pin-tabs button').nth(0).click(); await H.preview(p, 'todo.md'); await H.settle(p, 300);
  t.check('pinned task content is sanitised in Preview', (await p.textContent('#pin-list')).includes('task') && await p.locator('#pin-list img, #pin-list script, #pin-list svg, #pin-list iframe').count() === 0);
  const tabs = await p.$$eval('#pin-tabs button', b => b.map(x => x.textContent));
  t.check('hostile pinned name is a text tab', tabs.includes(`${IMG}.md`), JSON.stringify(tabs));
  const pinTab = async i => { await p.locator('#pin-tabs button').nth(i).click(); await H.settle(p, 300); };
  await pinTab(2);
  t.check('a pin named like an object property loads', (await H.editorValue(p) || '').includes('awkward name'));
  delete gh.files[`${SVG}-missing.md`];   // deleted elsewhere since the list was read
  await p.evaluate(() => resetNoteReads());   // not on the device (N62): GitHub is the only place it can come from
  await pinTab(3);
  // N66: no longer opened as an empty note under its name; the message names it.
  t.check('a hostile pin that is gone is named as text', (await H.status(p)).includes(`${SVG}-missing.md is not in this repository`) && await p.locator('#status svg').count() === 0 && await pwned(p) === 0,
    await H.status(p));
  t.check('and it is a pin no longer', !(await p.$$eval('#pin-tabs button', b => b.map(x => x.textContent))).includes(`${SVG}-missing.md`), JSON.stringify(await p.$$eval('#pin-tabs button', b => b.map(x => x.textContent))));
  await p.route('https://api.github.com/**/contents/**', r => r.request().url().includes('broken')
    ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: IFR }) })
    : r.fallback());
  await p.locator('#pin-tabs button', { hasText: '-broken.md' }).click(); await H.settle(p, 300);
  t.check("a pin's hostile error is replaced by fixed retry wording", !(await H.status(p)).includes(IFR) && /GitHub is temporarily unavailable\. Try again/.test(await H.status(p)),
    await H.status(p));
  await pinTab(0);

  // N62: one that is on the device opens, and is closed when GitHub says it is gone: that message names it.
  gh.files[`${SVG}-gone.md`] = 'soon gone\n'; await p.evaluate(() => refreshTree()); await H.settle(p, 500);
  delete gh.files[`${SVG}-gone.md`]; await H.clickRow(p, `${SVG}-gone.md`); await H.settle(p, 600);
  t.check('a hostile note deleted on GitHub is closed, and named as text', (await H.status(p)).includes(`${SVG}-gone.md`) &&
    await p.evaluate(() => !current) && await p.locator('#status svg').count() === 0 && await pwned(p) === 0, await H.status(p));

  await H.clickRow(p, `${IMG}.md`);
  t.check('hostile file opens with its contents as text', (await H.editorValue(p)) === BODY);
  t.check('its name is text in the header', (await p.textContent('#crumb .name')) === `${IMG}.md`);

  await H.clickRow(p, `${IMG}.png`);
  // Since 2026-09-30 an image opens in a viewer: its hostile name must still be only text.
  t.check('a hostile image name is shown as text', (await p.textContent('#iv-title')) === `${IMG}.png` && await pwned(p) === 0);
  await p.click('#iv-close');

  // A hostile error message from GitHub.
  await p.route('https://api.github.com/**/contents/**', r => r.request().method() === 'PUT'
    ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: IMG }) })
    : r.fallback());
  await H.clickRow(p, 'inbox.md');
  await H.setEditor(p, 'changed');
  await H.settle(p, 60);
  await p.click('#btn-save');
  await H.settle(p, 400);
  t.check("GitHub's hostile error is replaced by fixed retry wording", !(await H.status(p)).includes(IMG) && /GitHub is temporarily unavailable\. Try again/.test(await H.status(p)), await H.status(p));

  // A new note with a hostile name.
  p.removeAllListeners('dialog');
  p.on('dialog', d => d.type() === 'prompt' ? d.accept(`${SVG}`) : d.accept());
  await H.newNote(p, `${SVG}`);
  await H.settle(p, 300);
  t.check('a hostile new name is text in the header', (await p.textContent('#crumb .name')) === `${SVG}.md`);

  await H.settle(p, 300);
  t.check('no payload element created anywhere', (await dangerous(p)) === 0, String(await dangerous(p)));
  t.check('no payload ever ran', (await pwned(p)) === 0, String(await pwned(p)));
  // The browser reports the 500; no script error or hostile message may leak.
  const unexpected = p.errors.filter(e => !/status of 500|Error: <img src=x onerror/.test(e));
  t.check('no page errors', unexpected.length === 0, unexpected.join(' | '));
  await ctx.close();
}

/* ===== a hostile sign-in error comes back in the address bar ===== */
// Text from the address is never shown at all (N4), so it can neither run
// nor put words in the app's mouth.
{
  const gh = H.fakeGitHub();
  const ctx = await H.context(gh);
  const p = await H.page(ctx, H.APP() + '?error=access_denied&error_description=' + encodeURIComponent(IMG));
  await H.settle(p, 300);
  t.check('error_description from the URL is never shown', !(await p.evaluate(() => document.body.innerText)).includes('onerror'));
  t.check('and never runs', (await pwned(p)) === 0 && (await dangerous(p)) === 0);
  await ctx.close();
}

await H.stop();
t.finish();
