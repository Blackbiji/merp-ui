# MERP-ui — Developer guide

Baseline: 2.0.22. This consolidated guide replaces the historical architecture, catalogue, synchronisation, skill-registry and WebP notes. Paths refer to the repository root. Build scripts and tests are repository-only; the installable ZIP is not a development checkout.

## 1. Architecture

`module.json` is the authoritative manifest: entry points, styles, languages, dependencies and twelve native LevelDB Compendiums. RMU remains the rules engine. MERP-ui adds content, localisation, campaign options and presentation. Preserve technical identifiers, source keys, document/page IDs and native RMU semantics when changing presentation.

| Area | Current entry points / files |
| --- | --- |
| Theme, resource catalogue and main UI | `scripts/merp-ui.js`, `scripts/merp-rmu/asset-catalog.js`, `styles/merp-typography.css`, `styles/merp-theme.css`, component and sheet styles |
| Content orchestration | `scripts/merp-rmu-content.js`, `scripts/merp-rmu/compendium-content.js`, `content-sync.js`, `content-localization.js`, `localization.js` (under `scripts/merp-rmu/`) |
| Character creation | `scripts/merp-rmu/creation-rules.js`, `creation-adapter.js`, `embedded-identity-compaction.js`, `actor-identity-descriptions.js`, `default-hildor-race.js` |
| Skill and Lore selectors | `scripts/skill-registry.js`, `scripts/merp-rmu/rmu-picker-overlay.js`, `skill-picker-specializations.js`, `lore-selectors.js` |
| Creature presentation and Lore resolution | `scripts/merp-rmu/creature-localization.js`, `creature-lore.js`, `lore-table-window.js` |
| Magic, Shadow and Corruption | `scripts/merp-rmu-magic.js` |
| Settings and welcome guide | `scripts/merp-rmu/settings-registration.js`, `settings-ui-localization.js`, `welcome-chat.js`, `introduction.js` |

