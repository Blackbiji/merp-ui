# MERP-ui — Sources des compendiums / Compendium sources

Dans le dépôt de développement, `source/compendiums/` conserve les JSON canoniques (476 documents). Dans la distribution allégée, seuls ses manifestes restent nécessaires. Les chemins individuels du manifeste désignent les sources éditoriales, et non des fichiers à charger directement dans Foundry.

- `packs/` : douze compendiums LevelDB opérationnels dans la distribution.
- `data/merp-rmu/khazad.json` et `herbs-v1.json` : sources consolidées des Langues et Herbes.
- `data/merp-rmu/compendium-sources/` : sept catalogues générés, avec références aux fragments exacts des données consolidées et conservation des données spécifiques (notamment les variantes historiques).
- `source/creatures/` : données encore nécessaires à la localisation du bestiaire.

Le synchroniseur reconstitue les documents canoniques à la demande, conserve les identifiants, métadonnées et variantes par Âge et permet de réparer un compendium périmé sans le prendre comme source de vérité. Les fichiers originaux doivent rester dans GitHub. Toute modification des données référencées exige de régénérer les catalogues et de vérifier l'égalité exacte des sources reconstituées avant de publier.

In the development checkout, retain the canonical individual JSON files. The reduced installable ZIP uses consolidated datasets and generated lossless recipes instead. Keep the two manifests, runtime datasets and the creature-localisation sources. Regenerate and verify the recipes whenever the canonical sources or referenced datasets change. The twelve native LevelDB packs are shipped in the distribution. The Coins pack is generated from `source/coins/` during CI; its binaries are not tracked and its six editorial JSONs are omitted from the distribution.
