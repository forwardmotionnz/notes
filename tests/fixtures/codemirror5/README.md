Test-only copies of CodeMirror 5.65.16, the app's pinned runtime version.
Downloaded unchanged from:

- https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.js
- https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.css
- https://raw.githubusercontent.com/codemirror/codemirror5/5.65.16/LICENSE

The keyboard layout test serves these at the existing CDN URLs. Production
still loads the CDN and has no build step or vendored runtime dependency.

`mode-markdown.js` and `mode-xml.js` are `mode/markdown/markdown.js` and `mode/xml/xml.js` from
the npm package `codemirror` 5.65.16, unchanged. They are the readable originals of the two
modes the app loads from cdnjs, so they cannot be served at the CDN addresses (their hashes are
pinned there); `H.realEditor()` runs them in the page before the editor is made.
