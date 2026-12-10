# MERP-ui — Guide utilisateur / User guide

Référence / Baseline : MERP-ui 2.0.22 (Foundry V13–V14, système RMU / RMU system). Cette documentation décrit le fonctionnement existant, sans nouvelle mécanique. / This guide describes the existing functionality; it does not introduce new mechanics.

## Français

### Installation et mise à jour

Installer le système officiel Rolemaster Unified (RMU) et les produits RMU nécessaires séparément. Installer MERP-ui avec le manifeste officiel :

`https://raw.githubusercontent.com/Blackbiji/merp-ui/main/module.json`

Activer le module dans un monde RMU. Pour une mise à jour, sauvegarder le monde, arrêter la session si nécessaire, puis utiliser le gestionnaire de modules de Foundry. Recharger le client après installation. Les corrections d’interface s’appliquent également aux personnages existants ; elles ne nécessitent pas de recréer les PNJ. Une mise à jour n’est pas une migration générale de leurs données.

### Réglages de campagne

Dans les réglages du monde, ouvrir les paramètres de MERP-ui. Le message ou la fenêtre de bienvenue propose les accès **Afficher le guide de réglages** et **Réglages du Monde**. Le guide est une page du journal de présentation dans le compendium **Règles & Références**, et non un fichier Markdown de ce dossier.

- Choisir la langue éditoriale du contenu MERP-RMU (français ou anglais).
- Définir l’Âge de la campagne avant la création des personnages.
- Régler l’activité de l’Ombre et les conséquences de la magie si ces automatisations sont utilisées.
- Les langues de campagne de la Terre du Milieu sont ajoutées au réglage RMU correspondant.

Le réglage de langue est propre au monde. La synchronisation des compendiums peut prendre un moment ; laisser cette opération se terminer avant d’effectuer de nouvelles modifications. Les paramètres graphiques permettent notamment d’activer le thème MERP-ui et de régler la taille d’icône par défaut. Depuis MERP-ui 2.1.0, RMU 1.5.15 minimum est requis. Dans les paramètres graphiques du système RMU, choisissez MERP-ui Adventure ou MERP-ui Nazgul ; les variantes claires et sombres suivent la préférence individuelle de Foundry.

### Création et compendiums

Utiliser les douze compendiums natifs : Races, Cultures, Professions, Compétences, Listes de sorts, Talents & Défauts, Herbes & Substances, Pièces, Langues, Règles & Références, Connaissances des créatures et Créatures de la Terre du Milieu. Importer les éléments nécessaires depuis les compendiums et utiliser le processus de création RMU. Les boutons Race, Culture et Profession donnent accès aux descriptions complètes, sans les dupliquer dans les fiches.

Les menus de spécialisations sont bilingues et adaptés à la Terre du Milieu. La Survie inclut les milieux du Core Law et la propre région ; la culture d’origine affiche le nom de la culture du personnage lorsqu’il est disponible. Les connaissances utilisent les choix MERP hiérarchisés (famille, région ou peuple, puis spécialisation). Les choix existants, rangs et règles RMU ne sont pas automatiquement réécrits par les menus.

### Maintenance et assistance

En cas de difficulté, vérifier la version installée, recharger Foundry et consulter la console F12. Pour retrouver le guide de campagne, ouvrir le journal de présentation dans Règles & Références. Les opérations avancées de synchronisation et de diagnostic sont documentées dans [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md). Ne pas lancer la synchronisation explicite des journaux importés sans sauvegarde : elle peut remplacer leur texte personnalisé.

## English

### Installation and updates

Install the official Rolemaster Unified (RMU) system and any required RMU products separately. Install MERP-ui using the official manifest URL above and enable it in an RMU world. Back up the world before updating through Foundry's module manager and reload the client afterwards. Existing NPCs and player characters need not be recreated for interface fixes; updates are not a general migration of their data.

### Campaign settings

Open MERP-ui's world settings. The welcome message or dialog provides **Show Settings Guide** and **Game Settings**. The guide is a page in the presentation journal within **Rules & References**, rather than a Markdown file in this directory.

- Choose the MERP-RMU content language (French or English).
- Set the Campaign Age before creating characters.
- Configure Shadow Activity and magic consequences if using those automations.
- Middle-earth Campaign Languages are added to the corresponding RMU setting.

The content language is a world setting. Allow Compendium synchronisation to finish before making further changes. Visual settings include the MERP-ui theme toggle and default icon size. MERP-ui 2.1.0 requires RMU 1.5.15 or later. Select MERP-ui Adventure or MERP-ui Nazgul in RMU's theme settings; light and dark variants follow each user's Foundry preference.

### Character creation and Compendiums

Use the twelve native Compendiums: Races, Cultures, Professions, Skills, Spell Lists, Talents & Flaws, Herbs & Substances, Coins, Languages, Rules & References, Creature Lore, and Creatures of Middle-earth. Import the required content and use RMU's creation process. Race, Culture and Profession reference buttons read full descriptions from the Compendiums instead of duplicating them in Actor sheets.

Bilingual skill specialisation menus are curated for Middle-earth. Survival includes the Core Law environments and Own Region; Own Culture shows the Actor's culture when available. Lore uses hierarchical MERP choices (family, region or people, then specialisation). Existing choices, ranks and RMU rules are not automatically rewritten by these menus.

### Troubleshooting

Check the installed version, reload Foundry and inspect the F12 console if needed. The campaign guide can be reopened from the presentation journal in Rules & References. Advanced diagnostics are described in [DEVELOPER-GUIDE.md](DEVELOPER-GUIDE.md). Back up your world before explicitly synchronising imported journals; custom editorial text may be replaced.

## Droits / Rights

MERP-ui is a free, unofficial fan add-on; it is not authorised or endorsed by ICE or Middle-earth rights holders. See [NOTICE.md](../NOTICE.md) and [LICENSE](../LICENSE). / Voir ces documents pour les droits, crédits et limites de distribution.

## Monnaies / Coinage (RMU 1.5.16+)

Dans les paramètres RMU, ouvrir Campaign Coins & Currency, choisir MERP, puis enregistrer. Aucun changement de monnaie automatique. Les six pièces sont également disponibles dans le compendium Pièces.

In RMU settings, open Campaign Coins & Currency, choose MERP, then Save. Existing campaign coins are not changed automatically. All six coin Items are also available in the Coins compendium.
