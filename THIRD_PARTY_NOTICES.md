# Third-party notices and attribution

M Track's own code is MIT (`LICENSE`, Copyright (c) 2026 markwwd). These third-party parts are included, each
under its own licence; the full texts are in `LICENSES/`.

| Part | Where | Licence | Source |
|---|---|---|---|
| MGU App Kit (runtime, build tools, stub head unit, centre-screen emulator) | `kit/` (unmodified; ships `kit/runtime` in the app) | MIT, `LICENSES/MIT-MGU-App-Kit.txt` | [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps), via [bimmer-lab/apps](https://github.com/bimmer-lab/apps) `bfecc14` (`kit/NOTICE.md`) |
| cluster-render Node client | `apps/elton_id8sport/cluster_render_client.js` (one change: `host()` also passes `card_x`, `card_top` and `card_w` on, two lines marked in the file) | MPL-2.0, `LICENSES/MPL-2.0.txt` | [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps) `native/cluster-render/js/`, cluster-render 0.9.14 |
| Saira typeface (variable, used at weight 700 / width 125 for the figures) | `tools/fonts-src/Saira-Variable.ttf` (unmodified); distance-field rendering in `apps/elton_id8sport/mt_font_num.js` | SIL OFL 1.1, `LICENSES/OFL-1.1-Saira.txt` | [google/fonts](https://github.com/google/fonts) `ofl/saira`, The Saira Project Authors. The font file is not modified |
| Saira Semi Condensed typeface (labels) | `tools/fonts-src/SairaSemiCondensed-*.ttf` (unmodified); distance-field rendering in `apps/elton_id8sport/mt_font_lbl.js` and `mt_font_song.js` | SIL OFL 1.1, `LICENSES/OFL-1.1-SairaSemiCondensed.txt` | [google/fonts](https://github.com/google/fonts) `ofl/sairasemicondensed`, The Saira Project Authors. Reserved Font Name "Saira": the font files are not modified |
| Playwright (development only, not shipped) | `package.json` devDependency | Apache-2.0 | npm |

The app package the head unit builds contains a `NOTICE` file with the MIT, MPL-2.0 and OFL notices
(`apps/elton_id8sport/NOTICE`).

## Research credits (facts used, no code copied)

M Track is an independent implementation. These projects' documentation and code were studied, and the facts
below came from them (details and commits in [docs/RESEARCH.md](docs/RESEARCH.md)):

- **robertnisipeanu/idrive-apps** (GPL-3.0 service, MPL-2.0 client and protocol): cluster-render's protocol,
  targets, limits, arbitration, the panel slot and the slot 0x200 behaviour.
- **robertnisipeanu/mgu-store**: the Store's source layouts and publishing rules.
- **bimmer-lab/apps** (MIT): the cluster's visible area (hood line, BMW gear box, seat-belt light, X3 G01
  photos, Nov 2026), BMW's bottom-strip gear window, the FES drive-mode enum, the shader budget marks, the bench
  idea for the emulator.
- **pinguinooo/idrive7-apps** (MIT): adam_mtrack's and adam_shiftlights' car findings: renderer animations not
  played on a G01, the dead-man recipe with an own value of 1, Check Control signals, guards, shift-flash behaviour.
- **Hyperionism/idrive7-cockpit-plus** (GPL-3.0): the BC stalk bit 0x40 and the BC-page signal (car-verified),
  KombiIF BC decoding, the panel release that brings back BMW's 0x200 BC card, the TPMS fields (pressure units by
  range, temperature + 40, target pressures), the odometer field, and where BMW draws Auto Hold and the parking
  brake on the panel (`AUTO_HOLD_PARK`).
- **cauliflowermossgrape/idrive7-apps** (MIT): the kit, the vehicle signals reference and scalings.
- **Paget96/Paget96-Garage** (GPL-3.0): BMW's media player interface, its instances and the numbers of its metadata
  fields (MTheme 0.12.0).
- **WoodyCode23/bimmerapps** (GPL-3.0): the form in which the car sends the song's texts (`stringValue`), times and
  player state (MTheme 0.12.1).
- **waliworld/MGU-Styles** (#tunedbywali, mgustyles.com): the arrangement of ID8+ and ID8.5 (0.16.0) was taken from pictures of its themes *M Sport Plus* and *iDrive 8.5*, themselves
  after BMW's displays. Every shape was drawn anew; nothing of its code, pictures or fonts is used.

BMW, iDrive and M are trademarks of BMW AG. M Track is not made, approved or supported by BMW. It uses no BMW
artwork, fonts or logos, and includes no BMW code (the head unit supplies its own SDK at install).

## Trademarks and BMW's design

BMW, M and iDrive are trademarks of BMW AG. M Track is not made, endorsed or supported by BMW. Its layout follows
the arrangement of BMW's own M cluster ("large bracket" view), traced from public product photos
([docs/DESIGN.md](docs/DESIGN.md)); it contains no BMW software, artwork, logos or typefaces (the badge above the gear is the car's own, drawn by the
KOMBI and seen through a window M Track leaves open): every shape is drawn by
M Track's own shaders and the figures use the open Saira typeface.
