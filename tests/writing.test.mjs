/* N61: help with writing. Lists and quotes that carry on when Enter is pressed, items that move in and out with Tab, and the notes to
   choose from after [[. Each case is the text before a key and after it, with ¦ where the cursor is (‹ and › around a selection). */
import * as H from './harness.mjs';
const t = H.suite('writing'); await H.start();

const ONE_TO_TEN = Array.from({ length: 10 }, (_, i) => `${i + 1}. n\n`).join('');
const ENTER = [
  ['a bullet carries on', '- a¦', '- a\n- ¦'], ['with its own mark', '* a\n+ b¦', '* a\n+ b\n+ ¦'],
  ['a number goes up', '1. a¦', '1. a\n2. ¦'], ['past ten, with its own mark', '9) a¦', '9) a\n10) ¦'],
  ['a ticked task is followed by an empty one', '- [x] a¦', '- [x] a\n- [ ] ¦'],
  ['between two tasks', '- [ ] a¦\n- [ ] b', '- [ ] a\n- [ ] ¦\n- [ ] b'],
  ['in the middle, the rest goes to the new item', '- one¦ two', '- one\n- ¦two'],
  ['before the mark, a bare line', '¦- a', '\n¦- a'],
  ['an empty item ends the list', '- a\n- ¦', '- a\n¦'], ['an empty task too', '- [ ] a\n- [ ] ¦\n\nWords.', '- [ ] a\n¦\n\nWords.'],
  ['and those after it still count on', '1. a\n2. ¦\n3. b', '1. a\n¦\n2. b'], ['in a quote as well', '> 1. a\n> 2. ¦\n> 3. b', '> 1. a\n> ¦\n> 2. b'],
  ['an indented one with nothing above it ends at once', '  - ¦', '¦'],
  ['an empty sub-item steps out first', '- a\n  - b\n  - ¦', '- a\n  - b\n- ¦'],
  ['and takes the next number there', '1. a\n   1. b\n   2. ¦', '1. a\n   1. b\n2. ¦'],
  ['the numbers after it move up', '1. a¦\n2. b\n   - x\n3. c\n\nWords 4. d', '1. a\n2. ¦\n3. b\n   - x\n4. c\n\nWords 4. d'],
  ['with blank lines between them too', '1. a\n\n2. b¦\n\n3. c', '1. a\n\n2. b\n3. ¦\n\n4. c'],
  ['but not numbers that do not follow on', '1. a¦\n5. b\n7. c', '1. a\n2. ¦\n5. b\n7. c'],
  ['a list of nothing but 1s stays one', '1. a¦\n1. b\n1. c', '1. a\n1. ¦\n1. b\n1. c'], ['at its end too', '1. a\n1. b¦', '1. a\n1. b\n1. ¦'],
  ['a longer number takes what is under it along', '1. a¦\n2. b\n3. c\n4. d\n5. e\n6. f\n7. g\n8. h\n9. i\n   - x\n\n   Words', '1. a\n2. ¦\n3. b\n4. c\n5. d\n6. e\n7. f\n8. g\n9. h\n10. i\n    - x\n\n    Words'],
  ['a list that starts at 3 goes on from there', '3. a¦\n4. b', '3. a\n4. ¦\n5. b'], ['a list of 1s inside does not stop the count', '1. a\n   1. x\n   1. y\n2. b¦\n3. c', '1. a\n   1. x\n   1. y\n2. b\n3. ¦\n4. c'],
  ['nor a second list below', '1. a¦\n2. b\n\n1. c\n2. d', '1. a\n2. ¦\n3. b\n\n1. c\n2. d'], ['numbers in code are not counted', '1. a¦\n   ```\n   1. x\n   1. y\n   2. z\n   ```\n2. b', '1. a\n2. ¦\n   ```\n   1. x\n   1. y\n   2. z\n   ```\n3. b'],
  ['nor zeros in front of others taken away', '- x¦\n\n01. a\n02. b', '- x\n- ¦\n\n01. a\n02. b'],
  ['nor those of a list in a quote below', '1. a¦\n> 2. b', '1. a\n2. ¦\n> 2. b'],
  ['nor those of another list', '1. a¦\n\nWords.\n\n2. b', '1. a\n2. ¦\n\nWords.\n\n2. b'],
  ['a quote carries on', '> a¦', '> a\n> ¦'], ['and ends on an empty line', '> a\n> ¦', '> a\n¦'],
  ['a list in a quote', '> 1. a¦\n> 2. b', '> 1. a\n> 2. ¦\n> 3. b'], ['ends before the quote does', '> - a\n> - ¦', '> - a\n> ¦'],
  ['a callout', '> [!note] Title¦', '> [!note] Title\n> ¦'],
  ['a tab before the mark is kept', '- a\n\t- b¦', '- a\n\t- b\n\t- ¦'], ['and wide spacing after it', '-   a¦', '-   a\n-   ¦'],
  ['a selection is replaced', '- a‹b›c', '- a\n- ¦c'],
  ['code is left alone', '```\n- a¦\n```\n', '```\n- a\n¦\n```\n'], ['but not what follows it', '```\n- a\n```\n- b¦', '```\n- a\n```\n- b\n- ¦'],
  ['code that begins on the line of the item', '1. ```bash\n   ls\n   ```\n2. b¦', '1. ```bash\n   ls\n   ```\n2. b\n3. ¦'],
  ['code that names a language inside ends where it ends', '~~~\n```js\n- x\n~~~\n- b¦', '~~~\n```js\n- x\n~~~\n- b\n- ¦'], ['code in a quote ends with the quote', '> ```\n> x\n\n- b¦', '> ```\n> x\n\n- b\n- ¦'], ['and in an item with the item', '- ```\n  x\n- b¦', '- ```\n  x\n- b\n- ¦'],
  ['a line with code between three marks is no fence', '```one``` here\n- b¦', '```one``` here\n- b\n- ¦'],
  ['a fence with a language does not end the code it is in', '```\n```js\n- a¦\n```\n', '```\n```js\n- a\n¦\n```\n'],
  ['what is under it goes along to a wider number', '9. one¦ two\n   - sub', '9. one\n10. ¦two\n    - sub'],
  ['a line across the page is no item', '* * *¦', '* * *\n¦'], ['nor one of dashes', 'a\n\n- - -¦', 'a\n\n- - -\n¦'],
  ['a tag in the properties', '---\ntags:\n  - a¦\n---\n', '---\ntags:\n  - a\n  - ¦\n---\n'],
  ['a wider number takes code along as it is, also when it stands right under an item inside', '8. a¦\n9. b\n   - c\n   ```yaml\n   x:\n     y: 1\n   ```\n10. d', '8. a\n9. ¦\n10. b\n    - c\n    ```yaml\n    x:\n      y: 1\n    ```\n11. d'],
  ['code that does not stand under the words of an item is not in it', '8. a¦\n9. b\n  ```\n  x\n  ```\n\n# After', '8. a\n9. ¦\n10. b\n  ```\n  x\n  ```\n\n# After'],
  ['words that run on at the margin are still in the item', '8. a¦\n9. b\nmore\n   - c\n10. d', '8. a\n9. ¦\n10. b\nmore\n    - c\n11. d'], ['a heading there is not', '1. a¦\n# H\n2. b', '1. a\n2. ¦\n# H\n2. b'],
  ['a nought in front of a number stays', '08. a¦\n09. b\n10. c', '08. a\n09. ¦\n10. b\n11. c'], ['after the fence of code on the line of an item, the code stands under the item', '1. ```bash¦', '1. ```bash\n   ¦'],
  ['a selection that ends before the next mark', '- a‹b\n›- c', '- a\n- ¦c'], ['or in the words of another item', '- a‹b\n- [x] c›d', '- a\n- ¦d'],
  ['words, headings, rules and bold do not carry on', '# a\n\n---\n**b**¦', '# a\n\n---\n**b**\n¦'],
];
const TAB = [
  ['an item goes under the one above', '- a\n- b¦', '- a\n  - b¦', 1], ['a task', '- [ ] a\n- [x] b¦c', '- [ ] a\n  - [x] b¦c', 1],
  ['deeper under a number, starting at 1, and the next one takes its number', '1. a\n2. b¦\n3. c', '1. a\n   1. b¦\n2. c', 1], ['deeper still past ten', ONE_TO_TEN + '11. b¦', ONE_TO_TEN + '    1. b¦', 1],
  ['as deep as the ones already there', '- a\n    - x\n- b¦', '- a\n    - x\n    - b¦', 1], ['and numbered after them', '1. a\n   1. x\n   2. y\n2. b¦', '1. a\n   1. x\n   2. y\n   3. b¦', 1],
  ['with a tab where the note uses tabs', '- p\n\t- q\n\nWords\n\n- a\n- b¦', '- p\n\t- q\n\nWords\n\n- a\n\t- b¦', 1],
  ['with all that is under it', '- a\n- b¦\n  more\n\n  - c\n    - d\n- e', '- a\n  - b¦\n    more\n\n    - c\n      - d\n- e', 1],
  ['several at once', '- a\n‹- b\n  - c\n- d›\n- e', '- a\n  ‹- b\n    - c\n  - d›\n- e', 1], ['but not a line the selection only reaches', '- a\n‹- b\n›- c', '- a\n  ‹- b\n›- c', 1], ['with a blank line between', '- a\n\n- b¦', '- a\n\n  - b¦', 1],
  ['code under it stays as it was, to the letter', '- a\n- b¦\n\n  ```\n  all:\n  \techo hi\n  \t\tx\n  ```', '- a\n  - b¦\n\n    ```\n    all:\n    \techo hi\n    \t\tx\n    ```', 1], ['in a list with tabs too', '- p\n\t- q\n- a\n- b¦\n\t- c\n\n\t  ```\n\t      four\n\t  ```', '- p\n\t- q\n- a\n\t- b¦\n\t\t- c\n\n\t\t  ```\n\t\t      four\n\t\t  ```', 1],
  ['not as deep as something in code above', '- a\n\n  ```\n        - x\n  ```\n- b¦', '- a\n\n  ```\n        - x\n  ```\n  - b¦', 1], ['with a quote under it', '- a\n- b¦\n  > said\n  > more\n- c', '- a\n  - b¦\n    > said\n    > more\n- c', 1], ['past a callout above it', '- a\n  > [!tip] T\n  > words\n- b¦', '- a\n  > [!tip] T\n  > words\n  - b¦', 1],
  ['with everything under it, however far the selection goes', '- a\n‹- b\n  - c›\n  - d\n- e', '- a\n  ‹- b\n    - c›\n    - d\n- e', 1], ['with a line that runs on', '1. a\n2. b¦\n  more\n3. c', '1. a\n   1. b¦\n     more\n2. c', 1],
  ['with code right under an item in it', '- a\n- b¦\n  1. c\n  ```yaml\n  x:\n    y: 1\n  ```', '- a\n  - b¦\n    1. c\n    ```yaml\n    x:\n      y: 1\n    ```', 1], ['with words that run on at the margin', '- a\n- b¦\nmore\n  - c\n- d', '- a\n  - b¦\nmore\n    - c\n- d', 1],
  ['a selection over words between two lists: only the list it begins in', '- a\n‹- b\n\nWords\n\n- c›', '- a\n  ‹- b\n\nWords\n\n- c›', 1],
  ['like the ones beside it, whatever another list does', '- p\n\t- q\n\nWords\n\n- a\n  - x\n- b¦', '- p\n\t- q\n\nWords\n\n- a\n  - x\n  - b¦', 1], ['or like the nearest list', '- p\n\t- q\n\nWords\n\n- r\n  - s\n\nWords\n\n- a\n- b¦', '- p\n\t- q\n\nWords\n\n- r\n  - s\n\nWords\n\n- a\n  - b¦', 1],
  ['in a list that starts at 5', '5. a\n6. b¦\n7. c', '5. a\n   1. b¦\n6. c', 1], ['into a list of 1s', '1. a\n   1. x\n   1. y\n1. b¦', '1. a\n   1. x\n   1. y\n   1. b¦', 1],
  ['in a quote', '> - a\n> - b¦', '> - a\n>   - b¦', 1], ['but not the first', 'Words\n\n- a¦\n- b', 'Words\n\n- a¦\n- b'],
  ['nor one in a quote under a list outside it', '- a\n> - b¦', '- a\n> - b¦'], ['not with a tab where one would not reach', '- p\n\t- q\n\nWords\n\n100. a\n101. b¦', '- p\n\t- q\n\nWords\n\n100. a\n     1. b¦', 1],
  ['nor one that is already under it', '- a\n  - b¦', '- a\n  - b¦'], ['nor after other words', '- a\n\nWords\n\n- b¦', '- a\n\nWords\n\n- b¦'],
];
const BACK = [
  ['back out again', '- a\n  - b¦', '- a\n- b¦'], ['with the number that comes next there', '1. a\n   1. b¦\n2. c\n3. d', '1. a\n2. b¦\n3. c\n4. d'],
  ['with all that is under it', '- a\n\t- b¦\n\t\t- c\n\t- d', '- a\n- b¦\n\t- c\n\t- d'], ['to the level of the item it was under', '- a\n    - b\n        - c¦', '- a\n    - b\n    - c¦'],
  ['code under it stays as it was', '- a\n  - b¦\n\n    ```\n    all:\n    \techo hi\n    ```', '- a\n- b¦\n\n  ```\n  all:\n  \techo hi\n  ```'], ['with a quote under it', '- a\n  - b¦\n    > said\n- c', '- a\n- b¦\n  > said\n- c'],
  ['those after it are under it now', '1. a\n   1. b¦\n   2. c\n   3. d\n2. e', '1. a\n2. b¦\n   1. c\n   2. d\n3. e'], ['also when its number is wider', '9. a\n   1. b¦\n   2. c', '9. a\n10. b¦\n    1. c'], ['or its mark', '- a\n  1. b¦\n  2. c', '- a\n1. b¦\n   1. c'], ['beside the ones it has', '1. a\n    - b¦\n      - x\n    - c', '1. a\n- b¦\n  - x\n  - c'],
  ['but not words of the item above, after a blank line', '- a\n  - b¦\n\n  Words of a', '- a\n- b¦\n\n  Words of a'],
  ['nor code of the item above', '1. a\n   1. b¦\n\n   ```\n   x:\n       y\n   ```\n2. c', '1. a\n2. b¦\n\n   ```\n   x:\n       y\n   ```\n3. c'], ['nor code by its indent', '- a\n  - b¦\n\n  Run:\n\n      x\n        y', '- a\n- b¦\n\n  Run:\n\n      x\n        y'],
  ['but under a wider mark it goes as far in as it takes', '- a\n  1. b¦\n\n  Run:\n\n      x\n        y', '- a\n1. b¦\n\n   Run:\n\n       x\n         y'], ['and words too far in for their new item come up to it', '1000. a\n      - b¦\n\n      Words', '1000. a\n- b¦\n\n  Words'],
  ['a bullet that comes out leaves the numbers after it as they are', '1. a\n   - b¦\n2. c\n3. d', '1. a\n- b¦\n2. c\n3. d'],
  ['but no further than the margin', '- a\n- b¦', '- a\n- b¦'], ['an indented list with nothing above it', '  - a¦', '- a¦'], ['several at once', '- a\n  ‹- b\n  - c›', '- a\n‹- b\n- c›'],
];

