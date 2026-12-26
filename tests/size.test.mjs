/* index.html stays under the owner's size limit: 320 KB (raised on 2026-12-25, when N58 to N67 had filled the 300 KB of 2026-10-07; before
   that 250 KB, raised from 150 KB, then 200 KB on 2026-09-27). One file, no build step: this is what every visit loads. */
import { readFileSync, statSync } from 'node:fs';
import * as H from './harness.mjs';

const t = H.suite('size');
const LIMIT = 320 * 1024;
const size = statSync(new URL('../index.html', import.meta.url)).size;
t.check(`index.html is under 320 KB`, size < LIMIT, `${size} of ${LIMIT} bytes`);
// One file is one room: a second function of the same name takes the place of the first without a word, wherever that is called.
const names = [...readFileSync(new URL('../index.html', import.meta.url), 'utf-8').matchAll(/^(?:(?:async )?function|var|let|const) ([\w$]+)/gm)].map(m => m[1]), twice = names.filter((n, i) => names.indexOf(n) !== i);
t.check('no name is given twice', names.length > 500 && !twice.length, names.length + ' names, twice: ' + twice.join(', '));
t.finish();
