// DM42EncoderDecoder — the SwissMicros header, footer and theme switch, from swissmicros-web-base (base/, MIT).
// build.js bundles this with esbuild into the page right after the intro (which holds #aboutBtn): the bar is in place
// before the page below it is painted, so nothing moves down when it appears. The footer waits for the whole page.
// Copyright (C) 2026 SwissMicros GmbH
// SPDX-License-Identifier: GPL-2.0-only
/* global __VERSION__, __THEME_KEY__ */
import { configureI18n, createFooter, createHeader } from '../base/src/index.ts';

const NAME = 'DM42 Encoder/Decoder';
configureI18n({ langs: ['en'], storageKey: 'dm42lang' }); // English only: the language picker does not show

const header = createHeader({ name: NAME, themeKey: __THEME_KEY__ });
header.nav.remove(); // no links: no empty nav landmark
header.controls.append(document.getElementById('aboutBtn'));
document.body.prepend(header.bar);

const footer = () => document.body.append(createFooter({
  name: NAME,
  version: __VERSION__,
  holder: 'Rudi Bjørn Rasmussen',
  sourceHref: 'https://github.com/swissmicros/dm42decoder',
}));
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', footer, { once: true });
else footer();