// Puts text and cursor in place, presses the keys and gives back text and cursor.
const put = (p, marked) => p.evaluate(marked => {
  let a = marked.search(/[¦‹]/), text = marked.replace(/[¦‹]/, ''), b = text.indexOf('›'); if (b < 0) b = a; else text = text.replace('›', '');
  editor.setValue(text); current.saved = text; current.touched = false; clearTimeout(saveTimer); AUTOSAVE_MS = 60000; editor.focus();
  if (editor.setSelection) editor.setSelection(editor.posFromIndex(a), editor.posFromIndex(b)); else editor.getWrapperElement().setSelectionRange(a, b);
  if (editor.clearHistory) editor.clearHistory();
}, marked);
const now = p => p.evaluate(() => {
  const ta = editor.getWrapperElement(), text = editor.getValue(), at = editor.charCoords ? ['from', 'to'].map(x => editor.indexFromPos(editor.getCursor(x))) : [ta.selectionStart, ta.selectionEnd];
  return at[0] === at[1] ? text.slice(0, at[0]) + '¦' + text.slice(at[0]) : text.slice(0, at[0]) + '‹' + text.slice(at[0], at[1]) + '›' + text.slice(at[1]);
});
// How deep the Markdown library finds the item at the cursor, in each text.
const DEPTHS = texts => {
  const words = /[-*+.)][ \t]+(?:\[.\] )?([^¦\n]+)/.exec(texts[0].split('\n').find(l => /[¦‹]/.test(l)))[1];
  const find = (tokens, n) => Math.max(0, ...tokens.map(x => x.type === 'list' ? Math.max(...x.items.map(item => item.text.replace(/¦/g, '').startsWith(words) ? n + 1 : find(item.tokens, n + 1))) : find(x.tokens || [], n)));
  return texts.map(text => find(marked.lexer(text.replace(/[‹›]/g, '')), 0));
};
const words = p => p.evaluate(() => editor.getValue());   // after Undo, some browsers select what came back
const list = p => p.locator('#link-list [role=option]').allTextContents(), open = p => p.locator('#link-list').isVisible();
const typed = async (p, s) => { await p.keyboard.type(s); await H.settle(p, 60); };

