/* The runner runs every suite in every engine, and never passes by skipping one. */
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import * as H from './harness.mjs';

const t = H.suite('runner');
const root = new URL('../', import.meta.url);
const run = (args, env = {}) => spawnSync(process.execPath, ['tests/run.mjs', ...args],
  { cwd: root, env: { ...process.env, ...env }, encoding: 'utf-8', timeout: 60000 });

const listed = run(['--list']);
const files = readdirSync(new URL('tests/', root)).filter(f => f.endsWith('.test.mjs')).sort();
const got = listed.stdout.trim().split('\n').map(l => l.trim()).filter(Boolean);
t.check('every suite file is run, found by itself', listed.status === 0 &&
  JSON.stringify(got.slice().sort()) === JSON.stringify(files), listed.stdout + listed.stderr);
t.check('the policy suite runs first (it prints the hash to fix)', got[0] === 'csp.test.mjs', got[0]);

const both = run(['--engines']);
t.check('with no engine named, both run', both.stdout.trim() === 'chromium webkit', both.stdout + both.stderr);

const flag = run(['webkit', '--list']);
t.check('an option it does not understand is refused, not ignored', flag.status === 2 &&
  run(['--webkit']).status === 2, flag.stdout + flag.stderr);

const bad = run(['firefoxx']);
t.check('an unknown engine is refused, not ignored', bad.status !== 0 && /unknown engine/i.test(bad.stdout + bad.stderr),
  bad.stdout + bad.stderr);

// An engine that is not installed fails the run and says how to fix it.
const missing = run(['webkit'], { PLAYWRIGHT_BROWSERS_PATH: '/nonexistent-browsers' });
const said = missing.stdout + missing.stderr;
t.check('a missing engine fails the run', missing.status !== 0, said);
t.check('naming the fix', /npx playwright install --with-deps webkit/.test(said), said);
t.check('and running nothing that could look like a pass', !/passed/.test(said), said);

// A suite that fails, or dies before reporting, fails the whole run, and
// every suite still runs.
// In the engine this run has: the other may not be installed (CI installs one).
const here = process.env.NOTES_TEST_ENGINE || 'chromium';
const focused = run([here, '--dir', 'tests/fixtures/runner', '--suite', 'ok']);
t.check('a focused run executes only the named suite and labels its scope', focused.status === 0 &&
  /ok \[.*\]: 1\/1 passed/.test(focused.stdout) && !focused.stdout.includes('── bad.') &&
  !focused.stdout.includes('── crash.') && /Focused: 1 of 3 suites/.test(focused.stdout), focused.stdout + focused.stderr);
const selectedFailure = run([here, '--dir', 'tests/fixtures/runner', '--suite', 'ok', '--suite', 'bad']);
t.check('a failure in a selected suite still fails the run', selectedFailure.status === 1 &&
  /FAILED: bad.test.mjs/.test(selectedFailure.stdout) && !selectedFailure.stdout.includes('── crash.'),
  selectedFailure.stdout + selectedFailure.stderr);
t.check('unknown and empty suite selections fail instead of running nothing',
  run([here, '--suite', 'typo']).status === 2 && run([here, '--suite']).status === 2 &&
  run([here, '--suite', '']).status === 2);
t.check('invalid selections cannot become a partial or misleading listing',
  run(['--list', '--suite', 'csp', '--suite', 'typo']).status === 2 &&
  run(['--engines', '--suite', 'typo']).status === 2 &&
  run([here, '--suite', 'draft*']).status === 2 &&
  run([here, '--suite', '../tests/csp']).status === 2);
t.check('an empty suite directory fails instead of reporting success',
  run([here, '--dir', 'tests/fixtures']).status === 2);
const duplicate = run([here, '--dir', 'tests/fixtures/runner', '--suite', 'ok', '--suite', 'ok.test.mjs']);
t.check('duplicate suite names execute once', duplicate.status === 0 &&
  (duplicate.stdout.match(/── ok.test.mjs/g) || []).length === 1, duplicate.stdout + duplicate.stderr);
const selectedList = run(['--list', '--suite', 'csp']);
t.check('list accepts the same exact suite selection', selectedList.status === 0 &&
  selectedList.stdout.trim() === 'csp.test.mjs', selectedList.stdout + selectedList.stderr);
// CI runs the suites in halves: together they must be every suite, each once, and one half must not read like the whole.
const halves = [1, 2].map(i => run(['--list', '--part', i + '/2']).stdout.trim().split('\n'));
t.check('two halves together are every suite, each once, and about as many in each', JSON.stringify(halves.flat().sort()) === JSON.stringify(files) &&
  Math.abs(halves[0].length - halves[1].length) < 2 && halves[0][0] === 'csp.test.mjs', JSON.stringify(halves));
