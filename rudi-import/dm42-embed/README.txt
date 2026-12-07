The DM42n embed
===============

This folder is the DM42n calculator as a module for your own web page. It works
from any path (it finds its own files by URL); serve it from your page's own
origin and load it:

  <div id="calc"></div>
  <script type="module">
    import { mountDM42 } from "./embed/dm42-embed.js";
    const calc = await mountDM42(document.getElementById("calc"));
    await calc.ready;
    await calc.run("2\n3\n+");
  </script>

demo.html in this folder does that (serve the folder over http, for example
`python3 -m http.server`; a module does not load from file://). The API is
described in docs/embed.md of the source.

Files: dm42-embed.js (the module), dm42-embed.d.ts (its TypeScript types),
worker.js (the calculator's worker), dm42-embed.js.map and worker.js.map
(their source maps), dm42.mjs and dm42.wasm (the calculator),
assets/dm42n.png (the face) and assets/ATTRIBUTION.md (its attribution),
COPYING.txt and LICENSES/ (the licences), demo.html. Keep them together: the
module finds the others next to itself.

Source code and licence
-----------------------

This folder as a whole is distributed under the GNU General Public License,
version 2 (COPYING.txt), because dm42.wasm contains Free42 (GPL-2.0-only).
SwissMicros' own code in it is GPL-2.0-or-later (the notices of the parts
under other licences are in LICENSES/). The complete source of this build, the
simulator at commit 3102a9f with the DM42PGM and Free42 sources it is built
from, is at https://tech.swissmicros.com/dm42/source/dm42-3102a9f.tar.gz; its README.md says how to build this folder from it.

The face image assets/dm42n.png is not under the GPL: it is © SwissMicros
GmbH, and anyone may use, copy and redistribute it, also on pages SwissMicros
does not host. assets/ATTRIBUTION.md has the details.
