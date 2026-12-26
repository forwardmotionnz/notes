/*
  Test harness: serves index.html, fakes GitHub, and runs the real broker.

  Nothing here talks to the network. GitHub is simulated closely enough to
  catch the mistakes that matter: the PKCE challenge is really verified, codes
  are single use, access tokens expire, and refresh tokens rotate and die
  after one use, as GitHub's do.
*/
import * as playwright from 'playwright';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { spawn } from 'child_process';
import { createServer } from 'http';
import { createHash } from 'crypto';
import { fileURLToPath } from 'url';
import worker from '../broker/worker.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Served as a deployment would be: the copy's own policy (the one that is
// only connect-src) names the broker this copy uses, here the test one,
// whatever the file says, so a fork's own settings do not break its tests.
// `pageEdit` lets a test serve the page edited as a fork would edit it.
let pageEdit = html => html;
export const setPageEdit = fn => { pageEdit = fn || (html => html); };
// The editor's files are served as a stand-in (CM_STUB), which cannot match
// the hashes index.html pins them to (N13): the browser would refuse it and
// every suite would get the plain editor. So the page is served without
// those hashes, and nothing else changed; tests/integrity.test.mjs serves it
// with them (keepIntegrity) and checks the stand-in is refused. marked and
// DOMPurify are served as the real files, so their hashes always stay.
let integrity = false;
export const keepIntegrity = on => { integrity = !!on; };
const PAGE = () => {
  const html = pageEdit(readFileSync(ROOT + 'index.html', 'utf-8').replace(
    /(<meta http-equiv="Content-Security-Policy" content=")connect-src [^"]*(">)/,
    '$1connect-src https://api.github.com https://broker.test$2'));
  return integrity ? html : html.replace(/(<(?:script|link)\b[^>]*\/codemirror\/[^>]*?) integrity="[^"]*"/g, '$1');
};

// Which engine: NOTES_TEST_ENGINE=chromium (the default) or webkit, which is
// what Safari and every browser on iOS use. tests/run.mjs runs the suite in
// both. (Not BROWSER: other tools already use that for something else.)
export const ENGINES = ['chromium', 'webkit'];
const ENGINE = process.env.NOTES_TEST_ENGINE || 'chromium';
export const engine = () => ENGINE;
// A request a test deliberately failed (route.abort), as each engine words it
// in the console: Chromium "Failed to fetch", WebKit "Load failed", or, for a
// request cut off as the page unloads, "... due to access control checks".
// Only for filtering failures a test injected itself.
export const networkFailure = /Failed to fetch|Load failed|due to access control checks/;
// The engine really running, as Playwright reports it.
export const launched = () => browser?.browserType().name();

// GitHub Pages takes types from mime-db (webmanifest: application/manifest+json):
// https://github.com/jshttp/mime-db/blob/master/db.json
const ASSET_TYPES = { webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml' };

export const DEPLOY = {
  clientId: 'Iv23liTESTCLIENT',
  appSlug: 'notes-test',
  broker: 'https://broker.test/',
};

/* ---------------- results ---------------- */

export function suite(name) {
  const results = [];
  return {
    check(n, pass, detail) {
      results.push({ n, pass: !!pass, detail: detail || '' });
      console.log((pass ? 'PASS  ' : 'FAIL  ') + n + (detail ? '   -> ' + detail : ''));
    },
    finish() {
      const bad = results.filter(r => !r.pass);
      console.log('\n' + '='.repeat(60) + `\n${name} [${ENGINE}]: ${results.length - bad.length}/${results.length} passed`);
      if (bad.length) {
        bad.forEach(b => console.log(' FAIL ' + b.n + '  ' + b.detail));
        process.exitCode = 1; again();
      }
    },
  };
}

/* ---------------- fake GitHub ---------------- */

const b64url = buf => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function fakeGitHub(opts = {}) {
  const gh = {
    user: { login: 'roldaof', avatar_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' },
    repos: opts.repos || [
      { owner: { login: 'roldaof' }, name: 'obsidian-vault', full_name: 'roldaof/obsidian-vault',
        default_branch: 'main', private: true },
    ],
    files: opts.files || { 'todo.md': '# Today\n\n- [ ] one\n' },
    // Paths whose string is raw bytes (latin1), not UTF-8 text: for files
    // that are not valid UTF-8.
    raw: opts.raw || {},
    expiresIn: opts.expiresIn ?? 28800,
    empty: !!opts.empty,
    // [{ id, account: { login, type }, repos: [...] }]; default: one
    // personal installation holding `repos`.
    installations: opts.installations || null,
    // The repository's real default branch. Names that do not exist 404:
    // https://docs.github.com/en/rest/git/trees#get-a-tree ,
    // https://docs.github.com/en/rest/repos/contents (GET ref, PUT branch: 404),
    // https://docs.github.com/en/rest/repos/repos#get-a-repository (default_branch).
    // Given, it overrides every repository's listed default (a rename the
    // repository list has not caught up with); otherwise each repository's
    // own default_branch applies.
    branch: opts.branch || null,
    unavailable: false,          // 409 that is not "empty": still being created
    goneStatus: 422,         // what an update of a file that has gone gets: 404, 409 or 422
    codes: new Map(),        // code -> { challenge, used }
    access: new Map(),       // token -> { expired }
    refresh: new Map(),      // token -> { used }
    log: { exchanges: 0, refreshes: 0, badRefresh: 0, authorize: [], apiAuth: [] },
    commits: [],
    seq: 0,
    denyNext: false,
  };

  gh.mint = () => {
    const n = ++gh.seq;
    const a = `ghu_access${n}`, r = `ghr_refresh${n}`;
    gh.access.set(a, { expired: false });
    gh.refresh.set(r, { used: false });
    return { access_token: a, expires_in: gh.expiresIn, refresh_token: r,
             refresh_token_expires_in: 15897600, token_type: 'bearer', scope: '' };
  };
  gh.expireAll = () => { for (const v of gh.access.values()) v.expired = true; };
  // Blob shas map back to their content, so a tree entry can name one.
  gh.blobs = {}; gh.blobRaw = {};
  gh.shaOf = (text, raw) => {
    const s = 'sha' + createHash('sha1').update(text ?? '').digest('hex').slice(0, 12);
    gh.blobs[s] = text;
    gh.blobRaw[s] = !!raw;
    return s;
  };
  gh.sha = p => gh.shaOf(gh.files[p], gh.raw[p]);
  // The branch head: every change to the files is a new commit. Tests that
  // edit gh.files directly to play "someone else" call gh.touch().
  gh.version = 1;
  gh.head = () => 'c' + String(gh.version).padStart(39, '0');
  // The branch's history, newest last: each commit's files, parent, message and time.
  gh.history = [{ sha: gh.head(), parent: null, files: { ...gh.files }, message: 'Initial commit', date: new Date().toISOString() }];
  // `by` is who made it: { login, type, name } for an account ("User" or "Bot"), or
  // { name } alone for a commit GitHub matches to no account (author null).
  gh.touch = (message = 'Change', by = null) => {
    const parent = gh.head(); gh.version++;
    gh.history.push({ sha: gh.head(), parent, files: { ...gh.files }, message, by, date: new Date().toISOString() });
  };
  // Commits made through the API are the signed-in person's: the contents API's committer
  // and author default to "the authenticated user" (github/rest-api-description,
  // repos/create-or-update-file-contents, request body committer/author).
  gh.self = () => ({ login: gh.user.login, type: 'User', name: gh.user.login });
  gh.staged = {};              // tree sha -> { base, changes, files }
  gh.snapshots = {};           // commit sha -> the files at that commit
  gh.pending = {};             // commit sha -> { tree, parent, message }
  // Moving a branch, as PATCH git/refs/heads/{branch} does. Exposed so a
  // test can make the move happen and then lose the reply.
  gh.patchRef = (full, branch, b, auth) => {
    const c = gh.pending[b.sha];
    if (!c) return { status: 422, body: { message: 'Object does not exist' } };
    if (c.parent !== gh.head() && !b.force) return { status: 422, body: { message: 'Update is not a fast forward' } };
    // The branch now points at that commit: its tree is the whole truth,
    // so a forced update really would drop what came in between.
    const t = gh.staged[c.tree];
    for (const k of Object.keys(gh.files)) delete gh.files[k];
    Object.assign(gh.files, t.files);
    gh.touch(c.message, gh.self());
    gh.commits.push({ repo: full, path: Object.keys(t.changes).join(' -> '), message: c.message,
                      branch, token: auth, moved: t.changes });
    return { status: 200, body: { ref: 'refs/heads/' + branch, object: { type: 'commit', sha: gh.head() } } };
  };

  // What github.com/login/oauth/access_token does.
  gh.tokenEndpoint = form => {
    if (form.client_id !== DEPLOY.clientId || form.client_secret !== 'test-secret') {
      return { error: 'incorrect_client_credentials' };
    }
    if (form.grant_type === 'refresh_token') {
      const r = gh.refresh.get(form.refresh_token);
      if (!r || r.used) { gh.log.badRefresh++; return { error: 'bad_refresh_token' }; }
      r.used = true;
      gh.log.refreshes++;
      return gh.mint();
    }
    const c = gh.codes.get(form.code);
    if (!c || c.used) return { error: 'bad_verification_code' };
    c.used = true;
    const expect = b64url(createHash('sha256').update(form.code_verifier || '').digest());
    if (expect !== c.challenge) return { error: 'bad_verification_code', error_description: 'PKCE mismatch' };
    gh.log.exchanges++;
    return gh.mint();
  };

  return gh;
}

/* The worker calls fetch() for GitHub's token endpoint. In this process
   that is always the fake, installed once so overlapping requests (two tabs
   refreshing at once) cannot see a half-swapped global. */
let activeGitHub = null;
globalThis.fetch = async (url, init) => {
  if (String(url) !== 'https://github.com/login/oauth/access_token') {
    throw new Error('test process tried to reach ' + url);
  }
  const form = Object.fromEntries(new URLSearchParams(init.body));
  return new Response(JSON.stringify(activeGitHub.tokenEndpoint(form)), {
    status: 200, headers: { 'Content-Type': 'application/json' } });
};

/* ---------------- server + browser ---------------- */

let server, origin, browser;

/* A site that is slow, in trouble or gone, for app-offline.test.mjs: fn(req, res) answers and gives true, or leaves it to the server.
   Not by routes: only Chromium lets those see what a service worker asks for. https://playwright.dev/docs/service-workers */
let site = null;
export const setSite = fn => { site = fn; };

/* Nor, in WebKit, what a page asks for once a service worker looks after it. So the page is served as elsewhere(html), with the broker
   { broker: atHost('broker.test') }, and asks this server in place of both; relay() gives each request to the route that stands for that host. */
export const atHost = host => `${origin}/host/${host}/`;
export function elsewhere(html) {
  const hash = s => createHash('sha256').update(s, 'utf-8').digest('base64'), moved = s => s.replace('"https://api.github.com"', `"${origin}/host/api.github.com"`);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) html = html.replace(hash(script), hash(moved(script))); // the page's policy names each script by its hash
  return moved(html).replace(/<meta http-equiv="Content-Security-Policy"[^>]*?connect-src /g, `$&${origin} `);
}
export async function relay(ctx, req, res) {
  const [, host] = req.url.match(/^\/host\/([^/]+)/), url = 'https://' + req.url.slice(6), parts = []; for await (const part of req) parts.push(part);
  const body = Buffer.concat(parts).toString();
  await ctx.answers[host]({
    request: () => ({ url: () => url, method: () => req.method, headers: () => req.headers, postData: () => body, postDataJSON: () => JSON.parse(body) }),
    fulfill: async a => { res.writeHead(a.status || 200, { ...a.headers, ...a.contentType && { 'Content-Type': a.contentType } }); res.end(a.body); },
    abort: async () => { req.socket.destroy(); },
  });
}

/* Playwright's WebKit for Linux has libsoup 3.6.5, which ends a request twice when it is given up just as its answer arrives, and so frees
   what is still in use: the browser's network process falls over ("WebKit encountered an internal error"; 13 times in 1,350 when a page was
   left as soon as it was loaded, never in 1,380 when the site had finished). Repaired in libsoup 3.6.6:
   https://github.com/GNOME/libsoup/blob/3.6.6/NEWS ("caused by 'finishing' queue item twice"). Safari has another library.
   So in that engine a page is left once each request has its answer and, where the site is a scene's own (setSite), nothing has come or
   gone for a moment; two seconds at most, for a site that does not answer. */
const asked = new Set(); let stirred = 0;
async function calm() { for (let i = 0; i < 80 && ([...asked].some(res => !res.headersSent) || site && Date.now() - stirred < 250); i++) await new Promise(r => setTimeout(r, 25)); }

/* It can still fall over while a page is open: then an answer never comes, and a check fails that says nothing about Padgit. Each context has a
   network process of its own there. A suite that starts sw.js (workers) asks its site through it, so it is looked after: if it has gone before
   its context was closed, and the suite fails or that context is still open 20 seconds later (evaluate waits for ever), the suite says so and
   starts again from the beginning, twice at most. Any other failure stands. */
const watched = new Map(); let fell = false, restarted = false, waited = 0;
const stat = n => { try { return readFileSync(`/proc/${n}/stat`, 'utf8').match(/^\d+ \((.*)\) (.) (\d+)/); } catch { return null; } };
const ours = n => { for (let s; n > 1 && (s = stat(n)); n = +s[3]) if (n === process.pid) return true; return false; };
const runs = n => { const s = stat(n); return !!s && s[2] !== 'Z'; };
export const networks = () => { try { return readdirSync('/proc').filter(n => /^\d+$/.test(n) && /NetworkProc/.test(stat(n)?.[1]) && runs(n) && ours(+n)); } catch { return []; } };
const look = () => { const now = [...watched.values()].some(own => !own.every(runs)); fell ||= now; return now; };
function watch(ctx, own) {
  if (!process.listenerCount('uncaughtException')) {
    process.on('uncaughtException', async e => {
      if (restarted) return; console.error(e);
      for (let i = 0; i < 20 && !fell; i++) { look(); await new Promise(r => setTimeout(r, 100)); }   // it may still be writing down how it fell
      if (!again()) process.exit(1);
    });
    setInterval(() => { waited = look() ? waited + 1 : 0; if (waited > 20 && !again()) process.exit(1); }, 1000).unref();
  }
  watched.set(ctx, own); const shut = ctx.close;
  ctx.close = async (...x) => { if (!look()) watched.delete(ctx); try { return await shut(...x); } finally { watched.delete(ctx); } };
}
function again() {
  const n = +process.env.NOTES_TEST_AGAIN || 0; if (restarted) return true; if (!fell || n > 1) return false; restarted = true;
  console.log('\nThe network process of Playwright\u2019s WebKit fell over (see calm in harness.mjs): this says nothing about Padgit. Once more from the beginning:\n');
  Promise.resolve(browser?.close()).catch(() => {}).then(() => spawn(process.execPath, process.argv.slice(1), { stdio: 'inherit', env: { ...process.env, NOTES_TEST_AGAIN: n + 1 } }).on('close', code => process.exit(code ?? 1)));
  return true;
}

export async function start() {
  server = createServer(async (req, res) => {
    asked.add(res); stirred = Date.now(); res.once('close', () => { asked.delete(res); stirred = Date.now(); });
    if (site && await site(req, res)) return;
    const asset = new URL(req.url, 'http://localhost').pathname.split('/').pop();
    const types = { 'manifest.webmanifest': 'application/manifest+json', 'icon.svg': 'image/svg+xml', 'sw.js': 'text/javascript',
      'icon-32.png': 'image/png', 'icon-180.png': 'image/png', 'icon-192.png': 'image/png', 'icon-512.png': 'image/png', 'icon-maskable-512.png': 'image/png' };
    if (Object.hasOwn(types, asset)) {
      res.writeHead(200, { 'Content-Type': types[asset] });
      res.end(readFileSync(ROOT + asset));
      return;
    }
    // N47: the README's screenshot, which the sign-in screen shows under How it works.
    if (new URL(req.url, 'http://localhost').pathname.endsWith('/docs/screenshot.png')) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(readFileSync(ROOT + 'docs/screenshot.png'));
      return;
    }
    // Every path serves the app, as GitHub Pages does for index.html.
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(PAGE());
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  if (!ENGINES.includes(ENGINE)) throw new Error(`Unknown engine NOTES_TEST_ENGINE=${ENGINE}: use ${ENGINES.join(' or ')}.`);
  browser = await playwright[ENGINE].launch();
  return { origin: origin + '/notes/' };
}

export async function stop() {
  look(); watched.clear(); await browser?.close();
  await new Promise(r => server.close(r));
}

export const APP = () => origin + '/notes/';

const CM_STUB = `
window.CodeMirror = function (host, opts) {
  var ta = document.createElement('textarea'); ta.id = 'cm-stub';
  ta.style.cssText = 'flex:1;width:100%;border:0'; host.appendChild(ta);
  var hs = [], cm, history = [], last = '';
  // Like CodeMirror 5, "change" fires for setValue too, tagged with its origin.
  var fire = function (origin) { hs.forEach(function (h) { h(cm, { origin: origin }); }); };
  var readOnly = false;
  // Like CodeMirror, a read-only editor takes no input at all.
  ta.addEventListener('beforeinput', function (e) { if (readOnly) e.preventDefault(); });
  ta.addEventListener('input', function () { if (!readOnly) { history.push(last); last = ta.value; fire('+input'); } });
  ta.value = (opts && opts.value) || '';
  return cm = { getValue: function () { return ta.value; },
    // Like CodeMirror 5, setValue is itself a step Undo goes back over,
    // until clearHistory. https://codemirror.net/5/doc/manual.html#undo
    setValue: function (v) { history.push(last); ta.value = last = v; fire('setValue'); },
    undo: function () { if (history.length) { ta.value = last = history.pop(); fire('undo'); } },
    setOption: function (k, v) { if (k === 'readOnly') { readOnly = !!v; ta.readOnly = !!v; } },
    // CodeMirror 5's cursor API: {line, ch} positions, and their offset.
    getCursor: function (end) {
      var before = ta.value.slice(0, end === 'to' ? ta.selectionEnd : ta.selectionStart).split('\\n');
      return { line: before.length - 1, ch: before[before.length - 1].length };
    },
    // https://codemirror.net/5/doc/manual.html#replaceRange , #setSelection , #operation
    replaceRange: function (text, from, to, origin) {
      var a = cm.indexFromPos(from), b = cm.indexFromPos(to || from); history.push(last);
      ta.value = last = ta.value.slice(0, a) + text + ta.value.slice(b); ta.setSelectionRange(a + text.length, a + text.length); fire(origin);
    },
    setSelection: function (anchor, head) { ta.setSelectionRange(cm.indexFromPos(anchor), cm.indexFromPos(head || anchor)); },
    // https://codemirror.net/5/doc/manual.html#listSelections : a textarea has one.
    listSelections: function () { return [{ anchor: cm.getCursor(), head: cm.getCursor('to') }]; },
    operation: function (f) { return f(); },
    getInputField: function () { return ta; },   // https://codemirror.net/5/doc/manual.html#getInputField
    indexFromPos: function (pos) {
      var lines = ta.value.split('\\n'), i = 0;
      for (var k = 0; k < pos.line; k++) i += lines[k].length + 1;
      return i + pos.ch;
    },
    getWrapperElement: function () { return ta; },
    clearHistory: function () { history = []; }, focus: function () { ta.focus(); },
    // https://codemirror.net/5/doc/manual.html#posFromIndex , #setCursor
    posFromIndex: function (i) {
      var before = ta.value.slice(0, i).split('\\n');
      return { line: before.length - 1, ch: before[before.length - 1].length };
    },
    setCursor: function (pos) { var i = cm.indexFromPos(pos); ta.setSelectionRange(i, i); },
    // Counted, so tests can see when the app asks for them.
    refresh: function () { window.cmRefreshes = (window.cmRefreshes || 0) + 1; },
    scrollIntoView: function () { window.cmScrolls = (window.cmScrolls || 0) + 1; },
    on: function (e, f) { if (e === 'change') hs.push(f); } };
};
window.CodeMirror.defineMode = function () {};`;

/* What the CDN answers. cdnjs allows any origin, which a fetch with crossorigin="anonymous" needs. */
export function library(url) {
  const headers = { 'access-control-allow-origin': '*' }, fixture = url.includes('/marked/') ? 'marked-18.0.14.min.js' : url.includes('/dompurify/') ? 'dompurify-3.4.16.min.js' : null;
  if (url.endsWith('.css')) return { contentType: 'text/css', headers, body: '' };
  return { contentType: 'application/javascript', headers, body: fixture ? readFileSync(ROOT + 'tests/fixtures/' + fixture) : CM_STUB };
}

/* A browser context wired to the fake GitHub. One context is one browser
   profile: tabs in it share localStorage, each tab has its own session. */
export async function context(gh, opts = {}) {
  const before = opts.workers ? networks() : [];
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 820 },
    // N67: a scene that holds back or fails requests must see them all: only app-offline.test.mjs lets the app start its service worker.
    // https://playwright.dev/docs/service-workers (serviceWorkers: 'block')
    serviceWorkers: opts.workers ? 'allow' : 'block',
    ...(opts.agent ? { userAgent: opts.agent } : {}),
    ...(opts.touch ? { hasTouch: true, isMobile: true } : {}) });   // a phone: touch, no mouse
  const deploy = opts.deploy === false ? null : { ...DEPLOY, ...(opts.deploy || {}) };
  await ctx.addInitScript(d => { if (d) window.NOTES_DEPLOYMENT = d; }, deploy);

  await ctx.route('**/cdnjs.cloudflare.com/**', r => {
    if (opts.noCdn) return r.abort();
    return r.fulfill(library(r.request().url()));
  });

  // github.com: the authorize page. Consent is instant unless told to deny.
  await ctx.route('https://github.com/login/oauth/authorize**', route => {
    const u = new URL(route.request().url());
    const q = u.searchParams;
    gh.log.authorize.push(Object.fromEntries(q));
    const back = new URL(q.get('redirect_uri'));
    if (gh.denyNext) {
      gh.denyNext = false;
      // https://docs.github.com/en/apps/oauth-apps/maintaining-oauth-apps/troubleshooting-authorization-request-errors#access-denied
      // (checked against github/docs content/apps/oauth-apps/maintaining-oauth-apps/troubleshooting-authorization-request-errors.md)
      back.searchParams.set('error', 'access_denied');
      back.searchParams.set('error_description', 'The user has denied your application access.');
      back.searchParams.set('error_uri', '/apps/building-integrations/setting-up-and-registering-oauth-apps/troubleshooting-authorization-request-errors/%23access-denied');
      back.searchParams.set('state', q.get('state'));
    } else {
      const code = 'code' + (++gh.seq);
      gh.codes.set(code, { challenge: q.get('code_challenge'), used: false });
      back.searchParams.set('code', code);
      back.searchParams.set('state', opts.tamperState ? 'forged' : q.get('state'));
    }
    // GitHub answers with a 302. Playwright's WebKit cannot fulfil a
    // redirect ("Cannot fulfill with redirect status"), so there the page
    // replaces itself with the same address instead: the same navigation,
    // with the authorize page left out of history, as a redirect leaves it.
    // A mocked external origin needs the same navigation shim in Chromium:
    // a fulfilled 302 bypasses routing for its destination and would hit DNS.
    // https://playwright.dev/docs/api/class-page#page-route
    if (ENGINE === 'webkit' || opts.appUrl) {
      return route.fulfill({ status: 200, contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(back.toString())})</script>` });
    }
    return route.fulfill({ status: 302, headers: { Location: back.toString() } });
  });

  // The broker: the real worker, with GitHub's token endpoint faked under it.
  activeGitHub = gh;
  const answers = ctx.answers = {}; // by host: see relay()
  await ctx.route(DEPLOY.broker + '**', answers[new URL(DEPLOY.broker).host] = async route => {
    const req = route.request();
    const res = await worker.fetch(new Request(req.url(), {
      method: req.method(),
      headers: req.headers(),
      body: req.method() === 'POST' ? req.postData() : undefined,
    }), {
      CLIENT_ID: DEPLOY.clientId,
      CLIENT_SECRET: 'test-secret',
      // A deployment's origin/callback are worker configuration, not API behaviour.
      ALLOWED_ORIGIN: opts.appUrl ? new URL(opts.appUrl).origin : origin,
      REDIRECT_URI: opts.appUrl || origin + '/notes/',
    });
    return route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers),
                           body: await res.text() });
  });

  // api.github.com
  await ctx.route('https://api.github.com/**', answers['api.github.com'] = route => {
    const req = route.request();
    const auth = (req.headers()['authorization'] || '').replace(/^Bearer /, '');
    gh.log.apiAuth.push(auth);
    // N49: a fine-grained personal access token, { repos: [full_name], write, revoked }. It reaches only
    // the repositories chosen for it: others answer 404, as GitHub does for private repositories a
    // credential cannot see; a write without Contents: Read and write is refused 403.
    const pat = gh.pats && gh.pats.get(auth);
    if (pat) gh.log.patCalls = (gh.log.patCalls || 0) + 1;
    const tok = pat ? (pat.revoked ? null : { expired: false }) : gh.access.get(auth);
    // A navigation can cancel a request before it is answered; answering it
    // then throws, and that says nothing about the app.
    // gh.allowance: requests left in the hour, said in every answer and readable by a page elsewhere:
    // https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api (x-ratelimit-remaining)
    // https://docs.github.com/en/rest/using-the-rest-api/using-cors-and-jsonp-to-make-cross-origin-requests (Access-Control-Expose-Headers)
    const left = 'allowance' in gh ? { 'x-ratelimit-limit': '5000', 'x-ratelimit-remaining': String(--gh.allowance), 'access-control-allow-origin': '*',
      'access-control-expose-headers': 'ETag, Link, x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset' } : {};
    const json = (body, status = 200) => route.fulfill({ status, headers: left,
      contentType: 'application/json', body: JSON.stringify(body) }).catch(() => {});

    if (!tok || tok.expired) return json({ message: 'Bad credentials' }, 401);

    const p = decodeURIComponent(new URL(req.url()).pathname);
    if (p === '/user') return json(gh.user);
    if (pat) {
      // An app's installation lists are for user access tokens (github/rest-api-description,
      // apps/list-installations-for-authenticated-user): a personal token is refused.
      if (p.startsWith('/user/installations')) { gh.log.patInstallations = (gh.log.patInstallations || 0) + 1;
        return json({ message: 'Resource not accessible by personal access token' }, 403); }
      // repos/list-for-authenticated-user: a plain array of repository objects, paged like the
      // others (per_page, page, Link). Only what the token can reach.
      if (p === '/user/repos') {
        const q = new URL(req.url()).searchParams, per = Math.min(100, Math.max(1, Number(q.get('per_page')) || 30)), pg = Math.max(1, Number(q.get('page')) || 1);
        const list = gh.repos.filter(r => pat.repos.includes(r.full_name)).map(r => ({ ...r, permissions: r.permissions || { admin: true, maintain: true, push: true, triage: true, pull: true } }));
        return json(list.slice((pg - 1) * per, pg * per));
      }
      const fr = (p.match(/^\/repos\/([^/]+\/[^/]+)/) || [])[1];
      if (fr && !pat.repos.includes(fr)) return json({ message: 'Not Found' }, 404);
      if (fr && req.method() !== 'GET' && !pat.write) return json({ message: 'Resource not accessible by personal access token' }, 403);
    }
    // Both lists are paged: per_page (default 30, max 100), page, total_count
    // and a Link header. https://docs.github.com/en/rest/apps/installations#list-app-installations-accessible-to-the-user-access-token
    // https://docs.github.com/en/rest/apps/installations#list-repositories-accessible-to-the-user-access-token
    // https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api
    const paged = (items, key, extra = {}) => {
      const q = new URL(req.url()).searchParams;
      // gh.maxPerPage: a server that serves fewer than asked for.
      const per = Math.min(gh.maxPerPage || 100, Math.max(1, Number(q.get('per_page')) || 30));
      const pg = Math.max(1, Number(q.get('page')) || 1);
      const last = Math.max(1, Math.ceil(items.length / per));
      const link = n => { const u = new URL(req.url()); u.searchParams.set('page', n); return `<${u}>`; };
      const rels = [];
      if (pg < last) rels.push(link(pg + 1) + '; rel="next"', link(last) + '; rel="last"');
      if (pg > 1) rels.push(link(1) + '; rel="first"', link(pg - 1) + '; rel="prev"');
      return route.fulfill({ status: 200, contentType: 'application/json',
        headers: rels.length ? { Link: rels.join(', ') } : {},
        body: JSON.stringify({ ...(gh.noTotal ? {} : { total_count: items.length }), ...extra,
          [key]: items.slice((pg - 1) * per, pg * per) }) }).catch(() => {});
    };
    const installs = gh.installations || (gh.repos.length ? [{ id: 77, account: { login: 'roldaof', type: 'User' }, repos: gh.repos }] : []);
    if (p === '/user/installations') {
      return paged(installs.map(({ repos, ...i }) => i), 'installations');
    }
    const im = p.match(/^\/user\/installations\/(\d+)\/repositories$/);
    if (im) {
      const inst = installs.find(i => String(i.id) === im[1]);
      if (!inst) return json({ message: 'Not Found' }, 404);
      return paged(inst.repos, 'repositories', { repository_selection: 'selected' });
    }
    // An empty repository (no commits): the Git database API answers 409,
    // contents reads 404, and a contents PUT creates the first commit on
    // the default branch.
    // https://docs.github.com/en/rest/guides/using-the-rest-api-to-interact-with-your-git-database
    const full = (p.match(/^\/repos\/([^/]+\/[^/]+)/) || [])[1];
    const branchOf = f => gh.branch || ((gh.installations ? gh.installations.flatMap(i => i.repos) : gh.repos)
      .find(r => r.full_name === f) || {}).default_branch || 'main';
    const repoMatch = p.match(/^\/repos\/([^/]+)\/([^/]+)$/);
    // archived and permissions are documented on the repository object:
    // https://docs.github.com/en/rest/repos/repos#get-a-repository
    const allRepos = gh.installations ? gh.installations.flatMap(i => i.repos) : gh.repos;
    const entry = allRepos.find(r => r.full_name === full) || {};
    if (gh.gone && repoMatch) return json({ message: 'Not Found', status: '404' }, 404);
    if (repoMatch) return json({ full_name: full, default_branch: branchOf(full), archived: !!entry.archived,
      permissions: entry.permissions || { admin: true, maintain: true, push: true, triage: true, pull: true } });
    if (gh.gone) return json({ message: 'Not Found', status: '404' }, 404);
    if (gh.unavailable && /\/git\/trees\//.test(p)) {
      return json({ message: 'Repository access blocked', status: '409' }, 409);
    }
    // The Git database, enough for one commit that moves a file:
    // https://docs.github.com/en/rest/git/refs  (get a reference; update a
    // reference, force false = fast-forward only, else 422)
    // https://docs.github.com/en/rest/git/commits  (get / create a commit)
    // https://docs.github.com/en/rest/git/trees#create-a-tree  (base_tree;
    // an entry whose sha is null deletes that path, "Returns an error if you try to
    // delete a file that does not exist"; content instead of sha: "GitHub will write
    // this blob out and use that SHA for this entry", "Using both tree.sha and content
    // will return an error". Checked against github/rest-api-description, git/create-tree)
    const gitRef = p.match(/^\/repos\/[^/]+\/[^/]+\/git\/(ref|refs)\/heads\/(.+)$/);
    if (gitRef && req.method() === 'GET' && gitRef[1] === 'ref') {
      if (gitRef[2] !== branchOf(full)) return json({ message: 'Not Found' }, 404);
      return json({ ref: 'refs/heads/' + gitRef[2], object: { type: 'commit', sha: gh.head() } });
    }
    if (gitRef && req.method() === 'PATCH' && gitRef[1] === 'refs') {
      const r = gh.patchRef(full, gitRef[2], JSON.parse(req.postData() || '{}'), auth);
      return json(r.body, r.status);
    }
    const gitCommit = p.match(/^\/repos\/[^/]+\/[^/]+\/git\/commits(?:\/(.+))?$/);
    if (gitCommit && req.method() === 'GET') {
      if (gitCommit[1] !== gh.head()) return json({ message: 'Not Found' }, 404);
      gh.snapshots[gh.head()] = { ...gh.files };
      return json({ sha: gh.head(), tree: { sha: 't' + gh.head().slice(1) } });
    }
    if (gitCommit && req.method() === 'POST') {
      const b = JSON.parse(req.postData() || '{}');
      if (!gh.staged[b.tree]) return json({ message: 'Tree SHA does not exist' }, 422);
      const sha = 'n' + String(Object.keys(gh.pending).length + 1).padStart(39, '0');
      gh.pending[sha] = { tree: b.tree, parent: (b.parents || [])[0], message: b.message };
      return json({ sha, tree: { sha: b.tree } }, 201);
    }
    if (/^\/repos\/[^/]+\/[^/]+\/git\/trees$/.test(p) && req.method() === 'POST') {
      const b = JSON.parse(req.postData() || '{}');
      const changes = {};
      // A new tree is the base tree with these entries changed, as in git.
      const base = gh.snapshots['c' + String(b.base_tree || '').slice(1)];
      if (!base) return json({ message: 'base_tree is not a valid tree' }, 422);
      for (const e of b.tree || []) {
        if ('content' in e && 'sha' in e) return json({ message: 'tree.sha and tree.content cannot both be given' }, 422);
        if ('content' in e) { changes[e.path] = gh.shaOf(e.content); continue; }
        if (e.sha === null ? !(e.path in base) : !(e.sha in gh.blobs)) return json({ message: 'tree.sha ' + e.sha + ' is not a valid blob' }, 422);
        changes[e.path] = e.sha;
      }
      const next = { ...base };
      for (const [path, blob] of Object.entries(changes)) {
        if (blob === null) delete next[path]; else next[path] = gh.blobs[blob];
      }
      const sha = 's' + String(Object.keys(gh.staged).length + 1).padStart(39, '0');
      gh.staged[sha] = { base: b.base_tree, changes, files: next };
      return json({ sha }, 201);
    }
    const treeRef = (p.match(/\/git\/trees\/(.+)$/) || [])[1];
    // "The SHA1 value or ref (branch or tag) name of the tree": a commit's own tree
    // lists the files as they were at that commit.
    const listed = treeRef === branchOf(full) ? gh.files : gh.snapshots['c' + String(treeRef).slice(1)];
    if (!gh.empty && treeRef && !listed) return json({ message: 'Not Found', status: '404' }, 404);
    if (gh.empty && /\/git\/trees\//.test(p)) {
      return json({ message: 'Git Repository is empty.', status: '409' }, 409);
    }
    if (/\/git\/trees\//.test(p)) {
      const dirs = new Set();
      Object.keys(listed).forEach(k => {
        const s = k.split('/');
        for (let i = 1; i < s.length; i++) dirs.add(s.slice(0, i).join('/'));
      });
      // gh.truncate: paths left out, as when a tree is over GitHub's limit.
      // "If truncated is true in the response then the number of items in
      // the tree array exceeded our maximum limit."
      // https://docs.github.com/en/rest/git/trees#get-a-tree
      const shown = Object.keys(listed).filter(k => !(gh.truncate || []).includes(k));
      // In the order git keeps them, a folder as its name and a slash: https://git-scm.com/docs/git-fsck (treeNotSorted).
      const inOrder = (a, b) => Buffer.compare(...[a, b].map(e => Buffer.from(e.path + (e.type === 'tree' ? '/' : ''))));
      return json({ truncated: !!(gh.truncate && gh.truncate.length), tree: [
        ...[...dirs].map(d => ({ path: d, type: 'tree' })),
        // Tree entries carry the blob's size in bytes:
        // https://docs.github.com/en/rest/git/trees#get-a-tree
        ...shown.map(k => ({ path: k, mode: (gh.modes || {})[k] || '100644', type: 'blob', sha: gh.shaOf(listed[k], gh.raw[k]),
          size: Buffer.byteLength(listed[k], gh.raw[k] ? 'latin1' : 'utf-8') })),
      ].sort(inOrder) });
    }
    // Get a blob: GET /repos/{owner}/{repo}/git/blobs/{file_sha}. "The content in the
    // response will always be Base64 encoded", blobs up to 100 MB; fields sha, url,
    // node_id, size, content, encoding; 404 when unknown.
    // https://docs.github.com/en/rest/git/blobs#get-a-blob (checked against
    // github/rest-api-description, operation git/get-blob and schema "blob").
    const bm = p.match(/^\/repos\/([^/]+\/[^/]+)\/git\/blobs\/([^/]+)$/);
    if (bm && req.method() === 'GET') {
      const sha = decodeURIComponent(bm[2]);
      if (!(sha in gh.blobs)) return json({ message: 'Not Found' }, 404);
      const bytes = Buffer.from(gh.blobs[sha], gh.blobRaw[sha] ? 'latin1' : 'utf-8');
      gh.log.blobReads = (gh.log.blobReads || 0) + 1;
      return json({ sha, node_id: 'B_' + sha, size: bytes.length, url: 'https://api.github.com/repos/' + bm[1] + '/git/blobs/' + sha,
        content: bytes.toString('base64').replace(/.{60}/g, '$&\n'), encoding: 'base64' });
    }
    // List commits (newest first from `sha`, per_page up to 100, 409 when empty) and get
    // one commit, whose `files` are diff entries: filename, status (added, removed,
    // modified...) and sha, which may be null. Checked against github/rest-api-description
    // (operations repos/list-commits and repos/get-commit, schemas commit and diff-entry):
    // https://docs.github.com/en/rest/commits/commits
    const cl = p.match(/^\/repos\/([^/]+\/[^/]+)\/commits(?:\/([^/]+))?$/);
    if (cl && req.method() === 'GET') {
      if (gh.empty) return json({ message: 'Git Repository is empty.', status: '409' }, 409);
      const q = new URL(req.url()).searchParams, at = s => gh.history.findIndex(c => c.sha === s);
      const shape = c => ({ sha: c.sha, node_id: 'C_' + c.sha, url: 'https://api.github.com/repos/' + cl[1] + '/commits/' + c.sha,
        // Top-level author/committer: the GitHub account (simple-user, with login and type
        // such as "User" or "Bot"), or null when the commit matches none (schema commit).
        html_url: 'https://github.com/' + cl[1] + '/commit/' + c.sha, comments_url: '',
        author: c.by?.login ? { login: c.by.login, id: 1, type: c.by.type || 'User' } : null, committer: null,
        commit: { message: c.message, author: { name: c.by?.name || 'someone', date: c.date }, committer: { name: c.by?.name || 'someone', date: c.date } },
        parents: c.parent ? [{ sha: c.parent, url: 'https://api.github.com/repos/' + cl[1] + '/commits/' + c.parent }] : [] });
      gh.log.commitReads = (gh.log.commitReads || 0) + 1;
      if (cl[2]) {
        const i = at(decodeURIComponent(cl[2]) === branchOf(full) ? gh.head() : decodeURIComponent(cl[2]));
        if (i < 0) return json({ message: 'No commit found for SHA: ' + cl[2], status: '404' }, 404);
        const c = gh.history[i], before = c.parent ? gh.history[at(c.parent)].files : {}, changed = [];
        const blob = t => 'sha' + createHash('sha1').update(t).digest('hex').slice(0, 12);
        for (const f of new Set([...Object.keys(before), ...Object.keys(c.files)])) {
          const status = !(f in before) ? 'added' : !(f in c.files) ? 'removed' : before[f] !== c.files[f] ? 'modified' : null;
          if (status) changed.push({ sha: status === 'removed' ? null : blob(c.files[f]), filename: f, status, additions: 0, deletions: 0, changes: 0,
            blob_url: '', raw_url: '', contents_url: '' });
        }
        // A file removed and one added with much the same content is a move: "renamed", with previous_filename
        // (diff-entry schema). git's own measure: "The default similarity index is 50%"
        // (https://git-scm.com/docs/git-diff, -M), counted in lines, or in pieces of 64 bytes of a longer one.
        const pieces = s => { const out = new Map(); for (const x of s.match(/[^\n]{0,63}\n|[^\n]{1,64}/g) || []) out.set(x, (out.get(x) || 0) + x.length); return out; };
        const alike = (a, b) => { const x = pieces(a), y = pieces(b); let same = 0; for (const [k, n] of x) same += Math.min(n, y.get(k) || 0); return same >= Math.max(a.length, b.length) / 2; };
        for (const gone of changed.filter(f => f.status === 'removed')) {
          const same = f => f.status === 'added' && c.files[f.filename] === before[gone.filename], near = f => f.status === 'added' && alike(before[gone.filename], c.files[f.filename]);
          const moved = changed.find(same) || changed.find(near);
          if (moved) { moved.status = 'renamed'; moved.previous_filename = gone.filename; changed.splice(changed.indexOf(gone), 1); }
        }
        // "pagination link headers for the remaining files, up to a limit of 3000": page and per_page apply to files.
        const fper = Math.min(100, Number(q.get('per_page')) || 300), fpage = Math.max(1, Number(q.get('page')) || 1);
        return json({ ...shape(c), stats: { total: changed.length, additions: 0, deletions: 0 }, files: changed.slice((fpage - 1) * fper, fpage * fper) });
      }
      const from = q.get('sha') && q.get('sha') !== branchOf(full) ? at(q.get('sha')) : gh.history.length - 1;
      if (from < 0) return json({ message: 'Not Found', status: '404' }, 404);
      const per = Math.min(100, Number(q.get('per_page')) || 30), page = Math.max(1, Number(q.get('page')) || 1), list = [];
      // path: "Only commits containing this file path will be returned."
      const touches = (c, f) => { const b = c.parent ? gh.history[at(c.parent)].files : {}; return b[f] !== c.files[f]; };
      for (let c = gh.history[from]; c; c = c.parent ? gh.history[at(c.parent)] : null) if (!q.get('path') || touches(c, q.get('path'))) list.push(c);
      return json(list.slice((page - 1) * per, page * per).map(shape));
    }
    const m = p.match(/^\/repos\/([^/]+\/[^/]+)\/contents\/(.*)$/);
    if (m) {
      const path = m[2];
      if (req.method() === 'GET') {
        if (gh.empty) return json({ message: 'This repository is empty.', status: '404' }, 404);
        const ref = new URL(req.url()).searchParams.get('ref');
        // ref may name any commit ("The name of the commit/branch/tag"): the file as it was there.
        const then = ref && ref !== branchOf(full) && ref !== gh.head() ? gh.history.find(c => c.sha === ref) : null;
        if (ref && ref !== branchOf(full) && ref !== gh.head() && !then) return json({ message: 'No commit found for the ref ' + ref, status: '404' }, 404);
        if (then) {
          if (!(path in then.files)) return json({ message: 'Not Found' }, 404);
          const bytes = Buffer.from(then.files[path], 'utf-8'), sha = 'sha' + createHash('sha1').update(then.files[path]).digest('hex').slice(0, 12);
          gh.blobs[sha] = then.files[path]; gh.blobRaw[sha] = false;
          if (bytes.length > 1024 * 1024) return json({ path, sha, size: bytes.length, encoding: 'none', content: '' });   // as for the branch, above 1 MB
          return json({ path, sha, size: bytes.length, encoding: 'base64', content: bytes.toString('base64') });
        }
        if (!(path in gh.files)) return json({ message: 'Not Found' }, 404);
        // Files between 1 and 100 MB come back with an empty content and
        // encoding "none": https://docs.github.com/en/rest/repos/contents#get-repository-content
        // (checked against github/rest-api-description, "If the requested file's size is").
        const size = Buffer.byteLength(gh.files[path], gh.raw[path] ? 'latin1' : 'utf-8');
        if (size > 1024 * 1024) return json({ path, sha: gh.sha(path), size, encoding: 'none', content: '' });
        return json({ path, sha: gh.sha(path), size, encoding: 'base64',
          content: Buffer.from(gh.files[path], gh.raw[path] ? 'latin1' : 'utf-8').toString('base64') });
      }
      // https://docs.github.com/en/rest/repos/contents#delete-a-file
      // message and sha required; 404, 409, 422 documented. Which one a
      // stale sha gets is not said; 409 here, and the app treats 409 and 422 alike.
      if (req.method() === 'DELETE') {
        const b = JSON.parse(req.postData() || '{}');
        if (!b.message || !b.sha) return json({ message: 'Invalid request.' }, 422);
        if (entry.archived || (entry.permissions && !entry.permissions.push)) {
          gh.log.refusedWrites = (gh.log.refusedWrites || 0) + 1;
          return json({ message: 'Forbidden' }, 403);
        }
        if (!(path in gh.files)) return json({ message: 'Not Found' }, 404);
        if (b.sha !== gh.sha(path)) return json({ message: path + ' does not match ' + b.sha }, 409);
        delete gh.files[path];
        gh.touch(b.message, gh.self());
        gh.commits.push({ repo: m[1], path, message: b.message, branch: b.branch, token: auth, deleted: true });
        return json({ content: null, commit: { sha: gh.head() } });
      }
      if (req.method() === 'PUT') {
        const b = JSON.parse(req.postData() || '{}');
        // What GitHub answers here is not documented; any write the app
        // should never have sent is refused and counted.
        if (entry.archived || (entry.permissions && !entry.permissions.push)) {
          gh.log.refusedWrites = (gh.log.refusedWrites || 0) + 1;
          return json({ message: 'Forbidden', status: '403' }, 403);
        }
        if (!gh.empty && b.branch && b.branch !== branchOf(full)) {
          return json({ message: 'Branch ' + b.branch + ' not found', status: '404' }, 404);
        }
        const exists = path in gh.files;
        if (exists && b.sha !== gh.sha(path)) return json({ message: 'does not match' }, 409);
        // An update of a file that has gone meanwhile: 404, 409 and 422 are documented for this endpoint, not which of them this gets.
        // https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents
        if (!exists && b.sha) return json({ message: 'sha given for new file' }, gh.goneStatus);
        gh.files[path] = Buffer.from(b.content, 'base64').toString('utf-8');
        gh.empty = false;
        gh.touch(b.message, gh.self());
        gh.commits.push({ repo: m[1], path, message: b.message, branch: b.branch, token: auth });
        gh.log.lastPutHadBranch = 'branch' in b;
        return json({ content: { path, sha: gh.sha(path) } });
      }
    }
    return json({ message: 'no route: ' + p }, 404);
  });

  if (ENGINE === 'webkit') { const shut = ctx.close.bind(ctx); ctx.close = async (...x) => { await calm(); return shut(...x); }; if (opts.workers) watch(ctx, networks().filter(n => !before.includes(n))); }
  return ctx;
}

/* A page that records errors, ignoring the ones the app expects. */
// These contexts are private profiles, where WebKit keeps a cache only while a page has it open: when the last one goes, or loads
// again, the cache is closed and its contents are gone (measured in Playwright 1.57's build). Safari's ordinary profile has them on
// disk. So a blank page of the site holds them meanwhile, as the disk would.
// https://github.com/WebKit/WebKit/blob/main/Source/WebKit/NetworkProcess/storage/CacheStorageManager.cpp (removeUnusedCache)
async function holdCaches(ctx) {
  if (!ctx.holder) { ctx.holder = await ctx.newPage(); await ctx.holder.goto(origin + '/notes/icon-192.png').catch(() => {}); }
  await ctx.holder.evaluate(async () => { window.held = await Promise.all((await caches.keys()).map(name => caches.open(name))); }).catch(() => {});
}
export async function page(ctx, url = APP()) {
  const p = await ctx.newPage();
  if (ENGINE === 'webkit') for (const leave of ['reload', 'close', 'goto']) {
    const act = p[leave].bind(p); p[leave] = async (...x) => { await holdCaches(ctx); await calm(); return act(...x); };
  }
  // Requests in flight, for settle().
  p.inflight = 0; p.lastNet = Date.now();
  p.on('request', () => { p.inflight++; p.lastNet = Date.now(); });
  for (const ev of ['requestfinished', 'requestfailed']) {
    p.on(ev, () => { p.inflight = Math.max(0, p.inflight - 1); p.lastNet = Date.now(); });
  }
  p.errors = [];
  p.on('pageerror', e => p.errors.push(String(e)));
  p.on('console', m => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/404 \(Not Found\)|401 \(Unauthorized\)|net::ERR_FAILED/.test(t)) return;
    if (/Signed out/.test(t)) return;
    // WebKit notes that it ignores the viewport tag's interactive-widget, which
    // is for Android Chrome; Safari takes the visualViewport path instead.
    if (/Viewport argument key "interactive-widget" not recognized/.test(t)) return;
    p.errors.push('console: ' + t);
  });
  p.on('dialog', d => d.accept());
  await p.goto(url, { waitUntil: 'load' });
  return p;
}

/* The real CodeMirror (tests/fixtures/codemirror5) in place of the stub, for a context that has no page yet; then, once a page is
   open and before its first note, modes(p) gives it the real Markdown mode. */
export async function realEditor(ctx) {
  const read = n => readFileSync(ROOT + 'tests/fixtures/codemirror5/' + n, 'utf8');
  await ctx.route('**/codemirror/5.65.16/**', r => { const n = new URL(r.request().url()).pathname.split('/').pop();
    return r.fulfill({ contentType: n.endsWith('.css') ? 'text/css' : 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: n.startsWith('codemirror.min.') ? read(n) : '' }); });
  return p => p.evaluate(src => { (0, eval)(src); }, read('mode-xml.js') + '\n;' + read('mode-markdown.js'));
}

/* Wait for the app to settle after an action, instead of a fixed pause:
   at least 150 ms (so a check that something did NOT happen still gives it
   time, even to encode a large note), then until no page of the test (any
   tab) has had a request in flight for 120 ms. No longer than `ms`, the pause
   this replaces, unless requests are still coming and going then: a slow
   machine, which gets the time it needs. Not for time measured against the app's timers, nor
   for another tab reacting to a storage event, which makes no request. The app's own timers (autosave
   at 2 s, the status line) are longer than anything this replaces; waits
   for those stay fixed. */
export async function settle(p, ms) {
  if (p.inflight === undefined) return p.waitForTimeout(ms);
  const start = Date.now(), floor = Math.min(ms, 150);
  const tabs = () => p.context().pages().filter(x => x.inflight !== undefined);
  for (;;) {
    await p.waitForTimeout(20);
    const now = Date.now();
    if (now - start >= ms && (now - start >= ms + 5000 || tabs().every(x => now - x.lastNet >= 250))) return;
    if (now - start >= floor && tabs().every(x => x.inflight === 0 && now - x.lastNet >= 120)) return;
  }
}

/* Full sign-in through the real flow. */
export async function signIn(p, { remember = true } = {}) {
  await p.waitForSelector('#f-signin:not([disabled])');
  if (!remember) await p.check('#f-session-in');
  await Promise.all([
    p.waitForURL(u => u.toString().startsWith(APP()) && !u.search.includes('code='), { timeout: 5000 }),
    p.click('#f-signin'),
  ]);
  // Done when the sign-in is stored (the app then loads the list), not when
  // the network is quiet: between the steps of a sign-in the app computes,
  // and on a busy machine (WebKit on CI) a gap can outlast any quiet window.
  // Bounded, and not an error here: some tests sign in to see it fail.
  await p.waitForFunction(() => /"token":"[^"]/.test(localStorage.getItem('notes.config.v2') ||
    sessionStorage.getItem('notes.config.v2') || ''), null, { timeout: 5000 }).catch(() => {});
  await settle(p, 500);
}

/* Helpers used across suites. */
export const rows = p => p.$$eval('#tree .row',
  els => els.map(e => e.textContent.replace(/[▸▾]/g, '').trim()));
export const clickRow = async (p, name) => {
  // The list may still be loading on a busy machine: wait for the row (not
  // an error here; clicking a row that never comes does nothing, as before).
  await p.waitForFunction(n => [...document.querySelectorAll('#tree .row')]
    .some(e => e.textContent.replace(/[▸▾]/g, '').trim() === n), name, { timeout: 5000 }).catch(() => {});
  await p.$$eval('#tree .row', (els, n) => {
    const el = els.find(e => e.textContent.replace(/[▸▾]/g, '').trim() === n);
    if (el) el.click();
  }, name);
  await settle(p, 300);
};
export const expand = async (p, name) => {
  await p.$$eval('#tree .row.dir', (els, n) => {
    const el = els.find(e => e.textContent.replace(/[▸▾]/g, '').trim() === n);
    if (el) el.click();
  }, name);
  await settle(p, 100);
};
export const editorValue = p => p.evaluate(
  () => document.querySelector('#cm-stub, .fallback-editor')?.value ?? null);
// Until every CSS transition and animation on the page has finished (the
// phone's sheets slide for 180 ms): measure positions only after this.
export const still = p => p.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'),
  null, { timeout: 5000 }).catch(() => {});
// Notes open in Preview; switches the open note to Edit, for suites that type into it.
export const edit = p => p.evaluate(() => { if (document.body.classList.contains('preview-view')) readView(false); });
export const setEditor = (p, v) => p.evaluate(v => {
  if (document.body.classList.contains('preview-view')) readView(false);
  const ta = document.querySelector('#cm-stub, .fallback-editor');
  ta.value = v; ta.dispatchEvent(new Event('input', { bubbles: true }));
}, v);
// N37: checklists are ticked, edited and removed in Preview. Opens a note
// (unless it is open already) and switches to Preview.
export const preview = async (p, path) => {
  if (path) {
    if (await p.evaluate(path => current?.path !== path, path)) await p.evaluate(path => openFile(path), path);
    await p.waitForFunction(path => current?.path === path, path);
  }
  if (!await p.evaluate(() => document.body.classList.contains('preview-view'))) await p.click('#btn-preview');
  await p.waitForFunction(() => document.body.classList.contains('preview-view'));
};
// Opens a note, replaces its text and presses Save (for suites that only
// need a write to happen, now that there is no "Add a task" box).
export const saveNote = async (p, path, text) => {
  if (await p.evaluate(path => current?.path !== path, path)) await p.evaluate(path => openFile(path), path);
  await p.waitForFunction(path => current?.path === path, path);
  await setEditor(p, text);
  await p.click('#btn-save');
};
// N38: Rename, Delete, Outline and Tags live in the note's ⋯ menu.
export const noteAction = async (p, id, opts) => {
  await p.click('#btn-more', opts);
  await p.click(id, opts);
};
// Whether an action is offered in the ⋯ menu (open or not).
export const inMenu = (p, id) => p.evaluate(id => {
  const el = document.querySelector(id), more = document.getElementById('btn-more');
  return !!el && !el.hidden && getComputedStyle(el).display !== 'none' && !more.hidden && getComputedStyle(more).display !== 'none';
}, id);
// N38: a task's Edit, Move up, Move down and Remove live in its ⋯ menu.
export const taskAction = async (p, name) => {
  await p.evaluate(name => {
    const item = [...document.querySelectorAll('#pin-list .task-menu button')].find(b => b.getAttribute('aria-label') === name);
    if (item && item.closest('.task-menu').hidden) item.closest('.task-tools').querySelector('.task-more').click();
  }, name);
  await p.locator('#pin-list .task-menu:not([hidden])').getByRole('menuitem', { name, exact: true }).click();
};
// The New note dialog. A typed path is taken from the top level, as the old
// prompt did; `folder` picks a folder in the dialog instead.
export const newNote = async (p, name, folder = '') => {
  if (await p.evaluate(() => innerWidth <= 820 && !document.body.classList.contains('tree-open'))) { await p.click('#btn-tree'); await still(p); }   // on a phone it is in the Files sheet
  await p.click('#btn-new');
  await p.waitForSelector('#new-note[open]');
  if (name == null) { await p.click('#nn-cancel'); return; }
  await p.selectOption('#nn-folder', folder);
  await p.fill('#nn-name', name);
  await p.press('#nn-name', 'Enter');
};
// Rename or move through its dialog, typing a path from the top level as the
// old prompt took it. Returns the dialog's reason when it refuses (and closes
// it), or '' when the move was asked for.
export const moveNote = async (p, target) => {
  await noteAction(p, '#btn-rename');
  await p.waitForSelector('#new-note[open]');
  await p.selectOption('#nn-folder', '');
  await p.fill('#nn-name', target);
  if (await p.isDisabled('#nn-go')) { const said = await p.textContent('#nn-path'); await p.click('#nn-cancel'); return said; }
  await p.press('#nn-name', 'Enter');
  return '';
};
// Ticks or unticks the Preview checkbox whose task text is `name`.
export const tick = (p, name) => p.getByRole('checkbox', { name, exact: true }).click();
// Fixture setup for persisted pin lists; pin/unpin UI is covered by pinned-tree.
export const setPins = (p, pins) => p.evaluate(pins => {
  cfg.pins = pins.split(',').map(p=>p.trim().replace(/^\/+/, '')).filter(Boolean);
  saveCfg(); persist(UI_KEY,ui); drawPinTabs(); drawPins();
}, pins);
export const status = p => p.evaluate(() => document.getElementById('status').textContent);
export const dialogOpen = p => p.evaluate(() => document.getElementById('settings').open);
export const stored = p => p.evaluate(() => ({
  local: localStorage.getItem('notes.config.v2'),
  session: sessionStorage.getItem('notes.config.v2'),
}));
