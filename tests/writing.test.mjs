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
const asks = p => p.evaluate(() => ['autocorrect', 'autocapitalize', 'writingsuggestions'].map(k => editor.getInputField().getAttribute(k)).join(' '));   // what a phone's keyboard is asked for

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
  if (!plain) {
    t.check(`${who}: ${phone ? 'its keyboard is asked for corrections and capitals' : 'no corrections or capitals are asked for'}`, await asks(p) === (phone ? 'on on false' : 'off off '), await asks(p));
    // What a keyboard, or the browser's own menu of spelling suggestions, changes by itself is read 80 ms later: a key must not come first.
    await put(p, 'say teh¦'); await p.evaluate(() => { const s = getSelection(); s.setBaseAndExtent(s.focusNode, s.focusOffset - 3, s.focusNode, s.focusOffset); document.execCommand('insertText', false, 'the'); }); await p.keyboard.press(' '); await H.settle(p, 200);
    t.check(`${who}: a word put right by the browser, and a key straight after`, await now(p) === 'say the ¦', JSON.stringify(await now(p)));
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
  await half('x ¦'); await p.evaluate(() => { blurs = 0; }); await p.keyboard.press('!'); await H.settle(p, 200); const kept = await p.evaluate(() => { const n = blurs; takeTyped(); return [n, editor.getValue()]; }); t.check('nor does a key that comes while a word is held back', JSON.stringify(kept) === '[0,"x cd!"]', JSON.stringify(kept));
  await half('- say ¦', 'teh'); await cdp.send('Input.insertText', { text: 'the' }); await p.keyboard.press('Enter'); await H.settle(p, 200); const right = await now(p); await p.evaluate(() => { editor.undo(); editor.undo(); }); t.check('a word the keyboard corrects as it is finished is one change, and the list goes on', right === '- say the\n- ¦' && await words(p) === '- say ', JSON.stringify([right, await words(p)]));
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
/* N68: a phone corrects words and starts sentences with a capital. No browser here corrects anything by itself, so the iPhone's keyboard is played, as WebKit's source tells it.
   It is asked for a key as the default action of keydown (Backspace) and of keypress (the rest): of a key the page prevented it never hears. And it puts a correction in place of the word
   by itself, between the keypress and the character that ended the word. handleEditingKeyboardEvent and applyAutocorrectionInternal in
   https://github.com/WebKit/WebKit/blob/main/Source/WebKit/WebProcess/WebPage/ios/WebPageIOS.mm */
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
const keyboard = p => p.evaluate(() => {
  const f = editor.getInputField ? editor.getInputField() : editor.getWrapperElement(), fixes = { teh: 'the', wont: 'won\u2019t', pla: 'play' }, own = f.selectionStart !== undefined;
  const before = () => own ? f.value.slice(0, f.selectionStart) : (getSelection().focusNode.data || '').slice(0, getSelection().focusOffset);
  // What the keyboard does to the text by itself: it says so first, and does it unless the page says no.
  window.say = (inputType, text, range, done) => {
    const e = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true, data: inputType === 'insertText' ? text : null });
    if (!own) Object.defineProperties(e, { dataTransfer: { value: inputType === 'insertReplacementText' && text ? { getData: () => text } : null }, getTargetRanges: { value: () => range ? [new StaticRange(range)] : [] } });
    if (f.dispatchEvent(e)) { done?.(); f.dispatchEvent(new InputEvent('input', { inputType, bubbles: true })); }
  };
  window.system = (inputType, from, text) => {
    if (own) return say(inputType, text, null, () => { f.setRangeText(text, f.selectionStart + from, f.selectionStart, 'end'); });
    const s = getSelection(), n = s.focusNode, at = s.focusOffset; if (from) s.setBaseAndExtent(n, at + from, n, at);
    say(inputType, text, s.getRangeAt(0), () => { n.replaceData(at + from, -from, text); s.collapse(n, at + from + text.length); });
  };
  window.fix = () => { const word = /[\p{L}\u2019']*$/u.exec(before())[0]; if (Object.hasOwn(fixes, word)) system('insertReplacementText', -word.length, fixes[word]); };
  window.heard = []; let late = '';
  addEventListener('keydown', e => { if (e.key === 'Backspace' && !e.defaultPrevented) heard.push(e.key); });
  addEventListener('keypress', e => {
    if (e.defaultPrevented) return; heard.push(e.key);
    if (window.slow && e.key !== 'Enter') { e.preventDefault(); late = e.key; return; }
    if (/^(Enter|[ .,!?])$/.test(e.key)) fix();
    if (e.key === ' ' && /[\p{L}\p{N}] $/u.test(before())) { e.preventDefault(); system('deleteContentBackward', -1, ''); system('insertText', 0, '. '); }
    // "Smart Punctuation", which is on unless the person turned it off: two hyphens become a dash, and quotation marks curl.
    if (e.key === '-' && before().endsWith('-')) { e.preventDefault(); system('insertText', -1, '\u2014'); }
    if (/['"]/.test(e.key)) { e.preventDefault(); system('insertText', 0, e.key === '"' ? '\u201c' : '\u2019'); }
  });
  // A keyboard that answers only once the key is up.
  addEventListener('keyup', () => { const key = late; late = ''; if (key) { if (/\W/.test(key)) fix(); system('insertText', 0, key); } });
  // With a capital due, every key says Shift is down, though nobody pressed it: onKeyDown in https://github.com/facebook/lexical/blob/main/packages/lexical/src/LexicalEvents.ts
  addEventListener('keydown', e => { if (e.key === 'Shift' && window.due) e.stopImmediatePropagation(); }, true);
});
for (const plain of [false, true]) {
  const who = plain ? 'iPhone, plain editor' : 'iPhone', gh = H.fakeGitHub({ files: { ...FILES, 'data.json': '{}\n' } }), c = await H.context(gh, { noCdn: plain, touch: true, agent: IPHONE, viewport: { width: 390, height: 760 } }), modes = plain ? null : await H.realEditor(c), p = await H.page(c);
  p.setDefaultTimeout(6000); await H.signIn(p); if (modes) await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); const go = async path => { await p.evaluate(path => openFile(path), path); await p.waitForFunction(path => current?.path === path, path); await H.edit(p); };
  const due = async (on, key) => { await p.evaluate(on => { window.due = on; }, on); await p.keyboard.press(key); }, write = async (before, keys) => { await put(p, before); await p.keyboard.type(keys); return now(p); };
  await go('data.json'); const code = plain || await asks(p); await keyboard(p); const kept = await write('¦', 'port: 80  # web'); await go('Home.md');
  for (const [what, before, after] of ENTER) { await put(p, before); await p.keyboard.press('Enter'); const got = await now(p); t.check(`${who}: Enter: ${what}`, got === after, JSON.stringify(got)); }
  for (const [what, before, keys, after] of [
    ['a word is corrected at Enter', 'say ¦', 'teh\n', 'say the\n¦'], ['and in a list, which carries on', '- say ¦', 'teh\nx', '- say the\n- x¦'], ['in a task', '- [x] ¦', 'teh\n', '- [x] the\n- [ ] ¦'],
  ]) { const got = await write(before, keys); t.check(`${who}: ${what}`, got === after, JSON.stringify(got)); }
  await put(p, '- a¦'); await due(false, 'Enter'); await due(true, 'Shift+Enter'); t.check(`${who}: a second Enter ends the list, with a capital due`, await now(p) === '- a\n¦', JSON.stringify(await now(p)));
  await put(p, '- a¦'); await due(false, 'Shift+Enter'); t.check(`${who}: Shift and Enter still give a bare line`, await now(p) === '- a\n¦', JSON.stringify(await now(p)));
  await put(p, '- a¦'); await due(false, 'Shift+!'); await due(true, 'Shift+Enter'); t.check(`${who}: Enter after a sign carries the list on, with Shift still said to be down`, await now(p) === '- a!\n- ¦', JSON.stringify(await now(p)));
  await write('- a\n- ¦', 'b'); await due(true, 'Shift+Tab'); const deep = await now(p); await due(false, 'Shift+Tab'); t.check(`${who}: Tab moves an item in with a capital due, and Shift and Tab back out`, deep === '- a\n  - b¦' && await now(p) === '- a\n- b¦', JSON.stringify([deep, await now(p)]));
  // The notes to choose from after [[: what was typed is what is looked for.
  await put(p, '¦'); await typed(p, '[[pla'); await due(true, 'Shift+Enter'); t.check(`${who}: Enter picks the note, also while a capital is due`, await now(p) === '[[Plan]]¦', JSON.stringify(await now(p)));
  if (plain) { t.check(`${who}: no page errors`, p.errors.length === 0, p.errors.join(' | ')); await c.close(); continue; }
  for (const [key, at] of [[' ', 'x '], ['.', 'in ']]) { await put(p, at + '¦'); await typed(p, '[[pla'); const offered = await list(p); await typed(p, key); t.check(`iPhone: a name being looked for stays as typed, with "${key}" after it`, offered.length > 1 && await now(p) === `${at}[[pla${key}¦`, JSON.stringify([offered, await now(p)])); await p.keyboard.press('Escape'); }

  t.check('iPhone: a note asks for corrections and capitals, and for no words written ahead', await asks(p) === 'on on false', await asks(p)); t.check('iPhone: a file for a program does not', code === 'off off false', code); t.check('iPhone: and two spaces in it stay two', kept === 'port: 80  # web¦', JSON.stringify(kept));
  for (const [what, before, keys, after] of [
    ['a word is corrected at the space', 'say ¦', 'teh cat', 'say the cat¦'], ['at a full stop', 'say ¦', 'teh.', 'say the.¦'], ['in the middle of a line', 'say ¦ cat', 'teh ', 'say the ¦ cat'], ['by a longer one', 'I ¦', 'wont ', 'I won\u2019t ¦'],
    ['in the words of a link', '[say ¦](https://x.org)', 'teh ', '[say the ¦](https://x.org)'], ['in a heading', '# ¦', 'teh ', '# the ¦'], ['on the first line of an empty note', '¦', 'teh ', 'the ¦'], ['under the properties', '---\ntitle: a\n---\n\n¦', 'teh ', '---\ntitle: a\n---\n\nthe ¦'], ['also when three dots end them', '---\ntitle: a\n...\n\n¦', 'teh ', '---\ntitle: a\n...\n\nthe ¦'],
    ['two spaces make a full stop, as everywhere on it', 'say ¦', 'hi  x', 'say hi. x¦'],
    ['a word in code stays as typed', '```\nsay ¦\n```', 'teh cat', '```\nsay teh cat¦\n```'], ['at a full stop and at Enter too', '```\n¦\n```', 'teh.teh\n', '```\nteh.teh\n¦\n```'], ['two spaces in code stay two', '```\n¦\n```', 'a  b', '```\na  b¦\n```'], ['in code within a line', 'run `say ¦', 'teh.`', 'run `say teh.`¦'],
    ['in code in a quote', '> ```\n> ¦\n> ```', 'teh cat  x', '> ```\n> teh cat  x¦\n> ```'], ['in code that is a note itself', '```markdown\n¦\n```', 'teh cat  x', '```markdown\nteh cat  x¦\n```'], ['between the tags of a page', '```xml\n¦\n```', '<a>teh cat</a>', '```xml\n<a>teh cat</a>¦\n```'], ['but not after the code', '> ```\n> a\n> ```\n\n¦', 'teh ', '> ```\n> a\n> ```\n\nthe ¦'],
    ['in the properties', '---\ntitle: ¦\n---\n', 'teh cat\n', '---\ntitle: teh cat\n¦\n---\n'], ['also before they are finished', '¦', '---\nteh: teh\n', '---\nteh: teh\n¦'],
    ['in an address', 'see ¦', 'https://x.org/teh cat', 'see https://x.org/teh cat¦'], ['in one that begins with www', 'see ¦', 'www.teh.org cat', 'see www.teh.org cat¦'], ['in the address of a link', '[a](¦', 'teh.md)', '[a](teh.md)¦'], ['also of a finished one', '[a](¦)', 'teh.', '[a](teh.¦)'], ['in a tag', 'see ¦', '#teh cat', 'see #teh cat¦'], ['in the name of a person', 'ask ¦', '@teh cat', 'ask @teh cat¦'], ['in HTML', '¦', '<teh teh.', '<teh teh.¦'],
    ['three hyphens stay three hyphens', '¦', '---\n', '---\n¦'], ['quotation marks stay straight', 'say ¦', '"it\'s"', 'say "it\'s"¦'],
  ]) { const got = await write(before, keys); t.check(`iPhone: ${what}`, got === after, JSON.stringify(got)); }
  // A key the keyboard does not hear of leaves it with a capital, or without one, where the other is due.
  const hears = async (before, keys) => { await put(p, before); await p.evaluate(() => { heard = []; }); for (const key of keys) await p.keyboard.press(key); return (await p.evaluate(() => heard)).join(); };
  const all = await hears('say ¦', ['T', 'h', ' ', 'Backspace', '.', 'Enter']), fewer = await hears('```\nsay ¦\n```', ['T', ' ', 'Enter']); t.check('iPhone: its keyboard hears of every key, but not of a space in code', all === 'T,h, ,Backspace,.,Enter' && fewer === 'T,Enter', JSON.stringify([all, fewer]));
  await p.evaluate(() => { slow = true; }); const slow = [await write('say ¦', 'teh.'), await write('```\n¦\n```', 'teh.')]; await p.evaluate(() => { slow = false; }); t.check('iPhone: the same when the keyboard answers after the key is up', slow[0] === 'say the.¦' && slow[1] === '```\nteh.¦\n```', JSON.stringify(slow));
  await write('```\n¦\n```', 'teh'); await p.waitForTimeout(250); await p.keyboard.type('.'); t.check('iPhone: a word in code stays after a pause as well', await now(p) === '```\nteh.¦\n```', JSON.stringify(await now(p)));
  // A suggestion that is tapped is no key: it goes in wherever it is, as one change, and one Undo takes it back.
  await put(p, '```\nsay teh¦\n```'); await p.waitForTimeout(250); await p.evaluate(() => { window.changes = 0; editor.on('change', () => { changes++; }); fix(); }); await p.waitForFunction(() => changes, null, { timeout: 2000 }).catch(() => {});
  const tapped = [await now(p), await p.evaluate(() => changes)]; await p.evaluate(() => editor.undo()); t.check('iPhone: a suggestion tapped in code goes in, as one change', JSON.stringify(tapped) === JSON.stringify(['```\nsay the¦\n```', 1]) && await words(p) === '```\nsay teh\n```', JSON.stringify([tapped, await words(p)]));
  await write('say ¦', 'teh cat'); await p.evaluate(() => editor.undo()); const back = await words(p); await p.evaluate(() => editor.redo()); t.check('iPhone: Undo and Redo with a correction in between', back === 'say ' && await words(p) === 'say the cat', JSON.stringify([back, await words(p)]));
  /* Writing Tools: the words change without a word to the page, and one correction that brings no text ends it; after that each one can be put back, and brings its text along.
     replaceContentsOfRangeWithFragment and commit in https://github.com/WebKit/WebKit/blob/main/Source/WebCore/editing/WritingToolsCompositionCommand.cpp, and
     replaceContentsOfRangeInSession in https://github.com/WebKit/WebKit/blob/main/Source/WebCore/page/writing-tools/WritingToolsController.mm */
  const read = async () => { await H.settle(p, 200); return p.evaluate(() => { takeTyped(); return editor.getValue(); }); };
  for (const [what, before, after] of [['a passage', 'Dear Ann\n‹this are a leter from me›\nBye', 'Dear Ann\nThis is a letter from me.\nBye'], ['two lines', 'Dear Ann\n‹this are\na leter from me›\nBye', 'Dear Ann\nThis is a letter from me.\nBye'], ['a whole note', '‹this are a leter from me›', 'This is a letter from me.']]) {
    await put(p, before); await p.keyboard.press('Shift'); await p.waitForTimeout(250);
    await p.evaluate(text => { const quiet = e => e.stopImmediatePropagation(), kinds = ['beforeinput', 'input'], s = getSelection(); for (const kind of kinds) addEventListener(kind, quiet, true); document.execCommand('insertHTML', false, text); for (const kind of kinds) removeEventListener(kind, quiet, true); for (const _ of text) s.modify('extend', 'backward', 'character'); say('insertReplacementText', null, s.getRangeAt(0)); }, 'This is a letter from me.');
    const got = await read(); await p.evaluate(() => editor.undo()); t.check(`iPhone: ${what} written anew by Writing Tools is there, and Undo takes it back`, got === after && await words(p) === before.replace(/[‹›]/g, ''), JSON.stringify([got, await words(p)]));
  }
  await put(p, 'this are a leter¦'); await p.waitForTimeout(250); await p.evaluate(() => { const s = getSelection(), n = s.focusNode; for (const [from, to, text] of [[0, 4, 'This'], [5, 8, 'is'], [10, 15, 'letter']]) { s.setBaseAndExtent(n, from, n, to); say('insertReplacementText', text, s.getRangeAt(0), () => { n.replaceData(from, to - from, text); s.collapse(n, from + text.length); }); } });
  const proof = await read(); t.check('iPhone: several corrections of Writing Tools in one go', proof === 'This is a letter', JSON.stringify(proof));
  await put(p, 'this are¦'); await p.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); const s = getSelection(), n = s.focusNode; n.data = 'This is'; s.setBaseAndExtent(n, 0, n, 7); say('insertReplacementText', null, s.getRangeAt(0)); });
  const during = await read(); await put(p, 'say teh¦'); await p.evaluate(() => { const n = getSelection().focusNode; say('insertReplacementText', 'the', null, () => { n.data = 'say the'; }); }); const unsaid = await read(); await p.keyboard.press('Shift');
  t.check('iPhone: and with a key still said to be down, or without a word on what is replaced', during === 'This is' && unsaid === 'say the', JSON.stringify([during, unsaid]));

  await write('# Home\n\n¦', 'teh '); await p.locator('#btn-save').tap(); await p.waitForFunction(() => !saving && current.savedAt); await H.settle(p, 300); t.check('iPhone: the corrected word is what is saved', gh.files['Home.md'] === '# Home\n\nthe ', JSON.stringify(gh.files['Home.md']));
  // Backspace, and what is put in over a selection.
  for (const [what, before, key, after] of [
    ['Backspace takes a letter', 'ab¦c', 'Backspace', 'a¦c'], ['joins two lines', 'a\n¦b', 'Backspace', 'a¦b'], ['takes an empty line', 'a\n¦\nb', 'Backspace', 'a¦\nb'], ['does nothing at the start', '¦a', 'Backspace', '¦a'], ['takes what is selected', 'a‹b\n\nc›d', 'Backspace', 'a¦d'], ['takes a whole sign', 'a\ud83d\udc4d¦', 'Backspace', 'a¦'],
    ['a letter takes the place of what is selected', 'a‹b\n\nc›d', 'x', 'ax¦d'], ['of a whole long note', '‹' + 'Words\n'.repeat(3000) + '›', 'x', 'x¦'], ['and leaves the rest of the line as it is', 'a\u00a0b ¦', 'c', 'a\u00a0b c¦'],
  ]) { await put(p, before); await p.keyboard.press(key); const got = await now(p); t.check(`iPhone: ${what}`, got === after, JSON.stringify(got.slice(0, 90))); }
  // The editor draws a tab as some spaces, and a letter that cannot be seen as a dot: such a place in the page is not the place in the note.
  for (const [what, before, keys, after] of [
    ['a new task under one with a tab', '- [ ]\tone¦', 'Enter t w o', '- [ ]\tone\n- [ ]\ttwo¦'], ['its last word written anew', '- [ ]\tone¦', 'Backspace Backspace Backspace t w o', '- [ ]\ttwo¦'], ['and the tab taken out as well', '- [x]\tone¦', 'Backspace Backspace Backspace Backspace', '- [x]¦'],
    ['the first word before bold', '-\tcall¦ **Ann**', 'Backspace Backspace Backspace Backspace a s k', '-\task¦ **Ann**'], ['before a link', '1.\tMilk¦ from [[Shop]]', 'Backspace Backspace Backspace Backspace T e a', '1.\tTea¦ from [[Shop]]'], ['in code with two tabs', '```\n\tx = 1\told¦\n```', 'Backspace Backspace Backspace n e w', '```\n\tx = 1\tnew¦\n```'],
    ['a letter before the tab', '-¦\tcall **Ann**', 'x', '-x¦\tcall **Ann**'], ['at the start of a line that begins with one', 'a\n¦\tcall **Ann**', 'x', 'a\nx¦\tcall **Ann**'], ['a selection up to a tab', '1. one\n‹2.\t›Milk from [[Shop]] today', 'Backspace', '1. one\n¦Milk from [[Shop]] today'], ['from a tab on', 'a **b\t‹c** d› e', 'Backspace', 'a **b\t¦ e'], ['beside a place to break a word', '- so\u00ad¦ft **b** x', 'Backspace', '- so¦ft **b** x'],
  ]) { await put(p, before); for (const key of keys.split(' ')) await p.keyboard.press(key); const got = await now(p); t.check(`iPhone: beside a tab: ${what}`, got === after, JSON.stringify(got)); }
  // What the keyboard or a finger has selected in the page is what goes, also where the editor reads that place wrongly.
  await put(p, '1. one\n2.\tMilk from [[Shop]] today¦'); await p.evaluate(() => { const tab = [...editor.getInputField().querySelectorAll('.cm-tab')].pop().firstChild, w = document.createTreeWalker(editor.getInputField(), 4); let n; while ((n = w.nextNode()) && !n.data.startsWith('2.')); getSelection().setBaseAndExtent(n, 0, tab, tab.data.length); });
  await p.waitForTimeout(250); await p.keyboard.press('Backspace'); t.check('iPhone: beside a tab: what a finger has selected', await now(p) === '1. one\n¦Milk from [[Shop]] today', JSON.stringify(await now(p)));
  await put(p, 'one\n\n**two** three¦'); await p.evaluate(() => { document.execCommand('selectAll'); }); await p.waitForTimeout(250); await p.keyboard.press('x'); t.check('iPhone: "Select All" in its own menu, and a letter', await now(p) === 'x¦', JSON.stringify(await now(p)));
  // Of a very long note only a part is in the page.
  const long = 'Words here\n'.repeat(5000); for (const [what, before, key, after] of [['all of it selected at its start, and Backspace', '¦' + long, 'Backspace', '¦'], ['the same at its end', long + '¦', 'Backspace', '¦'], ['a letter in place of all of it', '¦' + long, 'x', 'x¦']]) { await put(p, before); await p.evaluate(() => editor.execCommand('selectAll')); await p.keyboard.press(key); const got = await now(p); t.check(`iPhone: a very long note: ${what}`, got === after, got.length + ' ' + JSON.stringify(got.slice(0, 60))); }
  await put(p, '‹' + long + '›'); await p.evaluate(() => { const n = getSelection().focusNode; getSelection().collapse(n.nodeType === 3 ? n : document.createTreeWalker(n, 4).nextNode(), 0); }); await p.keyboard.press('x'); t.check('iPhone: a very long note: only a letter, where a finger has just put the cursor', (await words(p)).length === long.length + 1, String((await words(p)).length));
  await put(p, 'one ¦two'); await p.evaluate(() => { getSelection().collapse(getSelection().focusNode, 0); }); await p.keyboard.press('x'); const to = await now(p);
  await put(p, 'one ¦two'); await p.evaluate(() => { const n = getSelection().focusNode; getSelection().collapse(n, n.data.length); }); await p.keyboard.press('x'); t.check('iPhone: a letter goes where the keyboard has just moved the cursor to', to === 'x¦one two' && await now(p) === 'one twox¦', JSON.stringify([to, await now(p)]));
  // The editor keeps a character of its own on an empty line: a phone may name that one, or none at all.
  await put(p, 'a\n¦\nb'); await p.evaluate(() => { const s = getSelection(), n = document.createTreeWalker(s.focusNode.nodeType === 3 ? s.focusNode.parentNode : s.focusNode, 4).nextNode(); s.collapse(n, n.data.length); system('deleteContentBackward', -n.data.length, ''); }); const filler = await now(p); await p.evaluate(() => { system('insertText', 0, ''); });
  t.check('iPhone: Backspace takes an empty line, whatever it names there, and nothing put in takes nothing', filler === 'a¦\nb' && await now(p) === filler, JSON.stringify([filler, await now(p)]));
  await put(p, 'say ‹teh› now'); await p.evaluate(() => { const s = getSelection(), r = s.getRangeAt(0), e = new InputEvent('beforeinput', { inputType: 'formatBold', bubbles: true, cancelable: true }); Object.defineProperty(e, 'getTargetRanges', { value: () => [new StaticRange(r)] }); editor.getInputField().dispatchEvent(e); }); t.check('iPhone: Bold in its own menu takes no words away', await words(p) === 'say teh now', JSON.stringify(await words(p)));
  await put(p, 'one ¦'); await p.evaluate(() => { document.execCommand('insertText', false, 'two'); }); await p.keyboard.press(' '); await H.settle(p, 200); t.check('iPhone: words put in without a key, and a key straight after', await now(p) === 'one two ¦', JSON.stringify(await now(p)));
  await put(p, 'Words\n'.repeat(60) + '¦'); await p.evaluate(() => { editor.scrollTo(null, editor.charCoords({ line: 60, ch: 0 }, 'local').top - editor.getScrollInfo().clientHeight - 60); }); await p.keyboard.press('x'); t.check('iPhone: the line written in comes into view', await p.evaluate(() => editor.cursorCoords(null, 'window').bottom <= document.getElementById('editor-pane').getBoundingClientRect().bottom + 1));
  await put(p, '¦' + 'Words\n'.repeat(9000)); await p.evaluate(() => { editor.scrollTo(null, 30000); }); await p.waitForFunction(() => !editor.hasFocus()); await p.keyboard.press('Enter'); t.check('iPhone: Enter with the cursor far out of sight', (await words(p)).startsWith('\nWords'), JSON.stringify((await words(p)).slice(0, 20)));
  // Another maker's keyboard sends no keys, only text.
  const line = async () => { if (H.engine() === 'chromium') await (await c.newCDPSession(p)).send('Input.dispatchKeyEvent', { type: 'char', text: '\r' }); else await p.evaluate(() => { document.execCommand('insertParagraph'); }); await H.settle(p, 200); return now(p); };
  await put(p, '- a¦'); const next = await line(); await put(p, 'in ¦'); await typed(p, '[[pla'); const picked = await line(); t.check('iPhone: a new line put in without a key carries the list on, and picks the note', next === '- a\n- ¦' && picked === 'in [[Plan]]¦', JSON.stringify([next, picked]));
  await put(p, 'say ¦'); await p.waitForTimeout(250); await p.evaluate(() => { document.execCommand('insertText', false, 'teh'); fix(); }); await H.settle(p, 200); t.check('iPhone: a suggestion tapped before the word was read', await now(p) === 'say the¦', JSON.stringify(await now(p)));
  if (H.engine() === 'chromium') { // Japanese, say: words are held back until they are finished
    const cdp = await c.newCDPSession(p), half = async before => { await put(p, before); await p.waitForTimeout(60); await cdp.send('Input.imeSetComposition', { text: 'cd', selectionStart: 2, selectionEnd: 2 }); await H.settle(p, 30); };
    await half('- a¦'); await cdp.send('Input.insertText', { text: 'cd' }); await p.keyboard.press('Enter'); const one = await now(p); await half('- a¦'); await cdp.send('Input.insertText', { text: 'cd' }); await cdp.send('Input.insertText', { text: ' x' }); await H.settle(p, 200);
    t.check('iPhone: Enter, and text, straight after a word that was held back', one === '- acd\n- ¦' && await now(p) === '- acd x¦', JSON.stringify([one, await now(p)]));
    await half('- a¦'); await p.evaluate(() => { window.blurs = 0; editor.getInputField().addEventListener('blur', () => { blurs++; }); }); await p.keyboard.press('!'); await H.settle(p, 100); const held = await p.evaluate(() => { const n = blurs; takeTyped(); return [n, editor.getValue()]; }); await half('- a¦'); await p.keyboard.press('Enter'); await H.settle(p, 200);
    t.check('iPhone: a key that comes while a word is held back does not let go of the keyboard, and Enter carries the list on', JSON.stringify(held) === '[0,"- acd!"]' && await now(p) === '- acd\n- ¦', JSON.stringify([held, await now(p)]));
  }
  if (H.engine() === 'chromium') { const cdp = await c.newCDPSession(p); await put(p, '- a¦'); await p.waitForTimeout(60); await cdp.send('Input.imeSetComposition', { text: 'cd', selectionStart: 2, selectionEnd: 2 }); await H.settle(p, 30); await cdp.send('Input.insertText', { text: 'cd' }); await p.keyboard.press('Backspace'); await H.settle(p, 200); t.check('iPhone: and Backspace straight after such a word', await now(p) === '- ac¦', JSON.stringify(await now(p))); }
  await put(p, '- a¦'); await p.evaluate(() => applyAccess('Read only')); for (const key of ['Backspace', 'Enter', 'b']) await p.keyboard.press(key); await H.settle(p, 200); const shut = [await words(p), await p.evaluate(() => editor.getInputField().innerText.trim())]; await p.evaluate(() => applyAccess('')); t.check('iPhone: nothing changes in a note that cannot be written to', JSON.stringify(shut) === '["- a","- a"]', JSON.stringify(shut));
  // Signing out lets go of the note some time before the page goes.
  await put(p, 'say ¦'); await p.evaluate(() => { window.was = current; current = null; }); await p.keyboard.press(' '); await p.evaluate(() => { current = was; }); t.check('iPhone: a space while the page is being left', p.errors.length === 0, p.errors.join(' | '));
  // A capital at the start of a line is the phone's own: it cannot be refused, so it has to count.
  await write('¦', '---\nTags: [garden]\n---\n'); t.check('iPhone: "Tags:" with a capital are tags', await p.evaluate(() => noteTags(edited()).tags.join() + ' ' + JSON.stringify(withTag(edited(), 'work'))) === 'garden "---\\ntags: [\\"garden\\", \\"work\\"]\\n---\\n"', await p.evaluate(() => noteTags(edited()).tags.join() + ' ' + JSON.stringify(withTag(edited(), 'work'))));
  t.check('iPhone: and such tags written in a way Padgit does not know are left alone', await p.evaluate(() => ['Tags : [a]', '"Tags": [a]'].every(line => withTag('---\n' + line + '\n---\n', 'x') === null)));
  const foot = []; for (const [mark, text] of [['note', 'Note'], ['Note', 'note']]) { await put(p, `Words[^${mark}] here.\n\n[^${text}]: More of it.\n¦`); await p.locator('#btn-preview').tap(); await p.waitForFunction(() => inPreview() && document.querySelector('#preview p')); foot.push(await p.evaluate(() => [...document.querySelectorAll('#preview sup')].map(el => el.dataset.noteFoot + ':' + el.textContent).join())); await H.edit(p); }
  t.check('iPhone: and "[^Note]:" belongs to "[^note]", in either order', foot.join(' ') === 'rnote:note,dnote:Note rnote:Note,dnote:note', foot.join(' '));
  t.check('iPhone: no page errors', p.errors.length === 0, p.errors.join(' | ')); await c.close();
}
{ // An iPad says it is a Mac.
  const c = await H.context(H.fakeGitHub({ files: { ...FILES } }), { touch: true, agent: IPAD, viewport: { width: 1024, height: 768 } }), modes = await H.realEditor(c), p = await H.page(c); await p.addInitScript(() => { Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); }); await p.reload();
  await H.signIn(p); await modes(p); await p.waitForFunction(() => treeState === 'ok' && !pinScanning); await p.evaluate(() => openFile('Home.md')); await p.waitForFunction(() => current?.path === 'Home.md'); await H.edit(p); await keyboard(p);
  await put(p, 'say ¦'); await p.keyboard.type('teh cat'); t.check('iPad: a word is corrected', await now(p) === 'say the cat¦', JSON.stringify(await now(p))); await c.close();
}
await H.stop(); t.finish();
