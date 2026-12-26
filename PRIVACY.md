# Privacy

Padgit is a web page that edits markdown files in GitHub repositories. There
is no Padgit database, no account with us, no analytics and no tracking.
This page says exactly who can see what, including the parts that depend
on trusting whoever runs the copy you are using.

## The short version

Note links include the repository, branch and filename in the address fragment.
The static host does not receive the fragment, but browser history and copied
links can retain it after sign-out. Clear browser history separately if needed.
An in-progress sign-in temporarily keeps that link in session storage so it
can reopen the note afterwards; it is removed with the sign-in state.

Preview runs in your browser using pinned Marked and DOMPurify scripts from
cdnjs.cloudflare.com, alongside the editor library. Every file from the CDN,
editor included, is pinned to an integrity hash, so a changed file is
refused. Note text is not sent to the CDN.
Search, Tags and *Linked from* run in your browser, over the
[copy of your notes](#the-copy-of-your-notes) on this device and this
repository's local drafts; a note that is not in the copy is read from GitHub
for them. They create no search index.
Preview images are read through the same GitHub API with the current sign-in
and displayed as image data in memory. External image URLs are not requested;
no image proxy or extra host sees your notes. Image data is not persisted by Padgit.

- Your notes go between your browser and GitHub. They are not sent anywhere
  else by the app.
- GitHub gives the app access to the repositories it is installed on, and
  only to their contents (read and write).
- A small helper, the broker, is used only to sign you in. It stores nothing
  and logs nothing, and your notes never pass through it.
- Whoever runs the copy of Padgit you use (its GitHub App and its web page)
  is someone you are trusting with those repositories. If that is not you,
  read [Who you are trusting](#who-you-are-trusting).
- Your sign-in, any unsaved changes and a copy of your notes are kept in your
  browser until you sign out. The copy can be turned off in Settings, and is
  never made if you ask to be forgotten when the browser closes.

## What GitHub sees

Everything the app does is an ordinary request to GitHub's API,
`api.github.com`, made with your own sign-in: listing files, reading a note,
saving it as a commit. GitHub's own privacy statement covers what GitHub
keeps. Signing in happens on `github.com`, where GitHub asks you to approve
the app. The page itself is usually hosted on GitHub Pages, so GitHub also
sees the page being loaded, as for any website. Your picture in settings
comes from `avatars.githubusercontent.com`, GitHub's image server.

What your sign-in can reach is limited to reading and writing the contents
of repositories the app is installed on that you also have access to. That
is the repositories you chose when you installed it, plus any that someone
else installed it on and you can use, such as an organisation's. Like any
GitHub sign-in it can also read public repositories. It cannot see your
private email address, your issues or your settings, and cannot act
anywhere else on your behalf.

## What the broker sees

GitHub will only turn a sign-in into a token for an app that proves who it
is with a secret, and a web page cannot keep a secret. The broker is a
tiny program that holds that secret and does this one swap. It receives:

- when you sign in: the one-time sign-in code GitHub just gave your browser
  (`code`) and a random value your browser made to prove the code is its
  own (`code_verifier`);
- every eight hours or so: your refresh token (`refresh_token`), to get a
  fresh token without asking you again.

It passes them to GitHub and hands GitHub's answer (your tokens) straight
back to your browser. It stores nothing and logs nothing: there is no
database, no storage and no logging in its code, which is short enough to
read in a few minutes (`broker/worker.js`). Your notes never pass through
it; once your browser has a token it talks to GitHub directly.

The broker runs on Cloudflare Workers. Like any hosting company, Cloudflare
handles the requests that reach it.

## Signing in with a token instead

Under **Sign in with a token instead**, you can use a GitHub fine-grained personal
access token instead of the GitHub App. You make it on GitHub, choosing the
one repository it may reach, *Contents: Read and write*, and when it
expires. It then goes only from your browser to `api.github.com`: no GitHub
App is installed, and the broker is never used, so neither the app's owner
nor the broker is involved. The page you load is still trusted, as for any
web page. Padgit keeps the token where it keeps a sign-in (below), cannot
renew it, and signs you out when GitHub stops accepting it, keeping your
unsaved changes. To take it back, delete the token on GitHub (**Settings →
Developer settings → Personal access tokens**).

## Other places the page loads from

The editor, CodeMirror, is loaded from `cdnjs.cloudflare.com`, a public
library server. Cloudflare sees that your browser fetched it, as for any
website using it. That code then runs inside the page, like the app's own.
Each of these files is pinned to the hash of one exact version: if cdnjs
ever served something different, your browser would refuse to run it. What
you trust is that those versions of CodeMirror, Marked and DOMPurify are
what they claim to be. If the editor does not load, or is refused, the app
still works with a plain text box. The page's security policy lets it send
data only to GitHub and the broker.

## Who you are trusting

If you use someone else's copy of Padgit, you are trusting that person, not
just this code. The shared copy at padgit.com is run by the person who makes
Padgit; the README says
[who that is](https://github.com/forwardmotionnz/notes#who-makes-padgit).

- **Their GitHub App.** Installing it grants the app itself read and write
  access to the contents of the repositories you choose. Whoever owns the
  app can use that access directly, from their own computer, without you
  signing in, but only with the app's **private key**: GitHub requires one
  to act as an app on its installations. Padgit never needs that key (it
  signs you in through GitHub's ordinary sign-in, which uses the broker's
  client secret instead), so an owner can delete it; without it, nobody can
  use the installation unless you are signed in. You cannot see from GitHub
  whether an app has a key, so this part is trust in the owner's word. The
  shared copy's app (the one padgit.com uses) has had every private key
  deleted, on 2026-10-08. The
  owner can also see which accounts installed the app and on which
  repositories. Revoking your sign-in does not stop key-based access;
  uninstalling the app does (see below).
- **Their web page.** They control the page you load, so a changed page
  could read what you type and your sign-in. A copy published by GitHub
  Pages from a public repository, as the shared one is, shows every change
  to the page as a public commit there, so a change cannot be made quietly.
- **Their broker.** Sign-in codes and tokens pass through it on their way
  to you. The code here keeps and logs nothing, but they deploy it, and you
  cannot see what is running.

The code in this repository does none of these things. If you would rather
not trust anyone but GitHub, run your own copy (see the end of this page).

## What your browser keeps

**Look around first** (the demo, at `?demo`) keeps its sample notes and
everything you type in it in the tab's memory only: it sends nothing to
GitHub or the broker, writes nothing to the browser's storage, and is gone
when the tab is closed or reloaded. It does not read or change a sign-in or
drafts you already have in this browser.

All of this stays on your device, in the browser's storage for this site:

| Name | What it holds | Removed when |
|---|---|---|
| `notes.config.v2` | your sign-in (the token, when it expires, and the refresh token that renews it; or, signed in with a personal access token, that token and that it is one), your GitHub username and picture link, the repository and branch you chose, your pinned files | you sign out, or GitHub stops accepting the sign-in |
| `notes.ui.v1` | which folders are open, the note you last had open, up to 12 open note tabs and the place you were at in each (a number, none of its words), 30 recently opened paths with opening times for the last-used repository and branch, the last 99 versions of notes you opened (only their GitHub version ids, so that Home and Recent can mark changes made since), the names, version ids and times of the notes saved in the last half minute before your latest save (so that a page loaded again does not take an older version for a new one), the empty folders you made that hold no note yet, the pinned list you last looked at, the file list's width and whether it is hidden, which versions of your notes are pinned (by their GitHub version id, so each is read only once to find pins), and whether the repository could be changed when GitHub was last asked | you sign out |
| `notes.pace` | how many notes were downloaded in the last minute, so that several tabs together do not ask too much of GitHub: a time and a number | you sign out |
| `notes.pinhint.v1` | whether you chose **Got it** on the line under Pinned that explains where pins are kept | you sign out |
| `notes.draft.v1:` followed by the repository, branch and file | the words you have typed but not yet saved in that file, which version they were based on, and when; while a save is on its way, or if its answer was lost, also the text that was sent; under `.today`, what you typed before Today had opened | the change is saved, you press Discard, or you sign out |
| `notes.theme` | Light or Dark, if you chose one in Settings (nothing for *Same as this device*) | you choose *Same as this device* again; signing out keeps it, as it says nothing about you |
| `notes.navigation` | a random history identifier and the number of forward steps, in this tab's session storage; no paths or note text | you sign out or the tab closes |
| `notes.textSize` | Smaller, Normal or Larger note text, stored in this browser like the theme | browser data is cleared; signing out keeps it |
| `padgit-notes` | the copy of your notes: the text of the Markdown notes in the repository you last used, and of its other text files once you have opened one, searched (a search reads them all) or seen its first words on Home or in Recent, each by its GitHub version id, and the list of that repository's files (their names, sizes and version ids) | you sign out, GitHub stops accepting the sign-in, you choose another repository or branch, the repository can no longer be reached with your sign-in, or you turn the copy off in Settings; a text that is no longer in the repository goes when Padgit next reads the list of its files |
| `padgit-app` followed by the address of this copy of Padgit | Padgit itself, so that it opens without a signal: its page and the libraries it uses. Nothing about you or your notes | a newer version takes its place; signing out keeps it. It is there only once a copy of your notes has been, and clearing the browser's data for this site removes it |
| `notes.nocopy` | that you turned the copy off in Settings | you turn it on again; signing out keeps it, so no copy is made on this device by surprise |
| `notes.signin` | for a sign-in in progress: a random value that ties GitHub's answer to this sign-in, the proof value sent to the broker, and whether to remember you | you come back from GitHub; if you never do, when the tab closes |

### The copy of your notes

With the copy, notes open at once and can be read and searched without a
signal. Padgit fills it by reading each note once, and again when it has
changed; the texts come from GitHub with your own sign-in, and nobody else is
sent anything. The copy is in the browser's cache storage for this site. It
is not encrypted by Padgit: like your sign-in, it can be read by anyone who
can use this browser under your account on this device, so lock the device,
and on one you share, tick **Forget me when I close the browser** or turn the
copy off (**Settings → Keep a copy of my notes on this device**). Pictures and
other attachments are not in it. Your browser may delete it, when space is
short or a site has not been used for a while; the notes themselves are on
GitHub.

### Forget me

Normally these are in local storage, so you stay signed in on this browser.
If you tick **Forget me when I close the browser**, they are kept in session
storage instead, which the browser throws away when the tab is closed, and no
copy of your notes is made. Two things to know on a shared computer:

- A browser set to reopen your tabs when it starts ("Continue where you
  left off" and similar) brings session storage back with them, so you would
  still be signed in. Press **Sign out** before you leave.
- Each tab has its own copy. A duplicated tab carries one too, and signing
  out in one tab does not clear the other. Sign out in each, or close them
  all.

The one-off `notes.signin` value is always in session storage.

**Sign out** (in settings) removes all that is about you or your notes from this
browser, the copy of your notes and unsaved changes included; the app warns you
first. (What it keeps is named in the table: the theme, the text size, that the
copy is off, and Padgit's own page.) If instead
GitHub stops accepting your sign-in (it expired, or you revoked it), the app
removes the copy and signs you out but keeps your unsaved changes, so nothing
you typed is lost; they are there if you sign in again, and **Sign out**
removes them.

Signing out does not cancel the sign-in on GitHub. A token copied off this
device would keep working until it expires, at most eight hours later, and
a copied refresh token could keep getting new ones for up to six months. If
you think either was copied, revoke the app on GitHub.

## How to take the access back

On GitHub, click your profile picture, then **Settings**, then
**Applications**:

- **Authorized GitHub Apps**
  (<https://github.com/settings/apps/authorizations>): press **Revoke** next
  to the app. Every token and refresh token it holds for you stops working,
  everywhere; open Padgit tabs sign out the next time they talk to GitHub.
- **Installed GitHub Apps** (<https://github.com/settings/installations>):
  press **Configure** next to the app to change which repositories it can
  use, or **Uninstall** to remove it from your account. Uninstalling is
  what takes the app's own access away, including its owner's. For an
  organisation, an owner does the same under the organisation's
  **Settings → GitHub Apps**.

To take everything back, do both. Nothing needs deleting on the broker,
because it keeps nothing. Signed in with a personal access token, delete
the token instead (**Settings → Developer settings → Personal access
tokens**); there is no app to revoke or uninstall.

## Self-hosting instead

You can run your own copy, with your own GitHub App, your own page and your
own broker, so the only people you trust are GitHub and the companies that
host the page and the broker (GitHub Pages and Cloudflare, unless you
choose others). [Running your own copy](docs/self-hosting.md) walks through it: about twenty
minutes, with a GitHub account and a free Cloudflare account.