const half = run([here, '--dir', 'tests/fixtures/runner', '--suite', 'ok', '--part', '1/1']), other = [1, 2, 3].map(i => run([here, '--dir', 'tests/fixtures/runner', '--part', i + '/3']));
t.check('a part runs its own suites only, says that it is a part, and fails if one of them does', half.status === 0 && other.filter(r => r.status === 1).length === 2 &&
  other.every((r, i) => (r.stdout.match(/^── /gm) || []).length === 1 && r.stdout.startsWith(`Part ${i + 1}/3: 1 of 3 suites`) && !/All \d+ suites passed/.test(r.stdout)) &&
  /Part \d\/3: 1 suites passed/.test(other.find(r => r.status === 0)?.stdout), other.map(r => r.stdout + r.stderr).join('\n'));
t.check('a part that does not exist, or has nothing in it, fails instead of running nothing', ['0/2', '3/2', '1', 'x/2', '1/2/3', '--jobs'].every(x => run([here, '--part', x]).status === 2) &&
  run([here, '--part']).status === 2 && run([here, '--dir', 'tests/fixtures/runner', '--part', '4/4']).status === 2);
const fx = run([here, '--dir', 'tests/fixtures/runner']);
const fxOut = fx.stdout + fx.stderr;
t.check('a failing suite fails the run', fx.status === 1 && new RegExp(`FAILED: .*bad\\.test\\.mjs \\[${here}\\]`).test(fxOut), fxOut);
t.check('so does one that crashes before reporting', new RegExp(`FAILED: .*crash\\.test\\.mjs \\[${here}\\]`).test(fxOut), fxOut);
t.check('and the rest still run', new RegExp(`ok \\[${here}\\]: 1/1 passed`).test(fxOut), fxOut);
// Several at once: each suite's output still comes out in one piece.
t.check('run in parallel, each suite\'s output stays together',
  new RegExp(`── bad\\.test\\.mjs \\[${here}\\] ──\\nbad \\[${here}\\]: 0/1 passed`).test(fxOut) &&
  new RegExp(`── ok\\.test\\.mjs \\[${here}\\] ──\\nok \\[${here}\\]: 1/1 passed`).test(fxOut), fxOut);
const one = run([here, '--dir', 'tests/fixtures/runner', '--jobs', '1']);
t.check('one at a time gives the same verdict', one.status === 1 && /FAILED: .*bad.*crash|FAILED: .*crash.*bad/.test(one.stdout));
t.check('--jobs must be a whole number from 1', run([here, '--jobs', '0']).status === 2 && run([here, '--jobs', 'x']).status === 2);
t.check('the fixtures are not part of the real suite', !run(['--list']).stdout.includes('bad.test.mjs'));

// The harness launches the engine it is told to: in the WebKit run this is
// what proves the suite really ran in WebKit.
await H.start();
t.check(`the harness launches ${H.engine()} when told to`, H.launched() === (process.env.NOTES_TEST_ENGINE || 'chromium'),
  `${process.env.NOTES_TEST_ENGINE} -> ${H.launched()}`);
await H.stop();
const wrong = spawnSync(process.execPath, ['-e', "import('./tests/harness.mjs').then(H => H.start()).then(() => process.exit(0), e => { console.log(String(e)); process.exit(3); })"],
  { cwd: root, env: { ...process.env, NOTES_TEST_ENGINE: 'netscape' }, encoding: 'utf-8', timeout: 60000 });
t.check('and refuses one it does not know', wrong.status === 3 && /netscape/.test(wrong.stdout), wrong.stdout + wrong.stderr);

// Playwright's WebKit for Linux can fall over by itself (see calm in the harness): only then does a suite start again, and it says so.
if (here === 'webkit' && process.platform === 'linux') {
  const fell = env => new Promise(done => { const child = spawn(process.execPath, ['tests/run.mjs', here, '--dir', 'tests/fixtures/again'], { cwd: root, env: { ...process.env, ...env } }); let out = ''; child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; }); child.on('close', code => done({ code, out, again: out.split('Once more from the beginning').length - 1 })); });
  const [check, off, wait, every, no] = await Promise.all([{ FELL: 'check' }, { FELL: 'break' }, { FELL: 'wait' }, { FELL: 'check', EVERY: '1' }, { FELL: 'no' }].map(fell));
  t.check('the engine fell over and a check failed: the suite starts again, and says so', check.code === 0 && check.again === 1 && /fell \[webkit\]: 0\/1 passed[^]*fell \[webkit\]: 1\/1 passed/.test(check.out), check.out);
  t.check('the same when the suite breaks off', off.code === 0 && off.again === 1 && /TimeoutError[^]*fell \[webkit\]: 1\/1 passed/.test(off.out), off.out);
  t.check('and when it waits for an answer that never comes', wait.code === 0 && wait.again === 1 && /beginning[^]*fell \[webkit\]: 1\/1 passed/.test(wait.out), wait.out);
  t.check('twice at most: then the run fails', every.code === 1 && every.again === 2 && /FAILED: fell\.test\.mjs/.test(every.out), every.out);
  t.check('a failure without that stands at once', no.code === 1 && !no.again && /FAILED: fell\.test\.mjs/.test(no.out), no.out);
}

t.finish();
