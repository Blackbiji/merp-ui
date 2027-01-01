/**
 * MERP-UI / Lore selectors: transient character-creation UI only.
 * Keeps RMU's technical Skill names, actors, ranks and compendiums unchanged.
 * A category/subcategory selector writes the final specialization into RMU's
 * native dialog response; the native dialog still handles Add/Cancel.
 */

import { binaryContentLanguage as language } from "./localization.js";
import { ownCultureLabel } from "./skill-picker-specializations.js";

const MODULE = "merp-ui";
const CUSTOM = "__merp_custom__";
const entry = (value, fr, en = value, children = null) => ({ value, fr, en, children });

// Leaf values are stable technical English strings, irrespective of UI language.
const LORE = Object.freeze({
  "Historic Lore": [
    entry("First Age", "Premier Âge"),
    entry("Second Age", "Deuxième Âge"),
    entry("Third Age", "Troisième Âge"),
    entry("Fourth Age", "Quatrième Âge"),
    entry("Regional History", "Histoire régionale", "Regional History", [
      entry("History of Near Harad", "Histoire du Proche Harad", "History of Near Harad"),
      entry("History of Far Harad", "Histoire du Lointain Harad", "History of Far Harad"),
      entry("History of Sirayn", "Histoire de Sirayn", "History of Sirayn"),
      entry("History of Tûl Harar", "Histoire de Tûl Harar", "History of Tûl Harar"),
      entry("History of Mûmakan", "Histoire du Mûmakan", "History of Mûmakan"),
      entry("History of Koronande", "Histoire de Koronande", "History of Koronande"),
      entry("History of Hathor", "Histoire de Hathor", "History of Hathor"),
      entry("History of Geshaan", "Histoire de Geshaan", "History of Geshaan"),
      entry("History of Tantûrak", "Histoire de Tantûrak", "History of Tantûrak"),
      entry("Court of Ardor", "Cour d’Ardor", "Court of Ardor"),
      entry("Fall of Ardinaak", "Chute d’Ardinaak", "Fall of Ardinaak"),
      entry("tbd", "À définir", "To be determined")
    ])
  ],
  // Organisation after the supplied Creatures of Middle-earth table of contents:
  // chapters 5.0 Animal Glossary and 6.0 Monster Glossary.
  // These are editorial knowledge domains within the native RMU Creature Lore skill.
  // It does NOT create an "Animal Lore" RMU skill or award free ranks.
  // Preserve old technical leaf strings to avoid invalidating saved characters.
  // Extra species/subtypes are MERP-UI specialisations, not book section titles.
  "Creature Lore": [
    entry("Animal Glossary", "Connaissance des Bêtes", "Beast Lore", [
      entry("Bats and Birds", "Chauves-souris et Oiseaux", "Bats and Birds", [
        entry("Bats and Birds", "Chauves-souris et Oiseaux — général", "Bats and Birds — general"),
        entry("Birds of Prey", "Rapaces")
      ]),
      entry("Water Beasts", "Animaux aquatiques", "Water Beasts"),
      entry("Potili (Insects & Spiders)", "Potili (Insectes et Araignées)", "Potili (Insects & Spiders)"),
      entry("Rávatsar (Amphibians & Reptiles)", "Rávatsar (Amphibiens et Reptiles)", "Rávatsar (Amphibians & Reptiles)"),
      entry("Lassanakûni (Leaf-Eaters)", "Lassanakûni (Mangeurs de feuilles)", "Lassanakûni (Leaf-Eaters)", [
        entry("Leaf-Eaters", "Herbivores — général", "Leaf-Eaters — general"),
        entry("Mumakil", "Mûmakil", "Mûmakil")
      ]),
      entry("Riding and Draft Animals", "Animaux de monte et de trait", "Riding and Draft Animals", [
        entry("Draft Animals", "Animaux de trait — général", "Draft Animals — general"),
        entry("Mearas", "Mearas")
      ]),
      entry("Apsanakûni (Meat-Eaters)", "Apsanakûni (Carnivores)", "Apsanakûni (Meat-Eaters)", [
        entry("Meat-Eaters", "Carnivores — général", "Meat-Eaters — general"),
        entry("Wolves", "Loups"),
        entry("Bears", "Ours"),
        entry("Cats", "Félins"),
        entry("Foxes", "Renards"),
        entry("Hounds", "Chiens")
      ]),
      entry("Other Dangerous Animals", "Autres animaux dangereux", "Other Dangerous Animals")
    ]),
    entry("Monster Glossary", "Connaissance des Créatures", "Creature Lore", [
      entry("Demonic Water Monsters", "Monstres aquatiques démoniaques", "Demonic Water Monsters", [
        entry("Demonic Water Monsters", "Monstres aquatiques démoniaques — général", "Demonic Water Monsters — general"),
        entry("Watcher in the Water", "Guetteur de l’Eau", "Watcher in the Water")
      ]),
      entry("Animate Plants", "Plantes animées", "Animate Plants"),
      entry("Demons", "Démons", "Demons", [
        entry("Demons", "Démons — général", "Demons — general"),
        entry("Balrogs", "Balrogs"),
        entry("Shadows of Angband", "Ombres d’Angband (MERP/ICE)", "Shadows of Angband (MERP/ICE)")
      ]),
      entry("Dragons", "Dragons", "Dragons", [
        entry("Dragons", "Dragons — général", "Dragons — general"),
        entry("Cave-drakes", "Dragons des cavernes", "Cave-drakes"),
        entry("Cold-drakes", "Dragons froids", "Cold-drakes"),
        entry("Fire-drakes", "Dragons de feu", "Fire-drakes"),
        entry("Water Drakes", "Dragons des eaux", "Water Drakes"),
        entry("Were-worms", "Vers-garous", "Were-worms"),
        entry("Winged Dragons", "Dragons ailés (spécialisation MERP-UI)", "Winged Dragons (MERP-UI specialization)"),
        entry("Long-worms", "Vers et Dragons rampants (spécialisation MERP-UI)", "Long-worms (MERP-UI specialization)")
      ]),
      entry("Flying Monsters", "Monstres volants", "Flying Monsters", [
        entry("Flying Monsters", "Monstres volants — général", "Flying Monsters — general"),
        entry("Great Eagles", "Grands Aigles", "Great Eagles")
      ]),
      entry("Giant Races", "Races géantes", "Giant Races", [
        entry("Giants", "Géants", "Giants"),
        entry("Trolls", "Trolls", "Trolls", [
          entry("Trolls", "Trolls — général", "Trolls — general"),
          entry("Cave Trolls", "Trolls des Cavernes"),
          entry("Forest Trolls", "Trolls des Forêts"),
          entry("Snow Trolls", "Trolls des Neiges"),
          entry("Hill Trolls", "Trolls des Collines"),
          entry("Mountain Trolls", "Trolls des Montagnes"),
          entry("Stone Trolls", "Trolls de Pierre"),
          entry("Olog-hai", "Olog-hai")
        ])
      ]),
      entry("Pûkel-creatures", "Créatures Pûkel", "Pûkel-creatures"),
      entry("Giant Spiders and Insects", "Araignées et Insectes géants", "Giant Spiders and Insects", [
        entry("Giant Spiders and Insects", "Araignées et Insectes géants — général", "Giant Spiders and Insects — general"),
        entry("Great Spiders", "Araignées géantes", "Great Spiders")
      ]),
      entry("Undead Beings", "Êtres morts-vivants", "Undead Beings", [
        entry("Undead Beings", "Morts-vivants — général", "Undead Beings — general"),
        entry("Nazgul", "Nazgûl", "Nazgûl"),
        entry("Barrow-wights", "Êtres des Galgals"),
        entry("Wraiths and Ghosts", "Spectres et Fantômes"),
        entry("Vampires", "Vampires"),
        entry("Wargs", "Ouargues (classification MERP/ICE)", "Wargs (MERP/ICE classification)"),
        entry("Werewolves", "Loups-garous", "Werewolves")
      ]),
      // Existing non-book topics are kept separate from the book families.
      entry("Other Peoples", "Autres créatures et peuples", "Other Creatures and Peoples", [
        entry("Orcs", "Orques (Yrch)", "Orcs (Yrch)", [
          entry("Orcs", "Orques — général", "Orcs — general"),
          entry("Snaga", "Snaga"),
          entry("Common Orcs", "Orques communs"),
          entry("Uruk-hai", "Uruk-hai")
        ]),
        entry("Half-orcs and Orc-men", "Demi-orques et Hommes-orques")
      ])
    ]),
    entry(CUSTOM, "Autre — À définir", "Other — Specify")
  ],
  "Racial Lore": [
    entry("Own Culture", "Culture d’origine", "Own Culture"),
    entry("Men", "Hommes", "Men", [
      entry("Men", "Hommes — général", "Men — general"),
      entry("Covsheknarod — Êluzan", "Haradrim du désert — Covsheknarod", "Desert Haradrim — Covsheknarod"),
      entry("Dunlendings", "Daen Lintis — Dunlendings", "Daen Lintis — Dunlendings"),
      entry("Druedain", "Drúedain / Woses — Drughu", "Drúedain / Woses — Drughu"),
      entry("Gimútéothraim — Éothraim", "Gimútéothraim — Éothraim", "Gimútéothraim — Éothraim"),
      entry("Hillmen — Men of the Hills", "Hommes des Collines du Rhudaur", "Hill-men of Rhudaur"),
      entry("Honnin — Suzamatu", "Honnin — Suzamatu", "Honnin — Suzamatu"),
      entry("Beffraens", "Beffraens", "Beffraens"),
      entry("Beornings", "Béornides", "Beornings"),
      entry("Corsairs of Umbar", "Corsaires d’Umbar", "Corsairs of Umbar"),
      entry("Dorwinrim", "Dorwinrim", "Dorwinrim"),
      entry("Easterlings", "Orientaux", "Easterlings"),
      entry("Eriadorians — Country Folk", "Eriadoriens — Ruraux", "Eriadorians — Country Folk"),
      entry("Eriadorians — Townsfolk", "Eriadoriens — Urbains", "Eriadorians — Townsfolk"),
      entry("Gondorians", "Gondoriens", "Gondorians"),
      entry("Gramuz", "Gramuz", "Gramuz"),
      entry("Haruze", "Haradrim du Proche Harad — Haruze", "Haradrim of Near Harad — Haruze"),
      entry("Northmen", "Hommes du Nord urbanisés", "Urbanised Northmen"),
      entry("Rohirrim", "Rohirrim", "Rohirrim"),
      entry("Variags", "Variags", "Variags"),
      entry("Woodmen", "Hommes des Bois", "Woodmen"),
      entry("Lossoth", "Lossoth", "Lossoth"),
      entry("Merimetsästäjät", "Merimetsästäjät", "Merimetsästäjät"),
      entry("Narodbrijig — Hill People", "Haradrim des collines — Narodbrijig", "Hill Haradrim — Narodbrijig"),
      entry("Rijeshnarod", "Haradrim des cités — Rijeshnarod", "Urban Haradrim — Rijeshnarod"),
      entry("Eriadorians", "Eriadoriens — général", "Eriadorians — general"),
      entry("Haradrim", "Haradrim", "Haradrim"),
      entry("Urdwan", "Urdwan", "Urdwan"),
      entry("Ayten", "Ayten", "Ayten"),
      entry("Yatali-gan", "Yatali-gan", "Yatali-gan"),
      entry("Danak", "Danak", "Danak"),
      entry("Sirani", "Sirani", "Sirani"),
      entry("Harani", "Harani", "Harani"),
      entry("Mûmakani", "Mûmakani", "Mûmakani"),
      entry("Kirani", "Kirani", "Kirani"),
      entry("Hathorians", "Hathoriens", "Hathorians"),
      entry("Hill-men of Dûshera", "Hommes des Collines de Dûshera", "Hill-men of Dûshera"),
    ]),
    entry("Dunedain", "Dúnedain", "Dúnedain", [
      entry("Black Númenóreans", "Númenóréens Noirs", "Black Númenóreans"),
      entry("Dunedain of Gondor", "Dúnedain du Gondor", "Dúnedain of Gondor"),
      entry("Dunedain of Arnor", "Dúnedain du Royaume Perdu", "Dúnedain of the Lost Kingdom"),
      entry("Dunedain", "Dúnedain — général", "Dúnedain — general"),
      entry("Tantûraki", "Tantûraki"),
    ]),
    entry("Elves", "Elfes", "Elves", [
      entry("Elves", "Elfes — général", "Elves — general"),
      entry("Avari", "Avari", "Avari"),
      entry("Nandor", "Nandor", "Nandor"),
      entry("Noldor", "Noldor", "Noldor"),
      entry("Silvan Elves", "Elfes sylvains", "Silvan Elves"),
      entry("Sindar", "Sindar", "Sindar"),
      entry("Vanyar", "Vanyar", "Vanyar"),
      entry("Fuinar", "Fuinar", "Fuinar"),
      entry("Kuorind — Ûshasai", "Kuorind — Ûshasai", "Kuorind — Ûshasai"),
      entry("Luindrim — Foredhil / Iaurwaith", "Luindrim — Foredhil / Iaurwaith", "Luindrim — Foredhil / Iaurwaith"),
      entry("Pêdi — Jashcâi", "Pêdi — Jashcâi", "Pêdi — Jashcâi"),
      entry("Penni", "Penni", "Penni"),
      entry("Teleri", "Teleri — Falmari", "Teleri — Falmari"),
    ]),
    entry("Dwarves", "Nains", "Dwarves", [
      entry("Dwarves", "Nains — général", "Dwarves — general"),
      entry("House of Barin", "Maison de Barin — Mèches-Noires", "House of Barin — Blacklocks"),
      entry("House of Bavor", "Maison de Bávor — Barbes-Raides", "House of Bávor — Stiffbeards"),
      entry("House of Druin", "Maison de Drúin — Pieds-de-Pierre", "House of Drúin — Stonefoots"),
      entry("Longbeards (Durin)", "Maison de Durin — Longues-Barbes", "House of Durin — Longbeards"),
      entry("House of Thelor", "Maison de Thelór — Poings-de-Fer", "House of Thelór — Ironfists"),
      entry("Houses of Dwálin and Thrár — Firebeards and Broadbeams", "Maisons de Dwálin et de Thrár — Barbes-de-Feu et Torses-Larges", "Houses of Dwálin and Thrár — Firebeards and Broadbeams"),
      entry("Firebeards (Dwalin)", "Barbes-de-Feu (Dwálin)", "Firebeards (Dwálin)"),
      entry("Broadbeams (Thrar)", "Torses-Larges (Thrár)", "Broadbeams (Thrár)"),
    ]),
    entry("Hobbits", "Hobbits", "Hobbits", [
      entry("Hobbits", "Hobbits — général", "Hobbits — general"),
      entry("Fallohides", "Pâles", "Fallohides"),
      entry("Harfoots", "Pieds-velus", "Harfoots"),
      entry("Stoors", "Forts", "Stoors"),
    ]),
    entry("Orcs", "Orcs", "Orcs", [
      entry("Orcs", "Orcs — général", "Orcs — general"),
      entry("Common Orcs", "Orcs communs — Yrch", "Common Orcs — Yrch"),
      entry("Uruk-hai", "Uruk-hai — Grands Orcs", "Uruk-hai — Great Orcs"),
    ]),
    entry("Trolls", "Trolls", "Trolls", [
      entry("Trolls", "Trolls — général", "Trolls — general"),
      entry("Cave Trolls", "Trolls des Cavernes", "Cave Trolls"),
      entry("Forest Trolls", "Trolls des Forêts", "Forest Trolls"),
      entry("Hill Trolls", "Trolls des Collines", "Hill Trolls"),
      entry("Olog-hai — Black Trolls", "Olog-hai — Trolls Noirs", "Olog-hai — Black Trolls"),
      entry("Snow Trolls", "Trolls des Neiges", "Snow Trolls"),
      entry("Stone Trolls", "Trolls de Pierre", "Stone Trolls"),
    ]),
    entry("Other Peoples", "Autres peuples", "Other Peoples", [
      entry("Half-orcs", "Demi-Orcs — Perorch / Piryrch", "Half-Orcs — Perorch / Piryrch"),
      entry("Half-trolls", "Demi-Trolls — Pertorog / Pirtereg", "Half-Trolls — Pertorog / Pirtereg"),
      entry("Petty-dwarves", "Petits-Nains — Noegyth Nibin", "Petty-dwarves — Noegyth Nibin"),
      entry("Umli", "Umli", "Umli"),
      entry("Half-elves", "Demi-Elfes", "Half-elves"),
    ]),
    entry(CUSTOM, "Autre — À définir", "Other — Specify")
  ],
  "Region Lore": [
    entry("Starting Regions", "Régions de départ", "Starting Regions", [
      entry("Own", "Région d’origine", "Own Region"),
      entry("Neighboring", "Région voisine", "Neighboring Region")
    ]),
    entry("Eriador", "Eriador et Nord-Ouest", "Eriador and Northwest", [
      entry("Eriador", "Eriador — général", "Eriador — general"),
      entry("Arthedain", "Arthedain"), entry("Cardolan", "Cardolan"),
      entry("Rhudaur", "Rhudaur"), entry("Angmar", "Angmar"),
      entry("The Shire", "La Comté"), entry("Bree-land", "Pays de Bree"),
      entry("Dunland", "Pays de Dun"), entry("Forodwaith", "Forodwaith / Forochel"),
      entry("Eregion", "Eregion / Hollin")
    ]),
    entry("Gondor and Rohan", "Gondor et Rohan", "Gondor and Rohan", [
      entry("Gondor", "Gondor — général", "Gondor — general"), entry("Rohan / Calenardhon", "Rohan / Calenardhon"),
      entry("Isengard and Northern Gondor", "Isengard et Gondor septentrional"),
      entry("Belfalas / Dol Amroth", "Belfalas / Dol Amroth"),
      entry("Pelargir / Lebennin", "Pelargir / Lebennin"),
      entry("Southern Gondor", "Gondor méridional")
    ]),
    entry("Rhovanion", "Rhovanion et Montagnes Brumeuses", "Rhovanion and Misty Mountains", [
      entry("Rhovanion", "Rhovanion — général", "Rhovanion — general"),
      entry("Northern Mirkwood", "Forêt de Grand’Peur septentrionale"),
      entry("Southern Mirkwood", "Forêt de Grand’Peur méridionale"),
      entry("Lothlorien", "Lothlórien"), entry("Moria / Khazad-dum", "Moria / Khazad-dûm"),
      entry("Mount Gundabad", "Mont Gundabad"), entry("Grey Mountains", "Montagnes Grises / Ered Mithrin")
    ]),
    entry("Mordor and the East", "Mordor et l’Est", "Mordor and the East", [
      entry("Mordor", "Mordor — général", "Mordor — general"), entry("Gorgoroth", "Gorgoroth"),
      entry("Minas Ithil / Minas Morgul", "Minas Ithil / Minas Morgul"),
      entry("Rhun", "Rhûn / Mer de Rhûn")
    ]),
    entry("Far South", "Le lointain Sud", "Far South", [
      entry("Harad", "Harad — général", "Harad — general"),
      entry("Near Harad", "Proche Harad", "Near Harad", [
        entry("Near Harad", "Proche Harad — général", "Near Harad — general"),
        entry("Umbar", "Umbar"), entry("Harnen", "Harnen"), entry("Ode Pezar", "Ode Pezar")
      ]),
      entry("Far Harad", "Lointain Harad", "Far Harad", [
        entry("Far Harad / Bozisha-Miraz", "Lointain Harad / Bozisha-Miraz", "Far Harad / Bozisha-Miraz")
      ]),
      entry("Greater Harad", "Grand Harad", "Greater Harad", [
        entry("Greater Harad / Sirayn", "Grand Harad / Sirayn", "Greater Harad / Sirayn"),
        entry("Sirayn", "Sirayn", "Sirayn"),
        entry("Tûl Isra", "Tûl Isra", "Tûl Isra"),
        entry("Tûl Harar", "Tûl Harar", "Tûl Harar"),
        entry("Tûr Betark", "Tûr Betark", "Tûr Betark"),
        entry("Sára Bask", "Sára Bask", "Sára Bask"),
        entry("Chennacatt", "Chennacatt", "Chennacatt"),
        entry("Kirmlesra", "Kirmlesra", "Kirmlesra"),
        entry("Sîresha", "Sîresha", "Sîresha"),
        entry("Maudar", "Maudar", "Maudar"),
        entry("Rîntark", "Rîntark", "Rîntark"),
        entry("Nárad-dûm", "Nárad-dûm", "Nárad-dûm"),
        entry("Tyarett", "Tyarett", "Tyarett"),
        entry("Tartaust", "Tartaust", "Tartaust"),
        entry("Baud Selen", "Baud Selen", "Baud Selen"),
        entry("Rask", "Rask", "Rask"),
        entry("Charnesra", "Charnesra", "Charnesra"),
        entry("Bay of Ormal", "Baie d’Ormal", "Bay of Ormal"), entry("Yellow Mountains", "Montagnes Jaunes", "Yellow Mountains")
      ]),
      entry("Mumakan and Far South", "Mûmakan et Extrême Sud", "Mûmakan and Far South", [
        entry("Ardor", "Ardor (The Court of Ardor)", "Ardor (The Court of Ardor)"),
        entry("Mûmakan", "Mûmakan", "Mûmakan"),
        entry("Tuktan", "Tuktan", "Tuktan"),
        entry("Koronande", "Koronande", "Koronande"),
        entry("Hathor", "Hathor", "Hathor"),
        entry("Dûshera", "Dûshera", "Dûshera"),
        entry("Geshaan", "Geshaan", "Geshaan"),
        entry("Tantûrak", "Tantûrak", "Tantûrak"),
        entry("Taaliraan", "Taaliraan", "Taaliraan"),
        entry("Korlan", "Korlan", "Korlan"),
        entry("Tauronde", "Tauronde", "Tauronde"),
        entry("Tanith", "Tanith", "Tanith"),
        entry("Sarûl", "Sarûl", "Sarûl"),
        entry("Ardinaak", "Ardinaak", "Ardinaak"),
        entry("Amaru", "Amaru", "Amaru"),
        entry("Pel Dûshera", "Pel Dûshera", "Pel Dûshera"),
        entry("Ty-Ar-Rana", "Ty-Ar-Rana", "Ty-Ar-Rana"),
        entry("Gaven", "Gaven", "Gaven"),
        entry("Bay of Usakan", "Baie d’Usakan", "Bay of Usakan"), entry("Usakal Forest", "Forêt d’Usakal", "Usakal Forest")
      ])
    ]),
    entry(CUSTOM, "Autre région — À définir", "Other Region — Specify")
  ],
  "Materials Lore": [
    entry("Mithril", "Mithril"), entry("Metals", "Métaux"),
    entry("Wood", "Bois"), entry("Stone", "Pierre"),
    entry("Gems", "Gemmes"), entry("Fabrics", "Étoffes"),
    entry("Rare Materials", "Matériaux rares"),
    entry(CUSTOM, "Autre — À définir", "Other — Specify")
  ],
  "Religion/Philosophy": [
    entry("Eru and the Valar", "Eru et les Valar"),
    entry("Spiritual Traditions", "Traditions spirituelles des peuples", "Spiritual Traditions", [
      entry("Spiritual Traditions", "Traditions spirituelles — général", "Spiritual Traditions — general"),
      entry("Ayten Religious Traditions", "Traditions religieuses des Ayten", "Ayten Religious Traditions"),
      entry("Tarat Balazayn", "Tarat Balazayn", "Tarat Balazayn"),
      entry("Spirits of Sára Bask", "Esprits de Sára Bask", "Spirits of Sára Bask"),
      entry("Danak Ancestral Traditions", "Traditions ancestrales des Danak", "Danak Ancestral Traditions"),
      entry("Tayee Faith", "Foi du Tayee", "Tayee Faith"),
      entry("Kirani Spiritual Traditions", "Traditions spirituelles des Kirani", "Kirani Spiritual Traditions"),
      entry("Hathorian Spiritual Traditions", "Traditions spirituelles des Hathoriens", "Hathorian Spiritual Traditions"),
      entry("Dûshera Religious Traditions", "Traditions religieuses de Dûshera", "Dûshera Religious Traditions"),
      entry("Númenórean Spiritual Traditions", "Traditions spirituelles númenóréennes", "Númenórean Spiritual Traditions")
    ]),
    entry("Cult of Morgoth", "Culte de Morgoth"),
    entry("Cult of Sauron", "Culte de Sauron"),
    entry("Specific Cults", "Cultes particuliers", "Specific Cults", [
      entry("Specific Cults", "Cultes particuliers — général", "Specific Cults — general"),
      entry("Worship of Ladnoca", "Culte de Ladnoca", "Worship of Ladnoca"),
      entry("Worship of Dân Kalû and Tû Kâlu", "Culte de Dân Kalû et Tû Kâlu", "Worship of Dân Kalû and Tû Kâlu"),
      entry("Worship of Saubaiz", "Culte de Saubaiz", "Worship of Saubaiz"),
      entry("Worship of Azain", "Culte d’Azain", "Worship of Azain"),
      entry("Worship of Amaav", "Culte d’Amaav", "Worship of Amaav")
    ]),
    entry(CUSTOM, "Autre — À définir", "Other — Specify")
  ]
});

