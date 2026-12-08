// DM42EncoderDecoder — the SwissMicros header, footer and theme switch, from swissmicros-web-base (base/, MIT).
// build.js bundles this with esbuild into the page, before ui.js, so the About wiring finds #aboutBtn in the bar.
// Copyright (C) 2026 SwissMicros GmbH
// SPDX-License-Identifier: GPL-2.0-only
/* global __VERSION__ */
import { configureI18n, createFooter, createHeader } from '../base/src/index.ts';

const NAME = 'DM42 Encoder/Decoder';
configureI18n({ langs: ['en'], storageKey: 'dm42lang' }); // English only: the language picker does not show

const header = createHeader({ name: NAME, themeKey: 'dm42theme' });
header.nav.remove(); // no links: no empty nav landmark
header.controls.append(document.getElementById('aboutBtn'));
document.body.prepend(header.bar);

document.body.append(createFooter({
  name: NAME,
  version: __VERSION__,
  holder: 'Rudi Bjørn Rasmussen',
  sourceHref: 'https://github.com/swissmicros/dm42decoder',
}));