const FILES = { 'Home.md': '# Home\n', 'Project plan.md': '# Plan\n', 'Work/Cafe brief.md': 'b\n', 'Work/Plan.md': 'w\n', 'Plan.md': 'p\n', 'Garden/Seeds.md': 's\n', 'Garden/Seeds list.md': 's\n',
  '.hidden/Plan.md': 'h\n', 'plan.png': 'x', 'C# notes.md': 'c\n', '<img src=x onerror=alert(1)>.md': 'i\n', 'Win.md': '- a\r\n- b\r\n' };
for (const plain of [false, true]) for (const phone of [false, true]) {
  const who = `${plain ? 'plain' : 'real'} editor, ${phone ? 'phone' : 'computer'}`, gh = H.fakeGitHub({ files: { ...FILES }, raw: { 'plan.png': true } });
  const c = await H.context(gh, { noCdn: plain, touch: phone, viewport: phone ? { width: 390, height: 760 } : { width: 1200, height: 800 } }), modes = plain ? null : await H.realEditor(c);
  const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); if (modes) await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  await p.evaluate(() => openFile('Plan.md')); await p.waitForFunction(() => current?.path === 'Plan.md'); await p.evaluate(() => openFile('Home.md')); await p.waitForFunction(() => current?.path === 'Home.md'); await H.edit(p);

  if (!phone) {
    for (const [name, key, cases] of [['Enter', 'Enter', ENTER], ['Tab', 'Tab', TAB], ['Shift+Tab', 'Shift+Tab', BACK]]) for (const [what, before, after, nests] of cases) {
      await put(p, before); await p.keyboard.press(key); const got = await now(p);
      t.check(`${who}: ${name}: ${what}`, got === after, JSON.stringify(got));
      if (nests && !plain) { const depths = await p.evaluate(DEPTHS, [before, after]); t.check(`${who}: ${name}: ${what}: and Preview shows it one level in`, depths[1] === depths[0] + 1, JSON.stringify(depths)); }
    }
    await put(p, 'x ' + '-        '.repeat(12) + '\n' + '-        '.repeat(14) + 'x\n\n- a¦'); { const began = Date.now(); await p.keyboard.press('Enter'); await words(p); const ms = Date.now() - began; t.check(`${who}: marks far apart on a line do not make the page wait`, ms < 1500 && (await now(p)).endsWith('- a\n- ¦'), ms + ' ms'); }
    if (!plain) { await put(p, '- a¦\n- b'); await p.evaluate(() => { editor.setSelections([{ anchor: { line: 0, ch: 3 }, head: { line: 0, ch: 3 } }, { anchor: { line: 1, ch: 3 }, head: { line: 1, ch: 3 } }]); }); await p.keyboard.press('Enter'); t.check(`${who}: with several cursors Enter works at each`, await p.evaluate(() => editor.listSelections().length === 2 && editor.getValue().split('\n').length === 4), JSON.stringify(await words(p))); }
    await put(p, '- a¦'); await p.keyboard.press('Shift+Enter'); await H.settle(p, 150); t.check(`${who}: Shift+Enter gives a bare line`, await now(p) === '- a\n¦', JSON.stringify(await now(p)));
    const wide = '- ' + ' '.repeat(6e4) + 'x'; await put(p, '- a¦\n' + wide); const quick = await p.evaluate(() => { const at = performance.now(); const did = listKey(); return [did, performance.now() - at]; }); t.check(`${who}: a line of very many spaces does not hold the page up`, quick[0] === true && quick[1] < 1500, JSON.stringify(quick));
    await put(p, '1. ```bash\n   - ls¦\n   ```\n2. b'); await p.keyboard.press('Enter'); t.check(`${who}: Enter in code that begins on the line of an item adds no mark`, /^1\. ```bash\n   - ls\n *¦\n   ```\n2\. b$/.test(await now(p)), JSON.stringify(await now(p)));
    await put(p, '1. a¦\n2. b'); await p.keyboard.press('Enter'); await p.keyboard.press('Control+z'); t.check(`${who}: Undo takes back the new item and the numbers in one step`, (await words(p)) === '1. a\n2. b', JSON.stringify(await now(p)));
    await put(p, '- a¦'); await p.keyboard.press('Enter'); await p.keyboard.press('Tab'); const deep = await now(p); await p.keyboard.press('Control+z'); t.check(`${who}: Enter and then Tab are two steps`, deep === '- a\n  - ¦' && (await words(p)) === '- a\n- ', JSON.stringify([deep, await now(p)]));
    await put(p, '- a\n- b¦\n  - c'); await p.keyboard.press('Tab'); await p.keyboard.press('Control+z'); t.check(`${who}: and a Tab, with what was under the item`, (await words(p)) === '- a\n- b\n  - c', JSON.stringify(await now(p)));
    await put(p, '- a¦'); await p.keyboard.press('Enter'); await typed(p, 'b'); await p.keyboard.press('Enter'); await typed(p, 'c'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await typed(p, 'Words');
    t.check(`${who}: a list typed as people type one`, await now(p) === '- a\n- b\n- c\nWords¦', JSON.stringify(await now(p)));
    t.check(`${who}: and it is kept at once as an unsaved change`, await p.evaluate(() => readDraft('Home.md')?.text === editor.getValue()));
    await put(p, '- a¦'); await p.keyboard.press('Enter'); t.check(`${who}: a new item alone is an unsaved change too`, await p.evaluate(() => readDraft('Home.md')?.text === '- a\n- '));
    await put(p, 'words¦'); await p.keyboard.press('Tab');
    t.check(`${who}: outside a list Tab does what it did`, plain ? await now(p) === 'words¦' && await p.evaluate(() => document.activeElement !== editor.getWrapperElement()) : await now(p) === 'words\t¦', JSON.stringify(await now(p)));
    if (plain) { await put(p, '- a¦'); await p.keyboard.press('Tab'); t.check(`${who}: an item that cannot go in lets Tab move on`, await p.evaluate(() => document.activeElement !== editor.getWrapperElement())); }
    await put(p, '- a¦'); await p.evaluate(() => { const el = document.activeElement; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })); });
    t.check(`${who}: an Enter that belongs to an input method adds nothing`, await now(p) === '- a¦', JSON.stringify(await now(p)));
    // What is saved: Windows line endings stay, and only the lines meant to change do.
    await p.evaluate(() => { current.saved = editor.getValue(); syncDraft(); return openFile('Win.md'); }); await p.waitForFunction(() => current?.path === 'Win.md'); await H.edit(p); await p.evaluate(() => { editor.focus(); caret(3); }); await p.keyboard.press('Enter'); await typed(p, 'new'); await p.click('#btn-save'); await p.waitForFunction(() => !saving && !dirty());
    t.check(`${who}: saved with the line endings the note had`, gh.files['Win.md'] === '- a\r\n- new\r\n- b\r\n', JSON.stringify(gh.files['Win.md']));
    await p.evaluate(() => openFile('Home.md')); await p.waitForFunction(() => current?.path === 'Home.md'); await H.edit(p);
    await put(p, '- a\n- b¦'); await p.evaluate(() => applyAccess('Read only')); await p.keyboard.press('Enter'); await p.keyboard.press('Tab'); t.check(`${who}: nothing changes in a note that cannot be written to`, await p.evaluate(() => editor.getValue()) === '- a\n- b');
    await p.evaluate(() => applyAccess(''));
  }

  // [[ and the notes to choose from.
  let reads = 0; await p.route('**/api.github.com/**', r => { reads++; return r.fallback(); });
  await put(p, 'See ¦'); await typed(p, '[['); let rows = await list(p);
  t.check(`${who}: [[ shows notes, the ones opened last first`, await open(p) && rows.slice(0, 2).join().startsWith(phone ? 'Plan ,' : 'Win ,Plan ') && rows.length === 6, JSON.stringify(rows));
  t.check(`${who}: not the open note, hidden files, pictures or names a link cannot hold`, !rows.some(r => /Home|hidden|png|C#/.test(r)), JSON.stringify(rows));
  await typed(p, 'plan pro'); rows = await list(p); t.check(`${who}: words in any order narrow it`, rows.length === 1 && /^Project plan/.test(rows[0]), JSON.stringify(rows));
  await p.keyboard.press('Enter'); t.check(`${who}: Enter writes the link and the cursor goes after it`, await now(p) === 'See [[Project plan]]¦' && !await open(p), JSON.stringify(await now(p)));
  await p.keyboard.press('Control+z'); t.check(`${who}: which is one step to Undo`, /^See \[\[(plan pro)?$/.test(await words(p)), JSON.stringify(await now(p)));
  await put(p, '¦ and more'); await typed(p, '[[pLan'); rows = await list(p);
  if (!plain) { const by = await p.evaluate(() => [document.getElementById('link-list').getBoundingClientRect().left, editor.charCoords({ line: 0, ch: 0 }, 'window').left, editor.charCoords({ line: 0, ch: 0 }, 'window').bottom, document.getElementById('link-list').getBoundingClientRect().top].map(Math.round)); t.check(`${who}: the list stands under its [[`, Math.abs(by[0] - by[1]) <= 2 && by[3] >= by[2] - 1 && by[3] < by[2] + 12, JSON.stringify(by)); }
  t.check(`${who}: a screen reader finds the editor by name`, await p.getByRole('textbox', { name: 'Note text' }).count() === 1);
  t.check(`${who}: the best name first, with its folder shown`, /^Plan$/.test(rows[0].trim()) && /Work/.test(rows.find(r => /^Plan.*Work/.test(r)) || ''), JSON.stringify(rows));
  t.check(`${who}: the chosen one is told to a screen reader`, await p.evaluate(() => { const on = document.activeElement.getAttribute('aria-activedescendant'), row = on && document.getElementById(on); return !!row && row.getAttribute('aria-selected') === 'true' && row.closest('[role=listbox]').getAttribute('aria-label') === 'Notes to link to'; }));
  const second = rows.findIndex(r => /Work/.test(r)); for (let i = 0; i < second; i++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Tab');
  t.check(`${who}: arrow keys and Tab; a name two notes share gets its folder`, await now(p) === '[[Work/Plan]]¦ and more', JSON.stringify(await now(p)));
  t.check(`${who}: nothing is left behind for a screen reader`, await p.evaluate(() => !document.querySelector('[aria-activedescendant^="link"]')));
  t.check(`${who}: the link leads there`, await p.evaluate(() => resolveLink('Work/Plan')) === 'Work/Plan.md' && await p.evaluate(() => resolveLink('Plan')) === 'Plan.md');
  await put(p, '¦'); await typed(p, '[['); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); t.check(`${who}: Up from the first goes to the last`, await now(p) === `[[${(await p.evaluate(() => editor.getValue())).slice(2, -2)}]]¦` && !/Plan\]\]/.test(await now(p)), JSON.stringify(await now(p)));
  await put(p, '¦'); await typed(p, '[[seeds'); const row = p.locator('#link-list [role=option]', { hasText: 'Seeds list' });
  if (phone) await row.tap(); else { await row.hover(); await p.mouse.down(); await H.settle(p, 150); await p.mouse.up(); }   // held as long as a person holds it
  await H.settle(p, 100);
  t.check(`${who}: ${phone ? 'a tap' : 'a click'} chooses, and typing goes on in the note`, await now(p) === '[[Seeds list]]¦', JSON.stringify(await now(p))); await typed(p, '!'); t.check(`${who}: straight away`, await now(p) === '[[Seeds list]]!¦', JSON.stringify(await now(p)));
  await put(p, 'A [[Old no¦te|shown]] b'); await typed(p, 'x'); await p.keyboard.press('Backspace'); await H.settle(p, 60); await put(p, 'A [[See¦ old|shown]] b'); await typed(p, 'd'); await p.keyboard.press('Enter');
  t.check(`${who}: in a link already there, only its note changes`, await now(p) === 'A [[Seeds|shown]]¦ b', JSON.stringify(await now(p)));
  await put(p, 'A [[Plan¦]] b'); await typed(p, ' '); await p.keyboard.press('Backspace'); await H.settle(p, 60); await p.keyboard.press('Enter'); t.check(`${who}: and no second ]]`, await now(p) === 'A [[Plan]]¦ b', JSON.stringify(await now(p)));
  await put(p, '¦'); await typed(p, '[[pla'); await p.keyboard.press('Escape'); t.check(`${who}: Escape closes it and leaves the words`, !await open(p) && await now(p) === '[[pla¦');
  await typed(p, 'n'); t.check(`${who}: and it stays closed for that link`, !await open(p)); await p.keyboard.press('Enter'); t.check(`${who}: so Enter is a new line again`, await now(p) === '[[plan\n¦', JSON.stringify(await now(p)));
  await typed(p, '[[pla'); t.check(`${who}: the next one opens it`, await open(p)); await typed(p, 'n]] x'); t.check(`${who}: a link finished by hand closes it`, !await open(p));
  await put(p, '¦'); await typed(p, '[[zzz'); t.check(`${who}: no match, no list`, !await open(p)); await p.keyboard.press('Enter'); t.check(`${who}: and Enter is Enter`, await now(p) === '[[zzz\n¦', JSON.stringify(await now(p)));
  await put(p, '```\n¦\n```'); await typed(p, '[['); t.check(`${who}: not in a code block`, !await open(p));
  await put(p, '- a [[¦'); await typed(p, 'pla'); await p.keyboard.press('Home'); await H.settle(p, 60); t.check(`${who}: it goes when the cursor leaves`, !await open(p));
  await put(p, 'x [[Pl¦an]] y'); await p.keyboard.press('ArrowLeft'); await H.settle(p, 60); t.check(`${who}: moving through a link does not open it`, !await open(p));
  await put(p, '¦'); await typed(p, '[[<im'); rows = await list(p); t.check(`${who}: a hostile name stays text`, rows.length === 1 && await p.locator('#link-list img').count() === 0, JSON.stringify(rows));
  await p.keyboard.press('Escape'); t.check(`${who}: none of this asks GitHub for anything`, reads === 0, String(reads));

  // The formatting bar does the same without a keyboard.
  const press = async name => { const b = p.getByRole('button', { name, exact: true }); await b.scrollIntoViewIfNeeded(); await b[phone ? 'tap' : 'click'](); await H.settle(p, 80); };
  await put(p, 'See ¦ now'); await press('Link to a note'); t.check(`${who}: Link to a note writes the brackets and shows the notes`, await now(p) === 'See [[¦]] now' && await open(p), JSON.stringify(await now(p)));
  await typed(p, 'project'); await p.keyboard.press('Enter'); t.check(`${who}: and a choice fills them`, await now(p) === 'See [[Project plan]]¦ now', JSON.stringify(await now(p)));
  await put(p, 'See ‹project› now'); await press('Link to a note'); t.check(`${who}: selected words become the link's`, await now(p) === 'See [[project¦]] now' && /^Project plan/.test((await list(p))[0]), JSON.stringify(await now(p))); await p.keyboard.press('Escape');
  await put(p, '- a\n- b¦'); await press('Indent'); t.check(`${who}: Indent`, await now(p) === '- a\n  - b¦', JSON.stringify(await now(p))); await press('Outdent'); t.check(`${who}: Outdent`, await now(p) === '- a\n- b¦', JSON.stringify(await now(p)));
  await put(p, '```\n- a\n- b¦\n```'); await press('Indent'); t.check(`${who}: Indent leaves code alone`, await now(p) === '```\n- a\n- b¦\n```', JSON.stringify(await now(p)));
  await put(p, 'words¦'); await press('Indent'); t.check(`${who}: Indent with no list says why nothing happens`, await now(p) === 'words¦' && /Nothing to move/.test(await p.textContent('#status')), await p.textContent('#status'));
  await p.evaluate(() => { putText(5, 5, '', 5, 5); }); t.check(`${who}: an edit that changes nothing takes no letter away`, await now(p) === 'words¦', JSON.stringify(await now(p)));
  await put(p, '¦'); await typed(p, '[[pla'); await p.evaluate(() => { window.had = files; files = files.filter(f => f.path !== linkNotes[linkRow]); }); await p.keyboard.press('Enter'); await p.evaluate(() => { files = window.had; });
  t.check(`${who}: a note that went meanwhile is not written as a link`, await now(p) === '[[pla¦', JSON.stringify(await now(p)));

  if (phone) {
    // The keyboard takes half the screen: the list must be on what is left, with the line being typed.
    await put(p, 'Words\n'.repeat(40) + '¦'); await p.setViewportSize({ width: 390, height: 420 }); await p.evaluate(() => { editor.scrollIntoView(null, 40); }); await typed(p, '[[');
    const seen = await p.evaluate(() => { const box = document.getElementById('link-list').getBoundingClientRect(), pane = document.getElementById('editor-pane').getBoundingClientRect(), row = document.querySelector('#link-list [role=option]').getBoundingClientRect(), cur = editor.charCoords ? editor.cursorCoords(true, 'window') : pane;
      return { box: [box.left, box.top, box.right, box.bottom].map(Math.round), pane: [pane.left, pane.top, pane.right, pane.bottom].map(Math.round), row: Math.round(row.height), line: [Math.round(cur.top), Math.round(cur.bottom)] }; });
    t.check(`${who}: the list is on screen above the keyboard`, seen.box[0] >= 0 && seen.box[2] <= 390 && seen.box[1] >= seen.pane[1] - 1 && seen.box[3] <= seen.pane[3] + 1, JSON.stringify(seen));
    t.check(`${who}: rows are big enough to tap`, seen.row >= 40, String(seen.row));
    if (!plain) t.check(`${who}: and the line being typed is still in view, not under it`, seen.line[0] >= seen.pane[1] - 1 && seen.line[1] <= seen.pane[3] + 1 && (seen.line[1] <= seen.box[1] + 2 || seen.line[0] >= seen.box[3] - 2), JSON.stringify(seen));
    await p.keyboard.press('Escape'); await p.setViewportSize({ width: 390, height: 760 }); await H.settle(p, 100);
    // Link to a note with the keyboard still down: it comes up over a list that is open already.
    await put(p, 'Words\n'.repeat(12) + '¦'); await press('Link to a note'); await p.setViewportSize({ width: 390, height: 430 }); await H.settle(p, 250);
    const top = await p.evaluate(() => { const row = document.querySelector('#link-list [role=option]').getBoundingClientRect(), pane = document.getElementById('editor-pane').getBoundingClientRect(); return [row.top, row.bottom, pane.top, pane.bottom].map(Math.round); });
    t.check(`${who}: the first note still shows once the keyboard is up`, top[0] >= top[2] && top[1] <= top[3], JSON.stringify(top));
    await p.keyboard.press('Escape'); await p.setViewportSize({ width: 390, height: 760 });
    const bar = await p.evaluate(() => { const b = document.getElementById('format-toolbar'), r = b.getBoundingClientRect(), names = [...b.querySelectorAll('button')].filter(x => x.getBoundingClientRect().right <= r.right + 1).map(x => x.title); b.scrollLeft = b.scrollWidth; const last = b.lastElementChild.previousElementSibling.getBoundingClientRect(); const end = getComputedStyle(b, '::after').width; b.scrollLeft = 0; return { names, end, last: Math.round(last.right), edge: Math.round(r.right) }; });
    t.check(`${who}: Indent and Outdent are in the bar without scrolling it`, ['Indent', 'Outdent', 'Link to a note'].every(x => bar.names.includes(x)), JSON.stringify(bar));
    if (!plain) {
      // A tap on the list must not reach a link that is under it.
      await put(p, 'x ¦\n' + `[[Home|${'home '.repeat(5)}]]\n`.repeat(8)); await p.evaluate(() => { window.went = 0; const o = openLink; openLink = x => { window.went++; return o(x); }; });
      await typed(p, '[[pla'); await p.locator('#link-list [role=option]').nth(1).tap(); await H.settle(p, 120);
      t.check(`${who}: a tap on the list does not follow a link behind it`, await p.evaluate(() => window.went) === 0 && await p.evaluate(() => current.path) === 'Home.md' && /^x \[\[[^\]]+\]\]/.test(await p.evaluate(() => editor.getValue())), JSON.stringify(await now(p)));
      // An Android keyboard holds each word back until it is finished. https://chromedevtools.github.io/devtools-protocol/tot/Input/#method-imeSetComposition
      if (H.engine() === 'chromium') { // only there can a test hold a word back
        const cdp = await c.newCDPSession(p); await put(p, 'x ¦'); await typed(p, '[[');
        for (const w of ['s', 'se', 'see']) { await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length }); await H.settle(p, 60); }
        rows = await list(p); t.check(`${who}: a word half typed on an Android keyboard counts`, rows.length === 2 && rows.every(r => /^Seeds/.test(r)), JSON.stringify(rows));
        if (rows.length === 2) { await p.locator('#link-list [role=option]').nth(1).tap(); await H.settle(p, 200); }
        t.check(`${who}: and a tap then replaces it`, await now(p) === 'x [[Seeds list]]¦', JSON.stringify(await now(p)));
        await put(p, 'x ¦'); await typed(p, '[['); await cdp.send('Input.imeSetComposition', { text: 'see', selectionStart: 3, selectionEnd: 3 }); await H.settle(p, 60); await p.keyboard.press('Enter'); await H.settle(p, 200);
        t.check(`${who}: and so does its Enter key`, await now(p) === 'x [[Seeds]]¦', JSON.stringify(await now(p)));
        await put(p, '- a¦'); await cdp.send('Input.imeSetComposition', { text: 'bc', selectionStart: 2, selectionEnd: 2 }); await H.settle(p, 60); await p.keyboard.press('Enter'); await H.settle(p, 200);
        t.check(`${who}: Enter after such a word carries the list on`, await now(p) === '- abc\n- ¦', JSON.stringify(await now(p)));
      }
    }
  }
  // Lines selected outside a list: Tab moves them in, Shift+Tab back out, each by itself. (It once gave them all the first line's indentation.)
  if (!plain) {
    const CODE = '```\ndef greet(name):\n    if name:\n        print("Hello")\n    return name\n```\n';
    await p.evaluate(v => { editor.setValue(v); editor.focus(); editor.setSelection({ line: 1, ch: 0 }, { line: 4, ch: 15 }); }, CODE); await p.keyboard.press('Shift+Tab');
    t.check(`${who}: Shift+Tab on selected lines of code keeps their shape`, await p.evaluate(() => editor.getValue()) === '```\ndef greet(name):\n  if name:\n      print("Hello")\n  return name\n```\n', JSON.stringify(await p.evaluate(() => editor.getValue())));
    await p.keyboard.press('Tab'); t.check(`${who}: and Tab moves them all in`, await p.evaluate(() => editor.getValue()) === '```\n  def greet(name):\n    if name:\n        print("Hello")\n    return name\n```\n', JSON.stringify(await p.evaluate(() => editor.getValue())));
    await p.evaluate(v => { editor.setValue(v); editor.focus(); editor.setCursor({ line: 2, ch: 8 }); }, CODE); await p.keyboard.press('Shift+Tab');
    t.check(`${who}: with nothing selected it moves that line only`, await p.evaluate(() => editor.getValue()) === CODE.replace('    if name', '  if name'), JSON.stringify(await p.evaluate(() => editor.getValue())));
  }
  // Leaving the note or the view closes the list.
  await put(p, '¦'); await typed(p, '[[pla'); await p.click('#btn-preview'); await H.settle(p, 80); await p.click('#btn-preview'); await H.settle(p, 80); t.check(`${who}: Preview and back closes it`, !await open(p));
  await put(p, '¦'); await typed(p, '[[pla'); await p.evaluate(() => { current.saved = editor.getValue(); return openFile('Garden/Seeds.md'); }); await p.waitForFunction(() => current?.path === 'Garden/Seeds.md'); await H.edit(p); t.check(`${who}: so does another note`, !await open(p));
  t.check(`${who}: no page errors`, p.errors.length === 0, p.errors.join(' | '));
  await c.close();
}
{ // The only note there is: the button says why it offers nothing.
  const gh = H.fakeGitHub({ files: { 'One.md': 'x\n', 'pic.png': 'x' }, raw: { 'pic.png': true } }), c = await H.context(gh), modes = await H.realEditor(c), p = await H.page(c); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await H.preview(p, 'One.md'); await H.edit(p); await put(p, 'x ¦');
  await p.getByRole('button', { name: 'Link to a note', exact: true }).click(); await H.settle(p, 100); t.check('Link to a note, with no other note: the brackets are there, with a reason why no note is offered', await now(p) === 'x [[¦]]' && /no other note yet/.test(await H.status(p)), JSON.stringify([await now(p), await H.status(p)])); await c.close();
}
/* An Android keyboard holds the word being typed back until it is finished, and the editor reads what a keyboard put in by itself only 80 ms later.
   Whatever changes the text or leaves the note takes that word in first (review of N61, 2026-12-24). Only Chromium lets a test type like that. */