export const MERP_LORE = LORE;

/** Read the SAME editorial leaf labels used by the hierarchical picker.
 * RMU stores the canonical leaf value, never the translated display text.
 * A parent heading, a custom sentinel or another skill's value is not a leaf.
 */
const loreLabelIndex = new Map();
const labelKey = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
for (const [skill, nodes] of Object.entries(LORE)) {
  const canonical = new Map(), aliases = new Map();
  function visit(entries) {
    for (const node of entries) {
      if (node.children?.length) { visit(node.children); continue; }
      if (node.value === CUSTOM) continue;
      canonical.set(labelKey(node.value), node);
      for (const label of [node.fr, node.en]) {
        const key = labelKey(label);
        if (!key) continue;
        const previous = aliases.get(key);
        if (!aliases.has(key)) aliases.set(key, node);
        else if (previous?.value !== node.value) aliases.set(key, null);
      }
    }
  }
  visit(nodes);
  loreLabelIndex.set(labelKey(skill), {canonical, aliases});
}
loreLabelIndex.set("religion/philosophy lore", loreLabelIndex.get("religion/philosophy"));
export function loreSpecializationLabel(skillName, value, lang) {
  const index = loreLabelIndex.get(labelKey(skillName));
  if (!index) return null;
  const key = labelKey(value);
  const node = index.canonical.get(key) ?? index.aliases.get(key);
  return node?.[lang === "fr" ? "fr" : "en"] ?? null;
}


