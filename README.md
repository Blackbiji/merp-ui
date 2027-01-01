# MERP-ui 2.3.2

**MERP-UI** is a free, unofficial, non-commercial English/French module for **Foundry Virtual Tabletop**, designed to bring Middle-earth-oriented content to the **Rolemaster Unified (RMU)** system. RMU remains the rules engine: MERP-UI provides supplemental content, presentation and localization rather than replacing RMU.

> **Rights and naming.** **Rolemaster Unified (RMU)** is a copyrighted and trademarked property of **Iron Crown Enterprises Ltd (ICE)**. **MERP-RMU** is used purely as a **descriptive title**, without any intention of challenging ICE's rights. This is an **unofficial** fan add-on: it is not authorised, licensed, affiliated with or endorsed by ICE or by Tolkien/Middle-earth rights holders. ICE's rights in RMU do not constitute permission to use Middle-earth material. See [NOTICE.md](NOTICE.md).

### MERP-ui 2.3.2 · Connaissance des créatures / Creature Lore

**FR** — Cliquez sur **Identifier · Connaissance** depuis l’un des 298 acteurs du Bestiaire ou l’une des 283 notices de l’Encyclopédie. Le Meneur reçoit une carte privée pour chaque réponse. Il peut l’adapter à la scène, l’envoyer au joueur ou la garder pour lui. Le [guide](docs/USER-GUIDE.md) explique quand autoriser la révélation d’un nom et comment gérer l’obscurité ou une meute.

**EN** — Choose **Identify · Lore** on any of the 298 bestiary Actor sheets or 283 encyclopaedia entries. The GM receives a private draft for each response and can edit it, send it to the player or withhold it. The [guide](docs/USER-GUIDE.md) covers individual names, darkness and encounters with a pack.

### Creatures of Middle-earth · Les Créatures des Terres du Milieu

**EN** — The interactive contents link 283 bilingual entries to 298 RMU Actors. Open the world as the active GM, enable Creature Law for the new Actors and Spell Law for their magic, then wait for **298/298 creatures ready** before importing. See *Rules & References → Foundry Modules* for optional FA Nexus tokens.

**FR** — Le sommaire donne accès à 283 notices bilingues reliées à 298 acteurs RMU. Ouvrez le monde comme Meneur actif, activez Creature Law pour les nouveaux acteurs et Spell Law pour leur magie, puis attendez **298/298 créatures prêtes** avant de les importer. Pour les pions facultatifs de FA Nexus, consultez *Règles & Références → Les modules Foundry*.

