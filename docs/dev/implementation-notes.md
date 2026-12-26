# Implementation notes

Detailed rationale moved from index.html to keep the downloaded page small.
Short section comments remain beside the implementation.
The number of a note is its place in this file. A number at the start of a
note's text, such as "N59:", is the item in docs/dev/MVP.md it was written for.

## N1

The policies at the top of the page decide which hosts the app may reach.
 A copy whose broker is not allowed would fail at sign-in with nothing but
 a console error; say so up front instead. The broker must pass every
 policy, as the browser requires.

## N2

Does one CSP source expression allow this URL? Covers what a person is
 likely to write: a scheme ("https:"), an origin with or without a trailing
 slash, any case, no scheme, "*." wildcards, explicit ports and paths.

## N3

Settings live in localStorage by default, so you sign in once per browser.
	 On a shared or work computer that is the wrong default: tabOnly puts
	 them in sessionStorage instead, so closing the browser signs you out.
	 Which store the settings were found in is what sets this on load.

## N4

Maps keyed by a path or a folder name have no prototype: a folder called
	 "constructor" or "__proto__" is an ordinary name in someone's notes, and
	 on a plain object it would find a built-in instead of nothing.

## N5

Write in place, then clear the other store. Removing first would tell
	 every other tab, for an instant, that there is no sign-in, and they would
	 drop to the sign-in view. Clearing localStorage on the way to session-only
	 does sign the other tabs out, on purpose: kept signed in, they would
	 write the sign-in back to disk.

## N6

---- local drafts --------------------------------------------------
	 Every edit is copied to storage as it happens, one entry per file, so a
	 reload, a closed tab or a phone killing a backgrounded page loses nothing.
	 Written on each change rather than on unload: iOS may discard a page
	 without firing any event. The entry keeps the sha the text was based on,
	 so a restored draft still goes through the conflict check and cannot
	 overwrite a change made on GitHub in the meantime.

## N7

Mirror the open file: a draft while it differs from what is committed,
	 nothing once it does not. Only while signed in, so a tab signed out from
	 elsewhere cannot write drafts back after sign-out removed them.

## N8

================================================================
	 AUTH  -  GitHub App user tokens via the broker.
	 Sign-in is the standard authorization code flow with PKCE and a state
	 value, both kept in sessionStorage for the one round trip to GitHub.
	 Tokens last 8 hours; the refresh token lasts 6 months and is single-use,
	 so every refresh returns a new pair that must replace the old one.
	 ================================================================

## N9

Called on load when GitHub has sent us back with ?code=. Returns a promise
	 that settles once the URL is clean and we are signed in, or not.

## N10

Back from installing the app on github.com: a code we did not ask for
 and none of our state. The code is not used, and nobody is signed in by
 it: a tab already signed in just carries on, and anyone else signs in
 themselves, choosing "Forget me" or not. (Signing in automatically here
 once wrote a remembered sign-in to disk for a session-only user.)

## N11

A code this tab did not ask for: a link someone sent, or a real
 sign-in whose tab lost its state (iOS can discard a tab while someone
 fetches a 2FA code). Never used; boot() says so to anyone signed out.

## N12

The sign-in view after a failed or foreign return from GitHub, with
	 "Forget me" as the person chose it when they started, or ticked when
	 that is not known (the choice that leaves nothing behind).

## N13

The deadline covers the body as well as the headers. A timeout never
 proves that a write did not land; callers retain their draft for retry.

## N14

Two tabs refreshing at once would both spend the same single-use refresh
	 token; GitHub honours one and the other would be signed out. A browser-wide
	 lock makes them take turns: the second tab waits, then finds the first
	 tab's new tokens in storage and uses those. `fn` is told whether it had to
	 wait: in WebKit (Safari, every iOS browser) another tab's storage write
	 can reach this tab a moment after the lock does.

## N15

`stale` is the token that is expiring or was just rejected. If, once we
	 hold the lock, storage has something newer, another tab already did the
	 work.

## N16

Having waited, the tab before us most likely refreshed: let its new
 tokens arrive rather than spend the refresh token it just used up.
 ("Forget me" tabs share no storage, so there is nothing to wait for.)

## N17

While this was in flight another tab may have signed out or chosen
 "Forget me" (which cleared ours through the storage event), or,
 without Web Locks, refreshed first. Either way what we hold is no
 longer what we spent: write nothing, and carry on with what we
 hold (nothing, if signed out; the caller then reports it).

## N18

Only a rejected refresh token proves sign-in has expired.
 Outages and malformed replies keep credentials and drafts for retry.

## N19

Storage may still be behind: what it shows as ours may already
 be the other tab's new pair on its way. Forget only this tab's
 copy; the storage event brings the new pair if it comes.

## N20

Resolves with a usable token newer than `stale`, or null after `ms`. The
	 check is on what we hold, not on whether this call did the adopting: the
	 cross-tab storage event often adopts the winner's token first.

## N21

Another tab's new token is ours to use while it still works, even if it
 is due for renewal soon: renewing it is not this call's job.

## N22

Forget this tab's tokens. Storage is only cleared if it still holds the
	 refresh token that failed (`spent`): a newer pair written by another tab
	 must survive, or one tab's failure would sign every tab out.

## N23

================================================================
	 PROVIDER  -  the only GitHub-specific code in this file.
	 To support another host, reimplement these four functions with the
	 same signatures and return shapes. Nothing below this section knows
	 which host it is talking to.
		 listTree()                 -> [{ path, type }]   type: "blob" | "tree"
		 readFile(path)             -> { text, sha }      sha is null if absent
		 writeFile(path, text, sha) -> { sha }            the new sha
		 describe()                 -> "owner/repo@branch"
		 repoEmpty                  -> true while the repository has no commits
		 repoAccess()               -> "" if writable, else why not
		 moveFile(from, to, sha, mode) -> one commit moving a file, or nothing
		 deleteFile(path, sha)      -> one commit deleting that version, or nothing
	 ================================================================

## N24

GitHub marks its answers cacheable for 60 s; a stale branch head,
 file list or file would make a move or a save act on the past.

## N25

GitHub documents 403/429, Retry-After, remaining/reset and a
 minimum one-minute wait when a secondary limit has no headers.
 https://docs.github.com/en/rest/using-the-rest-api/troubleshooting-the-rest-api#rate-limit-errors

## N26

A file over GitHub's 1 MB limit for this API is refused with
 code "too_large": say that, not that the app is not installed.

## N27

Every repository the signed-in user can reach through the app's
 installations. Each installation is one account the app is installed on.
 Installations are asked a few at a time (GitHub asks for requests in
 series, not bursts), and one that fails (suspended, SAML, a hiccup) does
 not take the others with it: the list carries `failed`, how many did.

## N28

Whether this person may change the repository at all. Both facts are on
	 the repository object: https://docs.github.com/en/rest/repos/repos#get-a-repository
	 Resolves to "" when writable, or the reason it is not.

## N29