Creation rules contain technical profession identity, prime statistics and spell-list identity and limit rules (including Herutano's six base lists). They also register the prime-stat Handlebars helper when invoked; do not introduce independent Foundry hook registrations into this rules layer. `creation-adapter.js` registers the pre-create and pre-update restrictions with injected predicates. Keep the magic subsystem separate from these refactors. Prefer small behavioural-neutral changes and tests before further extraction.

## 2. Resources, typography and skills

`assets/catalog.json` is the resource catalogue. `asset-catalog.js` provides lookup and caching; do not manufacture file extensions or assume that old icon names still exist. Inspect the actual catalogue before choosing an asset. API examples (F12, after Foundry is ready):

```js
MERPUI.catalog()
MERPUI.search('Bridge', 'icons') // may be empty if no matching asset exists
MERPUI.icon('architecture', 'Bridge') // returns null when absent
MERPUI.assetPath('icons', 'Bridge')
MERPUI.diagnoseTypography()
await MERPUI.skills.resolve('Body Development')
await MERPUI.skills.resolve('rmu.skill.body-development')
```

The French skill and category catalogues loaded by the shared registry are `translations/skills/skills.fr.json` and `translations/skill-categories/categories.fr.json`. Their `source/` subdirectories hold editorial material. `scripts/skill-registry.js` exposes skill/category lookup and caches; `skill-picker-specializations.js` supplies the curated bilingual menu suggestions. Keep the official RMU system read-only. Do not replace technical identifiers with translated labels.

Since 2.1.0, RMU themes are registered by `scripts/merp-rmu/rmu-theme-preset.js` through `rmu.registerThemes`, with the Adventure and Nazgul palettes in `styles/merp-rmu-theme.css`. Use native RMU tokens for RMU components and retain MERP-specific presentation rules for journals, compendiums and custom panels. Do not reintroduce blanket colour neutralisation. The central journal palette currently begins in `styles/merp-theme.css` with `--merp-paper`, `--merp-sidebar`, `--merp-header`, `--merp-header-alt`, `--merp-rule` and `--merp-link`. Other colours are set in component/sheet rules. Changing one variable does not necessarily recolour the entire module. Preserve the fonts, journal drop caps and existing cascade when refactoring styles; compare both languages and narrow/wide sheet sizes.

## 3. Content sources and synchronisation

Fourteen native LevelDB Compendiums are shipped. The six native coin Items are generated from `source/coins/` in CI by `tools/publication/build-coins-pack.mjs` and excluded from the nine-pack content synchronisation manifest. Nine content-source packs are managed by `source/compendiums/content-sync-manifest.json`, which retains the original keys, IDs, logical source paths and SHA-256 hashes. In the reduced distribution, the 476 individual source JSONs are development-only. Language journals and herb items are reconstructed from their consolidated catalogues; the seven remaining packs use the generated lossless recipes in `data/merp-rmu/compendium-sources/`. Recipes reference exact fragments of the existing data catalogues and store unique content not available there, including historical variants. They never use a potentially stale Compendium as the repair authority. Keep the manifest, consolidated data catalogues, generated recipes and `source/creatures/` in the installed module. Keep the canonical individual JSONs in the development repository and regenerate/verify recipes against them whenever sources or referenced data change. The editorial `source/creature-lore/` directory is development-only; runtime Lore rolls read `merp-ui-lore`. The release build regenerates the seven recipe catalogues and verifies all 476 reconstructed sources against the canonical individual files before omitting them from distribution.

At runtime the GM synchronisation records `v7:<fingerprint>:<language>` in a hidden world setting. A changed locale queues a distinct sync; identical revision/locale can take a fast path, with the culture repair guard still applied. Raw module JSON is shared through `scripts/merp-rmu/json-loader.js`. Concurrent callers coalesce into one request per path; the canonical JSON is deeply frozen and callers receive mutable independent copies by default. Only read-only reconstruction and dictionary consumers request the frozen reference. The source manifest is deliberately fetched fresh; a changed fingerprint invalidates the shared raw cache. HTTP/parse failures are evicted for retry. Reload Foundry after replacing files on disk: derived indexes and UI maps have their own lifetimes. The asset catalogue retains its injected-fetch interface and RMU language dictionaries and font binaries remain outside this cache. Documents are matched by `flags.merp-ui.compendiumSourceKey`, not translated title. Differences are applied in place, extra Journal pages are preserved, missing managed records can be created with stable IDs and original compendium locks are restored. The revision is committed only after successful full synchronisation. The normal sync does not rewrite World Items or Actor Items; legacy Introduction handling is separate. Do not assume deleting a source entry deletes the corresponding document automatically.

### Creature Lore 2.3.2

The public index in `scripts/merp-rmu/bestiary-index.js` joins journal IDs and skill names. The build reads bilingual prose from `editorial/lore/`. Run the usual offline rebuild after generating sources, creature packs and coins. The two existing Wolf and Warg tables keep their UUIDs and 1,055 contextual results. Another 281 private RollTables use the corresponding JournalEntry IDs in the Lore pack and provide nine rows each. Their private flags hold the scene and relevant fields. Only the GM loads these records to resolve a response. The public invitation carries the mode and modifier. The player receives only the reviewed text.

When adding an entry, check its canonical journal key, parent, specialist field and related fields in both languages. Keep visual and non-visual clues anonymous. Place individual history exclusively in the gated fact. Run `npm run test:creature-lore` after rebuilding the packs and `npm run verify:foundry-pack` before packaging.

### GM diagnostics (F12)

```js
await MERPUI.checkContent() // dry-run
await MERPUI.syncContent() // force compendium checks
await MERPUI.syncContent({packs: ['merp-rmu-rules']})
// Explicit action: may overwrite editorial text of matching imported World Journals.
await MERPUI.syncImportedJournals()
```

Back up the world before the last command. Do not use this to refresh character Items or personal unlinked journals. Keep source IDs and effect IDs intact; any deletion/migration of existing data needs a dedicated reviewed process.

Shared runtime helpers: `runtime-utils.js` provides the common string, HTML-root and Actor culture readers. The existing `merpActorCultureName` export remains available as an alias. Use `binaryContentLanguage()` in UI paths that explicitly default non-French values to English, `folderParentId()` for the existing folder-parent semantics and `loadMerpRmuData()` for mutable copies of `khazad.json` through the shared loader. Do not replace similar-looking helpers with different fallback or normalization semantics without separate tests.

Compendium appearance is installed once by `installMerpCompendiumAppearanceRecovery()` from either entry point. Keep the synchronous decoration and bounded DOM-replacement retries; the most recent render supersedes older deferred passes for the same application. Item metadata retains its independent fallback and mutation observer. Obsolete deferred Item metadata/typography passes are ignored, but new renders and language changes remain eligible. Do not deduplicate document creation/update hooks or unrelated render handlers merely because their hook names match.

## 4. Historical migrations

The code still contains compatibility/migration paths for existing worlds. The compendium-first approach does not automatically remove old World documents. Before deleting a migration, check supported upgrade paths and regression tests.

The WebP migration is conditional on available catalogue entries and GM privileges. `await MERPUI.previewWebPMigration()` performs a dry-run; `await MERPUI.migrateWebP({force: true})` requests a forced migration. It resolves old PNG references only when a corresponding WebP catalogue asset exists. Test on a backup. Do not remove the migration simply because its historical Markdown report has been deleted.

## 5. Release engineering (GitHub checkout only)

The publication chain uses `package.json`, `.github/workflows/check.yml` and `.github/workflows/release.yml`. The validation workflow builds a candidate on PRs, normal pushes to main, manual runs and calls from the publication workflow. A dedicated release commit runs the publication workflow, which calls the same validation workflow. Publishing requires an explicit stable version on main (manual dispatch, or a dedicated commit whose message starts with `Release MERP-ui `); alpha and RC versions cannot be published by this workflow. It installs the required Node dependencies, runs the existing creature publication scripts, reconstructs all twelve LevelDB packs losslessly, verifies the two creature Actors, 55 embedded Items, two RollTables and 1,055 TableResults, checks JavaScript syntax and runs the regression suites. The validation workflow packages the reduced ZIP and its SHA-256 as an artifact. The explicit publication workflow reuses that exact validated artifact; it verifies its checksum, version, target commit and release notes before publishing the tag and asset. Follow the actual workflow for the exact order and environment; old NeDB bootstrap and npm build commands from alpha/RC notes are not instructions for 2.0.23.

The relevant existing commands include:

```sh
npm run test:creatures
npm run test:creature-lore
npm run verify:foundry-pack
npm run test:identity
npm run test:ui
npm run test:talent-sheet
npm run test:racial-size
npm run generate:sources
npm run verify:sources
npm run validate:release
npm run package:release
```

The compaction and release commands require the preceding build steps, dependencies and generated audit from the workflow. Keep `module.json` and `package.json` version numbers aligned. Confirm manifest/download URLs and the release ZIP checksum. Preserve all source hashes and pack validation; never bypass an assertion merely to publish. Test in Foundry with both languages, existing Actors and new character creation. Keep release-specific notes in GitHub Releases and `CHANGELOG.md` (workflow inputs may live in `.github/release-notes/`, outside the installed module).

## 6. Rights and attribution

Read [NOTICE.md](../NOTICE.md) and [LICENSE](../LICENSE). The original-code licence does not grant rights to third-party content or fonts. Do not treat successful CI or this guide as evidence of legal clearance.

### Reduced distribution / distribution allégée

`npm run build:release` regenerates compact recipes, verifies the 476 source-managed documents' integrity hashes and exact runtime reconstructions, then builds the installable archive from the current packs. It does not replace the full offline LevelDB audit and regression suite run by GitHub Actions. If a canonical description changes, update the corresponding source hash and manifest fingerprint intentionally before generating recipes; do not bypass the verification. Keep the source JSONs in Git, not in the Foundry installation. The 2.0.23-rc.1 candidate has no public release URL yet.

Pour publier une version stable après validation, aligner `module.json` et `package.json`, les URL et les notes `.github/release-notes/v<version>.md`, puis déclencher **Publish MERP-ui release** depuis `main` avec le numéro exact. Les anciens outils manuels ne doivent pas recréer une archive contenant les sources éditoriales.
