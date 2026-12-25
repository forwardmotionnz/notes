/*
  Lets Padgit itself open without a signal. index.html starts this where a copy
  of the notes is kept on the device; without this file the app works as ever,
  but needs a signal to open.

  It keeps the app's page, and the libraries that page names, each only if it
  has the hash the page asks for. Nothing of yours: your notes are in
  "padgit-notes" (see PRIVACY.md), which this file never opens. Whatever else
  is asked for, from GitHub or the sign-in, passes by here untouched.
*/
const HOME = registration.scope, NAME = "padgit-app " + HOME; // another copy of Padgit on the same site keeps its own
const CDN = "https://cdnjs.cloudflare.com/";

const kept = url => caches.match(url, { cacheName: NAME }).catch(() => {}); // a store that cannot be read is an empty one

/* Not all of the page: a connection broke off in the middle, and no browser can always tell. */
const cut = page => page.includes(CDN) && !page.trimEnd().endsWith("</html>");

/* The page as the site has it now, with all it needs, in place of the one before. */
async function keep(answer) {
	const page = await answer.text(), box = await caches.open(NAME);
	const needs = new Map([...page.matchAll(RegExp('"(' + CDN + '[^"\\s]+)"(?: integrity="([^"]+)")?', "g"))].map(m => [m[1], m[2]]));
	if (!needs.size || cut(page)) return; // not the app: an error, a notice; or not all of it
	await Promise.all([...needs].map(async ([url, integrity]) => {
		if (!await box.match(url)) await box.put(url, await fetch(url, { integrity, referrerPolicy: "no-referrer" }));
	}));
	// Only now, so that a page is never kept without its libraries; and without the address it was asked for by.
	const old = await box.match(HOME);
	if (!old || await old.text() !== page) await box.put(HOME, new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
	for (const had of await box.keys()) if (had.url !== HOME && !needs.has(had.url)) await box.delete(had);
}

/* What the site answers, so that a new version is there at once; the page kept here if there is no answer, or not all of it, in 3 seconds. */
async function newest(net) {
	const whole = net.then(async answer => cut(await answer.clone().text()) ? null : answer);
	const late = new Promise(done => { setTimeout(done, 3000); }).then(() => kept(HOME)).then(page => page || net);
	const answer = await Promise.race([whole, late]).catch(() => null);
	return answer && answer.status < 500 ? answer : await kept(HOME) || net;
}

addEventListener("install", e => { skipWaiting(); e.waitUntil(fetch(HOME).then(keep)); });

addEventListener("fetch", e => {
	const url = e.request.url.split("#")[0]; // behind the # is the name of the open note
	// An address with a question mark is GitHub's answer to a sign-in, or the demo: it passes by.
	if (url === HOME || url === HOME + "index.html") {
		const net = fetch(e.request);
		e.waitUntil(net.then(answer => keep(answer.clone())).catch(() => {}));
		e.respondWith(newest(net));
	} else if (url.startsWith(CDN)) e.respondWith(kept(url).then(file => file || fetch(e.request)));
});