Every page of a list GitHub hands out in pages
 (https://docs.github.com/en/rest/using-the-rest-api/using-pagination-in-the-rest-api).
 Asks for 100 a page, but does not rely on getting them: it stops when
 total_count is reached, or at an empty page when there is no total.
 A cap stops a runaway loop.

## N30

A repository with no commits yet. GitHub's Git database API answers 409
 for one, and a contents PUT creates its first commit on the default
 branch: https://docs.github.com/en/rest/guides/using-the-rest-api-to-interact-with-your-git-database

## N31

The list may carry `movedTo`: the configured branch is gone (renamed, or
 a first push from elsewhere created another), and this is the
 repository's default branch now.

## N32

Over 1 MB GitHub leaves the content out (encoding "none"). Opening
 that as an empty note would let a save replace the whole file.

## N33

Not UTF-8 (an old Windows or Latin-1 file). Shown as text it would
 be garbled, and saved back it would be destroyed, so it is refused
 like an attachment.

## N34

Contents API returns base64 for files up to 1 MB; never use download_url.
 https://docs.github.com/en/rest/repos/contents#get-repository-content

## N35

Delete a file in one commit, naming the version the person has open: if
	 it changed elsewhere, GitHub refuses. https://docs.github.com/en/rest/repos/contents#delete-a-file
	 A reply that never arrived is settled by looking: gone means done.

## N36

Move a file in one commit, with the Git Data API: the new path and the
	 removal of the old one go into a single tree and commit, and the branch
	 only then moves, fast-forward only. Nothing is visible before that last
	 step, so a failure at any point leaves the repository as it was.
	 https://docs.github.com/en/rest/git/refs , .../git/commits , .../git/trees
	 `sha` is the version the person has open: if the file at the branch head
	 is not that version, or the target exists, nothing is done. Another
	 commit landing meanwhile (the branch would not fast-forward) is retried
	 on top of it.

## N37

fatal: refuse bytes that are not UTF-8 rather than guess at them.
 ignoreBOM: keep a byte-order mark, so saving can put it back.

## N38

---- line endings and byte-order mark ------------------------
	 The editor works in "\n" (CodeMirror and a textarea both turn "\r\n"
	 and a lone "\r" into "\n"), so a Windows file would look edited the
	 moment it opened, and saving would rewrite every line. Instead a note
	 keeps the exact text it was read as (its `base`), and on writing each
	 line the user did not touch gets its own original ending back; only
	 new or changed lines take the file's usual ending. A byte-order mark is
	 kept off the editor and put back. Not host-specific, so it sits outside
	 PROVIDER.

## N39

Between the unchanged top and bottom: the longest run of lines that
 still appear in order keep their endings (a line-level diff); in each
 gap between those, lines are paired up by position, so an edited line
 keeps the ending it had. The table is quadratic, so past a million
 cells (replacing most of a very large note) positions alone are used.

## N40

"\r" then an empty line ending "\n" would read back as one "\r\n",
 swallowing a line the user typed: that empty line ends "\r" too.

## N41

Content from the repository or from GitHub (file and folder names, note
	 text, task lines, branch, login, error messages) reaches the page only as
	 text: textContent, text nodes, Option labels, the editor's value. There is
	 no innerHTML anywhere in this file, and tests/hostile.test.mjs fails if
	 one appears. File names and notes are data, never markup.

## N42

Asked on every load, alongside the file list: a repository can be
	 archived, or access taken away, while the app is open. Until the answer
	 is in, nothing is written; an answer about a repository no longer shown
	 is ignored; no answer at all (offline) blocks nothing, since writes
	 would fail anyway and drafts keep the text.

## N43

GitHub's contents API returns files up to 1 MB. Anything bigger is shown
	 but not opened: it could not be read, so it must not be written.

## N44

Dot-folders are an app's own state, not notes: .obsidian, .git, .trash.
	 They are hidden from the tree. A pinned file is an explicit choice, so pins
	 are not filtered.

## N45

A plain textarea with the same small interface the app uses. This is the
 fallback when CodeMirror is not on the page: the CDN is unreachable, the
 file is opened offline, or a future CodeMirror moves. Editing keeps working
 without syntax highlighting rather than the app being dead in the water.

## N46

Measure the caret without changing the value, selection or focus.
 A text node and span wrap exactly as the textarea does, including
 long lines. The temporary mirror is hidden and never parsed as HTML.

## N47

insertText preserves native Undo; setRangeText is the supported fallback.
 https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand

## N48

Both editors show note text as text: CodeMirror builds its lines from
 text nodes and a textarea's value is never parsed.
 Without its stylesheet (refused as changed) it would draw text invisibly.

## N49

[[Note]], [[Note|alias]], [[folder/Note#Heading]]: Ctrl/Cmd-click on a
 desktop, a tap on a phone. A plain click with a mouse only places the
 cursor, so the link's own text can still be edited there.

## N50

Where in the text the click landed. CodeMirror can say from the pointer
 itself; otherwise the caret the click has just placed.

## N51

Strictly inside: a tap just after a link at the end of a line is
 somewhere to carry on typing, not a way to leave the note.

## N52

As Obsidian does: by file name (or the end of the path, if the link has
 folders), any case, ".md" implied, and the shortest path wins. Dot-folders
 (.trash, .obsidian) are not notes. A list of files keeps them by their names
 once it is asked, so that many links do not mean many walks through it.

## N53

Folders are matched in any case when a link resolves, so a note created
 from [[projects/Q4]] goes in the Projects folder that is already there,
 not a second one that only differs in case.

## N54

Status belongs to the open document, never to a transient toast or a save
 finishing for a note left behind. Check the actual stored draft before
 promising a local copy: a full or blocked store is not a safety net.

## N55

Discard is only offered where there is something it would rescue you
 from: a restored draft, or a save GitHub rejected as a conflict.

## N56

`discarding`: the user asked to throw this file's draft away. It is only
 dropped once GitHub's version is in hand, so a failed fetch leaves the
 draft, and the editor still tracking it, exactly as they were.

## N57

A commit of this very file may still be on its way (it was just left).
 Read it only once that has settled, so the editor starts from what
 GitHub really holds and never from the version before it.

## N58

A draft keeps the sha it was based on, not the one just fetched: if
 the file moved on since, saving is a conflict rather than an overwrite.
 A file that does not exist yet is always saveable, like a new note.
 Words written in this visit are still being written when the note is opened again (`touched`, `ownDraft`): it goes on saving itself.
 Those of an earlier visit, and those for a note that has been deleted, wait until somebody writes in it or presses Save (N185), however
 often it is opened.

## N59

Paths live in the fragment, so bookmarks do not send private filenames to
 the static host. A link never switches repositories or grants access.

## N60

Open a draft as a new note beside the file it belonged to, and move it
 there: the original is left alone, the words stay within reach.

## N61

Leaving a file never asks. What was typed is committed now if it can be;
	 otherwise (offline, a conflict, a save already in flight) it stays as a
	 draft and comes back, with a notice, when the file is opened again. A
	 New template nobody typed into leaves nothing behind.

## N62

---- autosave ------------------------------------------------------
	 A commit after a pause in typing, and at once when the page is hidden
	 (switching apps on a phone, closing the laptop). Not per keystroke: each
	 save is a commit in someone's history. Only text the user has typed into
	 since it was opened is saved automatically; a restored draft or a fresh
	 template waits until they touch it, so nothing they have not looked at
	 gets committed. A conflict stops it for that file until Discard.

## N63

Two commits on the same sha would conflict with each other. Wait for
 the one in flight, then save again on the sha it returns. What waits is
 kept note by note (`saveAgain`: the note, and whether by itself), also
 while GitHub is asked whether the repository can be changed: a note that
 is still open is saved, and the last words of one left meanwhile go by the
 way of N348. One place for all notes meant that the second one waiting
 pushed out the first.

## N64

Resolve the previous uncertain write before sending newer text. If a
 second attempt is offline too, it must not erase what may have landed.

## N65

A file that grew past the limit (or became binary/LFS) cannot be
 compared safely. Keep the existing conflict pause and draft recovery.

## N66

Start an ordinary write before leaving the file can change settings;
 writeFile captures this repository and branch synchronously.

## N67

Committed after the file was left. The draft on disk is either what
 was just saved (done with) or text typed after it, which now sits
 on top of this commit rather than the one before (and follows it: N348).

## N68

The open note's text replaced by the app (a merge, a pin): the caret moves
 with its text, and Undo cannot restore the text before (a save would then
 undo the change behind the person's back). Where the change is the person's
 own (a tick, the star, a version restored from History) `undo` keeps the
 history, so that Undo takes it back like any other.

## N69

Rename or move the open note. Unsaved words are saved first; the note is
	 locked while it moves; then it is the same note at its new path (same
	 content, so nothing is re-read and nothing typed can go missing), and
	 other tabs are told so theirs follows too.

## N70

The note at `from` is now at `to`, same content: re-point whatever this
	 tab holds for it (the open note, its draft, pins, the last-open file).

## N71

The note at `path` is gone. Here, or in a clean tab, it is simply
	 closed. A tab told from elsewhere that holds unsaved words keeps them,
	 as a new note that is saved only if the person chooses to.

## N72

Only a draft this tab wrote, or one that matches what was deleted: a
 draft from another tab still typing is theirs to keep.

## N73

================================================================
	 PINNED FILES: "- [ ]" lines as checkboxes, headings as labels; a tick
	 rewrites that one line. The file stays ordinary markdown.
	 ================================================================

## N74

Only map plain list source recognised by the Markdown parser. Ambiguous
 constructs stay read-only; never guess a source line from rendered text.

## N75

A pin is `pinned: true` in the note's frontmatter (an Obsidian property),
	 so it travels with the note to every device and editor. Each browser
	 reads each note version (blob sha) once to find them, remembering the
	 answers in `ui.pinShas`. Files that cannot hold a property (not Markdown,
	 or a read-only repository) are pinned in this browser, as before N15,
	 and so are pins made before it.

## N76

pinned per scan / per text seen here
 A page closing starts no more reads (they would only be cut off); one
 restored from the back/forward cache carries on.

## N77

The text with the pin set or cleared, or null when the note already uses
 "pinned" for something else (a list, a date): never overwritten.

## N78

Reads each version of a note once, to find pins and to fill the copy on the
 device (N322). One scan at a time: a new file list meanwhile means another
 pass after it, which skips what is known. Answers are kept every 20 notes (a
 page closed mid-scan carries on about where it stopped next time) and pruned
 to the notes present once a scan has seen them all. Known pins show at once.

## N79

Undo puts the lines back by position, so it keeps the text they were
 taken from, to check the positions still mean the same thing.

## N80

Positions hold only in the text the lines left (ticks and tasks added
 at the end aside); otherwise a line could land in the wrong place: see N349.

## N81

Each commit names the version it replaces, known only once GitHub
 answers: one write at a time per file; clicks meanwhile share the next.

## N82

Nothing to fill in until we know whether there is anything to choose;
 the steps, once shown, stay while the list is checked again.

## N83

Who, and which repositories, are fetched fresh each time the dialog opens:
 installing the app on another repository should show up without a reload.

## N84

The repository list, fetched afresh: when the dialog opens, and when the
	 person comes back to this tab from choosing repositories on GitHub, which
	 does not send them back itself. Only the newest answer is used, so a slow
	 older one cannot undo a choice made since.

## N85

The repository in use stays on offer even if the list left it out (it
 shifted between pages, or its installation did not answer): choosing
 it by default must never quietly become another repository.

## N86

Nothing came back. If every account answered, the app is on no
 repository: the first-run steps. If some did not, that is the news,
 with a way to ask again, and never "nothing happened".

## N87

Before a repository is in use, nothing public is chosen for anyone:
 the one just made (named as step 1 suggests), else a private one,
 else they choose.

## N88

Before any repository is in use, a list that failed leaves nothing to
 choose; the dialog cannot be closed either, so the way on is right here.

## N89

The account view shows one of: the settings form, the first-run steps,
 "looking", or a failed list with Try again. The steps and the others are
 never on screen together, and Save is only there for the form.

## N90

Point this tab at a repository and pinned files. The open file is
	 committed (or kept as a draft) first, while cfg still names the
	 repository it came from. Returns whether the repository changed.

## N91

A queued capture has not reached GitHub yet. Keep it under its old
 repository before replacing the queue, without erasing editor drafts.

## N92

Another tab saved settings. Settings are shared by every remembered tab
	 in this browser, so this one follows; otherwise its stale copy would be
	 written back at its next token refresh and undo the change. A
	 session-only tab reads its own copy and is unaffected.

## N93

Switching mode clears the store we are leaving (persist() below does
 it), so nothing is left on disk after choosing session-only.

## N94

Replies can finish before the replacement page loads. Invalidate this
 page's credentials too, so a late profile or refresh cannot restore them.

## N95

The on-screen keyboard. Android Chrome shrinks the page for it (the
	 viewport tag asks it to). iOS Safari does not: the page stays full height
	 behind the keyboard and Safari pans it to reach the caret, taking the
	 header off the top. There the app follows the visible area instead, as
	 visualViewport reports it, so the header stays at the top of what can be
	 seen and the editor ends at the keyboard, keeping the caret in view.

## N96

Where the visible area starts on the page (pageTop allows for the
 page itself having scrolled, not only for Safari panning it).

## N97

Only when the space itself changed (the keyboard came or went), not
 on every pan: the editor re-measures, and keeps the caret in view if
 that is where the person is typing.

## N98

The dialog is the way in, not a popup to dismiss: while signed out or
 without a repository chosen there is nothing behind it to use.

## N99

The file list. On a computer: drag its edge (or use the arrow keys on
	 it) to resize, double-click to reset, and ☰ to hide it; remembered in
	 this browser. Phones keep the slide-over drawer whatever was chosen.

## N100

Theme: Auto follows the device; Light or Dark is remembered in this
	 browser (not with the sign-in: signing out keeps it), and applied by the
	 small script in <head> before anything is drawn. The dark colours stand
	 once, in styles of their own: that script says where they apply (on a
	 screen, on a dark one, or not at all). Paper is always light.

## N101

Quick switcher uses only the loaded tree. Recents belong to this repository
   and branch, and share the existing session-only/sign-out storage rules.

## N102

GitHub's answer to a sign-in: access_denied when someone clicks
 Cancel. It only counts if this tab started that sign-in; anyone can
 put ?error= in a link. Words from the address are never shown, so a
 link cannot make the app say something it did not.

## N103

An organisation member asked for the app; an owner must approve it.
 (Whether GitHub adds a code to this return is not documented; either way
 it is handled here, never as a sign-in.)

## N104

Nothing here says whether they wanted to be remembered on this
 computer, so start from the choice that leaves nothing behind.

## N105

unreadable: treated as not set up
 Tests and forks can override without editing the file.

## N106

Keyed by repository and branch as well as path: the same path in another
 repository is another file.

## N107

Another tab on the same file may have written the draft since; its text is not ours to throw away. The one the note was opened with is
   (`kept`): its words came back each time the note was opened if somebody took them out in one stroke. Nor are a task's words that are
   on their way, which have a draft too while the editor has nothing unsaved. A new note nothing was written in (`was`) is nobody's words.

## N108

Storage full or blocked: say so once, so nobody relies on a copy
 that is not there.

## N109

On changing mode, drafts follow the settings into the other store and no
 copy is left behind in the one being left.

## N110

Another tab may already have refreshed. Refresh tokens are single-use, so
	 using ours after that would fail. Adopt theirs.

## N111

Safari storage may arrive after the refresh lock; allow its newer
 token to arrive even while this tab holds the lock.

## N112

409 means empty, or unavailable (still being created, for one); only
 GitHub's own words tell them apart.

## N113

A file the app will not open, so must never write: too large, stored in
 Git LFS, or not UTF-8.

## N114

A Git LFS pointer stands in for a file stored elsewhere; saving over it
 would replace that file with this text.

## N115

No branch exists yet in an empty repository; left out, GitHub uses the
 default one and creates it with this commit.

## N116

No answer at all: the move may have landed. It did if the
 new path now holds this version and the old one is gone. (Where the note's
 own links changed with it, it is another version: then that the new path is
 taken is enough, since it was free a moment ago.)

## N117

why this repository cannot be changed, or ""
 The editor takes typing only when there is a note for it to go into.

## N118

shown in the list when it failed for a reason worth keeping          // "loading" | "failed" | "ok": what an empty tree means

## N119

A badge in the header, not a toast: the status line is transient and
 gets cleared by whatever happens next.

## N120

CodeMirror reports setValue (opening a file, a restored draft) as a
 change too; only typing counts towards an autosave.

## N121

The link target under `at`, without its alias, heading or block, or null.
 A link never spans lines.

## N122

Unsaved text for a file that can no longer be opened here (it grew
 past 1 MB elsewhere, say) must not become unreachable.

## N123

Past 1 MB GitHub's API would not hand the note back, so it could not be
 opened here again: keep it as a draft instead.

## N124

Only text this tab typed after it; another tab's draft never saw
 this commit and must still meet the conflict check.

## N125

A save refused as the note changed on GitHub: merge once, against a known start.

## N126

Small Moment-compatible subset; unknown tokens never silently change paths.
 https://obsidian.md/help/plugins/daily-notes

## N127

A note already there, or one typed but never committed: open it, never
 replace its draft with a fresh template.

## N128

GitHub asks for writes to files one after another: wait for any save or
 pinned task still on its way.

## N129

it would undo in a list no longer shown
 Header actions and tasks must still target the same file while loading.

## N130

Remove task lines in one commit, then offer Undo rather than ask first.
 `gone`: [{ index, line }] as drawn, in order.

## N131

The file changed since the rows were drawn: remove nothing, never the wrong line.

## N132

The repository in use is always there to keep, so pins and "Forget
 me" can be saved before a long list has arrived.

## N133

First sign-in with the app on a single private repository: nothing
 to choose. A public one is only ever chosen on purpose.

## N134

The dialog opened on "looking", where Sign out was all there was to
 focus; Enter must not sign anyone out by accident.

## N135

A new note that was never committed is not in the tree, but its draft
 is still worth reopening.

## N136

DEPLOYMENT  -  read from the data block above the script.

## N137

A notice only: never move a person away from an origin holding their drafts.

## N138

No scheme: the page's own, or its secure upgrade (CSP3, "scheme-part").

## N139

draft key -> last text this tab stored there

## N140

expires_in is 0 when the GitHub App has token expiry turned off.

## N141

Keep tabs in step: a refresh or sign-out in one applies to the others.

## N142

Another request may have hit a limit while this one awaited refresh.

## N143

A token GitHub no longer accepts: refresh once and try again.

## N144

Account-level calls, used only by the settings dialog.

## N145

fn over items, at most n at once; results in the items' order.

## N146

Encode a path for the contents API: slashes must stay literal.

## N147

https://docs.github.com/en/rest/commits/commits — bounded last ten commits.

## N148

---- base64 that survives UTF-8 and large files ----------------

## N149

[{ text, end }] per line; the last line's end is "".

## N150

The exact text to commit for editor text `text`, given what was read.

## N151

Whatever happens above, what is saved must read back as what was typed.

## N152

said once the next file list is in (it clears the status line)

## N153

path -> true while a commit to it is on its way

## N154

bumped on changing repository; older replies ignored

## N155

Follow the repository to its default branch, as if chosen in settings. Words not saved yet, and the open note, come along: nobody could
   choose the old branch again to get them back.

## N156

nothing listed may look as if it were still there

## N157

Now part of N325: the current draft is read again, as typing may have
 continued during the request.

## N158

Filtering flattens the view: it is a search result, not a tree.

## N159

Keep the suffix: truncating the word can move it to the line above.

## N160

Formatting edits source text through each editor's normal edit history.

## N161

Ctrl/Cmd-click follows a wikilink; it must not add a second cursor.

## N162

In a table the alias bar is written \| so it does not end the cell.

## N163

Unresolved against a list not (or not freshly) loaded is not "missing".

## N164

As Obsidian does, a link makes a note: [[Release 1.2]] is Release 1.2.md.

## N165

Rename and Delete are for a file that exists on GitHub (not a new one yet).

## N166

Guards the restore-on-boot path as well as a click.

## N167

Nothing on screen may be committed while GitHub's version loads.

## N168

Still on the old file after all: it is live again.

## N169

{ key, done }: that commit, settling either way

## N170

`auto` is true only for autosave; a click passes an event.

## N171

a rename or delete is in flight for the open note

## N172

Recovery waits for a read: settings may have changed while it waited.

## N173

the next save compares with what this wrote

## N174

Where each line of `o` is in `x` (LCS), or -1. Too large to compare: null, or, when `most` says how large that is, the unchanged top and bottom only.

## N175

Three-way line merge: what one side changed, or null if both changed the same place in different ways. A text of n lines has 2n + 1
   places: in front of each line, each line itself, and the end. side() says what one version has in each place, and was() what the
   version both started from has there (nothing, or the line). Where a side put as many lines as it took out, they are taken for the
   same lines, changed (two people ticking boxes one below the other). Where it put more or fewer, nobody can say which line became
   which: all of them stand in the first place, and the other places of that stretch are closed to the other side ([], which adds
   nothing but equals nothing).
   Tried on more than two million random texts against a judge that knows what each side did: nothing lost, doubled, made up or out of order.

## N176

Both removing from one run of identical lines: which copy is unknowable.

## N177

Keep both: mine as a new note beside theirs, which the note then shows.

## N178

"Release 1.2" is a note, not a file this app could never open again.

## N179

Cancelling an earlier open must not leave its still-visible note unsaveable.

## N180

A cached or truncated tree cannot prove absence.

## N181

so a reload finds its way back to the draft

## N182

No extension given: keep the note's own, so it stays a note.

## N183

Why a note cannot be moved to `to` here, or "".

## N184

Delete the open note, after saying plainly what that means.

## N185

no autosave: bringing it back is their call

## N186

Keep the sanitised fragment: never serialise or reparse untrusted markup.

## N187

Wikilinks are built only from text nodes, outside code and existing links.

## N188

Unsupported blockquotes/HTML/indented code cannot shift line addresses.

## N189

Preserve nested lists; rebuild the task's own first line from text only.

## N190

Frontmatter: YAML between a first line "---" and a line "---" or "...".

## N191

Obsidian tags/properties: https://obsidian.md/help/tags

## N192

Pinned notes found change the list: the one shown stays the one shown.

## N193

What this tab saw in a note's own text is newer than any scan.

## N194

offline, or the page closing: stop, carry on next time

## N195

A restored draft is saved only when the person chooses to.

## N196

A tick is not a move: text compares with its boxes cleared. The signs before a box are read one by one: with "> " and ">" as two ways to
   say the same, a line with thirty of them took half a minute, and each further one doubled it.

## N197

In order, so each line goes back where it was.

## N198

Refused, or failed to save: the task goes back in the box.

## N199

The open note follows every commit, lest a later failure leave it behind.

## N200

What was waiting was built on this commit: not sent on a guess. Words
 among it (`kept`) are not dropped: in the open note they become changes
 like any others, put together with what was typed there since, saved or
 not, and with the usual ways out of a conflict; for a note that is not
 open they stay in its draft. `failed` runs once the note is shown
 again, so what it puts back (an Undo bar, say) stands on what is there.

## N201

The account view: who you are, which repository, which pinned files.

## N202

An image source loads a picture and never runs script.

## N203

Save is for a real choice, and a public repository is named as such.

## N204

The app is on no repository: the two steps, nothing else.

## N205

Same repository: a pinned file being written keeps its state and queue.

## N206

the old repository's list is not this one's

## N207

nothing may write a draft back on the way out

## N208

Pinch zoom also shrinks the visible area; that is not a keyboard.

## N209

Phones never show a title: tapping the badge says why, again.

## N210

Not an onerror attribute: the policy allows no inline handlers.

## N211

the stylesheet keeps it within 180-600 px, 60% of the window

## N212

Many places close the phone drawer; the button follows whichever did.

## N213

Capture before CodeMirror's macOS Ctrl-K binding can delete a line.

## N214

A phone may never bring a hidden page back; commit what is there now.

## N215

Back from GitHub's repository settings in the other tab.

## N216

---- boot ------------------------------------------------------

## N217

start() has already opened settings when no repository is chosen yet.

## N218

Preview and Edit show the same part of a note, and an open note comes back
 where it was left. A "spot" is a place in the note's text and how far down
 the view it shows. Three things are spots: the words a third of the way down
 the screen (where the eye is, and still above a phone's keyboard), the cursor
 in Edit while it shows, and the end of the note when Preview shows it (what
 people add usually goes there). A place worked out from the screen ends in a
 half, so it is never taken for a cursor: from one, the cursor goes to the end
 of the line there, from the note's first line down, never into its
 properties. Typing in front of the "---" used to cost a note its pin and tags.

 previewMap() matches the two views without marking anything: it walks
 Preview's text in order and finds each piece's first words in the source
 (the longest plain run of the first 40 characters, N320), close after the
 piece before. It gives back the place asked for, the line it is in, and
 where that line's block starts. Words that are written otherwise than they show
 (an escape, an entity, a footnote's number) are passed over, and each one
 passed over lets the next be looked for a little further on. What lies
 between two pieces is shared out by length. Pieces folded away in a closed
 callout are found too, but have no place on the page. Asking a Range for the
 whole note's rectangle took seconds in a 700 KB note; the element's does not.

 The spots of open notes are kept with the rest of the screen's state on this
 device (ui.spots, by the same keys as drafts); one that was never scrolled
 keeps none, so a note an agent has added to still opens at its top.

## N219

Add to Home Screen: the manifest for Android and desktop, the touch
		 icon and title for iOS, which does not use the manifest's icons.

## N220

N59: the library colours a list's whole text by its depth, for a white page. Here text is text; only marks and addresses are quieter.

## N221

Short windows (a phone on its side, 844×390): the sections above Files scroll in their own area and give way,
   so the Files list keeps a few rows on screen; on a tall window they show in full (up to 45vh) and the list takes the rest.
   One scroll area for all of them: a list scrolling inside it would catch the swipe while showing a row or two.

## N222

a shade at an edge with more beyond it (phones hide scroll bars); the "local" covers hide it at either end

## N223

N57: one row for the find box, New note and Today; New note shows its label only where the sidebar has room for it

## N224

N53: no room taken until there is something to say; still rendered, so it is announced

## N225

N57: Recent, Tags and Recently deleted are one row of tabs; each opens its list (the <details> below, its own summary hidden), one at a time

## N226

N55: folders above the rows in view stay at the top of the list, one under another; each lets go when its own group has scrolled past

## N227

New folder, beside the Files heading; an empty folder made here can be removed, and says where it is kept.

## N228

A long name: the open note's tab grows to show it, the others end in an ellipsis, and Close stays in its tab.

## N229

the 38px reach up and down into the gaps, so the heading row stays as low as before

## N230

above the list (and its held folders, z-index up to 20), so all 38px of each button take the tap

## N231

N38: Preview reads like a page: a book face for headings, chips for properties, calm checklist rows.

## N232

Line icons in the style of Lucide (ISC licence), drawn here so no request is made.

## N233

What it is, then three lines on trust: what it asks GitHub for, where
					 notes live and who else can reach them, and a way in without the app.
					 PRIVACY.md is published beside the app as PRIVACY.html by GitHub
					 Pages; docs/self-hosting.md says so for other hosts.

## N234

N47: what Padgit is, before asking for access. The picture loads only when opened.

## N235

N49: a personal access token instead of the app: no installation, no broker.

## N236

A copy may say its owner cannot reach notes only if it gives the date its App's private keys were deleted.

## N237

N48: Look around first. With ?demo the app works on sample notes held only in this tab: requests
   are answered by demoRequest (nothing reaches GitHub or the broker), and nothing is read from or
   written to the browser's storage, so a real sign-in and its drafts are never touched.

## N238

N49: a token cannot be renewed; signing out keeps unsaved words as drafts.

## N239

N49: a token lists the repositories it can reach (repos/list-for-authenticated-user); installations are the app's.

## N240

N48: the part of GitHub's API the app uses, answered from the sample notes (path -> Base64).

## N241

Images up to 1 MB come with their contents; larger ones (up to IMAGE_MAX) are read as
   a Git blob, which GitHub serves up to 100 MB, always Base64.

## N242

N43: who made a commit. An agent working as its person names itself in a Co-authored-by
   trailer (Claude Code does); one with its own GitHub App commits as a bot account.

## N243

Files the editor can open safely. Anything else is binary as far as this
	 app is concerned: decoding it as text and writing it back would corrupt it,
	 so those rows are shown but not openable. An Obsidian vault is full of them
	 (pasted images, PDFs). A name with no extension (LICENSE, Makefile) is
	 treated as text.

## N244

Shows an image from the repository, with a way to link it from the open note.

## N245

N53: Search contents is offered as the last line of the list while the find
   box holds text, instead of a button of its own under the box.

## N246

N52: a search lists paths, not folders; collapsing then would also cancel a content search

## N247

N55: a folder and what is under it, so its row stays held only while they are in view

## N248

N51: the open note is shown in Files. Opening a note opens the folders above
   it (never closing any) and, once its row is drawn, scrolls the list to it,
   once: later redraws leave the list where the person put it. The list scrolls
   itself, not the page, and the keyboard focus stays where it was.

## N249

N55: hold only as many folders as fit in half the list, at their measured height (large text
   included), so a deep note is never hidden under the held folders on a short list.

## N250

N40: a note dragged onto a folder in Files moves there, and onto the Files heading to the top level,
   by the same single commit as Rename or move. Only with a mouse: on a touch screen dragging in a
   list fights scrolling, and Rename or move is the way. Folders are not dragged.

## N251

Not the open note: it stays as it is meanwhile. The note moves as it is on GitHub now (this list may
	   predate a save); a draft of it goes with it and is checked against GitHub when saved, as always.

## N252

A Markdown image link from a note to an image, relative and percent-encoded.

## N253

Inserts text where the caret was when `before` was the note's text, allowing for typing since.

## N254

Photos and screenshots are often over 1 MB: redraw them smaller in the browser (nothing leaves it).

## N255

N59: the library's Markdown, except that the properties at the top are not read as a heading (their closing --- underlines them).

## N256

Notes open in Preview; empty notes, restored drafts, non-Markdown files, and every note
when the preview libraries could not load, open in Edit.

## N257

New folder. Git keeps a folder only while it holds a file, and the app writes no file of its own to
   a repository: a folder made here is kept in this browser, per repository, until a note is put in it.

## N258

One dialog places a note: New note, and Rename or move (a folder picker instead of a typed path).

## N259

N41: any saved note can become Today's template, through Obsidian's own daily-note settings.
   Only the "template" line changes (a missing file is created, keeping Padgit's Daily/ unless dated
   notes are already at the top level, where Obsidian puts them). Written with its sha, so a change
   made elsewhere meanwhile is a conflict, never overwritten; every write rechecks the repository.

## N260

N43: a note's changes, newest first, each with who made it and, opened, the lines it removed
   and added. Restore puts an older version in the editor and saves it as a new change through
   the usual save, so a change made elsewhere meanwhile is merged or kept, never lost.

## N261

A deletion has no version to restore: restoring "nothing" would empty the note.

## N262

The sign is text, not CSS (older Safari drops CSS alternative text), with words for screen readers.

## N263

Never saved: only where it will be saved changes, so nothing is sent for that; it is saved as always a moment later, also when GitHub
   refused it under its old name. Not while its first save is on its way, nor while nobody knows whether that got there: it writes to the
   old path, and there would be two notes.

## N264

N58: once the list is in, a pin with no note behind it (deleted elsewhere; todo.md in a repository without one) is not
	   shown. An empty repository keeps it, as somewhere to start; the open note's stays, as the list may not have it yet.

## N265

N58: ==highlights== and footnotes, read by the Markdown library so that links and bold still work in them. Everything that reads a
   note's structure (Preview, tick boxes, headings, links) uses this one parser, so that they agree about what each line is.
   A reference with no footnote stays as typed, and so does x==1. The searches are bounded: a long note must not become slow.

## N266

Before the unchanged-view shortcut: a repository reload empties the cache under a view still shown.

## N267

The cursor stays if it was set in this note and still shows. If not, it goes to the end of the line that is there: never into the properties.

## N268

Nothing moved since the last switch: the other view comes back exactly as it was left. The cursor is not touched then: it is the
   editor's own, which has followed every change of the text meanwhile (a tick, the star, lines from GitHub). A place noted before
   such a change would be somewhere else in the new text, in the middle of a word or an emoji.

## N269

Kept for open notes only; one never scrolled opens at its top. A page being left writes nothing else (another tab may have since),
   and nothing at all once signed out, here or in another tab. A tab asleep in the background is not told of that, so it compares
   its sign-in with the stored one first: note names must not come back after Sign out, or into someone else's sign-in.

## N270

N29: Obsidian callouts. "> [!tip] Title" becomes a titled box; "[!note]-" folds shut and "[!note]+"
   folds open. Built after sanitising, by moving the note's own nodes: nothing is parsed as markup.

## N271

The title is the rest of the first line; the lines after it stay in the body.

## N272

N38: simple properties show as chips; anything else stays the raw text. Values are text, never markup.

## N273

One level of quote: [marks, rest], or null. A tab after ">" is refused: marked reads it differently.

## N274

A quote (a callout too) is read without its ">" marks; each line still maps to the note's own line.

## N275

The library trims spaces and tabs from the end of a list's last line, so line ends are set aside too.

## N276

Sub-lists: the Markdown library rewrites their indentation (a tab becomes spaces) in the text it
		   reports, so they are matched line for line with the indentation set aside. The match must be
		   unique within the item; a task's lines are still exactly the library's.

## N277

Footnotes straight under a task are read as part of it, but are the note's: they stay when it goes.

## N278

Inside a quote, the marks come off first, as the checklist read them, so the indent is exact.

## N279

A ticked task whose sub-tasks stay behind, indented a tab or four spaces deeper, stays too:
	   without it they would read as code.

## N280

N58: Edit draws only the lines near the screen, so it prints from a plain copy of the whole text; folded callouts are printed open.
   The title names the PDF. The copy stays until the next print: some browsers say they have finished before the pages are drawn.

## N281

N54: the explanation is a one-time hint (Got it, remembered in this browser);
   the Pinned heading keeps it as a tooltip. A partial search is always said.

## N282

N49: sign in with a fine-grained personal access token instead of the app. It goes only to
   api.github.com (never the broker), reaches only what was chosen for it on GitHub, and cannot be
   renewed: when it stops working Padgit signs out, keeping unsaved words as drafts.

## N283

A failed attempt changes nothing stored: another tab may be signed in with this browser's storage.

## N284

N38: the note's ⋯ menu. Its button shows while any action in it applies.

## N285

N50: ⋯ → Download. The open note as a file on this device: what is on screen
   (unsaved typing too), with the note's line endings and byte-order mark, as a
   save would write it. Made in the browser; nothing is sent anywhere.

## N286

N52: Collapse all closes every folder in Files, remembered like folding one by
   hand. Only the view changes, so it is offered read-only too.

## N287

N57: the tabs open the lists below them, one at a time. Following each list's toggle also covers lists
opened or closed in code (an inline #tag opens Tags; signing out closes them all).

## N288

N43: changed by someone else since the version this device last opened (versions, not clocks).

## N289

N30: notes deleted in the last 30 commits, read from history (nothing is written to keep them).
   Walking newest first, a path's first appearance is its latest change: only a removal that is
   still gone counts. A moved note is "renamed", not removed. Restore commits its last version.

## N290

Restore asks GitHub for the note's latest change when pressed (the list may be old): its version
   just before that deletion comes back. Folders keep their current spelling.

## N291

A refusal may be our own restore whose reply was lost: the same text there means it worked.

## N292

No version before its latest change: that change made it, so it is there now (ours, if a reply was lost).

## N293

Where the app last put Preview: the spot, and how far the page was scrolled for it. Until someone scrolls, the spot counts as it
   was given, so nothing drifts from visit to visit, and photos that load late can be made up for. When a phone's keyboard goes
   away the view grows, and a short page can no longer be scrolled that far: the browser moves it, not a finger.

## N294

Shows a spot as far down the view as it was. For a cursor that is the top of its line, but no lower than shows its paragraph or
   heading from the start, if that fits: what was just written must not be hidden above the edge.

## N295

Where a place in the old text is in the new one: in the same line, if that is still there; in what became of it, if it was
   changed; or else at the end of the line above. Halves (see N218) stay halves.

## N296

Photos are drawn again after every tick, and at each look at Preview. Those already here are put back at once: read again from
   GitHub, they cost up to 20 requests a tick, and while they were gone the page was too short to stay where it was (it jumped by
   more than a screen in Safari, which does not hold a page still as things load above). A photo joins the page once it has its
   size, so that the place can be put right in the same moment.

## N297

no scroll box of its own: #side-sections scrolls it with Recent and Tags

## N298

not anywhere: that broke words inside cells to fit; a wide table scrolls

## N299

N38: design pass. Green-tinted neutrals, one button family, line icons.

## N300

room for its placeholder; in a narrower sidebar + and Today move under it

## N301

N54: its own key, so another tab writing its UI state cannot undo Got it

## N302

N38: one line-icon set, drawn from the sprite at the top of the page.

## N303

A save or checklist change still on its way would land at the old path.

## N304

Puts text in place of a to b, as one step to Undo, and selects start to end.

## N305

What a line begins with once its quote marks are off: its indent, then, for a list item, its bullet or its number and point with the
   space after it, and a tick box. Three marks or more and nothing else are a line across the page. `inside` takes up to so many quote
   marks off a line: how many there were, and the rest.

## N306

Which lines are code: what stands after an opening fence, its closing one included. A fence may open on the line of a list item
   (1. ```bash), but not further in than a list allows, and a line with a mark after the three (```a```) opens nothing. It ends at a bare
   one at least as long, or with the quote or the item it is in: a fence taken for the wrong kind would turn code and text around for the
   rest of the note.

## N307

The lines of the note, read as many quotes deep as the cursor is, and the two ends of the selection, each as [lines down to it, letters
   after it on its line]. Of a line: its white space and the column its words stand in (-1: out of the quote), the item it is in (`up`)
   and, of an item, the one before it in its list, the column where its words begin (`inner`) and how far its number is from the one
   before (`step`). A line of plain words right under an item belongs to it however little it stands in; after a blank line, and for a
   heading, a quote, a rule or a fence (BLOCK), it must stand under its words. A line of code goes with the line its fence opened on
   (`fence`; `opens`: the line under this one is code).

## N308

Writes the note anew after items were moved (`to`: their new white space) or added, as one edit of what differs. What is in an item stays
   where it was under the item's words, also when the number before them grows; the rest of its white space is kept to the letter, as
   tabs in code must stay tabs. A line of code moves by exactly as much as the one its fence opened on, and words at the margin stay there.
   `less`: white space without its first so many columns. A number that followed on from the one before it still does; moved and new ones
   (`fresh`) count on from the one before them, or repeat it in a list of nothing but 1s; any other number is left as the person wrote it,
   its leading noughts too.

## N309

Moves the list items in the selection, with all that is under them, under the item above, or out to the level of the item they are
   under. False if there is nowhere to go. `inner`: only out of another item. What stands after them in the item they leave (`late`: the
   column of its words) is under the last of them from then on: that is how the text reads. Code by its indent alone stays as far in as
   it was. Text between two lists ends the selection: the second is another list.

## N310

Beside the items already under it; or else where its words begin, as any less is not under them, or a tab further in if the nearest
   list above uses tabs.

## N311

Enter, Tab and Shift+Tab in a list or a quote. False when the key is to do what it always does: with several cursors, too. Enter on the
   line a fence opens on (1. ```bash) gives a line of code, under the item's words, not another item.

## N312

The notes whose name or folder holds every word typed, best first: that very name, names that begin so, names with all of the words,
   then the rest. With nothing typed, the ones opened last.

## N313

How to write a link that leads to this note: its name, where that is enough, or else its whole path, as Obsidian does. None if its name
   holds a character that means something in a link.

## N314

After [[, the notes to link to, by the cursor. The list opens only while a link is being typed; Escape shuts it for that link.

## N315

The text before the cursor. In the main editor it is read from the page, as an Android keyboard holds back the word being typed.

## N316

Under the [[, or over it where there is more room; under the cursor when the line has wrapped since. The plain editor cannot say where
   its cursor is: there the list follows it.

## N317

A word that an Android keyboard is still holding back is taken in before the text is read, changed (also by the answer to a tick) or
   left, or the page is hidden. The editor reads what a keyboard put in by itself, and a word just finished, only 80 ms later. It is not
   made to start its input afresh: that would let go of the keyboard.

## N318

229: the key belongs to an input method. An Android keyboard sends a plain Enter while it still holds a word back.

## N319

New note: a name and a folder, defaulting to the folder of the open note.

## N320

The longest run of its first words that is surely written as it shows: no line ends, escapes or entities.

## N321

a short window: the Tags tab and its list may be scrolled out of its area

## N322

The copy of the notes on this device: the text of the repository's Markdown notes and the list of its files, so that they open at
   once and can be read and searched without a signal. GitHub is still the data model: the copy is only ever what GitHub said, is
   thrown away without loss, and never decides what is saved.

   It is kept with the Cache API, under one name, for the page's own address: a text under its version (the blob's sha, which names
   its content, so a text can be missing but never wrong) and the list under "list", with the repository it belongs to. Measured in
   Chromium with 2,000 notes of 3 KB: one note 1 ms, all of them half a second; IndexedDB does the same with more code. A text is
   stored as JSON because Response.text() drops a byte order mark, which a save must put back (N38).

   There is none in the demo, with "Forget me when I close the browser", when the switch in Settings is off (`notes.nocopy`, which
   outlives signing out), or when the sign-in this tab holds is not the one stored. That last one is for a tab that slept through
   a sign-out in another: what it still has to write goes nowhere.

## N323

Everything done with the copy goes through copyDo: it asks whether there may be one, before and after waiting for the browser, and
   answers nothing when anything fails, so that the note comes from GitHub instead. Storage that does not answer in three seconds is
   given up for as long as the page is open. When a write fails (storage full), what is there is still read, but nothing more is
   fetched to be kept (copyOn): the notes would be downloaded for nothing on every visit. The list goes then, through a box opened
   anew (the one at hand may have broken off): an old one would show the version before the last save as the current note.

   dropCopy forgets the box first and deletes it after: a write already on its way goes into a box nobody can open again. A tab that
   hears of another repository from another tab only forgets its box: the copy there may be the new repository's already.

## N324

Texts read in this visit, by version, up to 16 MB, the oldest leaving first. In front of the copy on the device, and in its place
   where there is none.

## N325

One way to look through many notes, for Search, Tags, Linked from and Recent: the words on the screen or in a draft before what
   GitHub has (asked again after the read: typing may have gone on), four at a time, each version read once whoever asks. At most
   300 notes that are not on the device are fetched for it; the rest are said to be left out.

## N326

The open note, when GitHub has another version than the one shown: it takes its place, at the same place on the page. Never over
   words not saved yet (the save puts the two together, N347; if they are the very words GitHub now has, they are simply saved), nor
   after a save, a tick or a move meanwhile: the answer may be older (N329). Undo does not bring the version before back (N68). A note
   that is gone is closed when the list says so too, not on one refusal: a repository that cannot be reached answers the same. One that
   has grown too large, or is no longer text, cannot stay open to be saved over what is there: it is closed, or its unsaved words are
   kept as a new note.
   Only this note's own save counts, not another note's: its answer may come in the middle of one.
   After four seconds without an answer the status line says that this is the copy, and says so again when GitHub cannot be reached;
   reached() takes it back. It is tried again by itself (N417).

## N327

GitHub answers a limited number of requests an hour, and 900 of one kind a minute; every answer says how many are left this hour
   (x-ratelimit-remaining). Filling the copy stops while fewer than 1,000 are left, and keeps a pace (N345), so that opening and saving
   never have to wait for it. It carries on at the next list.

## N328

The list again, if it is more than 20 seconds old: on coming back to the page or the signal, and before looking through notes, as
   the copy finds what the list knows. Also after a failure, and one that is on its way is waited for: two seconds at most. Quiet:
   nothing is said unless something changed or there is no signal, and never over a message that is still to be read.

## N329

Saves made here, or in another tab (which says so: each tab writes its own list to the device): an answer that set out before one is older
   than it, whatever it says. And a note made or moved here in the last half minute is not called deleted because GitHub's list does not
   have it yet, nor is a version that a save has just replaced believed again when GitHub still shows it (`behind`; `was` has every version
   replaced since, so two saves close together leave two, but never the one just written: an old text that is put back has its old number
   again). This holds when the page is loaded again too (N690), and when a save is about to be repeated (N689). After that it is news:
   somebody may have put it back. So it is when the note's commits say so (N673). Taken for news too soon, it took words that GitHub had
   confirmed out of what stands here, and with the next save out of GitHub. What a save replaced is what it was sent with (`before`), as the
   list may not have the note yet; a move replaces nothing at the new place. And where GitHub says that a note is not there any more, the
   list decides (N420), which must not keep it for our sake.

## N330

Whether a text can hold a link to this note at all: the longest run of plain letters and digits in its name is written the same in
   every kind of link. Looking for it is a hundred times quicker than reading the text as Markdown.

## N331

The copy and GitHub are asked together, and the first to answer is shown; if that was the copy, GitHub's answer follows (N326).
   Only GitHub is asked for Discard, which promises the version there, and while a save or a tick of the note is on its way (N57).

## N332

The list kept on the device shows until GitHub answers, with the last note, and stays if GitHub cannot be reached. Whether the
   repository could be changed last time is kept too (ui.access), so that a box can be ticked at once; GitHub's answer corrects it.

## N333

The editor draws only the lines around what shows, and the browser's own cursor goes when its line does: the next letter then lands at the
   start of the first line still drawn, in front of the "---", say. So a note under 50,000 characters is drawn whole (at 100 KB that
   takes a slow phone 0.4 s to open and 0.07 s for each letter), and in a longer one the editor lets go of the keys when the line goes
   (`away`). The next key, if nothing else has the focus and the same note is still in Edit, brings the cursor back into view and does
   there what it always does: the browser itself puts in a letter, copies, cuts and pastes; the editor's own keys are sent on to it.

## N334

Nothing is written to this browser once signed out, here or in another tab: a page left open, or taken back from the browser's memory,
   would put the names of notes, and their text, back after Sign out or under someone else's sign-in (N344). When a sign-in has only run out,
   words not saved yet are there already: they are written as they are typed.

## N335

A tick, a task's new words, a removal, an Undo or a star behind one of them that meets a newer version on GitHub goes into it, line by
   line as a save does (N175), with what waits behind it. When both changed the same line, the version on GitHub is shown, with a reason;
   words that were typed stand in the note as changes not saved yet, with the usual ways out of a conflict, or in the draft of a note that
   is not open. A task's words saved while the access is still being checked wait in the editor, as typed ones do. `was` is GitHub's text at the version the cache stands on. A refusal by the repository's own rules is no newer version:
   it is said at once, not tried again.

## N336

Preview drawn anew with another text: what was being read, a third of the way down, stays where it is on the screen, or, if that is gone,
   the words nearest to it. Callouts stay folded as they were. A task whose words are being edited stays open, with what was typed; if its
   line has changed, the page waits until the field is closed.

## N337

A photo that arrives above what is being read would push it down: the page is scrolled by as much. Browsers do this by themselves, Safari
   does not; it is turned off for the others (`overflow-anchor`), or it would be done twice. While the page still stands where the app
   put it, the place is found again instead (N293): a note may not have been long enough yet to be scrolled that far.

## N338

Where a link written in a note leads: the file, the heading or block in it, and whether the file is there; if it is not, what its path
   would be; null if that is no place in the repository. A wikilink names a note anywhere (N52). An address in a Markdown link, one that
   begins with ./ or ../, and a picture's are looked for from the note's own folder first, then by name, as Obsidian does. "Is it there"
   is 2 where the file is just where the link says and 1 where it was found by its name: a rename needs the difference (N342).
   `ELSEWHERE`: an address with a scheme, or another site's.

## N339

Shows these words of the open note, a third of the way down. In Preview they get the focus, for a screen reader, and a colour that fades;
   a callout folded over them is opened. In Edit the cursor goes there.

## N340

A heading is found by its letters and digits alone: Obsidian leaves the punctuation out of a link, GitHub turns spaces into hyphens and
   numbers the ones that repeat (#tasks-1). [[Note#One#Two]]: Two, after One. A block is the line that ends in ^its-name.

## N341

The links in a note's text: where each address begins and ends, what it says, and whether it is a wikilink, a picture's or in the
   properties. The app's own Markdown parser decides what is a link: each address that might be one gets a mark (a word that is in no
   note), the marked text is parsed, and only the marks that come out as an address count. So a link in code, in a comment (%% or
   <!-- -->) or after a backslash is left alone, as Preview leaves it. A %% that is never closed ("100%% sure") begins no comment, and
   wikilinks between HTML tags are links, as in Preview; in `[[1]](Old.md)` the address is the round one. The mark ends in a letter, so
   that no digit of the text joins its number. Found once each, in the order of the text.

## N342

A note's text after a note moved. A link that led to it leads to it still; in the moved note itself, whose place is another now, every
   link still leads where it did. A link that does so as it stands is left alone. The rest is as it was written: the words shown, the
   heading or block, ".md" or not, a bare name (while that is enough to find the note; else its path), a path, a "./", <angle brackets>
   or %20. What cannot be written in such a link (a "]" or "#" in the new name, a quote mark inside a quoted property) leaves the link as
   it was, and is counted for the message. `next` is the list as it will be: a new name may take a link from another note, or
   give it one.

## N343

Every note that changes when one moves, for the same commit, and what does the same to a text that is not saved yet (the open note's): the list is GitHub's at that commit, not the one on screen, and a text is
   used only if it has the hash that list gives. The notes on this device cost nothing; of the others at most 300 are fetched, and the
   message says how many were not looked at. A file that points to another (mode 120000) is not a text. If GitHub says the
   branch moved on meanwhile, all of it is done again on the new commit.

## N344

A page belongs to the sign-in it was made with (`kept`: its mark, N422, as seen in this browser's storage). If that is gone, or is
   someone else's, the page starts again: showing the sign-in over it would leave the first person's notes in the page, readable and,
   from a phone's memory, sent with the second person's token. Looked for when the storage changes, when the browser brings the page back
   (Back, or a tab that slept), before each request, again after waiting for a new token, before another tab's token is taken over and
   before anything is stored: a tab that slept hears nothing of a Sign out in another, and its first request would renew its sign-in and
   write it back, or go out with the second person's token. A page that waits at the sign-in goes on when another tab has signed in. The address keeps
   the open note unless someone signed out by choice (`over`: then the names go first, in signOut) or someone else is in. Browsers that
   keep nothing at all never had the sign-in there, and are not signed out for it. Nothing is ever taken out of the storage on hearsay:
   the news may be older than the sign-in that stands there now.

## N345

At most 400 notes a minute are downloaded to fill the copy, over all tabs, visits and new lists together: GitHub allows 900 reads a
   minute, and refuses saves too once they are spent (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).
   The count is in the browser's storage. What a tab finds on the device costs nothing, so tabs take the notes in a different order
   and help each other.

## N346

A new list and the open note: a newer version is fetched (N326); a note that is gone closes, unless it was moved (N358): then it stays
   open in its new place, with the words not saved yet. If GitHub cannot say where it went, nothing changes: the next look asks again. Not while a task's words are being written: the field
   would go, and the words with it. A list that says nothing new is not drawn again.

## N347

GitHub has a newer version than the one being saved: the two are put together (N175) and saved again, up to four times, as an agent at
   work may write again meanwhile. That takes the version both started from. Words found again in this browser may stand on an older one
   than the note shows (`stale`): it is read by its number, as Git keeps every version of a file
   (https://docs.github.com/en/rest/git/blobs#get-a-blob); from then on it is a note like any other. If it cannot be had, the app asks.
   When the very same words are there already, there is nothing left to save.

## N348

A note that was left while it was being saved, or whose save then met a newer version: its last words go on by the way ticks take, which
   can write a note that is not open (N335). They used to wait in this browser until the note was opened again. Only what this tab typed
   (N124); the draft stays until they are there.

## N349

Where removed lines go back. They are still there, or again: nothing to do. Tasks were added at the end of the list since: in their
   places. Else line by line (N175), or null where the list has changed too much. After a failure, which may be only a lost answer, what
   GitHub has says whether Undo is offered again.

## N350

The words of a search, as they are compared: in any case, with or without the accents of Latin, Greek and Cyrillic letters (the marks
   U+0300 to U+036F), an apostrophe however it is written, and any white space, the end of a line too, as one space. The letters are put
   together again after that (normalize), so those of other scripts stay whole: かき does not find かぎ, nor 가 a 강
   (https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize). A letter that is one of its own,
   such as ł, ø or ß, has no accent to leave out and is typed as it is. Words between quotes, straight or curly, are one. What was found
   is kept with the line it had, but the place to go to is looked for again in the note as it opens.

## N351

The arrow keys lead from the find box through the list (folders, notes, the lines found, the offer to search) and back; Enter opens,
   and the right and left arrows open and close a folder, as in any tree
   (https://www.w3.org/WAI/ARIA/apg/patterns/treeview/). The rows say what they are, a folder also whether it is open and how deep it
   lies: without a role a screen reader finds a row nameless. The list is made anew whenever something in it changes: the row at the
   same place then has the focus.

## N352

The bar at the foot of a phone. On an iPhone the keyboard takes its room from the visual viewport alone
   (https://developer.mozilla.org/en-US/docs/Web/API/Visual_Viewport_API), so it is known by its height: 130 pixels less than the most
   there was while a field had the cursor, which is more than the browser's own bars ever take. The height counts the zoom, as pinching
   makes the viewport smaller too. Not with a mouse: there a lower window is only a lower window. The bar is for a narrow, tall screen;
   on its side a phone has no height to spare.

## N353

iOS brings up its keyboard only for a field that gets the cursor while the tap is being handled, and Today may have to ask GitHub first.
   So a field takes the cursor at once, with a mouse too, as somebody may just as well begin to type there; not where nothing can be
   written. It is unseen until there is something in it: then it lies over the page, and shows what was typed. That goes to the end of
   the day's note when it comes. It is kept until then, also when the note cannot be had or somebody goes elsewhere first, and stands in
   the field again at the next Today. It is kept as unsaved words of a note are, under the path `.today`, which no list and no search
   shows: so it outlives the page, and Sign out asks before it goes. Emptied again, it leaves nothing. The field stands inside the
   screen, or Safari would scroll the page to it.

## N354

Today begins at once. Settings, template and daily note come from this device where it has them, and what the list of files does not
   have is not asked for; only a list that may be old is brought up to date first, for at most a second. If the day was begun elsewhere all
   the same, GitHub's answer to the question for that very file comes a moment later, and the two become one note (N560). So neither a slow
   connection nor trouble at GitHub stops anybody from writing.

## N355

One list for Recent and for Home: what others changed since it was last opened here comes first, as twenty opened notes used to push it
   out. It is drawn with what is known at once, and again when GitHub has answered or the list of files changed. What a commit changed
   is asked once: a commit never changes. At Home, with nothing to show, the line on how to begin stands instead. Every note with words
   that are not saved yet stands in it, however long ago it was open: its tab may be closed, or fallen off the end.

## N356

The address names the open note and no other. When that note goes (deleted, or another repository chosen) its name goes too, or the next
   reload would open it again. But only if it is that note's: a link to a note in another repository stays until that one is chosen, also
   when a note of the same name is open here. A note that is not on GitHub and has no draft here is not opened: an empty page under its name
   looked as if the words in it were lost. A new note nothing was written in leaves nothing behind (N559), not even its tab, which would
   open without its template; if somebody goes back to it, it is begun again as it was. Not if its first words have been sent and had no
   answer: they may be on GitHub, and have been taken out here since (N691). Discard lets go of it all the same, if GitHub has no such note.

## N357

`sw.js` lets Padgit itself open without a signal. Started where a copy of the notes is opened, so never for a visitor, the demo, *Forget me*
   or with the copy off. The site is always asked first, and a page kept here shows only if it does not answer (or not in three
   seconds): so no release is ever waited for, nor can an old page stay behind by mistake. If the file is not there, or storage is
   refused, nothing changes. A service worker answers only what it says it will
   (https://developer.mozilla.org/en-US/docs/Web/API/FetchEvent/respondWith); requests to GitHub and the broker, with their tokens,
   are none of it.

## N358

Where a note went that is no longer at its path: its new path, or "" if it was deleted. The last commit that touched the old path says so:
   GitHub names a file's old place there (`previous_filename`) while at least half of the text is the same, as git does
   (https://git-scm.com/docs/git-diff, -M), and a move made here says it in its message, however much its links changed. The text's hash
   alone does not tell: a move changes the note's own links. If the new place is not in the list either, the same is asked of that one.
   A commit that neither moves nor removes the note is an answer from before it went: that is an error, not a deletion. The same look
   leads an old address, a tab or unsaved words of a moved note to its new place, and keeps moved notes out of Recently deleted.

## N359

only when open: off-screen, its shadow fell on the note's left edge

## N360

while finding, the room is for what is found: with a keyboard up, a phone had three lines for it

## N361

The arrow of what folds: to the side when shut, down when open

## N362

beyond what fits in half the list: scrolls like any row

## N363

block: a flex button centres its text and shows no ellipsis

## N364

Errors are easy to miss in a status line: they stand out.

## N365

room for a finger, without reaching the text or the next row

## N366

N58: on paper, the whole note without the app around it

## N367

N46: most people new to Padgit have no GitHub account yet.

## N368

In the form, so first run shows only its two steps (B2).

## N369

Numbered comments refer to docs/dev/implementation-notes.md.

## N370

Found out once, as the page starts: later Settings says where things are kept, and a look at the storage must not take that back. Other
   keys may lie there from before the choice was changed. When such a sign-in runs out, an empty one stays in its place: loaded again,
   the page would have offered to remember somebody on a computer they had asked it to forget them on. Sign out takes that away too. It
   takes away nothing else: the sign-in remembered in another tab is not this one's. Nor does the tab go over to that one: its unsaved words
   lie in its own storage, and would be gone from the screen. It waits at the sign-in, with the words.

## N371

Back from GitHub: what this tab wrote down before it left, once

## N372

Repositories as GitHub describes them, made into the choices in settings; failed: how many accounts could not be asked

## N373

texts in memory come without a pause: let the page answer

## N374

By its first bytes, whatever its name says; "" when it is not a picture that can be shown

## N375

One commit that writes one file, its content in Base64; answers with the sha of what it wrote

## N376

As the editor holds it: lines end in \n, and a note that is only properties has a line to type on under them.

## N377

full: nothing more is fetched for it, and no old list stays

## N378

no signal: only what is on this device, without trying each

## N379

As the editor has it: no byte-order mark, and every line ending "\n"

## N380

Whether that is still being found out; says so if it is.

## N381

The line that has the most letters of the words, so that "plumber" counts for more than "the": before the properties, and the first of
   its like. The text comes as the editor has it (plainText), or a file with other line ends would open at another line than the one
   shown. A phrase that goes on in the next line is found where it begins; its single words are marked then.

## N382

Matches the words in a line written out in full (NFD), accents and all; the last part keeps it from half a letter of another script
   (N350). A word is cut after 99 letters: a whole page pasted into the find box would be too much for the browser's expressions.

## N383

The notes called that first, then those with the words in one line.

## N384

A note that was found, and the line its words are in: choosing either opens it there.

## N385

To the line the words of a search are in: looked for again, as the note may have changed since.

## N386

with nothing selected, "delete" would take the letter before

## N387

not what a link can hold: the words stay, the link goes after them

## N388

in the plain editor, Tab moves on from an item that cannot move

## N389

finished, and not read yet: no need to let go of the keyboard

## N390

front: lines of properties still to come; -1 before the first line

## N391

The library knows tick boxes, but not in a quote or a callout.

## N392

The library's own editing area has no name or role for a screen reader.

## N393

The cursor as a place in the text; given a place, puts it there.

## N394

Puts a note in the editor; replace: Back does not lead to the one before.

## N395

With no note open: the pinned notes, what others changed, and the notes of late.

## N396

Nothing typed is lost by leaving: it is saved, or kept in this browser.

## N397

the same note again (Discard, keep my copy): leave Files as it is

## N398

Before each line and in its place: what this side has there. [] adds nothing, but nobody else may add there.

## N399

A list of paths kept for this repository alone, and its paths again.

## N400

not there: deleted by this change, or not yet made (or moved here)

## N401

what Preview shows: the note, its text, and what else it depends on

## N402

A footnote ends where a paragraph would, or at the next footnote.

## N403

A number goes to its footnote, and the footnote's goes back.

## N404

A link to a note that is not there looks different; seen to again whenever the list of files changes.

## N405

N38: the text edits in place; the rest waits in the task's ⋯ menu.

## N406

A menu closes when focus leaves it; the arrow keys go round in it, and Escape goes back to its button.

## N407

What was read from the repository is no longer listed.

## N408

Redraws the open note's preview after a checklist write.

## N409

Its text for the open note, unless something in it is not saved.

## N410

words: from here on they are changes like any others in the note

## N411

Who is signed in: as GitHub says, and as Settings shows.

## N412

N41: saved .md notes only (Today adds a lower-case .md)

## N413

A commit's files come a page at a time (GitHub lists up to 3000).

## N414

No sha: GitHub creates the file, and refuses if one is there now.

## N415

marked's rules begin with ^ and are run on what is left of the note, once for each paragraph. V8 gives up at once where such a rule does
   not fit; Safari's engine tries the longer ones again at every letter after it, so the time grew with the square of the length: a diary
   of 100 KB took 1.8 seconds to read there, at every tick again. "Sticky" (y) says the same as ^ to a rule that starts at 0, without
   that search (https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/RegExp/sticky): 0.06 seconds, and half a
   second for 1 MB. A sticky rule remembers where it ended, hence the 0. The ones with "g" are left: marked walks through a text with
   those. Compared with the library as it comes: the 652 examples of the CommonMark specification and 687,000 random texts, no difference.

## N416

Two rules that Safari's engine does not keep up with (WebKit 26.0; Chromium does), so the page says these things itself. A container query
   ("New note" beside the + where the sidebar has 330 px for its tools): with one on the page, half of the styles that hang on the window's
   width were not worked out again when a phone was turned or a window crossed 820 px, so the header kept the look it had before. And
   :has(+ #home-pins:empty), for the heading above the pinned notes on Home: it stayed when the last pin went. tests/restyle.test.mjs
   compares every element with its look after a full redraw, step by step through the app.

## N417

What failed and may pass is tried again by itself: without a signal every ten seconds (browsers do not always say that it is back); after
   trouble at GitHub or at the sign-in service every half minute, which at GitHub's limit sends nothing until that is over. Not an answer
   that says no. A save that begins has with it all that waits for one (`saveAgain`). The list of files is asked for, and when it comes
   every note that could not be saved is saved (`again`): the open one, and those left meanwhile, whose words would else wait in this
   browser until somebody opens them again. It used to go on only as long as the signal was gone: one other answer in between, a 502 or the
   sign-in page of a hotel's network, ended it for good.

## N418

A note has one draft, whichever tab writes it. Words that another tab put there and this one has not read are not written over: they become
   the draft of a new note beside it, "X (unsaved copy)", with a tab of its own and a message. `draftKept` is what this tab last wrote or
   read there. While both tabs go on typing, the copy's place is used again (`mine`), so there are never more of them than tabs. Once the
   note is opened anew without a draft, what this tab wrote before is not in it any more: the copy that has those words stays.

## N419

Words typed in a task's field when the note is left, when Edit is pressed or the link to a picture is added, before a rename, and when
   the page is put away (a phone may close it): as if its Save had been pressed. What it returns is what the editor has to wait for: until
   then it shows the text from before.

## N420

A save, a tick or a star refused because the note is not there any more: an agent has moved or deleted it. That is no conflict (Discard
   threw the words away, and Save as copy wrote them at the old place). The history says where it went (N358); the note goes there, with its
   draft and what waits behind it, and is saved. If it was deleted, the words stay, and Save brings the note back (N70). For the open note
   the new list decides, as it does on a refresh; if a later list overtakes it and finds the note, there is nothing left to wait for. A new
   note's first save refused with 409 has only met another commit at the same moment
   (https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents): it is made again. If there was no answer to it, an agent
   may have moved the note already: then it is followed too. If the history knows of no move and no removal, GitHub is only late in showing
   a new note. So there is a pause before the next round, a second and a half at first, and twice as long each time until the note is saved:
   without one, a round began the next, and asked GitHub again and again for as long as that took.

## N421

A phone may put a tab to sleep in the middle of renewing the sign-in, and the lock sleeps with it. After twenty seconds nobody waits.

## N422

`who`: a mark made at each sign-in and kept with it through every renewal, to tell one sign-in from the next (N344). The name would not
   do: it comes later or, if GitHub does not answer, not at all, and an answer to a tab that slept could write the second person's name
   into the first person's page.

## N423

For some seconds GitHub may still give a version that was replaced from this browser (N329). A note opened again right after its last words
   were saved showed the text without them: what was written is shown instead.

## N424

--icon: the size of the icons in a part of the page

## N425

a phone keeps :hover on what was tapped last

## N426

someone else's now, or signed out by choice

## N427

detail: internal only, for telling 409s apart

## N428

a browser would climb out of the repository's address

## N429

one character for each byte, as btoa() wants them

## N430

not after Sign out, nor into another repository's

## N431

told: the tab that chose another repository has done it

## N432

may carry a path or GitHub's message: text

## N433

the keyboard on a screen makes room for what is found; the list takes the cursor's place, so that the arrow keys of a keyboard on a
   case go on from there

## N434

From the switcher: the results show in Files.

## N435

from here on, not in the list is in the find box

## N436

the list is made anew; a keyboard user keeps their place

## N437

it holds a note now: the repository keeps it

## N438

N55: its place in the stack held at the top

## N439

not drawn yet, or Files hidden: try again later

## N441

In place of a to b, and what of it is selected then.

## N442

a selection that stops before the first letter of a line

## N443

text ends a list: what stands after it is another

## N444

nothing in it: out a level, or the list ends

## N445

the editor keeps the focus, and a phone its keyboard

## N446

in a link already closed, only its note changes

## N448

the header says Saved only when this line does

## N449

so that Back leads here from the first note

## N450

Preview's copy from last time may be older than this

## N451

another tab may have put its own draft in its place

## N452

asked to save meanwhile, or waiting for GitHub to answer again (N417): the note, and whether by itself. If the note has been opened again
   since, its words stand in the editor, and it is the open note that is saved.

## N453

before a change of repository moves cfg on

## N454

{ kind: "new" } or { kind: "move", doc, from }

## N455

"Dr. Smith" has no extension; "notes.pdf" has one

## N456

their words, kept as a draft of a new note

## N457

passed over one at a time, or a long log is slow

## N458

How far down its text Edit has this place.

## N459

twice: the height of lines not drawn yet is a guess

## N460

a line carried on without ">", or a tab after it

## N461

a %% that is never closed begins no comment

## N462

not text it can open: not pinned, and not kept

## N463

ⓘ brings it back: phones have no tooltip

## N464

leaving the demo; real drafts are not its to delete

## N465

the names first: the other tabs look for them (N344)

## N466

unchanged: no mutation for the observer below

## N467

N43: saved notes (read-only too: History only reads)

## N468

pointerdown: iOS sends no click for a tap on plain text

## N469

later: Safari reads the blob after click() returns

## N470

some browsers close it at the third Escape all the same. Once a repository is chosen it does close, also when that was done in another tab

## N471

N51: Files shown again: the open note in view

## N474

Where in the line: a paragraph is one line, and what matters in it is where the words stand together. So of all the places where one of
   them stands, the one with the most of their letters in the next fifty, about what two lines of the list can show.

## N475

What is found so far shows after a second, three, seven and so on, when there is something new: on a connection that takes requests and
   does not answer them the end can be half a minute away, and the notes on the device have long been read.

## N476

Whatever is done once a note has opened (going to the words of a search, to the heading a link names, putting the cursor where Today
   goes on) belongs to that opening: the last choice counts. The note may come late, or be asked for twice, and whoever waits for it may
   have gone on to another, or begun to write in this one. And a choice within the open note calls off another note that is still being
   opened, as choosing any other note does.

## N477

What was left unsaved in a note is put together with GitHub's version by comparing both with the text the words were written on. For words
   of an earlier visit, on a version GitHub no longer has (`stale`), that is not `saved`, which is GitHub's text of now: compared with
   that, every line an agent has added since would look as if it had been taken out here. 0 says so, and the old text is read by its hash,
   which the draft has kept.

## N478

While a save is on its way, somebody may write on in the note, and those words are in its draft. So a save that is put together with
   GitHub's version, or refused, changes the draft only if it is still the one that save wrote.

## N479

Until the next note has come, the one that is being left is on the screen, and somebody may write on in it. So it goes on being saved,
   and once more right before it goes. Only a note whose words are being discarded is not (2): nothing can be typed there until the
   other version has come. And if the note that was chosen is the open one, and has been written in meanwhile, it stays as it is:
   nothing may move under somebody's hands.

## N480

Two addresses, one note: unsaved words can wait at its old place while somebody has written at its new one. Neither may take the place of
   the other. A save on its way to the old place waits until the one at the new place is done. If the note is open there, its words are put
   into it, and saved with it; if not, they go there by themselves. Where that cannot be, they stay at the old place, and choosing that note
   again shows them, as a new note if words are still unsaved at the new place too. If the open note itself moves to where words wait, those
   get a note of their own as soon as something is written over them (N418): so this tab forgets that it wrote them. It forgets it too of
   words that it takes to a place that is open, until that shows them. The draft at the old place goes last, as what this tab knows of it
   goes with it (N678), and only once the new place has its words (N683).

## N483

never below the 100px it had before

## N486

state + PKCE verifier, one sign-in

## N487

the code is single-use; drop it

## N490

so a retry keeps their "Forget me"

## N491

no note's name stays in the address

## N492

another tab's sign-in is not the demo's

## N493

requests GitHub still answers this hour

## N494

What Files says a note has now. For half a minute after a save here a read alone does not change that: the answer may be a version from
   several saves ago, and as soon as there was no signal the note was without its last words. What its commits confirm is put in (N698),
   unless the note has been saved again meanwhile. And what stood there at a commit (`ref`) says nothing about now.

## N495

A person called Claude is not an agent. The name is what stands between the colon and the <, its spaces taken off afterwards: an
   expression that left them out itself tried every way to share them out, seconds for a line of 2,500.

## N496

what a commit changed stays so: read once

## N497

else another repository's by now

## N498

already gone: what was asked for

## N499

each tab writes down its own list

## N500

GitHub is behind: this is what was just replaced

## N501

it may have been on its way at a sign-out

## N502

the old line where this gap ends

## N503

No part empty, hidden or strange

## N504

the sheet a phone shows the list in

## N505

while it goes on, or long enough to read

## N507

path -> job waiting for the one before

## N508

or the list kept on this device

## N509

not from under words being written

## N510

a note's words: text, never markup

## N511

or a screen reader says it again

## N512

a folder name: text, never markup

## N513

only a folder made here is empty

## N514

centred in the part not covered

## N515

a file name: text, never markup

## N516

path, from the folder of source

## N517

the spaces at its ends stay outside

## N518

what came after it is under it now

## N519

iPhones hand over HEIC photos as JPEG.

## N520

2: where it says, 1: found by its name

## N521

the pinned shortcut marks the open note

## N522

text: a file name is never markup

## N523

ticked meanwhile: what was read is old

## N524

what was typed here is there already

## N525

our exact bytes, endings included

## N526

gone, or rebased if typed during the save

## N527

a new note that GitHub had no time for

## N528

the same words are there already

## N529

the unchanged top and bottom are enough

## N532

as last read, and for which repository

## N533

each demo tab has its own notes

## N536

the sha after any save in flight

## N537

said again once the list has reloaded

## N538

folded away: nowhere on the page

## N539

folding a callout moves what is below it

## N540

exactly what makes a note pinned

## N541

first: whether anything can be kept

## N542

a page closed mid-scan keeps it too

## N543

behind the tick that is on its way

## N544

{ path, gone, timer } while offered

## N545

not if the note was saved again meanwhile

## N547

May come from the address bar: text. A reason that is on screen stays when something else fails for want of a sign-in: it says what to
   do, and somebody may just be back from doing it.

## N549

mid-way through the steps: stay on them

## N550

the one in use is still there to keep

## N551

until this one's access is known

## N552

capture: before the action opens a dialog

## N553

from where it was grabbed: no jump

## N554

none: at home, how to begin shows instead

## N555

same name twice: show the folders too

## N556

signed in, no repository chosen yet

## N557

A save of a note that has gone meanwhile: 404, 409 and 422 are documented, not which of them it gets
   (https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents). 409 and 422 lead to where it went (N420), and so does
   404 if the note really is not there; else that says that nothing can be written.

## N558

Another tab with the same note open, done with its own words, may take the draft away in the same moment in which this one writes it
   (storage is handed from tab to tab with a few milliseconds' delay): the save of a note that has been left was then refused with "Your
   text is kept as a draft", and there was none. What is kept is `ownDraft`, the words typed here last. So a save must not even begin when
   nothing is unsettled (N691): then they are older than the ticks made since and the lines of others, and kept as a draft of the newest
   version they were written over all of them as soon as there was a signal again. And not under the old name of a note that has been
   renamed meanwhile: its words have gone with it.

## N559

A new note counts as unchanged until something is written in it: what it began with (its heading, or the template) is its `saved` text. So
   it goes without a question, does not stand in the way of the same note begun elsewhere, and never becomes a file by being looked at; Save
   makes one, if somebody wants it empty. Its draft keeps that text (`was`), and whether the note is the day's (`daily`), so that all of
   this still holds after a reload. Before that text is known, nothing is written down (N686).

## N560

Two devices may begin the day's note at the same moment: it has one name and one meaning, so the two are one note. What GitHub has
   comes first, and what was written here goes where it belongs in it or, if the two began differently, to the end. Any other new note is
   somebody's own: two that happen to have the same name are not mixed (N177).

## N561

Whose turn it is. Whoever opens a note, Home, Today or another repository takes the next number; what is still on its way for an earlier
   one finds that out when it arrives, and does nothing. Today's field goes with its turn. Typing in the note that is still there, or in
   the find box, calls Today off: the cursor must not be taken away from somebody who is writing.

## N562

Another tab may have written on in the same draft. Whoever is done with a draft (saved, discarded, saved as a copy) takes away only the
   words that are their own.

## N563

What was shown here is remembered by its text's hash, for the last 99 texts and whatever the repository. So a visit to another repository,
   or a note that was only moved, makes nothing "new" again.

## N564

then no copy is kept (N322)

## N565

N57: big enough to tap

## N566

never leave a copy behind

## N567

signed in through the app

## N568

grew past 1 MB since the list

## N569

undefined: not on this device

## N570

the icons of the page itself

## N571

words not saved yet come along

## N572

and nothing is written to it

## N573

N53: not "No notes here yet"

## N574

N55: the folders held above it

## N575

code stands under its item

## N576

its files by their bare names

## N579

A new file is always saveable, whatever it says: this is nobody's text. That goes for a new note with nothing in it but its title
   too, once somebody has pressed Save: without a signal it waits like any other, and does not go when it is left. A day waits as it is:
   what is saved in it is the template, which tells the words of two devices apart (N560).

## N580

another repository by now

## N581

may or may not have landed

## N582

ids that cannot hold markup

## N584

the very line, for a cursor

## N589

no layout work while dragging

## N590

an answer from before it went

## N591

"": search the text for it

## N592

A copy of the plain editor, letter for letter in the same place: no browser says where in a text area a letter stands, or which one is
   under the pointer, but both can be asked of a copy made of ordinary text. It is gone again before anything is drawn.

## N593

What was sent and got no answer, by path (so it goes when the note is deleted), a mark of each text (N692): any of them may stand on GitHub
   all the same, and then it is this tab's own words. What was written since goes on top of it, also when the note has been left, or left
   and opened again. Put together as if somebody else had written it, the same line would have been changed twice, and the note would be in
   conflict with itself. An empty commit is not made either: if everything is there already (`there`), nothing is sent. (Not in the first
   half minute: N680.)

## N594

Words in a task's field which cannot be written as they stand (another save of the note is on its way, a tick that failed is being taken
   back, the note was deleted in another tab, the storage is full) go into the note's text, as if typed in Edit, and are saved with it. Where
   somebody else has changed that very task, the note with these words becomes an unsaved note beside it, as in N418. A note that only moves
   keeps the field open: `drawn` says that the view still shows the same note.

## N595

One after another. Each commit moves the branch, so GitHub refuses the others that were sent at the same time, and of eight notes written
   without a signal three had no luck at the fifth try. (https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents:
   used in parallel, "the concurrent requests will conflict and you will receive errors".)

## N596

The browser may bring this page back as it was: Back on GitHub's page, or Cancel when it asks whether to leave unsaved words. The button
   has to work then.

## N597

30 s for an answer, and time for what is sent, at 10 KB a second: a note of 800 KB is more than a megabyte on its way, and over a slow
   line it was stopped after 30 s every time, so it was never saved.

## N598

Another tab has renamed the note while its save was on its way: the same words are sent again, to the new place. `key` says that it is
   still the same repository.

## N599

more buttons that way

## N600

N29: callouts

## N601

Signed out

## N602

Signed in

## N603

file does not exist yet

## N604

optimistic concurrency

## N605

words not saved yet stay

## N606

typed meanwhile

## N607

[{ path, type }]

## N608

{ path, sha, saved }

## N609

path -> { text, sha }

## N610

text, never markup

## N611

"a/b/c.md": a, a/b

## N612

a file name: text

## N613

names from GitHub: text

## N614

not one deleted since

## N615

attribute: text

## N616

attribute: text

## N617

JPEG has no transparency

## N618

N61: WRITING HELP

## N619

code by its indent

## N620

its page on GitHub

## N621

gone: the list decides

## N622

grown too large, say

## N623

a commit is in flight

## N624

never inside an emoji

## N625

so the next try sees it

## N626

folder names: text

## N627

text, never markup

## N628

null: it was not there; N400

## N629

a file name: text

## N630

the task being dragged

## N631

in the properties

## N632

two tabs help each other

## N633

focus where the hint was

## N634

gone: the list decides

## N635

N201
N282
N283

## N636

Option label is text

## N637

Without a signal, a note is shown as the list has it, from the copy on this device. The list may know a version whose text is not here yet.
   Then a note without unsaved words has to wait; one with them opens as it was when they were written, which is here: somebody's own
   words are never out of reach. When GitHub answers, they are put together with what it has.

## N638

Safari brings an element that gets the focus into view a moment later, and so went back from the words in a long paragraph to its beginning
   (https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/focus#preventscroll). It is told not to; what lies far to the right in a
   wide table is brought into view here instead, and how far down is for the next line to say.

## N639

Chrome as it was in 2025 (143) takes a row that gets the focus for visible when a folder held at the top of the list covers it: three rows
   in ten were. Newer versions, and Safari, count the folders (`scroll-margin-top`), and then there is nothing to do here.

## N640

The library asks where the next == is at every piece of a paragraph, each time with all of the rest. So the search has an end: without
   one, a page of links of 300 KB in one paragraph took six seconds to draw, and again at every tick and every start of the app. A
   highlight that comes after more than 5,000 letters without any other sign stays as typed. For the numbers of footnotes there is no
   such search: the library stops before every [ by itself.

## N641

One note that the library cannot read (it gives up on some thousands of quotes inside one another) must not keep all the others from being
   renamed.

## N642

Safari's engine cuts a text of more than 65,536 letters into several (https://bugs.webkit.org/show_bug.cgi?id=55898), and a link on a
   cut stayed as typed. This joins them again.

## N643

A tag is counted at its first nine levels. One of 10,000 levels made a button for each, with all of its words: 100 MB on the page.

## N644

A tick that could not be saved is taken back and not sent again, so nothing of it waits for an answer. (What it was made on top of may do
   so: N687.) It used to count as sent (N593): the note said "Save outcome unknown", and leaving it saved once more, which with N558 wrote
   an old text over GitHub's.

## N645

What both sides go on from. A text that was sent and got no answer (N593) may stand on GitHub with other people's lines beside it: then it
   is not GitHub's text to the letter, and yet not somebody else's words. Whether it got there, the note's history says (N670); if so, it is
   the common version, and if not, the one from before it is. Compared with the wrong one of the two, one's own words were put in a second
   time, called a conflict with somebody else, or taken out. If GitHub has exactly what was sent, nobody else has written: what stands here
   is right. So a draft says what was sent for it (`sent`): a phone may close the page in the middle of a save. A note GitHub has under the
   name of a new one is then not taken for somebody else's before it has been looked at. The words found in the draft of a new day's note
   count too: another tab may send them. A save after one without an answer asks GitHub first, also for a note that has been left.

## N646

One version begins with the other, and that one with what both had: the longer one has everything. So a word that was sent and written
   on after does not stand there twice. The line the shorter one ends in is another matter (N662).

## N647

A tick or a star in the same note is on its way, so nobody can say yet what GitHub has: once more after it. This was called a conflict,
   and the words waited until somebody opened the note again. The save must not wait for the tick itself: nothing else could be saved
   then.

## N648

The copy may be there although no answer said so. If it is this text, all is well; so its name is kept (`copy`), and trying again does
   not make a second one. That the note shows their version is only said once it does.

## N649

On a shared computer somebody else may sign in with a token over the open page: with a repository of their own, and without the pins of
   the one before, whose unsaved words were on the screen, one press of Discard from being gone. They stay kept in this browser for that
   person (Sign out deletes them, and asks first). Until it is known whose token it is, it is handed to the two requests that ask, and
   nothing else on the page uses it. The page then starts again, and is put away for a moment, which saves (N214): there is no open note
   any more then, or its words would go out with the wrong person's token.

## N650

In a single line the cursor goes to its end, to write on: the line used to stay selected, and the next key replaced its words. Several
   lines stay selected, for the next button. One kind of list turns into another; a quote and a heading keep what is in the line. The
   numbers are counted anew.

## N651

An earlier version kept the versions that had been seen beside the notes opened last. Without them everything would be new to Home after
   the update, one's own notes too.

## N652

A note chosen in a list takes the focus as well: the list has gone, and the focus with it, so the arrow keys moved nothing. Not the
   editor on a narrow screen, where that brings up the keyboard. Recent beside the files stays, and one goes on in it from row to row.

## N653

Edit waits for a tick that is on its way. If somebody writes into a task meanwhile, those words go into the note first: the field goes
   with the Preview. So they do when a sign-in ends with a field open: a moment later nothing can be kept under that person's name.

## N654

GitHub's answers can be some seconds behind: it shows the text from before a save, and refuses the next one all the same. So the pauses
   between tries grow, to four seconds in all, and what was sent is forgotten only once GitHub shows another version than before. Then it
   has to be: what stands here has been put together with that version, and does not go on from what was sent any more. If GitHub shows just
   the version that was built on, and still refuses, that is said, and it is tried again. But not for ever: half a minute after the first
   such answer (`late`) somebody is asked, as for any other conflict. A save that gets there ends it.

## N655

Two devices, or two tabs, have begun the same day, and both wrote in the same place: nobody is asked, and both go in, line by line, theirs
   first. A line that was written on in stays whole. An empty line at the end of theirs would stand between the two, so it goes.

## N656

The dialog opens before the list of repositories is there, when all it has to press is Sign out: the focus went there, stayed, and Enter
   asked whether to sign out. It waits on the words that say what is going on, and goes to the list as soon as there is one.

## N657

A narrow header has no room for everything beside the note's name. "Session" can wait for Home; a star cannot be set where nothing can
   be written. "(new)" and "(unsaved)" stand at the foot as well: here they were cut to "(…", and Today's name to "202…". In a conflict
   the name has a line of its own, with room for the word beside it and for Settings, which had a third line to itself.

## N658

A phone on its side with its keyboard up shows about 190 pixels of the page, and this left 12 of them for writing. Now it is three lines.
   Whether it is saved stands in the header as well.

## N659

Word processors and spreadsheets put a picture of what was copied beside the words, and the words are what is wanted. A picture copied
   from a page comes with HTML too, but with no words in it; a picture file comes with its name as text, but no HTML.

## N660

The field that takes words before Today is open is all there is of them if the browser has no room. If Today then cannot open, or only
   be read, they are shown in the message, to copy before anything else: the next message takes this one away.

## N661

A new note, no answer to its first save, and nothing at its place: did it never get there, or has an agent moved it already (N420)? An older
   note may have had the same name and gone elsewhere long ago, and the new one was put into that. So it is followed only if the history of
   the place it left has a text that was sent (N670). A repository without a commit has no history, and answers 409 (N112), which was taken
   for a conflict. The list of files is asked for last: it can be large, and the line weak.

## N662

A line just begun, with Enter or half a word, may be the beginning of somebody else's by chance: `- [ ] ` and `- [ ] Buy milk`. It goes
   under theirs; written on inside theirs, it made one line of the two. So theirs is mine, written on, only where mine ends with a whole
   line of it, or is a new note with nothing but its heading. A line that had words before, and has been written on on both sides, is no
   chance beginning, and it is asked: it was put in twice. And a line without a word in it, begun where the other side has added one, is no
   reason to ask which comes first.

## N664

A cursor at the end of a line stays at the end of one. Somebody may have written on there, or in the empty line that Enter began: back on
   the phone, words went in front of those from the laptop.

## N665

Has the other side everything that this one has made of these lines? Every line it added is among the lines the other side has gained, and
   none it took out is still there. A line that was there before proves nothing, as one may write the same line twice; nor does an empty
   one, or the line somebody has just begun with Enter would go. This is asked only of the lines that both have changed, and after what both
   have ticked is common ground (N672).

## N666

Where both have changed the same lines, one may have done all the other did, and more: a task for every day is ticked on the phone without a
   signal, and on the computer as well, which adds a line. Then that side is right, and nobody is asked. Not if the other one has fewer
   lines there than before: a line it took out may have been changed, not taken out, by this side. What is left is put in line by line
   (N655). In a day's note that both have begun, lines that only look the same stay twice there: "organic" may stand under the bread and
   under the milk. For other notes see N676.

## N667

GitHub refuses a save, and shows nothing newer than what it was made from, nor does its list of commits (N673), though it has been asked
   five times. So it is late, and what is new there is not known. Taken for a conflict, it was one with oneself. So it says so and waits:
   half a minute later, what GitHub shows is what it has.

## N668

One task's words at a time. The page looks after one open field: it keeps it open when the list is drawn anew (N336), and saves its words
   when the note is left (N451). With a second one open, the words in it were gone at the next tick, and "Saved" was said. So tapping the
   next task saves the one before, as Save does. If nothing was written there it is closed; if it cannot be saved it stays open, says why,
   and the next one is not opened. The new field is there first, as only an element that is on the page can have the keyboard.

## N669

Another repository was chosen while the save waited. What GitHub said, and any conflict, is about a note nobody sees any more; what counts
   is that it is not saved, and where the words are.

## N670

Did a save without an answer get there? GitHub's history knows. A save names the version it replaces, so of all the texts that were sent
   (N593) at most one can stand there, and then right after that version. The note's commits are read from the newest back, until that
   version or a text that was sent is met. No further: a version from before may be the same to the letter, as in a task ticked, unticked
   and ticked again. The newest commit must have the text that GitHub has just shown, or the list of commits is behind it: then this is
   asked again later. A note that has been moved is followed back (`previous_filename`), through three places at most. If thirty commits do
   not tell, what stands here goes on from the text before the save.
   What GitHub shows was compared with what had been sent before, line by line: does it have everything? That was a guess, and went wrong both
   ways: a line cut and put back was taken out again without a word, and one that somebody else had taken out was put back.

## N671

Words put back while a save has no answer. (While it is still on its way: N677.) What stands here is what stood here before, and yet it may
   be news to GitHub: the text without them may have got there. So they count as not saved, everywhere (N691). They have a draft, which the
   page goes on with when it is opened again; they are not put aside for GitHub's version, nor closed with a note that is deleted there. But
   never over the words of another tab (N107).

## N672

A task for every day: it is ticked on the phone and on the computer as well, which puts the next one under it. Without their boxes the two
   are the same, so the new one was taken for the old one, and left out without a word. So a line that both sides have ticked, or both
   unticked, is common ground: what is above it on either side stays above it, and what is under it under it.

## N673

GitHub refuses a save, so there is something newer than what it was made from. What it shows then may be that. It may be a version from some
   seconds ago (N654), even from before the last two or three saves. Or somebody has put an old text back: that has its old number again, as
   a version's number is made from its text. By itself the answer cannot say which. The commits can: a file read at a commit never changes
   (https://docs.github.com/en/rest/repos/contents#get-repository-content). They are read from the newest back until two versions are found:
   the one GitHub shows, and this page's last save, if that was in the last half minute (N329), or else the one that was built on; and after
   a save without an answer that one too, however far back it is, as N689 asks for it. Then the newest of them is what is true now. If the
   last save is not among them, the list of commits is behind too, and what was saved last is the newest that is known. At its new place, a
   note that has been moved has no save of this page's yet (`moved`). The list is asked for along with the file, and the versions three at a
   time: one answer after another, a box ticked in the device's copy took four of them. One of them that is not text, or too large to show,
   is not the one that is looked for. Taken for news, an old version took words out: a line cut and put back stood in it, so it counted as
   GitHub's own, and went out with the next answer. And Undo, pressed a second after somebody had added a line, was taken for the text that
   GitHub still showed: nothing to save, and nobody was told.

## N674

What another tab has saved comes in here at once, and not only its number in the list of files. The note stayed "unsaved" here, and what was
   typed next was a conflict with one's own words. Not over words typed here: they are put together with the others when they are saved,
   unless the other tab has gone on from them (N684). A day begun in this tab counts as begun until this tab itself has saved it, whatever
   another one has.

## N675

Two tabs with words in the same note write them to the device in the same few milliseconds. Neither has seen what the other one wrote, so
   N418 does not help, and the words of the one that wrote first are gone from there. But the browser tells each tab what another one has
   written, also when its own words have taken the place of that since
   (https://html.spec.whatwg.org/multipage/webstorage.html#concept-storage-broadcast). So the tab whose words stand there keeps the other's
   beside the note. It has to be the very draft that it wrote itself (`draftAt`, by its `at`), not only the same words: news may come late,
   and all at once in a tab that was asleep, while the store shows the last state already. The other tab had written something and taken it
   back, and here that became an "(unsaved copy)". And each key pressed there is a draft of its own that goes on from the one before (`on`),
   so it takes that one's place in the copy: there were as many copies as keys.

## N676

Both sides have added the same line, and what is around it has changed on both: another tab may have taken over what stood here, and each
   has sent it, or two people have written the same. Put in line by line, it stood there twice. Nothing says which it is, so it is asked. To
   take such lines for common ground was tried on twice 60,000 made-up lists: 938 more of them came out right, and 444 more came out wrong
   without a word. A question does neither. (A day's note that both have begun: N666.)

## N677

What stands in a note is unsaved as long as it is not what GitHub has, or not what GitHub is being given: a save on its way is about to
   change what GitHub has. A line was cut, and put back while the save without it was on its way. The text was the one from before, so it
   counted as saved and nobody kept it, and when the save had got there the line was gone. Once a save is over, accepted or refused, nothing
   is on its way any more (`pending`): what stands here is looked at anew, and a draft that only says what GitHub has goes. Not once another
   repository has been chosen: a note of the same name has a draft of its own there.

## N678

What this tab knows of a draft (that it typed those words, read them there, or wrote them there) it forgets as soon as it takes that draft
   away. Another tab may write the very same words there later, because somebody has put them back, and then they are that tab's (N107). Nor
   is a draft this tab's because it says what this tab last saw on GitHub. Taken for its own, the words were thrown away here, and the other
   tab had just been closed.

## N679

What was sent without an answer belongs to the words it was sent for. A draft that another tab has left brings a list of its own (`sent`).
   Compared with what this tab had sent, everything the other one had not seen yet looked as if somebody had taken it out there, and an
   agent's words went out of the note. It is the same when a note is followed to its new place (N480), also if it is open here and shows
   something else: the draft takes its own list along, and the open note keeps this tab's.

## N680

The same text is no proof that nothing is unsaved. A line is cut, the save gets there but its answer does not, and the line is put back.
   GitHub may show the text from before all this for some seconds more, and the device's copy shows it for as long as there is no signal. It
   says what stands here again, under the same number as before, so it tells nothing of what has been sent since. Taken for proof, it had
   the draft thrown away at opening, or the note called saved, and the line was gone as soon as GitHub's newer version came in. So for half
   a minute after a save without an answer (`when`; an array has an `at` of its own), the version that was built on proves nothing: GitHub
   is given the text once more, and decides. That may be a commit in which nothing changes. After that its answer counts; the copy's never
   does.

## N681

A tab can show words that another tab has not saved yet, without anybody having written here (`onlyRead`). They are the draft's, and what
   becomes of that is what this tab has to show. So it does not write them down again, and once the other tab has gone on with them, saved
   them or thrown them away, the note is opened anew (`follow`): half a second after the last change, as each time asks GitHub. This tab had
   kept the text of the moment in which the note was opened. When the note was left it wrote that down, which moved the other tab's words to
   an "(unsaved copy)"; and Save took out a line that had been put back over there. A page that was asleep hears of no change, so it also
   looks when somebody comes back to it. And as words that are only looked at are not written down anew, their draft goes on saying when
   they were written (N680).

## N682

What both have ticked is common ground (N672), and the lines around it are joined once more on top of that. While two versions are joined
   every line has its line end, and the very last one is cut off when all is done. This second joining may give its part back without one,
   where one side has left out the lines at the end of it: the next line ran into it, or, at the end of a note, the last letter was cut off,
   `She was ou`. So the line end is put back. And where the second joining has a question, it is asked once more without that last line end:
   behind it stands an empty line for it, in which both may seem to have written.

## N683

Unsaved words follow a note to its new name, whoever wrote them; but they are not this tab's there. It has shown the note, and not these
   words of a tab that has been closed, and wrote its own over them. They leave the old name only when the new one has them: a tab that is
   signed out keeps nothing any more, and took them away all the same. And a letter typed here in the very moment in which another tab gives
   the note its new name was kept under the old one, which nobody opens again. So what stands here is written down once more.

## N684

Words that are unsaved in one tab, and gone on with in another: that one shows them (N681), and what is typed there goes on from them. But
   the first had typed them, so it did not follow, and put its older state beside the newer one with its next save or its next key: a
   conflict with oneself, or an "(unsaved copy)". So a draft says on which one it goes on (`on`, the `at` of the one before; `at` has a
   fraction of its own, as two tabs may write in the same millisecond). If that is what stands here, word for word, it has been taken over
   (`taken`), and this tab follows as if it had only shown it; but not while a save of its own is on its way. So it is when the draft goes
   altogether: the words were saved there, all taken out, or thrown away, and the first tab would have saved them after all.

## N686

The text of a new note is put into the editor, which says at once that something has changed. What stood there was then written down as
   unsaved words, before the note knew what it began with (`saved`, N559). Today, opened in the morning with nothing written in it, hid the
   note that an agent made for that day a little later behind a blank one, and was in conflict with it.

## N687

A tick that cannot be saved is taken back, and nothing of it waits for an answer (N644). So it is when a task is moved or removed. But all
   of them stand on the words that are here, and those may wait for an answer themselves (N671). Then it is more than a tick: it carries
   these words, has a draft, and is sent again. Taken back, it took with it that they had not been saved, and they were gone with GitHub's
   next version.

## N688

A refusal says that this text has not got there. It says nothing about those that were sent before it and had no answer. One save too many
   in an hour made the page forget them (https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), and a line that
   had been put back meanwhile was called saved.

## N689

Only a version that is known to be newer than the one that was built on proves anything, whatever it says. A line is cut, and that is saved;
   the line is put back, and this save fails. If GitHub shows the version from before for some seconds more, that has the line. Taken for
   the save having got there, the note was called saved, and the line was gone as soon as GitHub's newer version came in. So a save after
   one without an answer looks at the note's commits as well (N673). And if neither they nor what GitHub shows know the version that was
   built on (an agent may have made it), GitHub is behind: for half a minute (N680) that is said, and tried again. Not with a note that has
   just been moved, as its new place may have no versions from before.

## N690

What has been saved here counts for half a minute (N329), also when the page is loaded again: a phone closes it as soon as somebody looks
   elsewhere. The version from before was shown as if it were a new one, and whoever wrote on was in conflict with their own words; and
   unsaved words that said the same as that version (N689) were thrown away. Only the names, version numbers and times are kept, with what
   else the page remembers (`ui`), and go with it when somebody signs out. If the text itself is not on this device, GitHub is asked for
   that version by its number.

## N691

Not the same as what GitHub has, or sent without an answer. The second may look as if nothing had been changed at all, and yet nobody knows
   whether it is there (N671). So Save can be pressed, the browser asks before the tab is closed, another repository waits until the words
   are on the device, they are saved before a new name is given, and kept as a new note where theirs has become too large to show; and
   nothing says "Saved". While GitHub refuses them and shows nothing new, they are sent again. And the first words of a new note, taken out
   again, stay out when the note is opened again and GitHub has them.

## N692

What was sent (N593) has to be known again when GitHub shows it, and for that its length and a number made from its letters are enough. (Its
   words, whatever the line endings are: another program may have changed those, and that is nobody's writing.) The texts themselves were
   kept, in the draft up to 200,000 characters in all: GitHub can be read but not written for a while (its incidents are often like that),
   each try left its text there, and with a long note the browser's 5 MB were full in ten minutes. So a longer note had nothing of what was
   sent, and one of half that length only the last text, which perhaps had never left the page. Twenty marks are kept, the newest ones.

## N693

One save after the other, also for a note that has been left. What was written in it while its save was on its way waits until that one is
   over. If GitHub's list came in meanwhile (somebody had looked elsewhere and come back), it went out beside it, made from the same older
   version, and the first of the two looked like somebody else's work when it got there: a line that had been put back was gone, and one
   that had been taken out was back.

## N694

What was sent without an answer belongs to the words, not to the place (N679). Words that wait under a note's old name are brought to its
   new one when somebody opens it. If that is open already, what it shows has nothing to do with them. Taken for theirs, it counted as
   unsettled (N691): the note could not be left ("Save this note first"), and the words were not shown. Their draft says itself what was
   sent for them (`sent`).

## N695

What counts as just saved (N690) goes with the note. A note that was deleted or renamed here a moment after it had been saved stood in the
   list again when the page was loaded again, and opened with its words: the page had let go of it, but what is kept of that on the device
   had not. So the two are brought into line in one place.

## N696

A line is cut, without an answer, and put back, and meanwhile somebody has written in that note in another tab. The draft is that tab's, so
   what stands here is nowhere on the device, though it is not settled (N691). "Save this note first" was all one was told, as often as one
   tried to go elsewhere, and without a signal there was no way to save it. It is put beside the note, as words are that meet somebody
   else's draft (N559), and the note can be left.

## N697

Two tabs show the same words, and one of them is sending them. What the other one does with them meanwhile goes on from them, so it has to
   know that they are on their way: it has read them before, and only their draft says so (`sent`). Otherwise the version that comes back
   from GitHub is somebody else's work to it. A line taken out there was back, and "Saved" was said; one that had been changed was a
   conflict with oneself. And a save that would begin by itself leaves words alone that have been gone on with in the other tab, as this one
   is about to follow (N684), unless they are again what they were. Save saves them all the same.

## N698

For half a minute after a save here, a version other than that one may be older, or somebody's newer one. What the save replaced is known to
   be old (N329). The version from before an agent's change, on top of which it was saved, is not: opened again within some seconds, the
   note was without the words just saved, and whoever wrote on was in conflict with them. The answer alone cannot say which it is, so the
   note's commits are asked, as for a save (N673). If they cannot be had, it is taken for news. For a version that is known to be old they
   are not asked: a line that was put back has the number of the version from before it was cut, so in a list that is behind, the last save
   seems to be there, below the cut one, and that was shown.

## N699

A store that is nearly full has no room for the words twice. They are written under the new name first, so that they are never nowhere; if
   that fails, they are written again as soon as the old name has let go of them.

## N700

A sign-in runs out while somebody is writing, and this comes up by itself. Its button (`autofocus`) would have the focus: the next space or
   Enter, meant for the note, would press it and lead away to GitHub. So the heading has the focus then, and Tab leads on from there. Nobody
   was at work here at a first visit: then the button has it, and Enter signs in. And while a token is typed in, the focus stays where it
   is, whatever else fails meanwhile for want of a sign-in.

## N701

A tick finds that the note was moved, and the next one comes while the note is being read at its new place. From then on the list belongs to
   the new name, so the text with the first tick has to be there before it does. Otherwise the list is drawn from the text before it: the
   first tick seems to be undone, a second one is refused, and Remove does nothing.

## N702

A phone reads what its keyboard is asked for when the text gets the focus. The editor library asks for no corrections and no capitals. In
   a note both are wanted; in a file for a program (`data.json`, say) every letter is to stay. Words written ahead in grey, which newer
   phones offer, were not asked for, and would be a word half typed after every letter (N317). A computer is asked for neither, as before.

## N703

An iPhone shows a key to the page first, and its own keyboard hears of it only if the page lets it pass. The library stops every key and
   puts the letter in itself. So the keyboard never had a word to correct, and did not know that its capital had been used. There the
   keys are let pass now (Enter and Backspace here, the rest at N708), and the text is taken a step later, when Safari says what it is
   about to put in (N705). This is how WebKit does it: `handleEditingKeyboardEvent` in WebPageIOS.mm, `_interpretKeyEvent` in
   WKContentViewInteraction.mm; and other editors have gone the same way (Slate, Lexical, CodeMirror 6). An iPad says it is a Mac, but no Mac has a touch screen. An Android keyboard works by itself anyway,
   and what it does is read as before (N317).
   A key made up by the page (N333's, when the cursor was scrolled far out of sight) has no keyboard behind it: it is dealt with at once.
   `byKey`: a word put in the place of another while a key is down, or just after, is the keyboard's own correction; all others come without one (N706).

## N704

While a capital is due, every key of an iPhone's keyboard says that Shift is down. A Shift that somebody pressed comes as a key of its own
   first, and counts for the Enter or Tab right after it. Otherwise the second Enter would not end a list, nor Enter choose a note.

## N705

What an iPhone is about to put in, take out, or put in the place of a word is done here instead, through the library: so it is one change
   like any other, to save, to undo, and for lists and the notes offered after `[[`. Read from the page afterwards, an Enter at the end of a
   line was lost, and a no-break space came back as a plain one. A word that is held back (Japanese, say) is left to the library until it is
   finished. Some keyboards of other makers send no keys, only this. The plain editor needs it for Enter alone.

## N706

Only a correction that belongs to a key is dealt with here. A suggestion that is tapped goes in anywhere, as somebody chose it, and is left to
   Safari and the library, as before. So are Apple's Writing Tools: they change the page without a word, and say at the end that something was
   replaced, but not with what (`WritingToolsCompositionCommand::commit` in WebKit). Taken for a key's work, that emptied the passage, or the note.
   Where every letter counts, the keyboard's own correction is refused: in code and HTML, in the properties (also while they are still
   being written), in a name looked for after `[[`, in an address, in a word with `#`, `@` or `/`, and in a file that is not a note. Code is
   known by its colour, and by its fences where it has none (in a quote, or in a block of Markdown or HTML). Safari has selected the word
   by then: unless the cursor goes back behind it at once, the space that follows takes its place.
   Capitals cannot be refused, so what Padgit looks for counts with them too (N709).

## N707

The keyboard names a place in the page, and the page does not show every letter as it is: a tab is drawn as some spaces, a letter that cannot
   be seen as a dot, and an empty line keeps a character of the library's own. So the letters before the place are counted as what they stand
   for. The library's own way to find such a place goes wrong beside a tab in a coloured piece, and the words went in somewhere else.
   A place in a line that has been drawn anew since is none: then the library's own selection counts. So it does where that reaches further
   than what is drawn: of a note over 50,000 characters only a part is in the page, and Select all and Backspace took no more than that.
   Where nothing lies between the two places (an empty line, the middle of a tab), Backspace takes what is before the cursor.

## N708

What a keyboard, or the browser's list of spelling suggestions, puts in by itself is read by the library 80 ms later. A key pressed sooner
   went into the text from before, and the corrected word was the old one again.
   On an iPhone the key goes on to the keyboard from here. Not quotation marks and hyphens: "Smart Punctuation" would curl the one and make a
   dash of the other, also in `---`. Nor a space where every letter counts (N706): of two it would make a full stop.

## N709

A phone starts a line with a capital, so `Tags:` are tags as well. When a tag is added or taken off, the line begins with `tags:` again.
   And the text of a footnote that begins with `[^Note]:` belongs to `[^note]`: GitHub does not mind the capital either (`map.c` in cmark-gfm).
   `Www.` is left alone: GitHub makes no link of it.
