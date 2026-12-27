# Changelog

## 1.0.0 — 2026-09-29

This entry tracks the first version and the features since; no version tag
is published yet. The shared copy's sign-in is configured and its GitHub App
is public. The automated release checks passed, and the
owner reported the real-phone and real-GitHub checks completed on 2026-09-27 (the
[release checklist](docs/dev/RELEASE_CHECKLIST.md); every item's evidence is
in the [development ledger](docs/dev/MVP.md)).

### Added
- **Autocorrect and capitals on a phone.** While you write a note, the keyboard of a phone or tablet corrects words and starts sentences with a capital, as in other apps; until now both were off. On an iPhone or iPad, code, properties, tags, addresses and a name looked for after `[[` stay as typed.
- **On a phone, Home, Search, New note and Today are one tap away**, in a bar at the foot of the screen that makes room for the keyboard while you type.
- **Home**: what you see when no note is open. Your pinned notes, what others (an agent, say) changed since you last looked, with the first words, when and by whom, and the notes you used last. Browser Back leads there from the first note, and closing the last tab does too.
- **Today** and a new note open ready to type, after the last words. Today does not wait for GitHub: it opens or begins the day's note at once, also without a signal, and the note is saved when the signal is back. What you type before it is there shows, and goes into it. If another device began the same day meanwhile, the two become one note.
- A copy of your notes on this device. The app opens at your last note, and every other note opens, at once; without a signal they can be read and searched. GitHub is still asked each time: a newer version takes the place of the one shown, in the same place on the page, and never over words you have not saved. The copy goes when you sign out, and **Settings → Keep a copy of my notes on this device** turns it off.
- When the signal comes back Padgit notices by itself, saves what you wrote meanwhile and puts it together with changes made elsewhere. A note left with words that are not saved yet says *(unsaved)* on its tab.
- A note that was moved or renamed on GitHub while you had it open stays open under its new name.
- Search, Tags and Linked from look through every note on the device instead of the first 300, and ask GitHub for newer versions first.
- The note you have open keeps up with GitHub: when you come back to the page, or press Refresh, a version an agent or another device wrote shows without opening the note again.
- **Padgit opens without a signal**, with the notes on the device, once it has been opened there with the copy on. A small file beside the page (`sw.js`) keeps the page and its libraries, and nothing of yours; a new version still arrives at the next launch.
- Lists carry on as you type: Enter starts the next bullet, number or tick box, and ends the list on an empty one. Tab and Shift+Tab, or **Indent** and **Outdent** in the formatting bar, move an item with everything under it (quotes and code too, to the letter), and numbers go on counting.
- Type `[[` (or press **Link to a note**) and choose the note from a list; the link has the note's name, and its folders only where two notes share one.
- **Search takes you to the match.** Each result shows the place in the note where your words stand together, and choosing it opens the note there. Words are found in any order, with or without their accents; words between quotes stay together, also over the end of a line. On a slow connection, what is found so far shows while the search goes on. The best matches come first, and **Ctrl/Cmd+K** ends with a search through the notes as well.
- The arrow keys go from the find box through Files, or what was found, and back; Enter opens, and the right and left arrows open and close a folder. A screen reader is told what each row is. While you are finding something, Pinned, Recent and Tags make room for the list, and on a phone the keyboard goes once the search starts.
- Every kind of link works in **Preview**: Markdown links to other notes as well as wikilinks, mail and telephone addresses, and links to a heading or a block (`[[Q4#Week 2]]`, `[[#Later]]`, `[[Q4#^block]]`, or `#week-2` at the end of a Markdown link), which go to that place in the note. An embedded note (`![[Note]]`) shows as a link to it instead of an image error. A link to a picture shows it, and one to a PDF or another file opens it on GitHub. A link to a note that does not exist is grey, with a dashed line.
- **Rename or move** keeps links working: links to the note, in all your notes and their properties, and the note's own links are changed in the same commit, and the message says in how many notes. Before, they went on naming the old place.
- `==Highlights==` and footnotes (`[^1]`) show in Preview as they do in Obsidian; choosing a footnote's number goes to it, and back.
- The sidebar gives more room to Files: **New note** (+) and **Today** sit beside the find box, **Refresh** is in the Files heading, and **Recent**, **Tags** and **Recently deleted** are one row of tabs (**Recent · Tags · Deleted**), each opening its list one at a time. About four more files fit on a laptop screen.
- While you scroll Files, the folders above the notes in view stay at the top of the list, outermost first, so a note deep in a folder never looks out of place.
- The line under **Pinned** explaining where pins are kept now shows until you choose **Got it**, then stays out of the way; the **ⓘ** beside Pinned shows it again. A partial pin search is still reported there.
- **Search contents** is now the last line of the Files list while you type in the find box (*Search contents for “…”*), instead of a button of its own under it; Enter still searches. With nothing matching a file name, the list says so instead of “No notes here yet”.
- **Collapse all**, beside New folder in the Files heading: closes every folder in the list at once, and is remembered like folding one by hand.
- **Files follows the open note**: switching tabs or opening a note from a link or search opens its folders and scrolls Files to it, marked. Nothing closes, and the keyboard stays where it was.
- **Download**, in a note's **⋯** menu: the open note as a file on this device, as it is on screen (unsaved changes too), under its own name. Nothing is sent anywhere.
- The README says who makes Padgit and who runs the shared copy at padgit.com, and the privacy note's *Who you are trusting* links to it.
- The sign-in screen answers the question people stop at, in three lines above the button: what Padgit can reach (only repositories the app is installed on, which you choose; one private repository is enough), who else can reach your notes, and **Use a token instead** for anyone who would rather not install an app. The shared copy now says there that its GitHub App has no private key, so its owner cannot reach notes without you signed in (the owner's word, as the privacy note explains); a copy that does not say when its keys were deleted keeps the old warning. *Other ways to sign in* is now called **Sign in with a token instead**.
- **New folder**, the folder button beside Files: an empty folder at the top level or inside another, without making a note first. Git keeps a folder only while it holds a file, so it stays on the device you made it on until you put a note in it; nothing is written to your repository for it.
- Notes open in **Preview**, ready to read; press **Edit** to change one. New and empty notes, notes with unsaved changes and files that are not Markdown still open in Edit.
- **Sign in with a token** (Other ways to sign in): a GitHub fine-grained personal access token instead of the app. No app installation, no sign-in service: the token goes only from your browser to GitHub.
- The privacy note says exactly what a copy's owner can and cannot do: using the GitHub App's installations without you needs the app's private key, which Padgit never uses and an owner can delete; the page and broker remain trust in the owner. Running your own copy now says not to create a private key.
- A new icon: a notepad whose last line ends in a commit dot, on a rounded tile (the old page-with-a-folded-corner looked like an office file). Android gets a crop-safe version of its own, and the browser tab a simplified one.
- **Look around first** on the sign-in screen: Padgit with sample notes that explain it, no account needed. They live only in that tab: nothing reaches GitHub or the broker, and nothing is written to the browser's storage.
- The sign-in screen shows what Padgit is before asking for access: **How it works** (a picture of the app, loaded only when opened, and the three steps), and links to the guide, the source code and running your own copy.
- Who changed what: **Recent** names who made each change (you, or an agent such as Claude or Codex) and marks notes someone else changed since you last opened them. **⋯ → History** lists a note's last 20 changes with the lines each removed and added, and **Restore this version**. The guide has a section on using Padgit with agents, with a sample `AGENTS.md`.
- Plainer first steps for people new to GitHub: the sign-in screen says AI tools you connect can read your notes and links to making a free GitHub account; first run explains what a repository is; the guide has a short *New to GitHub?* section.
- Support Padgit: About links to the owner's GitHub Sponsors page, and the repository page has a Sponsor button.
- Any note can be the template for Today: **⋯ → Use for new daily notes** in a saved note, and **Stop using** to go back to blank. Padgit sets only the `template` line of Obsidian's `.obsidian/daily-notes.json` (made if missing), so the choice follows you to every device and to Obsidian.
- Drag a note in Files onto a folder to move it there, or onto the Files heading for the top level (with a mouse; on touch screens Rename or move stays the way). One commit, as Rename or move.
- Recently deleted, under Recent in Files: notes deleted in the last 30 changes, read from the repository's history, with Restore to bring one back in a single commit.
- Tasks inside a quote or a callout (such as `> [!todo]`) can be ticked, edited, moved and removed in Preview. Before, one quoted task made the whole note's checklist read-only.
- Images up to 10 MB now show in the viewer and in Preview (larger than 1 MB are read as Git blobs). The address-change notice is gone: Padgit lives at padgit.com.
- Images in the file list open in a viewer, with Add to note and a link to GitHub. Photos and screenshots over 1 MB are made smaller in the browser before upload instead of being refused, and error messages now stand out as a red label.
- Obsidian callouts in Preview: `> [!tip] Title`, `> [!warning]` and the other kinds show as coloured boxes; `-` and `+` make them fold shut or open. The note's text is unchanged.
- A + on each folder in Files makes a new note in it; Rename or move uses the New note dialog's folder picker, and works on a note before its first save (without a commit).
- New note asks for a name and a folder (starting in the folder you are in, with New folder… for a new one) and shows where the note will be saved, instead of the browser's plain prompt.
- A calmer look (from the owner's review): one set of line icons, one family of buttons, a header with the note's name, a save dot, an Edit / Preview switch and a ⋯ menu for Rename or move, Outline, Tags and Delete; tabs that look like tabs (a row of chips on phones); an icon formatting toolbar; Pinned, Recent, Tags and Files as sidebar sections; headings in Preview in the device's book face; simple properties as chips; checklist rows that edit on tap, with a drag handle and a ⋯ menu. No fonts or images are downloaded.
- Heading outline with source/Preview navigation, nested headings and paging for long notes; no extra requests.
- “Linked from” backlinks for the open Markdown note, including wikilinks, Markdown links and local drafts.
- Tags from frontmatter and note text, counted in Files, with tag chips and safe frontmatter editing.
- Recent notes with titles, previews and opened/changed times; shared, bounded reads for previews, search and pin discovery.
- Open-note tabs, remembered per repository and folded into a list on phones; closing preserves drafts.
- Paste, drop or choose images to upload into the vault's attachment folder and link from a note.
- Markdown formatting toolbar, selection-aware shortcuts and Undo in both editors.
- Editable checklists in Preview for any note, with inline text edits, nested reordering and removal Undo. New tasks are typed in Edit (or with the toolbar's checklist button), like any other line.
- Centred reading columns and a remembered note text size for editor and Preview.
- Note addresses and browser back and forward navigation, including bookmarks restored after sign-in.
- About Padgit in Settings, with the version and links for this deployment.
- Padgit branding (formerly Notes), plus a notice before the planned move
  to padgit.com. The domain cutover still needs the owner's coordinated
  account changes; the existing shared address remains in use meanwhile.
- Persistent note save status, last-save time and source word count. Offline
  status only promises a local copy when the current text is stored.
- Quick note switcher: Ctrl/Cmd+K or Find, recent paths, ranked name matches,
  keyboard navigation and phone support, without extra searches on GitHub.

- On a computer, the file list can be hidden (☰) and resized by dragging
  its edge; both are remembered. A theme choice in Settings: the device's
  setting, Light or Dark.

- Pins follow you between devices: pinning a note adds `pinned: true` to
  its properties, and each device finds pinned notes by reading each note
  once (up to 500 per visit, then only notes that changed). Pins from before
  stay in this browser until moved.

- Conflicts: a note changed on GitHub while you edited it is merged with
  your version when you changed different lines, and saved. Where you both
  changed the same lines, **Save as copy** keeps yours as a new note beside
  theirs, instead of copying the text out by hand before **Discard**.

- Every file loaded from the CDN is pinned to an integrity hash, the editor
  (CodeMirror) now included, so a changed file is refused rather than run.
  A refused editor script or stylesheet means the plain editor, with its
  badge; a refused Markdown mode means no syntax colours; a refused
  Markdown renderer or sanitiser means Preview says it is unavailable. A CI
  job checks each hash against what cdnjs serves, weekly and on every
  change.

- Repository images in preview, including Markdown and Obsidian embeds.
  PNG/JPEG/GIF/WebP up to 1 MB, at most 20 per preview; external and unsupported
  images show notices. Attachment filenames now meet contrast requirements.

- Offline axe accessibility checks across desktop/phone, light/dark, sign-in,
  tasks, editing, preview, search and settings. Preview task boxes and the
  plain editor now have accessible labels.

- Search inside note contents and local drafts from Files with Enter or Search
  contents. Filename filtering stays instant; bounded reads and visible
  incomplete-result notices keep larger repositories manageable.

- Preview current Markdown and drafts with headings, tables, read-only tasks,
  code, links and a frontmatter box. Sanitised with DOMPurify; CDN failure
  preserves editing with a visible notice. Repository images are supported.

- Pin/unpin beside the note name and a Pinned section at the top of Files.
  A pinned note is a shortcut: it opens like any other note. (Earlier it
  opened a separate Tasks screen with an "Add a task" box; both are gone, as
  are the header's ← and → buttons, in favour of the browser's own Back and
  Forward.) This replaces the right-hand panel, phone bottom sheet and
  Settings pins field.

- Today opens or prepares the day's note, using the vault's Obsidian daily-note
  folder, date format and template where configured. Nothing is created until
  saved. Common date/time template placeholders work; unsupported filename
  formats visibly fall back to `YYYY-MM-DD`.

- One shared app can connect to personal and organisation repositories,
  including multiple installations and long repository lists. First-run
  guidance helps create a private repository; an empty repository accepts
  its first note. Read-only and unavailable repositories explain their state.
- Autosave, an explicit Save button and browser drafts protect edits between
  file changes and reloads. Conflicts pause autosave and keep the local text.
- Rename or move the saved note in one commit (unsaved edits are saved first),
  and delete with confirmation and recovery through GitHub history.
  Ordinary Markdown files stay compatible with
  Obsidian, including line endings and existing vault folders.
- Wikilinks open matching notes or offer to create a missing note. A phone
  layout, light and dark themes, and a home-screen manifest with icons.
- A Content Security Policy, safe handling of repository text and a
  [plain-language privacy note](PRIVACY.md). Outages and rate limits show
  persistent retry guidance; temporary sign-in outages preserve credentials.
- A Try it guide and a bug report template for device, browser and expected
  result.

### Fixed
- A word that the browser has just put right (from its list of spelling suggestions, say) no longer goes back to the old one when you type on at once.
- On an iPhone, a new line from the keyboard app of another maker is no longer lost, and carries a list on.
- `Tags:` with a capital, as a phone writes it at the start of a line, counts as tags too, and `[^Note]:` is the text of the footnote `[^note]`.
- **A note that an agent moves or deletes while you are writing in it is no conflict any more**: Padgit follows it and saves your words at its new place, ticks and stars too. Before, Discard threw them away and Save as copy put them at the old one. If it was deleted, your words stay, and Save brings the note back. Words left unsaved at its old place are there when you open it, and take nothing away from what was written at the new one.
- On a shared computer, a tab that slept while one person signed out and another signed in starts again before it does anything: it can no longer send the first person's words with the second person's sign-in, put the first sign-in back, or leave unsaved words behind. Somebody who signs in with a token over a page left open starts with a repository of their own, and does not see the words the other person had not saved.
- Two tabs typing in the same note without a signal no longer write over each other's unsaved words: the other tab's are kept beside the note as *(unsaved copy)*. Nor does **Discard**, **Save as copy** or a save in one tab take away newer words of the other. A tab in which you have not typed shows at once what the other has saved, and follows what is still unsaved there. Words begun in one tab can be gone on with in the other: the first follows, and what you take out or throw away there does not come back from it.
- A new note you only looked at (Today, say) leaves nothing behind: no draft, no tab, no question when you close the page. It used to count as unsaved words, which could later stand in the way of the same day's note from another device.
- What you typed just before opening another note now reaches GitHub also when a second note is waiting to be saved, or while Padgit is still asking whether the repository can be changed. Its tab no longer goes on saying *(unsaved)*.
- Words typed in a task's field are saved when you open or begin another note or press Edit, or when the phone puts the page away. They used to vanish. If the note is moved or deleted meanwhile, or an agent has just changed that very task, they are kept too: in the note, or in one beside it.
- A save that failed is tried again after any trouble that may pass (GitHub's limit, or a hotel's sign-in page in between), not only while there is no signal, and also when you have gone on to another note since, or there and back. A star that could not be saved at once is too, and so is what you saved with **Save** or **Restore this version**.
- Several notes written without a signal are all saved when it is back, one after another. They used to be sent together, and GitHub refused most of them.
- A new note written without a signal can be left and opened again without one.
- When GitHub is a few seconds behind, a note no longer goes back to an earlier version after two quick saves, or lacks its last words when opened again at once. And what you tick, change or bring back with **Undo** at that moment is saved too.
- When the answer to a save is lost (a tunnel, a lift, a phone that closes the page at that moment), Padgit looks in the note's history on GitHub whether it got there. What you typed since, or took out and put back, goes on top of what GitHub has, also if an agent has written in the note meanwhile or GitHub is a few seconds behind. It could end as a conflict with your own words, as a second note if you renamed a new one, or as *Save outcome unknown* for good. Nothing is saved twice.
- A large note is saved over a slow line too: it is given as much time as it needs to get there. 800 KB used to be broken off after 30 seconds, again and again.
- A tab signed in with **Forget me** no longer signs out a remembered one beside it when you star a note there, or when its sign-in is renewed. **Sign out** names the notes with unsaved words in both.
- **Forget me** stays ticked when the sign-in runs out and the page is loaded again. The next one used to be remembered, unless you ticked it once more. And the dialog goes on saying why you were signed out when you come back from making a new token.
- When the sign-in runs out while you are typing, your next space or Enter no longer presses **Sign in with GitHub**, which led away from the page. What you had typed is kept, as before.
- **Sign in** can be pressed again after Back from GitHub's page. A browser that keeps nothing for the page says that this is why signing in does not work.
- A new note is in Files at once, also when GitHub's list is some seconds behind.
- While **Save as copy** is on its way, another note can be opened and written in, and a double tap no longer ends with the copy "exists already". If the answer is lost, the copy that is there counts, and no second one is made. After **Discard**, nothing can be typed until the other version is there; it used to vanish with what was thrown away.
- Notes with words that are not saved yet always stand in **Recent** and on Home, marked *(unsaved)*, also with their tab closed or many notes later.
- The buttons for lists, headings and quotes leave the cursor at the end of the line, to write on. The line used to stay selected, so the next key replaced it. They turn one kind of list into another too; a number or a tick box used to be put in front of the bullet.
- Words half typed in a task's field are kept when your sign-in ends at that moment: they are in the note, unsaved, once you have signed in again.
- Cells copied in a spreadsheet, or words copied in a word processor, are pasted as words. Padgit used to upload the picture of them that comes along.
- On a phone, the *read-only* badge and a long repository name no longer lie over one another or run under the Settings button, and with the phone on its side and its keyboard up there is room for three lines to write in; there was none. The name of a note that is not saved yet has more room in the header, and in a conflict all the buttons fit on one line.
- The first dialog after signing in no longer starts on **Sign out**, so pressing Enter does not ask whether to sign out. A screen reader reads out the messages at the top.
- A change made by somebody whose git name is "you" is no longer taken for one of your own.
- When Today cannot open, words you had typed for it are shown if they cannot be kept, and a mistake in Obsidian's settings for daily notes or attachments is named by its file.
- Renaming a note in one tab while another is saving it is no conflict any more, and the same box ticked on two devices no longer makes a commit with nothing in it.
- In Safari, long notes show and tick about thirty times faster: 100 KB took 1.8 seconds to draw, at every tick again, and now takes 0.06.
- In Safari, turning a phone, or making a window wider or narrower, no longer leaves the header half in the layout it had before.
- An address whose note was renamed or deleted (a bookmark, Back, a reload after deleting the open note) says so. It used to open an empty page under the note's name, as if the words in it were lost.
- **Recent** shows the notes others changed first. Once twenty notes had been opened on a device, changes to any other were missing from it.
- A new note left without a word written no longer keeps a tab, which opened as an empty page without its template. **Discard** on a new note closes it.
- Messages stay long enough to be read, and *Opening…* or *Saving…* stay while it goes on.
- Without a signal, a search and the lists look through what is on the device at once; they used to try every other note one by one.
- Choosing another repository with a note open no longer says that a link belongs elsewhere.
- A box ticked, or a task edited, removed or brought back with **Undo**, while the note had changed on GitHub (an agent at work, another device) goes into the newer version, as a save does. It used to be refused, the box sprang back, and the words of an edited task seemed gone. Only when the same line was changed there are you asked to look, with your words in the note, not saved yet.
- Changes to lines next to each other, one here and one on another device, are put together: two people ticking boxes one below the other in a shared list no longer meet a conflict. Nor do you if you have only just begun a line where somebody else adds one: yours goes under it. The same tasks ticked on the phone and on the computer, and a line added on one of them, are put together too, each task once; if that line is the same task for the next day, it stays.
- Tapping the next task while the words of one are still open in **Preview** saves those first, as **Save** does. With two open at once, what was written in one of them could be gone, although it said *Saved*.
- What you are reading in **Preview** stays where it is on the screen when the note changes around it: a tick, the star, **Clear done**, a version from GitHub or from **History**, photos that arrive late on an iPhone. A callout you folded open stays open when you tick a box in it.
- Words typed after scrolling away from the cursor go on where the cursor was. In a long note they could land at the top of what was on screen, in front of the note's properties at worst.
- After **Sign out**, a page left open in another tab, or brought back with the browser's Back button, starts again at the sign-in screen. It used to keep the notes readable behind it, and to write their names and text to the browser again; on a shared computer it could even go on under the next person's sign-in. A page waiting at the sign-in goes on by itself once you have signed in in another tab.
- The last words typed before going to another note reach GitHub too. Typed while a save was still on its way, or when the note had changed there meanwhile, they used to wait in this browser until the note was opened again.
- Words found again after closing Padgit are put together with what changed on GitHub since, and you are asked only when the same line was changed in both.
- On Android, the word being typed is no longer left out when a note is saved, left, starred or formatted before the keyboard has finished it.
- **Create** in New note and **Save** in Settings can be read while there is nothing to create or save yet. They were boxes with nothing in them.
- A tag added in **Preview** while the plain editor is in use (the editor library blocked or offline) is no longer lost.
- Opening a note while a search of the notes' text is still running no longer ends the search without a word: its results show when it is done.
- A note changed on GitHub (by an agent, or on another device) after you had read it here shows its new text when you open it again. **Preview** went on showing the old text until Padgit was reopened, though Edit had the new.
- **Edit** opens where you were reading, with the cursor in the text there. It used to open at the very start, before the note's properties, so words typed at once went in front of the `---` and the saved note lost its pin and tags. An image added while reading went to the same wrong place.
- Your place in a note is kept: **Preview** shows the part you were writing in, and going to another note and back (by its tab, Back, or opening Padgit again) returns to where you were, instead of the top.
- Photos stay on the page when you tick a box or look at **Edit** and back, instead of being loaded from GitHub again each time; on an iPhone the page used to jump by more than a screen as they went and came back.
- An older version restored from **History**, a tag added, and changes merged from GitHub while you write leave the cursor in the line it was in. Undo takes a restored version back.
- Selected words in **Edit** can be read in the dark theme.
- Text in Edit can be read in the dark theme: lists, quotes, addresses and rules had the editor library's colours, made for a white page (a list's text had a contrast of 1.8 to 4, now that of any other text). In both themes a note's properties no longer look like a heading, nor tick boxes like links.
- Printing a note, or saving it as a PDF, gives the whole note over as many pages as it needs, without the app's own bars, dark on white in the dark theme too, with folded callouts open. Before, a long note came out as one page, cut off.
- Removing the last task of a list leaves the footnotes written straight under it. They used to go with it.
- On a phone, a note chosen in **Recent**, or brought back with **Restore**, is shown at once instead of opening behind the Files sheet.
- A pin whose note is not in the repository is no longer shown (every new browser used to list `todo.md`). An empty repository still offers it, as somewhere to start.
- A new note is no longer called *Saved* at the top while the line below says it is not.
- Tick boxes are the size they were meant to be, with more room around them to press.
- On a short window (a phone held sideways, or a small laptop window) the Files list no longer ends up below the bottom of the screen. The sections above it (Pinned, Recent, Recently deleted, Tags) now scroll in their own area and make room, with a shade at the edge when there is more. On a tall window they show in full, up to nearly half its height, and the lists inside them no longer scroll on their own. Tapping a #tag in a note brings Tags into view.
- The link that installs Padgit's GitHub App on a repository (**Choose repositories**, and first run) now goes to the app under its current name, Padgit Notes.
- Tables in Preview no longer break words in the middle to fit a narrow screen ("Subur / b"): cells wrap between words, and a table too wide for the screen scrolls sideways on its own.
- On a phone, the closed Files sheet no longer casts a grey shadow down the left edge of the note.
- A long note name is no longer cut off in its tab: the open note's tab grows to show the whole name, the other tabs end in an ellipsis, and on a phone the tab's Close stays inside it instead of sliding under the next tab.
- Checklists with sub-tasks indented by tabs (Obsidian's default) or four spaces can be ticked, edited, moved and removed in Preview again. Before, one such sub-task made the whole note's checklist read-only.
- A space or tab left at the end of a checklist's last line no longer makes the whole checklist read-only in Preview.
- Clear done leaves a ticked task in place when its unticked sub-tasks are indented a tab or four spaces: without it they would turn into a code block.

- Signing out invalidates the current page immediately. Delayed account or
  repository replies cannot restore credentials or forgotten preferences
  while the replacement sign-in page loads.
- Delayed note and task reads cannot replace content after changing
  repositories or selecting another note. A queued deletion stays tied to
  the repository where it was confirmed.
- Failed task saves recover every queued capture, preserving newer typing.
  Switching repositories keeps pending task text as an original-repository
  draft. Storage quota failures preserve drafts when changing sign-in mode.
- Creating a note on a phone closes the file drawer so the editor is usable.

### Known limitations

- A connection is needed to load notes that are not on the device and to commit; there is no offline sync.
  A failed save keeps a browser draft. A note changed on GitHub and here in
  the same lines (or a restored draft based on an older version) is a
  conflict: **Save as copy** keeps yours as a new note beside theirs, while
  **Discard** loads the remote version and drops yours; there is no
  line-by-line merge tool. After an interrupted save and a reload or
  repository switch, a conflict may be with your own earlier save.
- **Sign out** removes the shared remembered drafts and the current tab's
  session-only drafts. Sign out in each session-only tab separately, including
  duplicated tabs. Save first. Session-only drafts can be lost when the browser
  session ends; browsers that restore tabs may restore the session too. See
  the privacy note for storage and revocation.
- Files over 1 MB, binary attachments, non-UTF-8 text and Git LFS files are
  not edited. Very large repositories may return a partial file list. There
  is no attachment upload, merge tool or offline queue.
- On iPhone or iPad, the home-screen app has separate sign-in and drafts
  from the browser. Save browser drafts before switching. Keyboard layout
  has been tested with simulated viewport changes; actual device behaviour
  still needs the real-phone checks above.
- If the editor's CDN is unavailable, a visible `plain` badge identifies the
  fallback text editor. Notes still depends on GitHub and the sign-in service.
- Anyone using a shared copy trusts the person running it and its GitHub
  App; that owner can access installed repositories. Signing out does not
  revoke access on GitHub. The privacy note explains revoking authorisation
  and uninstalling the App.
