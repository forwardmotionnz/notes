// Runner fixture (WebKit only): the engine's network process falls over while a page is open, in the first run or in every one, and then a
// check fails (FELL=check), the suite breaks off (FELL=break) or waits for ever (FELL=wait); or a check fails and nothing has fallen over (FELL=no).
import * as H from '../../harness.mjs';

const t = H.suite('fell'), { FELL, EVERY, NOTES_TEST_AGAIN } = process.env, now = FELL !== 'no' && (EVERY || !NOTES_TEST_AGAIN);
await H.start();
const c = await H.context(H.fakeGitHub(), { workers: true }), [mine] = H.networks(), other = await H.context(H.fakeGitHub(), { workers: true }), p = await H.page(c);
await other.close();   // a network process that ends because its context was closed is no reason
if (now) process.kill(mine, 'SIGKILL');
if (now && FELL === 'break') await p.waitForFunction(() => window.never, null, { timeout: 300 });
if (now && FELL === 'wait') await p.evaluate(() => new Promise(() => {}));
if (now) await new Promise(r => setTimeout(r, 1500));   // a check that fails for it has waited for an answer
t.check('a check', !now && FELL !== 'no');
await H.stop(); t.finish();