if (H.engine() === 'chromium') {
  const gh = H.fakeGitHub({ files: { ...FILES, 'Log.md': '---\ntags: [work]\n---\n# Log\n\nfirst\n\nlast\n' } }), c = await H.context(gh, { touch: true, viewport: { width: 900, height: 900 } }), modes = await H.realEditor(c);
  const p = await H.page(c); p.setDefaultTimeout(6000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning);
  const cdp = await c.newCDPSession(p), go = async path => { await p.evaluate(path => openFile(path), path); await p.waitForFunction(path => current?.path === path, path); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; }); };
  // The word is still under the keyboard's line. (The editor starts its input afresh 20 ms after it gets the focus: that comes first.)
  const half = async (marked, word = 'cd') => { await put(p, marked); await p.waitForTimeout(60); await cdp.send('Input.imeSetComposition', { text: word, selectionStart: word.length, selectionEnd: word.length }); await H.settle(p, 30); };
  const held = () => p.evaluate(() => !!editor.display.input.composing), press = name => p.getByRole('button', { name, exact: true }).tap();
  await go('Log.md'); await go('Home.md'); await half('- a¦'); t.check('(the editor does not know the word yet)', await held() && await words(p) === '- a', JSON.stringify(await words(p)));
  for (const [name, before, after] of [
    ['Indent', '- a\n- b¦', '- a\n  - bcd¦'], ['Outdent', '- a\n  - b¦', '- a\n- bcd¦'], ['Bulleted list', 'b¦', '- bcd'], ['Checklist', 'b¦', '- [ ] bcd'], ['Heading', 'b¦', '# bcd'], ['Quote', 'b¦', '> bcd'],
    ['Bold', 'b¦', 'bcd**text**'], ['Code', 'b¦', 'bcd`code`'], ['Link', 'b¦', 'bcd[link text](https://)'], ['Link to a note', 'b ¦', 'b cd[[]]'],
  ]) { await half(before); await press(name); await H.settle(p, 200); const got = after.includes('¦') ? await now(p) : await words(p); t.check(`a word half typed on Android, then ${name}`, got === after, JSON.stringify(got)); await p.keyboard.press('Escape'); }
  // Finished, but not read yet: the editor keeps the focus (letting go of it and taking it back would restart the keyboard).
  await half('x ¦'); await p.evaluate(() => { window.blurs = 0; editor.getInputField().addEventListener('blur', () => { blurs++; }); }); await cdp.send('Input.insertText', { text: 'cd' });
  const finished = await p.evaluate(() => { const was = editor.getValue(), done = editor.display.input.composing?.done; takeTyped(); return [was, done, blurs, editor.getValue()]; });
  t.check('a word finished a moment ago is taken in without letting go of the keyboard', JSON.stringify(finished) === '["x ",true,0,"x cd"]', JSON.stringify(finished));
  // The star writes the note's properties, and saves.
  await half('# Home\n\nab¦'); await p.locator('#btn-pin').tap(); await H.settle(p, 400);
  t.check('then the star', /^---\npinned: true\n---\n[\s\S]*abcd$/.test(await words(p)) && await words(p) === gh.files['Home.md'], JSON.stringify([await words(p), gh.files['Home.md']]));
  await p.waitForFunction(() => !saving); await half('# Home\n\nab¦'); await p.locator('#btn-save').tap(); await p.waitForFunction(() => !saving && current.savedAt); await H.settle(p, 300);
  t.check('then Save: it is in what is saved', gh.files['Home.md'] === '# Home\n\nabcd', JSON.stringify(gh.files['Home.md']));
  // Taking a tag off with its ×.
  await go('Log.md'); await H.noteAction(p, '#btn-tags'); await half('---\ntags: [work]\n---\n# Log\n\nab¦'); await p.getByRole('button', { name: 'Remove frontmatter tag work' }).tap(); await H.settle(p, 200);
  t.check('then a tag taken off', /abcd$/.test(await words(p)) && !/work/.test(await words(p)), JSON.stringify(await words(p)));
  // Another note opened at once from the copy on the device.
  await p.evaluate(() => { current.touched = false; current.saved = editor.getValue(); syncDraft(); }); await go('Plan.md'); await go('Home.md');
  await p.evaluate(() => { current.touched = false; }); await half('# Home\n\nleaving ab¦'); await p.evaluate(() => { openFile('Plan.md'); }); await p.waitForFunction(() => current?.path === 'Plan.md'); await H.settle(p, 500);
  t.check('then another note opened at once: it is saved with the note it was typed in', gh.files['Home.md'] === '# Home\n\nleaving abcd' && gh.files['Plan.md'] === 'p\n', JSON.stringify([gh.files['Home.md'], gh.files['Plan.md']]));
  // GitHub has a newer version: of a note being saved, of a note just opened from the copy, and the page is put away.
  await go('Log.md'); await p.evaluate(() => { current.touched = false; }); await H.settle(p, 300);
  gh.files['Log.md'] = '# Log\n\nfirst\n\nlast\n\nagent\n'; gh.touch('agent');
  await p.evaluate(() => { editor.setValue('# Log\n\nfirst\n\nlast\n'); current.saved = '# Log\n\nfirst\n\nlast\n'; editor.focus(); editor.replaceRange('mine ', { line: 2, ch: 0 }); editor.setCursor({ line: 2, ch: 10 }); AUTOSAVE_MS = 60000; });
  let go2; const gate = new Promise(r => { go2 = r; }); await c.route('https://api.github.com/**', async r => { if (r.request().method() === 'GET' && r.request().url().includes('/contents/Log.md')) await gate; return r.fallback(); });
  await p.evaluate(() => { saveNow(); }); await H.settle(p, 200); await cdp.send('Input.imeSetComposition', { text: 'cd', selectionStart: 2, selectionEnd: 2 }); await H.settle(p, 30); go2(); await p.waitForFunction(() => !saving); await H.settle(p, 400);
  t.check('a merge with a newer version meanwhile', (await words(p)).includes('mine firstcd') && (await words(p)).includes('agent'), JSON.stringify(await words(p)));
  // A note shown from the copy on the device, while GitHub is still asked for it; and the page put away.
  await go('Plan.md'); await H.settle(p, 300); gh.files['Home.md'] = '# Home\n\nfrom the agent\n'; gh.touch('agent');
  let go3; const gate2 = new Promise(r => { go3 = r; }); await c.route('https://api.github.com/**', async r => { if (r.request().method() === 'GET' && r.request().url().includes('/contents/Home.md')) await gate2; return r.fallback(); });
  await p.evaluate(() => { openFile('Home.md'); }); await p.waitForFunction(() => current?.path === 'Home.md'); await H.edit(p); await p.evaluate(() => { AUTOSAVE_MS = 60000; });
  const was = await words(p); await p.evaluate(() => { editor.focus(); editor.setCursor(editor.lineCount(), 0); }); await p.waitForTimeout(60); await cdp.send('Input.imeSetComposition', { text: 'cd', selectionStart: 2, selectionEnd: 2 }); await H.settle(p, 30); go3(); await H.settle(p, 500);
  t.check('a newer version of a note just opened from the copy: the word stays', (await words(p)).includes('cd') && !was.includes('agent'), JSON.stringify([was, await words(p), await H.status(p)]));
  await p.evaluate(() => { current.saved = editor.getValue(); syncDraft(); }); await go('Log.md'); await half('# Log\n\nput away ab¦'); await p.evaluate(() => { current.touched = true; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForFunction(() => !saving); await H.settle(p, 300);
  t.check('the page put away: the word is saved too', gh.files['Log.md'].endsWith('put away abcd'), JSON.stringify(gh.files['Log.md']));
  t.check('no page errors but the one conflict met on purpose', p.errors.filter(e => !/409/.test(e)).length === 0, p.errors.join(' | '));
  await c.close();
}

/* The same keyboard, in the day's note: a word is begun while a tick made in Preview is still on its way (Today does not wait for it, as the pencil does).
   What is answered then must not take the letters away (the last fresh review of saving, 2026-12-24). */
if (H.engine() === 'chromium') for (const how of ['the tick is saved', 'an agent has changed the note too', 'the tick fails, and an agent has changed the note']) {
  const DAY = 'Daily/' + new Date().toLocaleDateString('sv') + '.md', gh = H.fakeGitHub({ files: { [DAY]: '# Day\n\n- [ ] ring the shop\n\nNotes\n', 'B.md': '# B\n' } }), c = await H.context(gh, { touch: true, viewport: { width: 900, height: 900 } }), modes = await H.realEditor(c);
  const p = await H.page(c); p.setDefaultTimeout(8000); await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); const cdp = await c.newCDPSession(p); await H.preview(p, DAY); await H.settle(p, 300);
  let go, puts = 0; const gate = new Promise(r => { go = r; }), PUT = r => r.method() === 'PUT' && /\/contents\//.test(r.url()); await c.route('https://api.github.com/**', async r => { if (!PUT(r.request()) || puts++) return r.fallback(); await gate; return how.startsWith('the tick fails') ? r.fulfill({ status: 502, headers: { 'access-control-allow-origin': '*' }, body: 'Bad gateway' }) : r.fallback(); });
  if (how !== 'the tick is saved') { gh.files[DAY] = gh.files[DAY].replace('Notes', 'Notes of the agent'); gh.touch(); }
  await H.tick(p, 'ring the shop'); for (let i = 0; i < 100 && !puts; i++) await p.waitForTimeout(30); await p.click('#btn-today'); await p.waitForFunction(() => !inPreview() && editor.hasFocus()); await p.waitForTimeout(150);
  for (const w of ['f', 'fl', 'flo', 'flow']) { await cdp.send('Input.imeSetComposition', { text: w, selectionStart: w.length, selectionEnd: w.length }); await p.waitForTimeout(40); }
  const known = await p.evaluate(() => editor.getValue()); go(); await p.waitForFunction(() => !Object.keys(pinBusy).length && !Object.keys(pinReading).length); await p.waitForTimeout(300); await cdp.send('Input.insertText', { text: 'ers ' }); await p.waitForTimeout(300); await p.evaluate(() => saveNow()); await H.settle(p, 500);
  t.check(`a word half typed in Today while ${how}: all its letters are kept`, !/flow/.test(known) && puts > 0 && /(^|\W)flow\s*ers /.test(await words(p)), JSON.stringify([known, await words(p), await H.status(p)])); await c.close();
}
await H.stop(); t.finish();
