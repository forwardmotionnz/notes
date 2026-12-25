/* index.html stays under the owner's size limit: 320 KB (raised on 2026-12-25, when N58 to N67 had filled the 300 KB of 2026-10-07; before
   that 250 KB, raised from 150 KB, then 200 KB on 2026-09-27). One file, no build step: this is what every visit loads. */
import { statSync } from 'node:fs';
import * as H from './harness.mjs';

const t = H.suite('size');
const LIMIT = 320 * 1024;
const size = statSync(new URL('../index.html', import.meta.url)).size;
t.check(`index.html is under 320 KB`, size < LIMIT, `${size} of ${LIMIT} bytes`);
t.finish();