function leaves(nodes, values = []) {
  for (const node of nodes) {
    if (node.children?.length) leaves(node.children, values);
    else if (node.value !== CUSTOM) values.push(node.value);
  }
  return values;
}

function norm(value) {
  return String(value ?? "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}
function nameOf(skill) { return skill?.name ?? skill?.system?.name ?? ""; }
function loreName(skill) {
  const s = norm(nameOf(skill));
  for (const key of Object.keys(LORE)) if (norm(key) === s) return key;
  return null;
}
function label(node) { return node[language()] ?? node.en ?? node.value; }
function text(fr, en) { return language() === "fr" ? fr : en; }
function setOptions(skill, key) {
  const opts = leaves(LORE[key]);
  // Mutate only the freshly prepared dialog row, never the cached Core compendium Item.
  skill.options = opts;
  if (Array.isArray(skill.specializations)) skill.specializations = [...opts];
  return opts;
}
// RMU 1.4.83 includes Religion/Philosophy inside Other Lores even when the
// culture already grants a separate Religion/Philosophy allocation. A second
// choice of the same skill (often both with "tbd") then creates duplicate Items.
// Limit this exclusion to the cultural Other Lores picker and to cultures with
// a positive, separate Religion/Philosophy grant. Keep EVERY cultural rank,
// profession cost, skill ID, and other Lore choice unchanged.
export function excludeDuplicateReligionInOtherLores(result, app) {
  if (app?._cultureGroup?.skillCategory !== "Lore" ||
      app?._cultureGroup?.skillGroup !== "Other Lores") return result;
  const cultureRanks = app?._actor?.system?._culture?.cultureRanks;
  if (!Array.isArray(cultureRanks) || !cultureRanks.some(row =>
    row?.skillCategory === "Lore" &&
    row?.skillGroup === "Religion/Philosophy" &&
    Number(row?.ranks ?? 0) > 0
  )) return result;
  const skills = result?.skills;
  if (!Array.isArray(skills?.Lore)) return result;
  skills.Lore = skills.Lore.filter(skill => !(
    skill?.category === "Lore" &&
    skill?.name === "Religion/Philosophy" &&
    skill?.trainingGroup === "Religion/Philosophy"
  ));
  if (!skills.Lore.length && Array.isArray(skills.categories)) {
    skills.categories = skills.categories.filter(category => category !== "Lore");
  }
  return result;
}

export function patchOptionsResult(result, app) {
  const adapt = skill => {
    const key = loreName(skill);
    if (!key) return skill;
    const clone = { ...skill };
    setOptions(clone, key);
    return clone;
  };
  if (Array.isArray(result?.groups)) return {...result, groups: result.groups.map(group => ({...group, skills: group.skills?.map(adapt) ?? []}))};
  if (!result?.skills || !Array.isArray(result.skills.categories)) return result;
  excludeDuplicateReligionInOtherLores(result, app);
  for (const category of result.skills.categories) {
    if (!Array.isArray(result.skills[category])) continue;
    result.skills[category] = result.skills[category].map(skill => {
      const key = loreName(skill);
      if (!key) return skill;
      const clone = { ...skill };
      setOptions(clone, key);
      return clone;
    });
  }
  return result;
}
export function patchContext(app, data) {
  const skill = data?._selectedSkill;
  const key = loreName(skill);
  if (app.__merpLoreSkill !== key) {
    app.__merpLoreSpec = null;
    app.__merpLoreUserCustom = false;
    app.__merpLorePath = null;
    app.__merpLoreText = "";
  }
  app.__merpLoreSkill = key;
  if (!key) return data;
  const options = setOptions(skill, key);
  data._options = options;
  data._hasOptions = options.length > 0;
  if (typeof data._addButtonEnabled === "boolean") data._addButtonEnabled = true;
  let selected = String(app.__merpLoreSpec ?? app?._enteredSpecialization ?? app?._response?.specialization ?? "");
  if (selected === "tbd" && !app?._editSkillId && !app.__merpLoreUserCustom) selected = "";
  if (selected && !options.includes(selected) && !app.__merpLoreUserCustom) {
    // An existing Actor may hold a previously valid free-form RMU topic.
    // Keep it editable instead of silently changing it to the first MERP leaf.
    app.__merpLoreUserCustom = true;
    app.__merpLoreText = selected;
  }
  if (!selected) selected = options[0] ?? "";
  data._enteredSpecialization = selected;
  data._enteredSpecializationLocalized = selected;
  app._enteredSpecialization = selected;
  if (app._response && typeof app._response === "object") app._response.specialization = selected;
  if (selected && options.includes(selected)) {
    app._selectedSpecialIndex = options.indexOf(selected);
    data._selectedSpecialIndex = app._selectedSpecialIndex;
  }
  app.__merpLoreSpec = selected;
  return data;
}

function findPath(nodes, value, path = []) {
  for (const node of nodes) {
    const here = [...path, node];
    if (node.value === value && !node.children?.length) return here;
    if (node.children?.length) {
      const found = findPath(node.children, value, here);
      if (found) return found;
    }
  }
  return null;
}
function rootOf(app, html) {
  for (const element of [app?.element, html?.[0], html]) {
    if (!(element instanceof HTMLElement)) continue;
    const root = element.closest(".application, .window-app") ?? element;
    if (root.classList.contains("rmu-culture-skill-dialog") ||
        root.classList.contains("rmu-add-untrained-skill-dialog")) return root;
  }
  return null;
}
function writeNative(app, specialization) {
  if (!specialization) return;
  app._enteredSpecialization = specialization;
  app.__merpLoreSpec = specialization;
  if (app._response && typeof app._response === "object") app._response.specialization = specialization;
  const options = leaves(LORE[app.__merpLoreSkill] ?? []);
  const index = options.indexOf(specialization);
  if (index >= 0) app._selectedSpecialIndex = index;
}
function optionSelect(nodes, initial, app) {
  const select = document.createElement("select");
  select.className = "merp-lore-select";
  select.style.cssText = "width:100%; min-width:0; min-height:34px;";
  for (const node of nodes) {
    const opt = document.createElement("option");
    opt.value = node.value;
    opt.textContent = label(node);
    if (node.value === "Own Culture") {
      const currentLanguage = language();
      Promise.resolve(ownCultureLabel(app, currentLanguage)).then(name => {
        if (name && opt.isConnected && language() === currentLanguage) opt.textContent = `${node[currentLanguage]} — ${name}`;
      }).catch(() => {});
    }
    select.append(opt);
  }
  if (nodes.some(x => x.value === initial)) select.value = initial;
  return select;
}
function customPath(nodes, path = []) {
  for (const node of nodes) {
    const here = [...path, node];
    if (node.value === CUSTOM || node.value === "tbd") return here;
    const nested = node.children?.length && customPath(node.children, here);
    if (nested) return nested;
  }
  return null;
}
function restoreNative(root) {
  root.querySelectorAll("[data-merp-lore-native-hidden]").forEach(el => {
    el.style.display = el.dataset.merpLoreNativeHidden;
    delete el.dataset.merpLoreNativeHidden;
  });
}
export function createSelector(app, root, key) {
  const old = root.querySelector("[data-merp-lore-picker]");
  if (old?.dataset.skill === key && old?.dataset.lang === language()) return;
  old?.remove();
  restoreNative(root);
  // Both native RMU templates identify their specialization field with #selections.
  // Hide ONLY that field, not the native Skill or Category selectors or footer.
  const native = root.querySelector('#selections');
  const host = native?.closest('.rmu-field-row');
  if (!host) return;
  const control = native.closest('.rmu-combobox') ?? native;
  const nativeLabel = host.querySelector('label');
  for (const el of [control, nativeLabel].filter(Boolean)) {
    el.dataset.merpLoreNativeHidden = el.style.display;
    el.style.display = 'none';
  }
  const panel = document.createElement("div");
  panel.dataset.merpLorePicker = "true";
  panel.dataset.skill = key;
  panel.dataset.lang = language();
  panel.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:6px 12px;align-items:center;width:100%;min-width:0;flex:1;";
  host.append(panel);
  const nodes = LORE[key];
  const persisted = app.__merpLoreSpec ?? "";
  let path = findPath(nodes, persisted) ?? (app.__merpLoreUserCustom ? customPath(nodes) : null) ?? [];
  let customText = app.__merpLoreText ?? "";
  if (!path.length && persisted && persisted !== "tbd") {
    path = customPath(nodes) ?? [];
    customText = persisted;
  }
  function addRow(caption, field) {
    const labelEl = document.createElement('label');
    labelEl.className = 'rmu-label';
    labelEl.textContent = caption;
    field.setAttribute('aria-label', caption);
    panel.append(labelEl,field);
  }
  function caption(depth) {
    if (key === 'Region Lore') return depth === 0 ? text('Région','Region') : text('Sous-région','Subregion');
    if (key === 'Racial Lore') return depth === 0 ? text('Race / Peuple','Race / People') : text('Culture / Peuple','Culture / People');
    if (key === 'Creature Lore') return depth === 0 ? text('Domaine de savoir','Knowledge domain') : depth === 1 ? text('Famille','Family') : text('Spécialisation','Specialization');
    return depth === 0 ? text('Sujet de savoir','Lore topic') : text('Spécialisation','Specialization');
  }
  function renderLevel() {
    panel.replaceChildren();
    let branch = nodes;
    for (let i = 0; branch?.length; i++) {
      const optionsAtLevel = branch;
      const picked = branch.find(n => n.value === path[i]?.value) ?? branch[0];
      path[i] = picked;
      const select = optionSelect(branch, picked.value, app);
      select.addEventListener('change', event => {
        event.stopPropagation();
        path = path.slice(0,i);
        path.push(optionsAtLevel.find(n => n.value === select.value) ?? optionsAtLevel[0]);
        customText = '';
        renderLevel();
      });
      addRow(caption(i), select);
      branch = picked.children;
      if (!branch?.length) path = path.slice(0,i+1);
    }
    const selected = path.at(-1);
    app.__merpLorePath = [...path];
    app.__merpLoreUserCustom = selected?.value === CUSTOM || selected?.value === 'tbd';
    if (app.__merpLoreUserCustom) {
      const field = document.createElement('input');
      field.type = 'text';
      field.placeholder = text('Précisez la spécialisation', 'Enter specialization');
      field.value = customText;
      field.style.cssText = 'width:100%;min-width:0;';
      field.addEventListener('input', event => {
        event.stopPropagation();
        customText = field.value;
        app.__merpLoreText = customText;
        writeNative(app, customText.trim() || 'tbd');
      });
      addRow(text('Sujet personnalisé','Custom topic'),field);
    }
    app.__merpLoreText = customText;
    writeNative(app, app.__merpLoreUserCustom ? customText.trim() || 'tbd' : selected?.value);
  }
  renderLevel();
}

function installOn(Proto, tag) {
  if (!Proto || Proto[tag]) return false;
  if (typeof Proto._getSkillSelectionOptions !== "function" ||
      typeof Proto._prepareContext !== "function") return false;
  const getOptions = Proto._getSkillSelectionOptions;
  const prepare = Proto._prepareContext;
  Proto._getSkillSelectionOptions = async function(...args) {
    const result = await getOptions.apply(this, args);
    return patchOptionsResult(result, this);
  };
  Proto._prepareContext = async function(...args) {
    const data = await prepare.apply(this, args);
    return patchContext(this, data);
  };
  Proto[tag] = true;
  return true;
}

export async function installMerpLoreSelectors() {
  if (game.system?.id !== "rmu") return false;
  const route = p => foundry?.utils?.getRoute?.(p) ?? `/${p}`;
  const paths = [
    "systems/rmu/module/apps/creation/add-untrained-skill-dialog-v2.js",
    "systems/rmu/module/apps/creation/culture-skill-dialog-v2.js"
  ];
  let installed = 0;
  for (const path of paths) {
    try {
      const mod = await import(route(path));
      if (installOn(mod.default?.prototype, "__merpLoreSelectors")) installed++;
    } catch (error) {
      console.warn(`${MODULE} | Lore: RMU dialog unavailable (${path})`, error);
    }
  }
  if (installed) console.info(`${MODULE} | MERP Lore selectors installed (${installed}/2)`);
  return installed === 2;
}

Hooks.on("renderApplicationV2", (app, html) => {
  try {
    const root = rootOf(app, html);
    if (!root) return;
    const key = app.__merpLoreSkill;
    const existing = root.querySelector("[data-merp-lore-picker]");
    if (!key) { existing?.remove(); restoreNative(root); return; }
    createSelector(app, root, key);
  } catch (error) {
    console.warn(`${MODULE} | Lore picker render`, error);
  }
});
