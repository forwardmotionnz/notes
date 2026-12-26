import * as H from './harness.mjs';
const t=H.suite('preview');
await H.start();
const source='---\ntitle: <img src=x onerror=alert(1)>\n---\n# Heading\n\n| A | B |\n| - | - |\n| one | two |\n\n- [x] Done\n- [ ] Next\n\n```js\n<script>alert(1)</script>\n```\n\n[[Other|Read other]]\n\n[Unsafe](javascript:alert(1))\n\n<img src="https://evil.test/leak" onerror="window.pwned=1"><iframe src="https://evil.test"></iframe><svg onload="window.pwned=1"></svg><form><input name="cfg"></form>\n';
for(const noCdn of [false,true]) {
 const note=source+'\n<p onerror="window.pwned=1">Hostile paragraph</p>\n';
 const gh=H.fakeGitHub({files:{'note.md':note,'Other.md':'# Other','Empty.md':''}});
 const ctx=await H.context(gh,{noCdn}),p=await H.page(ctx);await H.signIn(p);p.setDefaultTimeout(5000);
 await p.evaluate(()=>openFile('note.md'));
 const present=await p.locator('#btn-preview').count();t.check('preview toggle exists',present===1);
 if(!present){await ctx.close();continue;}
 const commits=gh.commits.length;
 // Notes open in Preview; without its libraries, in Edit.
 t.check(noCdn?'without the libraries a note opens in Edit':'a note opens in Preview',await p.evaluate(()=>document.body.classList.contains('preview-view'))===!noCdn&&await p.locator('#editor-pane').isVisible()===noCdn);
 await H.preview(p);
 if(noCdn){t.check('unavailable CDN explains fallback',/unavailable/i.test(await p.textContent('#preview')));}
 else {
 t.check('headings and table render',await p.locator('#preview h1').count()===1&&await p.locator('#preview td').count()===2);
 t.check('frontmatter shown as text', (await p.textContent('#preview .frontmatter')).includes('<img src=x'));
 t.check('tasks are editable in Preview',await p.locator('#preview input[type=checkbox]:enabled').count()===2);
 t.check('code stays literal',(await p.textContent('#preview pre code')).includes('<script>'));
 // N38: the app's own icons (an <svg class="i"> holding one <use href="#i-name">) are allowed; any other svg is not.
 t.check('dangerous markup and images absent',await p.evaluate(()=>[...document.querySelectorAll('#preview script,#preview iframe,#preview svg,#preview form,#preview img,#preview [onerror],#preview a[href^="javascript:"]')].filter(e=>!(e.localName==='svg'&&e.getAttribute('class')==='i'&&e.getAttribute('viewBox')==='0 0 24 24'&&e.attributes.length===3&&e.children.length===1&&e.firstElementChild.localName==='use'&&e.firstElementChild.attributes.length===1&&/^#i-[a-z]+$/.test(e.firstElementChild.getAttribute('href')||''))).length)===0);
 t.check('payload never executes',await p.evaluate(()=>!window.pwned));
 }
 await p.click('#btn-preview');
 t.check('source preserved without writes',(await H.editorValue(p))===note&&gh.commits.length===commits);
 await H.setEditor(p,source+'\n## Draft heading');await p.click('#btn-preview');
 if(!noCdn)t.check('preview includes unsaved draft',await p.locator('#preview h2').textContent()==='Draft heading');
 t.check('draft remains recoverable',await p.evaluate(()=>dirty()&&!!readDraft(current.path)));
 if(!noCdn){await p.getByRole('link',{name:'Read other',exact:true}).click();await p.waitForFunction(()=>current?.path==='Other.md');t.check('wikilink follows existing resolver',await p.locator('#preview').isVisible()&&(await p.textContent('#pin-list')).trim()==='Other');
  await p.evaluate(()=>openFile('Empty.md'));t.check('an empty note opens in Edit',await p.locator('#editor-pane').isVisible()&&!await p.evaluate(()=>document.body.classList.contains('preview-view')));}
 await ctx.close();
}
{
 // Found while testing N60: a note read before, and changed since by an agent or another device, showed its old text in Preview when it was
 // opened again (Edit held the new text), and a tick there was refused.
 const gh=H.fakeGitHub({files:{'Log.md':'# Log\n\n- [ ] old task\n','Other.md':'# Other\n\nText.\n'}}),ctx=await H.context(gh),p=await H.page(ctx);p.setDefaultTimeout(6000);await H.signIn(p);await p.waitForFunction(()=>treeState==='ok'&&!pinScanning);
 await H.preview(p,'Log.md');await H.preview(p,'Other.md');gh.files['Log.md']='# Log\n\n- [ ] new task\n- [ ] old task\n';await H.preview(p,'Log.md');
 await p.waitForFunction(()=>/new task/.test(document.getElementById('pin-list').textContent)).catch(()=>{});   // the device's copy comes first (N62)
 t.check('a note changed elsewhere since it was read shows its new text when opened again',/new task/.test(await p.textContent('#pin-list')),await p.textContent('#pin-list'));
 await H.tick(p,'old task');await p.waitForFunction(()=>!Object.keys(pinBusy).length&&!pinReading['Log.md']&&!saving);
 t.check('and a tick there is saved to it',gh.files['Log.md']==='# Log\n\n- [ ] new task\n- [x] old task\n',gh.files['Log.md']);
 await ctx.close();
}
await H.stop();t.finish();