[2.3.1 · Release notes / Notes de version](https://github.com/Blackbiji/merp-ui/releases/tag/v2.3.1)

**Documentation:** [User guide (FR/EN)](docs/USER-GUIDE.md) · [Developer guide](docs/DEVELOPER-GUIDE.md)

## 2.0.22 — Middle-earth skill specialisations, Lore selectors and sheet header (29 November 2026)

- Localise and curate the skill specialisation menus for MERP-ui using the RMU 1.4.103 Core Law reference. Remove unsuitable modern or setting-inappropriate suggestions; retain manual specialisation entry and existing Actor skills.
- Pilotage, Survival, Administration, Trade and other affected skills have consistent French/English suggestions, including the 13 Survival environments plus Own Region.
- Show the Actor's actual culture in place of Own Culture when available, without changing its technical value.
- Replace duplicate native Lore selectors with the MERP hierarchy; separate Beast and Creature Lore, remove chapter numbering, and organise Regional and Racial Lore by region/subregion and people/culture.
- Increase character sheet header height for Initiative and improve the contrast of Level and XP labels.
- These three focused patches were validated by the author in Foundry. Existing RMU rules, ranks, Lore RollTables and eleven Compendiums are preserved.

## 2.0.21 — Lightweight Actor identities (24 November 2026)

- Fix the Race, Culture and Profession compaction during RMU character creation and replacement, including the automatically inserted Humans (Hildor) Race.
- Remove redundant literary descriptions and both historical/bilingual metadata formats (\`ageVariants\`, \`localizations\`, \`compendiumAgeVariants\`, \`compendiumLocalizations\`) from embedded MERP-ui identity Items after the selected Age and RMU mechanics have been resolved.
- Retain all character statistics, skills, talents, equipment, Item IDs and Compendium references; the existing reference buttons continue to read full French/English descriptions from the Compendiums on demand.
- Existing World Actors are not automatically migrated. The eleven permanent native Foundry Compendiums and all prior content remain unchanged.

## 2.0.20 — Race, Culture and Profession descriptions during creation (23 November 2026)

- Show the Race, Culture and Profession Compendium description buttons as their Items are added in the RMU character creation workflow, without waiting for FINISH or reopening the sheet.
- Update an existing toolbar as the character's identity changes; preserve button order, language, existing read-only descriptions and RMU mechanics.
- This patch release retains all content and fixes from 2.0.19, including the eleven native Foundry Compendiums.

## 2.0.19 — Wolf/Warg names, multilingual descriptions and Culture synchronisation (22 November 2026)

- **Loup / Wolf** and **Ouargue / Warg** display single-language names in Creature sheets, Compendium lists and standard World imports. Custom names remain unchanged.
- Complete British-English and French Creature **Descriptions and Gamesmaster Notes** now follow the MERP-ui language selector, without altering the stored French source, embedded RMU links or Lore controls.
- **Creature Lore:** restore Historic Lore skill selection for the Wolf, handle missing skill selections with a Foundry V14-supported dialog, and use the Warg's validated French Racial Lore text if its English equivalent remains unavailable.
- **Culture Compendium:** repair the recurring 60 post-write audit discrepancies caused by RMU's omission of the non-persisted `system.culture` editorial field during FR/EN switches.
- **Warg Image/Token:** use the Wolf's artwork as the portrait and token graphic, retaining the Warg's hostile disposition, native dimensions and name.
- Consolidate only the approved files into one release (no separate installers or obsolete scripts). The eleven Foundry Compendiums, two Creature Lore RollTables (**535 Wolf + 520 Warg = 1,055 results**) and **55** embedded Creature Items are rebuilt and verified in CI.
- The 60 major-race Warg Racial Lore results remain French-only until their English translation is reviewed. All third-party rights notices and dependencies remain in force.

## 2.0.18 — Wolf Lore VF / VO and missing Compendium banners

- **Wolf / Loup:** one existing RollTable, now holding **535 bilingual results**: 12 major races (60), 62 general/cultural specialisations (310), 32 regions (160) and Historic Lore (5).
- Preserve the prior 235 Wolf result IDs and add 300 deterministic results; keep separate player-visible narratives and Gamesmaster-only verification notes in both languages. False information remains confined to the two RMU failure outcomes, without warning the player.
- **Warg / Ouargue:** preserve the existing 520 results, RollTable ID and mechanics. Its 60 major-race results are still awaiting English translations; Arthedain's English text remains marked for editorial review.
- Offer the appropriate regional specialisation for both wolves and Wargs, rather than selecting a random region. Native RMU skill tests and secrecy remain unchanged.
- Correct missing illustrated Compendium headers: use the existing banner design directly on `.compendium-name` when Foundry does not supply a native `.header-banner`, without duplicating Journal compendium banners.
- Automatic Foundry extract/reconstruct, LevelDB integrity, JavaScript regression tests and the full installable ZIP have been validated. The author has confirmed that the new header patch works in Foundry.

**Compatibility:** Foundry V13–V14, using the official Rolemaster Unified system (RMU 1.5.15 minimum; author-tested in Foundry V14). MERP-ui remains an unofficial, free fan add-on and does not include an RMU licence or any permission from Middle-earth rights holders; see [NOTICE.md](NOTICE.md).


## 2.0.17 — Compendium and Creature Lore UI

- All eleven Compendium titles display **MERP-ui** in French and English.
- Native Creature Lore RollTables have readable parchment styling and restored window-header icons.
- The 26 Bestiary folders use the chosen content language, without chapter prefixes or bilingual duplicate captions.
- The historic Rules presentation and parent Compendium folder display the MERP-ui name.
- The 235 Wolf and 520 Warg results, their IDs, and the two Creature Actors are unchanged. Wolf Lore remains in French until English translations are approved.

## Test preview 2.0.16 — essential Foundry document fix

The 2.0.15 tests verified the number of logical LevelDB entries, but **did not verify that Foundry could hydrate the embedded documents**. The user observed empty RollTables and missing Actor items. The Foundry 11+ LevelDB format requires BOTH parent references and separately stored embedded documents:

- RollTable parent `!tables!ID`: `results: [resultId, ...]`; `!tables.results!ID.resultId`: result data.
- Actor parent `!actors!ID`: `items: [itemId, ...]`; `!actors.items!ID.itemId`: item data.

**2.0.16 uses both** and verifies that the official `@foundryvtt/foundryvtt-cli` extractor reconstructs the two complete tables (235 Wolf and 520 Warg results) and two complete Actors (27 + 28 Items). The Warg's 32 regional variants are checked on the reconstructed document.

The Wolf's approved GM biography has been **moved without rewriting** from the public Description into the native **Notes** field, alongside a CSS correction for overlapping UUID link decorations. Its Description keeps the player-readable introduction and Racial/Cultural/Region/Historic Lore controls. The Warg retains his Bio-style Notes and three Lore controls.

**Prerelease only:** official Foundry extraction and CI validation reduce packaging errors, but a live Foundry V14 GM/player test remains necessary. Third-party rights notices remain applicable; British-English Warg Racial Lore remains pending.

## Test preview 2.0.15 — corrections to the clean-World bestiary

- **Actors:** the new **Bestiaire des Terres du Milieu / Creatures of Middle-earth** compendium now includes the **Loup / Wolf** and **Warg / Ouargue** Creature Actors, in their proper native folders (5.7 carnivores and 6.9 undead). Their user-provided descriptions are retained and their Lore controls are directly available in the Bio section. The Warg's Notes are rendered with six literary sections using the same parchment-and-charcoal aesthetic.
- **Lore:** the private **Connaissance des Créatures / Creature Lore** RollTables now embed their **235 Wolf and 520 Warg results inside each parent Foundry table**; previously, the 2.0.14 LevelDB had detached result records and blank RollTable windows. Region Lore has 32 Warg variants.
- **Controls:** the Actor Description presents separate Racial and Cultural Lore actions (both use the native RMU Racial Lore skill), alongside Region Lore and, for the Wolf only, Historic Lore. The confidential RMU roll-and-GM-review workflow remains unchanged.
- **Visuals:** the compendium browser and two Lore RollTable windows now follow the existing MERP-UI font, parchment, ink and banner treatment.
- **World Journals:** a new World does **not** receive Journal entries from module installation by default; a Compendium must be opened or explicitly imported. Creature texts are in the Actor Bio/Notes, not automatically duplicated as World Journals.
- **Language status:** 12 Warg race texts remain French-only until their British-English translation and author review are finished; Arthedain's English text remains provisional.
- **Testing:** offline CI checks are required before publication. Foundry V14 GM/player runtime and third-party rights review remain open; this is a new-World testing prerelease.

## Test preview 2.0.14 — new World only

- **Creature Compendium:** new GM-only Actor Compendium containing the 26 native Foundry folders from *Creatures of Middle-earth*, chapters 5 and 6. **It contains NO bundled Wolf or Warg Actors.** Import your own licensed official RMU Actor Creature documents into your test World.
- **Creature Lore:** a single private RollTable for Wolf (235 outcomes) and a single private RollTable for Warg (520 outcomes). Entries are distinguished by true **Racial**, **Cultural**, **Region** and (where supported) **Historic Lore** metadata.
- **Warg language coverage:** 60 cultures have FR/EN texts; all 32 regions have French, and the Arthedain English text is a review-pending draft. The new 12 Racial Lore variants are **French only**, pending English translation and further editorial review.
- **World Actor binding:** a Creature Actor named `Wolf`, `Wolves`, `Loup`, `Loups`, `Warg`, `Wargs`, `Ouargue` or `Ouargues` imported into the test World is linked to its Lore flags by the GM. For renamed Actors, use `game.merpUiLore.activateWolf(actor)` or `game.merpUiLore.activateWarg(actor)`. The UI provides a temporary Lore offer panel if the native sheet has no specific Lore rows.
- **Test status:** Foundry V14 + RMU 1.4.99 gameplay and permissions require live checks with a GM and player. Automated offline checks are not a substitute for Foundry runtime tests. Do not use this candidate to migrate a production World.
- **Rights:** copyright notices are included; preview publication does **not** mean all third-party content has received redistribution permission.

## What's new in 2.0.13

- All ten LevelDB Compendiums are rebuilt *offline* from their active logical records. Every raw key and value is compared byte-for-byte via SHA-256 before the rebuilt pack replaces the old one.
- Superseded LevelDB file generations are no longer distributed. Race, Culture and Profession content remains in the Compendiums and is still loaded into character references only on demand.
- All 235 Wolf and 455 Warg Lore results are retained, along with the native RMU blind-roll and GM-privacy protections.
- A machine-readable LevelDB size and integrity audit is published as a CI artifact. No changes to RMU rules or existing actor records.

## What's new in 2.0.12

- **Warg Racial Lore:** 60 cultural variants, each with five narrative results (300 total).
- **Warg Region Lore:** 31 regional variants, each with five narrative results (155 total).
- **Confidential GM metadata:** deliberate false traditions for failures; verification notes never sent to players.
- **Region selection:** match native RMU Region Lore specialization when unambiguous, otherwise ask the GM to choose the territory.
- **First-test Warg Actors:** exact-name Warg/Ouargue World Creatures are bound to both Lore skills; renamed actors can be activated from the GM API.
- **Existing Wolf lore:** all 235 outcomes remain unchanged, as do native RMU skill rolls and character mechanics.

## What's new in 2.0.11

- Five **Historic Lore** results rewritten with longer historical material.
- Five **Region Lore** results rewritten with richer geographical knowledge.
- Five new **Half-Elven Racial Lore** outcomes, with Race-based matching even when no dedicated RMU Culture Item exists.
- The original three Wolf RollTables remain in place: **235 total lore results**, including 225 Racial, five Historic and five Region.
- Native RMU skill checks, secrecy, characters, and other cultures are unchanged.

## Compatibility

- **Foundry VTT:** minimum generation 13; declared verified through generation 14.
- **RMU system:** minimum 1.5.15. The reference version for RMU, Creature Law and Spell Law is 1.5.25.
- The module only activates in RMU Worlds. Versions at the minimum compatibility boundaries have not all been retested; a new blank World is also recommended for independent validation.

**Required official products:** MERP-UI depends on the official RMU Foundry implementation. Users need to obtain the official RMU system and separately purchase and install whichever official RMU modules their game requires. This free add-on is not intended to supply or replace ICE's commercial RMU publications, attack tables, critical charts or Bob's paid Foundry modules.

## MERP coinage (RMU 1.5.16+)

Thanks to Bob's native currency registry contribution, the GM can select **MERP** in RMU's Campaign Coins & Currency settings and save the six MERP denominations. Existing settings are not automatically replaced. Core Law remains selectable. The Coins compendium is generated from six JSON sources during CI; the native registry is available from RMU 1.5.16.

## What's included

MERP-ui provides 14 compendiums in the **MERP-ui** folder. You can browse them and import individual entries into your world as needed.

1. Races
2. Cultures
3. Professions
4. Skills
5. Spell Lists
6. Talents & Flaws
7. Herbs & Substances
8. Coins
9. Languages
10. Rules & References
11. Creature Lore (private GM RollTables)
12. Creatures of Middle-earth (298 Actors)
13. Encyclopaedia of Middle-earth Creatures (283 entries and an interactive contents page)
14. Useful Links

The content includes **12 Races**, **21 Professions**, **85 Talents & Flaws**, and a **334-entry Herbs & Substances catalogue**. Race and Profession entries have substantial English/French descriptions; Race and Culture content includes historical variants for the First through Fourth Ages. The module retains spell-list support and the established Middle-earth settings, including optional Shadow attraction and Corruption features.

The **MERP-RMU Content Language** setting chooses English or French editorial content independently of Foundry's own interface language. English is the default for new Worlds; localized text and display names are available where supplied. Existing Compendium documents are synchronized from their canonical sources when the GM starts the World, while character-owned and independently edited World Items are preserved.

## What's new in 2.0.9

- **Native RMU racial sizes:** Hobbit Small and Troll/Half-Troll Large use their native Decreased Size I / Increased Size II racial Talents, for all appropriate Age variants.
- **Existing characters:** automatically repair a stale Medium Actor frame for eligible MERP-RMU Trolls when the GM opens the World; keep Talent IDs and equipment as-is.
- **Newly dropped equipment:** native RMU applies the appropriate item-size handling. There is no bulk rewriting of previously customized items.
- **Validated in Foundry:** the author confirmed the resulting racial sizes and automatic size correction on item drop.
- **Continuity:** the 2.0.6 Culture Skills contrast/scroll corrections and later interface enhancements remain included.

## What's new in 2.0.8

- **More readable Talents & Flaws tab:** compact 13 px PragRoman descriptions on RMU Actor character sheets, even when the tab loads asynchronously.
- **Concise previews:** descriptions start with an excerpt of up to approximately 150 characters; a bilingual "Read description" / "Lire la description" toggle reveals the complete original rich text without changing its content.
- **No mechanical changes:** costs, tiers, Talent data, native RMU editing controls and the existing creation workflow remain untouched.
- **Safe update from 2.0.7:** the previous character-creation and Compendium typography improvements remain included. No migration is required.

## What's new in 2.0.7

- **Talents & Flaws for every character:** the creation step is always navigable, even when the Race supplies no racial Talent. An explanatory card offers a button to browse the existing MERP-RMU Talents & Flaws Compendium; no free Talents or Development Points are granted.
- **Bilingual editorial presentation:** step guidance follows the MERP-UI Content Language setting, with PragRoman font sizes matching surrounding RMU content.
- **Compendium typography:** the nine MERP-RMU Compendiums use a common PragRoman scale for Item and folder titles, proportional vertical padding, and appropriately sized thumbnails, without fixed row heights.
- **Scope:** no changes to Journals, Actors' existing mechanical data, Compendium entries, or the RMU rules engine.

## What's new in 2.0.6

- **Character sheet reference reading:** Race, Culture and Profession buttons provide on-demand bilingual descriptions from the Compendiums without copying those long texts into the Actor. The compact parchment reader uses PragRoman and matches the character-sheet type scale.
- **Culture Skills:** preserves the list scroll position during rank assignment and restores contrast in RMU's existing All / Choices / Assigned selector.
- **New character compaction:** stops copying all historical Age variants and localization descriptions into newly embedded Race, Culture and Profession Items. Hildor's automatic initial race is covered.
- **Validation:** author-tested with Foundry V14.370 and RMU 1.4.99 on a LIGHT test World. No automatic migration of existing Worlds, no Journal or Scene mutation, and no changes to RMU mechanics.
- **Existing inflated Actors:** not automatically rewritten; keep a backup and use the separately validated LIGHT World migration if necessary.

## What's new in 2.0.5

- **Hobbits:** reliably displays four racial talents (Small, Resistant, Stealthy and Sure-footed), without automatic duplicate grants; compact descriptions on character sheets.
- **Culture Skills / Hobby Skills:** preserves the author-validated independent scrolling areas so the 12 Hobby ranks no longer compress or hide the cultural skill table.
- **Racial identities:** aligns technical race-match metadata while preserving native RMU mechanics; mixed ancestry tags are MERP-UI metadata, not claims of native Slaying support.
- **Preservation:** no changes to RMU character statistics, skills, development points, the nine LevelDB packs, or intentionally removed assets.

## What's new in 2.0.4

- Rebalanced and slightly reduced Journal headings H1–H6, including Journals supplied by adventure modules.
- Removed superseded RC1 heading-size overrides, rather than accumulating competing CSS rules.
- Allowed long Journal page headings to wrap without clipping.
- Avoided applying decorative dropcaps to short heading-like paragraphs; preserved the original Journal HTML.
- Continued using Foundry native icons; no custom icon catalogue was restored.
- No modifications to RMU mechanics, character creation, spell handling, bilingual editorial content or the nine LevelDB Compendiums.

## What's new in 2.0.3

- Middle-earth specialization choices for Historic, Creature, Racial, Region, Materials, and Religion/Philosophy Lore; bilingual FR/EN selector labels.
- Prevent Religion/Philosophy from being offered a second time through the Other Lores cultural allocation when a dedicated cultural allocation exists.
- Prevent duplicate Race Items during initial creation and after a confirmed race change, preserving race-to-culture filtering.
- Skip the obsolete PNG-to-WebP icon migration when no WebP icon is catalogued.
- No changes to RMU development costs, cultural ranks, professional skills, nine LevelDB Compendiums, or intentionally removed assets.

## What's new in 2.0.2

- Restored Base Spell List availability for Sorcier and Vracara, and extended the compendium-based hybrid list integration to Kekhavra and Wegech.
- Continued relying on installed RMU Spell Law; no forced World Item imports.

## What's new in 2.0.1

- Journal chapter initials use the **Initials TFB** typeface, preserving the text and remaining accessible to screen readers.
- Read-aloud passages formatted as **Blockquotes** in MERP-UI Journals receive restrained automatic framing: the original ornament no. 34 above and below the text, with thin black side rules.
- The framing adapts to the length of the passage and avoids overlapping surrounding material or GM secrets.
- Gameplay, skill mechanics, existing Compendiums and their source IDs are unchanged.

## What's new in 2.0.0

- Consolidated the complete English/French narrative texts for the 12 Races and 21 Professions.
- Corrected Dúnedain racial Talent assignment, display and localized descriptions, including switching directly from a different Race.
- Refined character-creation presentation and the display of Talents, Race/Culture languages and lore guidance; the underlying RMU mechanics and validations remain intact.
- Consolidated localization, herb metadata, Compendium styling and nine persistent LevelDB packs.
- Standardized the Compendium-first delivery model and cleaned up the project's release baseline.

See [CHANGELOG.md](CHANGELOG.md) for the release history.

## Installation and updates

Use this module manifest in Foundry's **Install Module** dialog:

`https://raw.githubusercontent.com/Blackbiji/merp-ui/main/module.json`

For manual installation, download the official release archive `merp-ui-2.3.1.zip` from the [v2.3.1 release page](https://github.com/Blackbiji/merp-ui/releases/tag/v2.3.1), extract the archive contents into Foundry's `Data/modules/merp-ui/` folder, then enable the module in an RMU World. The 14 LevelDB Compendium folders are included in the release ZIP.

**Back up your Worlds and module files before upgrading.** The 2.0.6 reader and Culture Skills fixes, plus the 2.0.5 Hobbit talents and Culture/Hobby layout fixes, have been validated in Foundry by the author. Automated Foundry runtime tests, clean installs and every upgrade path have not been independently verified.

## Developer notes

The installed ZIP contains runtime JavaScript, styles, consolidated source catalogues and 14 prebuilt LevelDB Compendiums. Development-only build scripts, old NeDB seed files and `package.json` are deliberately excluded. In the development repository, `npm run validate:release` checks the distribution metadata, packaged Compendiums, source references, and bilingual Race descriptions.

The canonical editorial sources remain under `source/compendiums/` in the development repository. The reduced distribution keeps the source manifests and reconstructs individual source documents from consolidated datasets and generated lossless recipes. For deeper information about source synchronization, see [source/README.md](source/README.md). MERP-UI does not replace the RMU system's own rules, professions or magical effects.

## Licences, credits and non-commercial use

MERP-UI is an **unofficial, free, non-commercial fan project** by **Jean-Brice Gayet**. The accompanying MIT `LICENSE` applies to the original software code and framework only. **Middle-earth, MERP, Rolemaster and RMU** materials, names and intellectual property remain subject to their respective rights holders' terms.

The bundled **PragRoman**, **Initials TFB**, and **Ornaments Labels and Frames** fonts are used for this non-commercial project and are **not covered by the project's MIT licence**. Other artwork, interface assets and fonts likewise retain any applicable separate rights. See [NOTICE.md](NOTICE.md) for attribution and limitations. Original module code and third-party materials must not be treated as a single MIT-licensed work.


The fan project's free status is **not** a blanket licence to reuse earlier ICE MERP publications or Tolkien-related materials. Any adaptations, translations, maps, illustrations or other third-party content require individual review before publication. Permission from an individual adventure author does not cover the wider setting or other parties' rights. Review the applicable rights before packaging or publishing another version.

Issue tracker: https://github.com/Blackbiji/merp-ui/issues
