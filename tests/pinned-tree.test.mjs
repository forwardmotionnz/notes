import * as H from './harness.mjs';
const t=H.suite('pinned-tree');
await H.start();
for (const width of [1280,390]) {
 const gh=H.fakeGitHub({files:{'todo.md':'# Tasks\n- [ ] One\n','notes.md':'# Notes\n'}});
 const ctx=await H.context(gh,{viewport:{width,height:844}}),p=await H.page(ctx);
 await H.signIn(p);p.setDefaultTimeout(5000);
 t.check(`${width}: old sheet button and Settings field removed`,await p.locator('#btn-pins, #f-pins').count()===0);
 t.check(`${width}: pinned entries live above the file tree`,await p.evaluate(()=>document.querySelector('#sidebar #pin-tabs')!==null));
 if (!await p.locator('#sidebar #pin-tabs').count()) {await ctx.close();continue;}
 if(width===390)await p.click('#btn-tree');
 await p.locator('#pin-tabs button').first().click();
 await p.waitForFunction(()=>current?.path==='todo.md');
 // N37: a pinned note is a shortcut; it opens like any note (in Preview).
 t.check(`${width}: pinned note opens like any note and closes Files`,await p.locator('#preview').isVisible()&&await p.evaluate(()=>!document.body.classList.contains('tree-open')));
 t.check(`${width}: its shortcut is marked as the open note`,await p.getAttribute('#pin-tabs button >> nth=0','aria-current')==='true');
 await H.preview(p);
 await p.locator('#pin-list input').first().check();
 await p.waitForFunction(()=>!pinBusy['todo.md']);
 t.check(`${width}: task tick commits the right note`,gh.files['todo.md'].includes('[x] One'));
 await p.click('#btn-preview');
 t.check(`${width}: Edit exposes Markdown`,await p.locator('#editor-pane').isVisible());
 await p.click('#btn-pin');
 t.check(`${width}: unpin removes only the local pin`,await p.locator('#pin-tabs button').count()===0 && gh.files['todo.md'].includes('[x] One'));
 await p.click('#btn-pin');
 // Since N15 a Markdown note is pinned by a property in the note itself (the
 // owner's request), no longer only in this browser's settings.
 await p.waitForFunction(()=>!saving);
 t.check(`${width}: pin toggle is pressed and persisted`,await p.getAttribute('#btn-pin','aria-pressed')==='true' && /^---\npinned: true\n---\n/.test(gh.files['todo.md']));
 t.check(`${width}: pin location is explained`,/every device/i.test(await p.textContent('#pin-help')));
 const commits=gh.commits.length;
 await p.reload();await p.waitForFunction(()=>current?.path==='todo.md');
 t.check(`${width}: pin survives reload without further repository writes`,await p.locator('#pin-tabs button').count()===1 && gh.commits.length===commits);
 await ctx.close();
}
{
 // N37 review: the shortcut is marked only while its note is open.
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n'}});
 const ctx=await H.context(gh),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await H.setPins(p,'todo.md');await p.locator('#pin-tabs button').first().click();await p.waitForFunction(()=>current?.path==='todo.md');
 t.check('open pinned note: its shortcut is marked',await p.locator('#pin-tabs button.active[aria-current="true"]').count()===1);
 await p.evaluate(()=>closeNoteTab('todo.md'));await p.waitForFunction(()=>current===null);
 t.check('closed: no shortcut is marked',await p.locator('#pin-tabs button.active, #pin-tabs button[aria-current]').count()===0);
 p.removeAllListeners('dialog');p.on('dialog',d=>d.type()==='prompt'?d.accept('fresh'):d.accept());
 await p.locator('#pin-tabs button').first().click();await p.waitForFunction(()=>current?.path==='todo.md');
 await H.newNote(p, 'fresh');await p.waitForFunction(()=>current?.path==='fresh.md');
 t.check('a new note: the shortcut is no longer marked',await p.locator('#pin-tabs button.active, #pin-tabs button[aria-current]').count()===0);
 await ctx.close();
}
{
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n','other.md':'- [ ] B\n'}});
 const ctx=await H.context(gh),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await H.setPins(p,'todo.md, other.md');
 await p.evaluate(()=>openFile('other.md'));await p.evaluate(()=>openFile('todo.md'));
 await p.evaluate(()=>resetNoteReads());   // not on the device (N62): GitHub is the only place it can come from
 await p.route('**/contents/other.md?*',r=>r.fulfill({status:503,body:'{}'}));
 await p.locator('#pin-tabs button').nth(1).click();
 await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('temporarily unavailable'));
 t.check('failed pin selection keeps the open note and its shortcut',await p.evaluate(()=>current.path==='todo.md' && document.querySelector('#crumb').textContent.includes('todo.md') && document.querySelector('#pin-tabs .active')?.textContent==='todo.md'));
 await ctx.close();
}
{
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n'}});
 const ctx=await H.context(gh),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await p.evaluate(()=>openFile('todo.md'));await H.setEditor(p,'MY RECOVERABLE WORDS');
 gh.files['todo.md']='x'.repeat(1100*1024);await p.reload();
 await p.waitForFunction(()=>current?.path==='todo (unsaved copy).md');
 t.check('rescued draft is visible in source after reload',await p.locator('#editor-pane').isVisible() && (await H.editorValue(p))==='MY RECOVERABLE WORDS');
 await ctx.close();
}
// N37 retired the Tasks switch (showTasks) and its save-before-switching
// race; Preview is the one checklist view, so the same guarantees are
// checked there: unsaved edits lock the checklist rather than hide, and a
// slow checklist save never replaces a newer selection.
{
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n'}});
 const ctx=await H.context(gh),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await p.evaluate(()=>openFile('todo.md'));await H.setEditor(p,'- [ ] A\nMY UNSAVED WORDS');
 await p.route('**/contents/todo.md',r=>r.request().method()==='PUT'?r.fulfill({status:503,body:'{}'}):r.fallback());
 await p.click('#btn-save');await p.waitForFunction(()=>!saving);
 await H.preview(p);
 t.check('after a failed save Preview shows the edits but locks the checklist',(await p.textContent('#preview')).includes('MY UNSAVED WORDS') && await p.locator('#pin-list input:enabled').count()===0 && /Save or resolve/.test(await p.textContent('#preview')));
 await p.click('#btn-preview');
 t.check('and Edit still has them',await p.locator('#editor-pane').isVisible() && (await H.editorValue(p)).includes('MY UNSAVED WORDS'));
 await ctx.close();
}
{
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n'}});
 const ctx=await H.context(gh),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await H.preview(p,'todo.md');
 let release,entered;const gate=new Promise(r=>release=r),requested=new Promise(r=>entered=r);
 await p.route('**/contents/todo.md',async r=>{if(r.request().method()==='PUT'){entered();await gate;}await r.fallback();});
 gh.files['Elsewhere.md']='A different note';
 await H.tick(p,'A');await requested;
 await p.evaluate(()=>openFile('Elsewhere.md'));await p.waitForFunction(()=>current?.path==='Elsewhere.md');
 release();await p.waitForFunction(()=>!Object.keys(pinBusy).length);
 t.check('a slow checklist save cannot replace a newer selection',await p.evaluate(()=>current.path==='Elsewhere.md'&&document.body.classList.contains('preview-view')&&editor.getValue()==='A different note'&&document.getElementById('pin-list').textContent.trim()==='A different note') && gh.files['todo.md']==='- [x] A\n');
 await ctx.close();
}
{
 // UX review, 2026-12-23: every new browser listed todo.md as pinned, in repositories that have no such file.
 const gh=H.fakeGitHub({files:{'Home.md':'# Home\n','Plan.md':'# Plan\n'}}),ctx=await H.context(gh),p=await H.page(ctx),names=()=>p.$$eval('#pin-tabs button',b=>b.map(x=>x.textContent));
 await H.signIn(p);p.setDefaultTimeout(5000);await p.waitForFunction(()=>treeState==='ok');
 t.check('no shortcut for a file the repository does not have',(await names()).length===0,JSON.stringify(await names()));
 await H.setPins(p,'Plan.md, gone.md');
 t.check('a pin whose note is there still shows, one deleted elsewhere does not',(await names()).join()==='Plan.md',JSON.stringify(await names()));
 await p.evaluate(()=>startNote('gone.md','typed here'));await p.waitForFunction(()=>current?.path==='gone.md');
 t.check('once something is written there, unsaved, its shortcut shows',(await names()).join()==='Plan.md,gone.md',JSON.stringify(await names()));
 await H.setEditor(p,'words kept as a draft');await p.route('**/contents/gone.md',r=>r.request().method()==='PUT'?r.abort():r.fallback());
 await p.evaluate(()=>openFile('Home.md'));await p.waitForFunction(()=>current?.path==='Home.md');
 t.check('and it stays while the draft does, with another note open',(await names()).includes('gone.md')&&await p.evaluate(()=>!!readDraft('gone.md')),JSON.stringify(await names()));
 await ctx.close();
}
{
 // The list failed to load: whether the note is there is not known, so its shortcut stays.
 const gh=H.fakeGitHub({files:{'todo.md':'- [ ] A\n','Home.md':'# Home\n'}}),ctx=await H.context(gh),p=await H.page(ctx);
 await ctx.route('**/git/trees/**',r=>r.abort());await H.signIn(p);p.setDefaultTimeout(5000);await p.waitForFunction(()=>treeState==='failed'||treeState==='error'||/could not load/i.test(document.getElementById('tree').textContent));
 t.check('when the file list could not load, pins stay within reach',await p.locator('#pin-tabs button',{hasText:'todo.md'}).count()===1);
 await ctx.close();
}
{
 // Fresh review of N58: until the list was read again after a rename, or after a new note's first save, a pinned note's shortcut went.
 const gh=H.fakeGitHub({files:{'Plan.md':'---\npinned: true\n---\n# Plan\n','Home.md':'# Home\n'}}),ctx=await H.context(gh),p=await H.page(ctx);p.setDefaultTimeout(6000);
 await H.signIn(p);await p.waitForFunction(()=>treeState==='ok'&&!pinScanning);const names=()=>p.$$eval('#pin-tabs button',b=>b.map(x=>x.textContent.trim()));
 await p.evaluate(()=>openFile('Plan.md'));await p.waitForFunction(()=>current?.path==='Plan.md');await p.route('**/git/trees/main*',r=>r.abort());   // the list; since N64 a rename itself reads the tree of the commit it stands on
 await p.evaluate(()=>moveCurrent(current,'Trip plan.md'));await p.waitForFunction(()=>current?.path==='Trip plan.md'&&!moving);await H.settle(p,400);
 t.check('a renamed note keeps its shortcut while the list cannot be read',(await names()).join()==='Trip plan.md'&&!!gh.files['Trip plan.md'],JSON.stringify(await names()));
 await p.evaluate(()=>startNote('Fresh.md','---\npinned: true\n---\n# Fresh\n'));await H.setEditor(p,'---\npinned: true\n---\n# Fresh\n\nWords.\n');await p.click('#btn-save');await p.waitForFunction(()=>!saving&&!dirty());await H.settle(p,400);
 t.check('and so does a new pinned note just saved',(await names()).includes('Fresh.md')&&!!gh.files['Fresh.md'],JSON.stringify(await names()));
 await ctx.close();
}
await H.stop();t.finish();
