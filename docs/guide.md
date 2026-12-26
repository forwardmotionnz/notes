# Using Padgit

The detailed guide. For a first note in two minutes, see [Try it](../README.md#try-it).

## Look around first

On the sign-in screen, **Look around first** opens Padgit with a few sample
notes, without an account or a GitHub sign-in. Everything works on them:
open, edit, tick, link, Preview, Today. They live only in that browser tab:
nothing is sent anywhere, and closing or reloading the tab starts them
afresh. Renaming and moving are not available there. **Sign in** in the
banner at the top leaves the demo.

## Sign in with a token instead

For the most privacy short of running your own copy: on the sign-in
screen, open **Sign in with a token instead** and use a GitHub fine-grained
personal access token instead of the app. Make it with the link there,
choosing **Only select repositories** (your notes repository),
**Contents: Read and write** and an expiry date, then paste it. It goes
only from your browser to GitHub: no app is installed and the sign-in
service is never used. Padgit lists the repositories the token can read,
which may include public ones it cannot save to; it saves only to the ones
you gave it. Padgit cannot tell in advance whether a token may save, so a
token without **Read and write** is found out at the first save, and what
you typed is kept.
When the token expires or is deleted on GitHub, Padgit signs you out and
keeps what you had not saved; make a new token and sign in with it.

## New to GitHub?

GitHub is where your notes are stored. You need a free account
([make one](https://github.com/signup)); you never need to write code. A few
words you will meet:

- **Repository**: a folder of files on GitHub, with a history of every
  change. Make it private and only you (and apps you allow) can see it.
  Your notes repository holds your notes as ordinary text files.
- **Commit**: one saved change in that history. Each time Padgit saves, it
  makes a commit, so earlier versions can always be found again.
- **GitHub App**: how Padgit gets permission. When you sign in, GitHub asks
  where to *install* it: choose **Only select repositories** and pick your
  notes repository. Padgit can then read and write files there and nowhere
  else. You can remove it at any time in GitHub's settings.

Because your notes are plain files in your own repository, AI tools you
connect to GitHub (Claude, ChatGPT, Codex and others) can read them and, if
you allow it, add to them. Padgit itself sends your notes nowhere but GitHub.

## Finding and saving notes
The editor's formatting bar inserts or toggles Markdown around selected text
or lines: bold, italic, heading, bulleted/numbered/task lists, links, quotes and
code. With no selection, inline actions select a placeholder to replace. A list
button turns one kind of list into another, and numbers a list anew.
Ctrl/Cmd+B and I format text; Ctrl/Cmd+Shift+K inserts a link. Ctrl/Cmd+K
continues to open the note switcher. Undo works in both editors. On a phone,
swipe the bar sideways for the rest of its buttons.

**Lists carry on.** Press Enter at the end of a bullet, a number or a tick box
and the next one is ready; press it again on the empty one to end the list.
**Tab** puts an item under the one above it, with everything beneath it, and
**Shift+Tab** brings it back out; the bar's **Indent** and **Outdent** do the
same without a keyboard. Numbers that count on (1, 2, 3, or 5, 6, 7) go on
counting, a list of nothing but 1s stays one, and numbers you chose yourself
are left alone. A quote carries on too; between code marks Enter is just Enter.
Shift+Enter gives a plain new line anywhere.

**Links to your notes.** Type `[[`, or press **Link to a note** in the bar, and
Padgit offers your notes, the ones you opened last first. Type any part of the
name or folder, in any order, then press Enter (arrow keys choose another) or
tap one. It writes the note's name, with its folders where two notes share it. Escape closes the
list; just keep typing to link to a note you have not written yet.

**Autocorrect and capitals.** While you write a note on a phone or a tablet, its
keyboard corrects words and starts sentences with a capital, as in your other
apps and as the device's own settings say. On an iPhone or iPad, code, the
properties at the top of a note, tags, addresses and a name you are looking for
after `[[` stay as you typed them, unless you tap a suggestion. An Android
keyboard, or one from another maker on an iPhone, does not tell Padgit which
words it changes, so there it may correct these too; on most, Backspace straight
afterwards brings your word back. No keyboard lets Padgit refuse a capital: where
a line of code or a property has to begin with a small letter, tap Shift first.
Files that are not notes (`.json`, say) are not corrected, and on a computer
nothing is.

Editor and Preview use a centred reading column on wide screens. Settings →
**Note text size** changes both at once (Smaller, Normal or Larger), remembers
the choice in this browser and keeps it after sign-out. Phone text stays at
least 16 pixels to avoid focus zoom.

Opening a note updates the address. Bookmark or copy it to return after
sign-in; choose the same repository and branch in Settings. If the note has been
renamed or deleted since, Padgit says so. Browser Back and Forward (or Alt+← and
Alt+→) and phone back gestures move between notes, and back to the home screen.
Leaving still saves edits or keeps their draft. Filenames are in the address
fragment (not sent to the static host), and may remain in browser history.

Settings includes **About Padgit**, with the version, GitHub repository,
privacy note, changelog and **Report a bug**. Links open in a new tab.

Before browsing folders, you can use **Find** in the header or **Ctrl/Cmd+K**
to open a note by name or path. Recent notes appear first for an empty query;
type words in any order, with or without their accents, and exact names come
first. Use arrow keys and Enter, or tap a result. Escape closes the switcher.
This looks at names in the loaded file list; its last line,
**Search contents for “…”**, [looks inside the notes](#preview-and-search)
and shows what it finds in Files.

The line below the note keeps its save status visible, including in Preview:
Saved, Saving, Unsaved changes, a conflict, or an offline draft. A successful
save in this open note shows its time. Word count counts whitespace-separated
parts of the Markdown source, including frontmatter and Markdown markers.
If browser storage is full or blocked, the line says the local copy is
unavailable; save or copy your text before closing the page.

## The home screen, and the bar on a phone

On a phone, **Home**, **Search**, **New note** and **Today** are at the foot of
the screen, one tap away. The bar makes room for the keyboard while you type. A
computer, or a phone on its side, has the same things beside Files.

**Home** is what you see when no note is open: your pinned notes; the notes others
changed since you last looked (an agent, say), with their first words, when and by
whom; and the ones you used last. Choose one to open it. Going Home saves what you
typed, and open notes keep their tabs. On a computer it shows before the first note
is opened and after the last tab is closed.

**Today** and a new note open ready to type, after the last words. You can start
typing before Today is there: what you type shows, and goes to the end of the
note when it opens. If Today cannot open, your words are kept for the next time.

## No notes repository yet


Signed in, but Padgit is on no repository? The app shows two steps and
nothing else: **Create a repository** opens GitHub's form with the name
`notes` and *Private* already filled in, and **Let Padgit use it** opens the
page where you choose that repository for the app. Both open in a new tab.
Come back to the Padgit tab and it notices by itself (or press *Check now*):
with one private repository you go straight in, with several you choose
(a private one called `notes` is offered first). A public repository is never
chosen for you, and choosing one says that anyone can read what is saved
there.

## A brand new, empty repository

A repository with no commits works: the file list says it is empty, and the
first note you save creates its main branch. If
the repository's main branch is later renamed, or your first push from
elsewhere creates a differently named one, the app follows it and says so.

## Writing, saving and organising

**Today** (at the foot of the screen on a phone, the calendar beside the find box
on a computer) opens your daily note, by your device's own date, with the cursor
after the last words. It does not wait for GitHub: it opens the copy on the device,
or begins the day's note, also without a signal, and saves it when the signal is
back. If another device has begun the same day meanwhile, the two become one note.
Without Obsidian settings it uses `Daily/YYYY-MM-DD.md`. If your vault has
`.obsidian/daily-notes.json`, Padgit reads its folder, format and template
without changing that file. An empty folder means the repository root.
Common Moment year, month, day and time tokens and `[literal text]` work;
unsupported filename formats fall back to `YYYY-MM-DD` with a notice.
Templates support `{{title}}`, `{{date}}`, `{{time}}` and explicit formats
such as `{{date:dddd, D MMMM YYYY}}`; template scripts are not executed.
To start every new daily note from a template, write the template as an
ordinary note (headings, prompts, `{{date}}` and the other placeholders
above), save it, then choose **⋯ → Use for new daily notes** in that note.
Today now starts each new day's note from it; **⋯ → Stop using for new daily
notes** goes back to blank notes. Padgit records the choice as the
`template` line of Obsidian's `.obsidian/daily-notes.json` (making that file
if needed, with daily notes in `Daily/`, or at the top level if daily notes
are already there), so it works on every device and in Obsidian. Nothing
else in that file changes. If the template note is later renamed or
deleted, Today says so: choose the template again from the note you want.
A new note, daily or not, is created once you write something in it, tick a task
in it, or press **Save**. One you only looked at leaves nothing behind. Existing
notes and drafts are preserved. Missing templates or invalid settings show an
explanation and leave the current note alone.

- Folder tree of the repository, collapse state remembered. Opening a note
  (from a tab, a link, search or Back) opens the folders above it, marks it
  and scrolls Files to it; folders you opened stay open, and the keyboard
  stays where it was. **Collapse all** (the button beside New folder in the
  Files heading) closes every folder at once; it only changes the list.
  **Refresh**, in the same heading, reloads the list from the repository.
  Above Files, **Recent**, **Tags** and **Deleted** are tabs: each opens its
  list, one at a time, and tapping it again closes it.
  While you scroll a long folder, the folders it is in stay at the top of
  the list, so you can always see where a note is
- **New note** (at the foot of the screen on a phone, and the **+** beside the
  find box) asks for a name and a folder: it starts in the folder of the note you have open, lists every folder in the repository, and offers **New
  folder…** for one that does not exist yet (it is made when the note is first
  saved). The line underneath shows exactly where the note will go; if a note
  with that name is already there, it offers to open it instead. Each folder
  in Files also has a **+** (on hover on a computer, always on a phone) that
  opens New note in that folder
- Markdown editor that saves itself; `Ctrl`/`Cmd`+`S` commits at once
- The note's **⋯** menu, at the top right, holds **Rename or move**,
  **Outline**, **Tags** and **Delete**.
- **New folder** (the folder button beside **Files**) adds an empty folder,
  at the top level or inside another. Git keeps a folder only while it holds
  a file, and Padgit writes no file of its own to your repository, so the
  folder is kept on this device until you put a note in it (its **+**, drag
  a note onto it, or **Rename or move**); from then on it is an ordinary
  folder everywhere. An empty one can be removed with its **×**
- **Rename or move** opens the same dialog on the note's name and folder:
  change either, and the line underneath says where it will go. A saved note
  moves in a single commit: it either happens completely or not at all, and
  it never overwrites another file (a name that is taken is refused before
  anything is sent). A new note you have not saved yet can be renamed or
  moved too; that only changes where it will be saved, so nothing is sent
- **Links follow a rename or move**, in the same commit. Links to the note
  in your other notes, and in their properties, lead to its new name or place,
  and the links in the note itself still lead where they did. Only the address
  changes: the words shown, the heading after `#` and the way you wrote it stay.
  The message says how many notes that touched. Not changed: links written
  as HTML, links in files that are not Markdown notes (an Obsidian Canvas, for
  example), and wikilinks when the new name has a character that cannot stand in
  one (`[`, `]`, `|`, `#`, `^`, `\` or a backtick); the message counts those. It looks through every note in the
  [copy on this device](#a-copy-of-your-notes-on-this-device) and up to 300 that
  are not in it, and says how many were left out
- With a mouse, you can also drag a note in Files onto a folder to move it
  there, or onto the **Files** heading to move it to the top level. It is
  the same single commit as Rename or move, and is refused the same way (a
  name already taken there, or a note changed on GitHub since the list
  loaded). Expand a folder first to drop into a folder inside it. Unsaved
  words go with the note. On a phone or tablet without a mouse, use
  **Rename or move**: dragging in a list would fight scrolling
- **Delete** removes the open note in a single commit, after asking. Nothing
  is lost for good: the note stays in the repository's history, and on
  github.com the file's history (or the commit that deleted it) lets you
  copy it back. If it changed elsewhere since you opened it, it is not
  deleted.
- **Recently deleted** (the **Deleted** tab above Files) lists notes deleted in the
  last 30 changes to the repository (here or anywhere else), newest first.
  **Restore** brings a note back as it was just before its latest deletion,
  in one commit, and opens it. It never overwrites a note made at that name
  since, and a read-only repository says why nothing can be restored.
  Nothing extra is kept in your repository: the list is read from its
  history, only when you expand it. Older deletions are still in the
  history on GitHub.
- **Who changed it.** **Recent** names who made each recent change: *you*,
  or an agent such as Claude or Codex (see [Using Padgit with
  agents](#using-padgit-with-agents)). A note someone else changed after you
  last opened it on this device is marked **New**.
- **History**, in a saved note's **⋯** menu, lists its last 20 changes,
  newest first, with when, who and the change's description. Open one to see
  the lines it removed and added. **Restore this version** puts that version
  back as a new change (the later ones stay in the history), through the
  ordinary save: if the note changed elsewhere meanwhile, that change is
  merged or kept, never lost. It is not offered while the note has unsaved
  changes, while it is saving or moving, nor in a read-only repository. A
  change that deleted the note is listed but cannot be restored from here
  (see **Recently deleted**), and history from before a rename or move is
  not shown.
- **Download**, in the **⋯** menu, saves the open note as a file on this
  device, under its own name: what is on screen, unsaved changes included,
  with its line endings kept. Nothing is sent to GitHub. Pictures the note
  shows from other files in the repository are not included.
- To print a note, or make a PDF of it, use your browser's Print. The whole
  note is printed, over as many pages as it needs and without the app around
  it: as formatted from **Preview**, or as plain text from **Edit**.
- Pin or unpin the open note using the star beside its name. Pinned files
  appear at the top of Files as shortcuts and open like any other note. A pin is saved in the note itself, as the property
  `pinned: true` at its top (Obsidian shows it as a property; other editors
  keep it), so it shows on every device; pinning saves the note, unsaved
  edits included, and unpinning removes only that line. Each browser reads
  each note once to find pins (and to keep [a copy of it](#a-copy-of-your-notes-on-this-device)),
  and after that only notes that changed. Files that cannot hold a property (not Markdown,
  or in a read-only repository), and pins made before this change, stay
  pinned in this browser only; unpinning one and pinning it again moves it
  into the note. A pin whose note is no longer in the repository is not shown. A short line under Pinned explains this the first time;
  **Got it** hides it in that browser, and the **ⓘ** beside Pinned shows it
  again.
- Any note's Preview has live checklists. Add a task in Edit, as a `- [ ]`
  line or with the toolbar's checklist button. In Preview, tick it, tap its
  text to edit it, drag its handle to reorder it, or use its **⋯** menu for
  Edit, Move up, Move down and Remove; moving
  or removing a parent includes its nested tasks and continuation paragraphs.
  Ticks and
  edits go to GitHub one at a time; clicks made while one is on its way
  share the next commit. A task's ⋯ menu is always shown on a phone and
  appears on hover on a computer. **Remove** takes out one task and **Clear
  done** every ticked one, each in one commit, with a few seconds to press
  **Undo**
- Filter across every path in the repository
- The file list: on a computer, the button at the top left hides it to give the note the whole
  width, and dragging its right edge makes it wider or narrower (the arrow
  keys work on the edge too; double-click puts it back to the usual width).
  Both are remembered in this browser. On a phone, ☰ opens it over the note,
  with the search box at its top.
- Light and dark: **Settings → Theme** is *Same as this device* unless you
  choose Light or Dark, which this browser then remembers (signing out keeps
  it)
- A layout that works on a phone

Each save is one commit. Notes save themselves two seconds after you stop
typing, and straight away when you switch to another app or tab. Beside the
note's name, a green dot with **Saved** means GitHub has it; with unsaved
changes it turns into a **Save** button (on a phone, the dot alone), and
`Ctrl`/`Cmd`+`S` works any time. A file you have only opened, or a
restored draft you have not typed into yet, is never saved on its own.
Switching to another file never asks anything: what you typed is committed
on the way out. If that cannot happen yet, it is kept as a draft: without a
signal, or while GitHub has trouble, Padgit goes on trying as long as it is
open; a conflict waits for you to come back to the note.

A write carries the version it was based on, so if
the file changed underneath you GitHub rejects it: you are told, your text
stays in the editor, and that file stops saving itself until you resolve it.
Nothing is silently overwritten.

Unsaved changes are kept in the browser as you type, one draft per file, so a
reload, a closed tab or a phone closing the app in the background loses
nothing. Open the file again and the draft is back, marked *unsaved draft*;
saving commits it and removes it, **Discard** throws it away and loads the
version on GitHub. A draft remembers which version it started from, so if the
file changed on GitHub in the meantime, saving never overwrites it: it is
merged when the changes are on different lines, or reported as a conflict
(a draft restored after a reload can only be merged while the version it
started from is still on this device; otherwise you keep both). Signing out deletes every draft in that browser.

## A copy of your notes on this device

Padgit keeps the text of your Markdown notes, and the list of your files, in
this browser. So the app opens at your last note at once, a note opens the
moment you choose it, and search, **Tags** and **Linked from** look through all
of them without waiting. GitHub is still where your notes are: each time, Padgit
asks it too, and when it has a newer version, that takes the place of the one
you see, which stays where you were reading, and a message says so.
It never replaces words you have not saved: then the message says the note has
also changed, and saving puts the two together or asks. Coming back to the page
after a while does the same for the note you have open, and follows it if it was
moved to another name or folder there.

**Without a signal** you can open, read and search what is on the device, and a
message says that this is what you see; it says so too when GitHub is slow to
answer. Padgit goes on trying by itself. What you write then stays on this
device as an unsaved draft, in as many notes as you like, and each shows
*(unsaved)* on its tab, on Home and in **Recent**. When the signal is back they are saved one after
another, together with changes made to other lines meanwhile. If you closed
Padgit in between, open the note and write on in it, or press **Save**. Ticking a task in
Preview, pictures, History and Recently deleted need a connection. Padgit itself
opens without one, once it has been opened on the device with the copy on.

The first time, Padgit downloads each note once, in the background, and after
that only the ones that changed: at most 400 a minute, however many tabs are
open, so that saving never has to wait for it. In a repository with thousands of
notes it carries on at the next visit. **Settings → Keep a copy of my notes on this device** says how many
are here, and turns the copy off. Signing out deletes it. It is never made with
**Forget me when I close the browser**. The [privacy note](../PRIVACY.md#the-copy-of-your-notes)
says who could read it.

## Preview and search

Markdown notes open in Preview; new or empty notes, notes with a restored draft, and other
text files open in Edit.
Use the **Edit / Preview** switch at the top to read the current note, including unsaved edits,
as rendered Markdown. **Edit** returns to the unchanged source, at the part you
were reading, with the cursor at the end of a line there (or at the end of the
note when that is in view), ready to write. **Preview** shows the part you were
writing in; if you do not scroll it, Edit comes back exactly as you left it.
Headings use your device's book face. Obsidian callouts (`> [!tip] Title`, `> [!warning]`,
and foldable `> [!note]-` or `> [!note]+`) appear as coloured boxes with an
icon; other editors see an ordinary quote. `==Highlights==` are marked, and
footnotes (`[^1]` in the text, `[^1]: the note` on a line of its own) show as small
numbers: choose one to go to its footnote, and the footnote's own to go back. Simple properties (frontmatter) appear as chips above
the note, such as *Pinned* and its tags; anything more complex appears as its
text; checklists are editable and [links](#using-it-with-an-existing-obsidian-vault) open
notes. Repository PNG, JPEG, GIF and WebP images appear in Markdown image
references and Obsidian `![[image.png]]` embeds. Relative paths resolve from the
note's folder; `/` starts at the repository root. Up to 20 images, each no larger
than 10 MB, load with four requests at a time (images over 1 MB are read as Git
blobs, as GitHub only hands smaller files over with their contents). External images, SVGs, hidden paths
and known symlinks show a notice instead. Missing or undecodable images also
show an explanation. Images never become editable notes.
If the preview libraries cannot load,
Padgit explains this and keeps the editor available.

Save or resolve source changes before editing a checklist. Read-only
repositories keep every checklist control read-only. Unusual or ambiguous
Markdown stays read-only in Preview with a notice; use Edit for its source.
Sub-tasks indented with tabs (as Obsidian writes them) or spaces, and tasks
inside a quote or a callout (such as `> [!todo]`), work like any other;
a quote with a line that carries on without its `>` is one of the unusual
cases. Failed task text edits are kept as drafts and return
when the note is reopened; words for a task that somebody else has changed in the
same moment are kept as a note beside it, `name (unsaved copy).md`. Clear done removes checked lines only, leaving
unchecked children (a ticked task stays when its unchecked sub-tasks are
indented a tab or four spaces, which would otherwise read as code); **Remove**
in a task's ⋯ menu takes the whole task away, with its children. Both offer Undo.

In **Files**, typing filters filenames instantly, and the last line of the
list offers **Search contents for “…”**: choose it, or press **Enter**, to
search note text as well, including local drafts. A note is found when its name
and its text hold all your words, in any order, with or without their accents
(*marama* finds *Mārama*; *ł*, *ø* or *ß* are letters of their own, to be typed
as they are); words between quotes, as in *“board meeting”*, stay together, also
over the end of a line. Each result shows the place where most of them stand
together: choose it, and the note opens there. Notes with your words in their
name come first, then those with all the words in one line. The results stay in
Files until you clear the find box; until then Pinned, Recent and Tags make room
for them. The arrow keys go from the find box through the list and back, Enter
opens, and the right and left arrows open and close a folder.

Search covers every note in the
[copy on this device](#a-copy-of-your-notes-on-this-device), and up to 300 files
that are not in it, read from GitHub four at a time (fewer when GitHub's hourly
limit is near: saving comes first);
files over 1 MB and hidden folders are excluded. It reports unreadable files,
what it left out and partial file lists rather than claiming a complete search.
It asks GitHub for newer versions first; without an answer in two seconds it
searches what is here. On a slow connection, what it has found so far shows
while it goes on.
Choose it again to update results after edits. Search creates no index or extra repository files.

## If a request fails

If GitHub or the connection fails, the message stays visible until another
action, and what you see is the copy on this device, where there is one. Retry the same button: **Save** for a note, the file-list refresh
button for the list, or the file name to open it again. A request that does
not answer times out after 30 seconds. A temporary sign-in service outage
keeps your sign-in; a rejected refresh token still asks you to sign in again.
For a rate limit, wait for the time shown before retrying. Padgit also holds
requests during that wait. Repository rules may require the repository
owner's help before a write can succeed.

An interrupted save keeps your draft, and the next one looks first whether the
words before it have reached GitHub, also after a reload: what you wrote since
goes on top of them, and nothing is saved twice. If your own earlier save is
taken for somebody else's all the same, it is reported as a conflict: **Save as
copy** keeps your text as a new note beside it. Padgit does not silently
replace a version it cannot verify.

If a note changed on GitHub while you were editing it (another device, a
colleague), saving merges the two when you changed different lines, and
says so. Where you both changed the same lines nothing is guessed: the note
is marked as a conflict, and **Save as copy** saves your version as
"name (my copy).md" beside it while the note shows theirs, or **Discard**
loads theirs and drops yours. No conflict markers are written into notes.

A box you tick, or a task you edit, remove or bring back, goes into the note as
it is on GitHub by then, even if it changed there since you opened it. If the
same line was changed there, or the save fails, the list goes back to what
GitHub has and says so; a task text edit that could not be saved is kept as a
draft of the note, and returns when you reopen it. Changing repositories while a checklist is saving keeps
its pending text as a draft in the original repository. Return there and
open the note to recover it; copy the text before discarding if it reports a conflict.
If browser storage is full, changing between remembered and session-only
mode stops and explains why, keeping the drafts in their original storage.

## Repositories you cannot change

An archived repository, or one your GitHub account can only read, opens
read-only: a red `read-only` badge says why, the editor is locked and there
is nothing to save, so nothing is ever sent. If a repository is deleted,
renamed or the app is removed from it, the file list says so and points you
to settings.

## Using it on several computers

It is a web page, so any browser works: home, work, phone. Sign in once per
browser. On a phone, open the URL and choose *Add to Home Screen*.
The home-screen shortcut is named **Padgit**, uses the paper icon and opens
the app in its own window. Without a connection it opens with the
[copy of your notes](#a-copy-of-your-notes-on-this-device) on the device; saving to
GitHub needs one.
On iPhone or iPad, sign in again in the home-screen app. Save any browser
drafts first; they stay in the browser. When GitHub opens in a browser to
choose repositories, return to the Padgit home-screen app afterwards.
On a phone, the editor follows the space above the keyboard, keeping the
caret and header controls visible. Pinch zoom remains available.

On a work or shared computer, tick **Forget me when I close the browser**
before signing in. The sign-in and drafts are kept for this browser session
only, not in its lasting storage, and go when the tabs are closed. Drafts of
unsaved changes still survive a reload in this mode, so save before you
leave, and press **Sign out**: a browser set to reopen its tabs on start
brings the session back with them (see the [privacy note](../PRIVACY.md)). A `session` badge in the
header shows which mode you are in.

Sign-ins last six months per browser; the app renews the short-lived token
every eight hours without asking. Several tabs open at once share one sign-in
and take turns renewing it, so they never sign each other out. They share
settings too: choose another repository or pinned files in one tab and the
others follow, after saving what was open in them to the repository it came
from. Signing out, or choosing *Forget me*, in one tab signs the others out.

## Using it with an existing Obsidian vault

It reads the vault as it is. Nothing is converted, and nothing is written that
Obsidian would not understand, so both can work on the same repository.

- `.obsidian/`, `.trash/` and other dot-folders are hidden. They hold app
  state, not notes.
- Attachments cannot be opened in the text editor: decoding them as text and
  saving would corrupt them, so the app refuses. Images (PNG, JPEG, GIF, WebP)
  open in a viewer instead, from the file list: it shows the image, links to
  it on GitHub and has **Add to note**, which puts a link to it at the cursor
  of the open note. Images up to 10 MB are shown; larger ones are not
  downloaded, and the viewer links to GitHub instead. Other attachments, such as PDFs, stay unopenable.
- `[[wikilinks]]`, `#tags` and frontmatter are left exactly as they are. Only
  **Rename or move** changes links, and only those that name the note, so that
  they still lead to it.
- A link opens the note it names: press it in Preview, or, for a wikilink in
  Edit, `Ctrl`+click it (`Cmd`+click on a Mac) or tap it on a phone. `[[Note]]`,
  `[[Note|shown text]]`, `[[folder/Note]]` and Markdown links such as
  `[text](<../Old plans/Q4.md>)` all work, and so do mail and telephone addresses.
  `[[Note#Heading]]`, `[[#Heading]]` in the same note, `[[Note#^block]]` and
  `[text](<Q4 plan.md#week-2>)` go to that place in the note. A note embedded with
  `![[Note]]` shows as a link to it. A link to a picture shows the picture, and
  one to any other file opens it on GitHub, in a tab of its own.
- As in Obsidian, the name in a wikilink is matched against file names in
  any case, `.md` is implied, and if two notes share a name the one with
  the shortest path wins. A Markdown link starts from the note's own folder
  (`/` from the top of the repository); if no file is there, its name is looked
  for in the same way. A link to a note that does not exist is grey, with a
  dashed line; choosing it asks
  whether to create it (at the top of the repository, or in the link's
  folder, spelt as the folder already is), always as a `.md` note, so
  `[[Release 1.2]]` makes `Release 1.2.md`. Nothing is written until you
  save it. If the list of notes has not loaded, or GitHub sent only part of
  it (a very large repository), it does not offer to create one: the note
  may exist already. On a phone a tap inside a link follows it; tap just
  before or after it to type there.
- Filenames with spaces and accents work.
- Line endings are kept: a note written on Windows (CRLF) is saved with
  CRLF, and an edit changes only the lines you touched, even in a file that
  mixes endings. New lines take the ending most of the file uses. A
  byte-order mark at the start of a file is kept too.
- A file over 1 MB is shown but not opened: GitHub's API does not hand
  over files that size, and opening one empty would let a save replace it.
  A note is not saved past 1 MB either; it stays a draft until it is
  shorter. If a file you had unsaved changes to has grown past 1 MB
  elsewhere, your text opens as a new note beside it, `name (unsaved copy).md`.
- A file stored with Git LFS is not opened: what the repository holds is a
  pointer, and saving over it would replace the real file.
- A text file that is not UTF-8 (an old Windows or Latin-1 file) is not
  opened: shown here it would be garbled, and saved it would be destroyed.

## Open notes

Choose **Outline** in the note's ⋯ menu to see its headings, including underlined
headings and headings inside lists or quotes. Select one to jump there in the
editor or Preview. The outline uses the current unsaved text without fetching
anything; it does not modify the note. Long outlines have Previous/More controls.
Escape closes the outline. If the note changes while it is open, reopen it to
get current positions. If the Markdown library is unavailable, a notice explains
why the outline cannot load; editing still works.

Expand **Linked from** under a Markdown note to see notes that link to it.
Links count when they [lead to it](#using-it-with-an-existing-obsidian-vault),
reference-style ones and wikilinks in properties too. Code, comments,
image embeds and external links do not count. Drafts take precedence over
saved text. Choose a result to open its source.
On a small screen, Linked from collapses when the keyboard needs the space.

It looks through every Markdown note in the
[copy on this device](#a-copy-of-your-notes-on-this-device) and up to 300 that
are not in it, and reports skipped or unavailable files. Reopen Linked from to
look again. If the Markdown library fails to load, the section explains why
it is unavailable; editing remains available.

Open the **Tags** tab above Files to find Markdown notes by tag. Counts include nested
tags (`project` includes `project/notes`) and ignore case. Opening the section
looks through the same notes as Linked from; skipped or
unavailable notes are reported. Close and reopen it to refresh.

**Tags** in the note's ⋯ menu shows its tags above the editor and Preview. **Add tag** writes
the `tags` property; the × removes a frontmatter tag. These edits preserve
other properties and unsaved text and support Undo. Inline `#tags` remain in
the text: select their chip to find related notes, or edit the source to remove
them. Tag discovery skips fenced/indented code, inline code, links and comments.
Simple YAML tag lists and scalar tags are supported. Complex or ambiguous
frontmatter must be edited in the source; the tag controls explain this without
rewriting it. No tag index is written into your repository or browser storage.

The **Recent** tab above Files, and the [home screen](#the-home-screen-and-the-bar-on-a-phone),
list recently opened notes and repository changes, with the first heading, a short
preview and a time. Notes others changed since you last opened them come first. Local
drafts take precedence. History is read only where the list shows: up to 10 commits,
the first 100 files in each commit and 20 notes. It is a bounded view, not a complete
activity log. It keeps up with the file list. Missing history or previews are labelled.

Open notes have tabs above the editor and Preview. Reopening a note selects
its tab, and shows the note where you left it, also after Back or opening
Padgit again. Use **×** to close a tab; unsaved text stays in its draft. The last
12 open tabs are remembered for this browser's current repository and branch.
On phones, swipe them sideways. Closing a tab does not delete a file; closing the
last one leads to the home screen.

## Adding images

Use **Image** above the editor, paste an image, or drop one into the text.
Cells or words copied in a spreadsheet or a word processor go in as words.
PNG, JPEG, GIF and WebP files are supported, one at a time. A photo or
screenshot over 1 MB is made smaller in your browser before upload (a PNG
stays a PNG if it fits, otherwise it becomes a JPEG) and the status says so;
GIFs over 1 MB are refused, since shrinking would stop them moving.
Padgit reads the vault's `.obsidian/app.json` attachment folder setting;
without one it puts the image beside the note. Each upload creates a unique
attachment and inserts an ordinary Markdown link after GitHub confirms it.
Undo removes the link, leaving the attachment in the repository. If you switch
notes during upload, the status names the saved attachment so you can link it
from the original note. Failed uploads leave your note text unchanged.

## Using Padgit with agents

Agents such as Claude Code or Codex can work on the same repository as
Padgit: they read and change the same files, and their changes show in
Padgit like anyone else's. To keep your notes working in Padgit and
Obsidian, you can give them standing instructions: copy the text below into
a file named `AGENTS.md` at the top of your notes repository (Claude Code
also reads `CLAUDE.md`; a file with just `@AGENTS.md` in it points there).
Padgit never writes this file for you.

```markdown
# Notes repository

These are my personal notes, edited in Padgit and Obsidian.

- Leave daily notes and my own writing alone unless I ask you to change them.
- Keep frontmatter, [[wikilinks]] and the .obsidian folder intact.
- If there is an Inbox.md, file what is in it where it belongs, then clear it.
- Say who you are in every commit: name yourself in a
  "Co-authored-by: <your name> <email>" line, or commit as your own account.
```

That last line is what lets **Recent** and **History** show *Claude* or
*Codex* instead of *you*: an agent working on your computer usually commits
under your name. Anything in the repository, daily notes included, can be
read by any agent you give it to, so keep it private.

## What it deliberately does not do

No offline queue, no graph view, no plugins, no real-time collaboration and
no line-by-line merge tool: a conflict is merged when the changes are on
different lines, and otherwise kept both ways (see above). Each of those is
a common reason a notes app becomes unmaintainable.

## Accessibility

Automated accessibility checks use axe against the main views and plain-editor
fallback, failing on serious or critical violations. They supplement manual
keyboard and screen-reader testing; they do not certify full accessibility.

## Known limits

- The Content Security Policy stops the page sending data to any host but
  GitHub and the broker by request, image, beacon, socket or form. No policy
  can stop a script navigating the page away or making DNS lookups, so it
  narrows what injected code could do; the app is built so none gets in.

- Very large repositories: GitHub truncates the file listing; the app says so.
- Notes over 1 MB cannot be opened here (see above); edit them elsewhere.
- CodeMirror loads from a CDN. If it fails, the editor falls back to a plain
  text box (a `plain` badge appears) and everything still works.
- Signing out forgets the sign-in in that browser but does not cancel it on
  GitHub: a copied token would work until it expires (at most eight hours),
  and a copied refresh token could renew it for up to six months. To cut
  access everywhere immediately, revoke the app under GitHub → Settings →
  Applications.
  [PRIVACY.md](../PRIVACY.md) says what the broker, GitHub and your browser
  each see and keep, and how to take access back.
