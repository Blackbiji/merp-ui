import { queueCompendiumMaintenance } from "./compendium-content.js";

const mod="merp-ui", law="rmu-creature-law", nexus="fa-nexus";
Hooks.once("init",()=>game.settings.register(mod,"bestiaryArt",{
  name:"MERPUI.Art.Name",hint:"MERPUI.Art.Hint",scope:"world",config:true,type:String,
  choices:{rmu:"MERPUI.Art.RMU",fa:"MERPUI.Art.FA"},default:"rmu",requiresReload:true
}));

function setting(id,key) {
  try { return game.settings.get(id,key); } catch { return ""; }
}

function clean(path) {
  try {
    const s=decodeURIComponent(path||"").replace(/^\/+|\/+$/g,"");
    return /[:\\]|(^|\/)\.\.?($|\/)/.test(s) ? "" : s;
  } catch { return ""; }
}

// Local FA library v1.5. Empty entries deliberately retain the RMU icon.
// A reviewed choice must never fall through to an incompatible Creature Law illustration.
const reviewedArt = new Map(Object.entries({
  "bittern": "",
  "black-swan": "",
  "chamber-bird": "giant_goose_a1_medium_scale300_beast_01",
  "crake-and-coot": "duck_a1_tiny_beast_01",
  "elros-falcon": "hawk_a2_tiny_beast_01",
  "gilsul": "hawk_a2_tiny_beast_01",
  "golodo": "giant_goose_a1_medium_scale300_beast_01",
  "grass-grouse": "chicken_a1_tiny_beast_01",
  "great-bat": "giant_bat_a1_large_scale200_beast_01",
  "great-falcon-ardor": "hawk_a2_tiny_beast_01",
  "great-falcon-mirkwood": "hawk_a2_tiny_beast_01",
  "great-green-pheasant": "chicken_a1_tiny_beast_01",
  "jatewoone": "axe_beak_a1_large_scale130_beast_01",
  "kingfisher": "",
  "kirinki": "",
  "old-thrush-erebor": "",
  "pied-swan": "giant_goose_a1_medium_scale300_beast_01",
  "sulroch": "hawk_a2_tiny_beast_01",
  "thrush": "",
  "vault-shrike": "giant_bat_a1_large_scale200_beast_01",
  "carnanto": "giant_sea_eel_a1_large_beast_01",
  "charothrond": "killer_whale_a1_huge_scale120_beast_01",
  "lamprey": "giant_sea_eel_a1_large_beast_01",
  "pike": "",
  "sarnumen": "giant_sea_eel_a1_large_beast_01",
  "sturgeon": "",
  "wels": "giant_sea_eel_a1_large_beast_01",
  "wels-large": "giant_sea_eel_a1_large_beast_01",
  "mabelmaikla": "giant_crab_a1_medium_beast_01",
  "morgai-fly": "insect_swarm_flies_a1_medium_beast_01",
  "neekerbreeker": "insect_swarm_locusts_a1_medium_beast_01",
  "ylcarcan": "giant_centipede_a1_small_scale130_beast_01",
  "andodaio": "giant_riding_lizard_a1_large_scale200_beast_01",
  "angusaiwe": "lizard_a1_tiny_beast_01",
  "coireal": "giant_coral_snake_a1_large_beast_01",
  "egils-viper": "giant_poisonous_snake_b1_medium_beast_01",
  "grey-flyer": "frog_a1_tiny_beast_01",
  "land-tortoise": "turtle_a1_tiny_beast_01",
  "marsh-adder": "giant_poisonous_snake_b1_medium_beast_01",
  "marsh-crocodile": "crocodile_a1_large_scale130_beast_01",
  "nathair": "giant_poisonous_snake_b1_medium_beast_01",
  "nathair-ardor": "giant_poisonous_snake_b1_medium_beast_01",
  "otravati": "giant_poisonous_snake_c1_medium_beast_01",
  "petla": "giant_constrictor_snake_a1_huge_beast_01",
  "rock-viper": "giant_poisonous_snake_b1_medium_beast_01",
  "sea-crocodile": "giant_crocodile_a1_huge_scale135_beast_01",
  "shaking-asp": "giant_poisonous_snake_c1_medium_beast_01",
  "slow-fang": "giant_lizard_a1_large_scale130_beast_01",
  "trusa": "frog_a1_tiny_beast_01",
  "umak": "frog_a1_tiny_beast_01",
  "zamka": "giant_constrictor_snake_a1_huge_beast_01",
  "caru": "elk_a1_large_beast_01",
  "culcarnix": "capybara_a1_medium_beast_01",
  "cunara": "giant_rat_a1_small_beast_01",
  "fintonarki": "goat_a1_medium_beast_01",
  "goral": "giant_goat_a1_large_scale130_beast_01",
  "snowhare": "rabbit_a1_tiny_beast_01",
  "wild-goat": "goat_a1_medium_beast_01",
  "deve-draft": "mount_camel_a1_large_scale120_beast_01",
  "elven-horse": "riding_horse_a1_large_scale200_beast_01",
  "felarof": "riding_horse_a1_large_scale200_beast_01",
  "losandamunda": "mammoth_a1_huge_scale145_beast_01",
  "meara": "riding_horse_a1_large_scale200_beast_01",
  "nahar": "riding_horse_a1_large_scale200_beast_01",
  "nimros": "riding_horse_a1_large_scale200_beast_01",
  "shadowfax": "riding_horse_a1_large_scale200_beast_01",
  "snowmane": "mount_riding_horse_a1_large_scale200_beast_01",
  "wild-horse": "riding_horse_a1_large_scale200_beast_01",
  "black-bear": "black_bear_a1_medium_scale130_beast_01",
  "black-mink": "weasel_a1_tiny_beast_01",
  "c3dc7a6cd951aeb7": "wolf_a1_medium_beast_01",
  "calenardhon-red-fox": "fox_a1_tiny_beast_01",
  "cave-bear": "cave_bear_a1_large_scale130_beast_01",
  "chatmoig": "panther_a1_large_beast_01",
  "cliff-lion": "lioness_a1_large_scale135_beast_01",
  "dunmen-dog": "mastiff_a1_medium_beast_01",
  "gaich": "fox_a1_tiny_beast_01",
  "grass-cat": "lioness_a1_large_scale135_beast_01",
  "grey-wolf": "wolf_a1_medium_beast_01",
  "highland-lynx": "lynx_a1_small_beast_01",
  "lisica": "fox_a1_tiny_beast_01",
  "madratine": "fox_a1_tiny_beast_01",
  "marsh-mastiff": "mastiff_a1_medium_beast_01",
  "north-bear": "polar_bear_a1_large_scale130_beast_01",
  "red-wolf": "wolf_a1_medium_beast_01",
  "spotted-lion": "jaguar_a1_large_beast_01",
  "undarlaif": "jackal_a1_small_beast_01",
  "vuk": "wolf_a1_medium_beast_01",
  "white-fox": "fox_a1_tiny_beast_01",
  "white-wolf": "winter_wolf_a1_large_monstrosity_01",
  "majmun": "baboon_a1_small_beast_01",
  "slird": "giant_octopus_a1_large_beast_01",
  "uvag-aak": "giant_ape_a1_huge_scale120_beast_01",
  "ninevet": "giant_riding_lizard_a1_large_scale200_beast_01",
  "red-jaw": "brown_scavver_a1_large_scale120_monstrosity_01",
  "vodyanoi": "giant_frog_a1_medium_beast_01",
  "watcher-in-the-water": "giant_octopus_a1_large_beast_01",
  "watcher-of-west-gate": "giant_octopus_a1_large_beast_01",
  "bearers-sleeping-root": "shambling_mound_a1_large_plant_01",
  "greater-lassarauko": "lichen_dryad_a1_medium_plant_01",
  "lesh-y": "efreeti_a1_large_elemental_01",
  "lesser-lassarauko": "lichen_dryad_a1_medium_plant_01",
  "slyardach": "invisible_stalker_a1_medium_elemental_01",
  "thuringwethil": "succubus_a1_medium_scale300_fiend_01",
  "ungoliant-after": "giant_spider_a1_large_beast_01",
  "ungoliant-before": "giant_spider_a1_large_beast_01",
  "vampire-of-morgoth": "giant_bat_a1_large_scale200_beast_01",
  "wind-aur": "skeleton_rogue_a1_dagger_undead_01",
  "wind-eos": "skeleton_rogue_a1_dagger_undead_01",
  "wind-gan": "skeleton_rogue_a1_dagger_undead_01",
  "wind-ior": "skeleton_rogue_a1_dagger_undead_01",
  "wind-kax": "skeleton_rogue_a1_dagger_undead_01",
  "wind-kel": "skeleton_rogue_a1_dagger_undead_01",
  "cave-drake": "black_guard_drake_a1_medium_dragon_01",
  "cave-worm": "giant_constrictor_snake_a1_huge_beast_01",
  "emchangodogo": "white_guard_drake_a1_medium_dragon_01",
  "nioctipa": "white_guard_drake_a1_medium_dragon_01",
  "agburanar": "black_guard_drake_a1_medium_dragon_01",
  "ando-anca": "red_guard_drake_a1_medium_dragon_01",
  "bairanax": "adult_red_dragon_a1_huge_scale233_dragon_01",
  "cold-drake": "white_guard_drake_a1_medium_dragon_01",
  "culgor": "red_guard_drake_a1_medium_dragon_01",
  "daelomin": "young_black_dragon_a1_large_scale200_dragon_01",
  "dynca": "adult_black_dragon_a1_huge_scale233_dragon_01",
  "gostir": "white_guard_drake_a1_medium_dragon_01",
  "haurnfile": "red_guard_drake_a1_medium_dragon_01",
  "hyarleuca": "black_guard_drake_a1_medium_dragon_01",
  "ice-drake": "white_guard_drake_a1_medium_dragon_01",
  "khuzadrepa": "adult_black_dragon_a1_huge_scale233_dragon_01",
  "klyaxar": "red_guard_drake_a1_medium_dragon_01",
  "lamthanc": "white_guard_drake_a1_medium_dragon_01",
  "land-drake": "green_guard_drake_a1_medium_dragon_01",
  "lastalaika": "white_guard_drake_a1_medium_dragon_01",
  "lomaw": "white_guard_drake_a1_medium_dragon_01",
  "merkampa": "white_guard_drake_a1_medium_dragon_01",
  "nimanaur": "white_guard_drake_a1_medium_dragon_01",
  "scatha": "red_guard_drake_a1_medium_dragon_01",
  "winged-cold-drake": "wyvern_a1_large_scale200_dragon_01",
  "ancalagon": "ancient_black_dragon_a1_gargantuan_dragon_38x33_01",
  "angurth": "adult_black_dragon_a1_huge_scale233_dragon_01",
  "fire-drake": "young_red_dragon_a1_large_scale200_dragon_01",
  "glaurung": "red_guard_drake_a1_medium_dragon_01",
  "itangast": "black_guard_drake_a1_medium_dragon_01",
  "leucaruth": "red_guard_drake_a1_medium_dragon_01",
  "marsh-drake": "young_green_dragon_a1_large_scale200_dragon_01",
  "ruingurth": "adult_red_dragon_a1_huge_scale233_dragon_01",
  "smaug": "ancient_red_dragon_a1_gargantuan_dragon_38x33_01",
  "throkmaw": "adult_black_dragon_a1_huge_scale233_dragon_01",
  "uruial": "red_guard_drake_a1_medium_dragon_01",
  "utumkodur": "adult_gold_dragon_a1_huge_scale233_dragon_01",
  "rain-drake": "voidfin_a1_large_aberration_01",
  "water-drake": "sea_serpent_a1_head_huge_dragon_01",
  "sand-drake": "wyvern_a1_large_scale200_dragon_01",
  "were-worm": "green_guard_drake_a1_medium_dragon_01",
  "colbran": "starlight_apparition_a1_medium_celestial_01",
  "hurndaen": "iron_golem_a1_large_construct_01",
  "hurnkennec": "steel_spider_a1_large_construct_01",
  "mendaen": "earth_elemental_a1_large_elemental_01",
  "mensharag": "steel_predator_a1_large_scale125_construct_01",
  "enna-san-sarab": "giant_spider_a1_large_beast_01",
  "ennerling": "spider_a1_tiny_beast_01",
  "greater-giant-spider": "giant_spider_a1_large_beast_01",
  "king-spider": "giant_wolf_spider_a1_medium_beast_01",
  "lesser-giant-spider": "giant_wolf_spider_a1_medium_beast_01",
  "barrow-wight": "wight_a1_medium_undead_01",
  "carcharoth": "dire_wolf_a1_large_beast_01",
  "d07e6c04d7ed118e": "worg_a1_large_scale200_monstrosity_01",
  "draugluin": "night_hound_a1_large_fey_01",
  "lesinavi": "mummy_a1_medium_undead_01",
  "sand-devil": "invisible_stalker_a1_medium_elemental_01",
  "skeleton-greater": "skeleton_warrior_armored_a1_sword_undead_01",
  "skeleton-lord": "skeleton_warrior_heavy_armor_a1_greatsword_undead_01",
  "specter-greater": "ghost_a1_medium_undead_01",
  "specter-lesser": "ghost_a1_medium_undead_01",
  "ta-fa-lisch": "shadow_a1_medium_undead_01",
}));
const artKey = doc => doc.flags[mod].creatureProfile ?? doc.id;
const preferredId = doc => reviewedArt.get(artKey(doc));

async function resolveArt(ids,extras) {
  const wanted=new Map(), matches=new Map();
  for (const ext of ["webp","png"]) {
    try {
      const url=foundry.utils.getRoute("modules/"+law+"/art/creatures-fa-free-"+ext+".json");
      const res=await fetch(url);
      if (!res.ok) continue;
      const map=(await res.json())[law+".creatures"];
      for (const id of ids) {
        const name=map?.[id]?.img?.split("/").pop()?.toLowerCase();
        if (!name?.endsWith("."+ext)) continue;
        if (!wanted.has(name)) wanted.set(name,new Set());
        wanted.get(name).add(id);
      }
    } catch (e) { console.warn("MERP-ui | FA "+ext,e); }
  }
  for (const name of extras) {
    for (const suffix of [".png",".webp"]) {
      const file=name+suffix;
      if (!wanted.has(file)) wanted.set(file,new Set());
      wanted.get(file).add(name);
    }
  }
  if (!wanted.size) return matches;
  const roots=[setting(nexus,"cloudDownloadDirTokens")||"fa-nexus/tokens",setting(law,"fa_artPath"),
    "assets/FA_Tokens_Webp","assets/FA_Tokens"].map(clean).filter(Boolean);
  const seen=new Set();
  for (const root of roots) {
    const pending=[root];
    while (pending.length && matches.size<ids.size+extras.size) {
      const paths=pending.splice(0,4).filter(p=>!seen.has(p));
      const pages=await Promise.all(paths.map(async path=>{
        seen.add(path);
        try { return await foundry.applications.apps.FilePicker.implementation.browse("data",path); }
        catch { return null; }
      }));
      for (const page of pages) {
        for (const dir of page?.dirs??[]) {
          const path=clean(dir);
          if (path.startsWith(root+"/") && !seen.has(path)) pending.push(path);
        }
        for (const file of page?.files??[]) {
          const path=clean(file);
          if (!path.startsWith(root+"/")) continue;
          for (const id of wanted.get(path.split("/").pop().toLowerCase())??[]) {
            if (!matches.has(id) || (/\.webp$/i.test(file) && !/\.webp$/i.test(matches.get(id)))) matches.set(id,file);
          }
        }
      }
    }
  }
  return matches;
}

export async function syncBestiaryArt() {
  if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id!==game.user.id)) return;
  const pack=game.packs.get("merp-ui.merp-ui-creatures");
  if (!pack) return;
  const fa=setting(mod,"bestiaryArt")==="fa";
  const enabled=fa && game.modules.get(nexus)?.active && game.modules.get(law)?.active;
  if (fa && !enabled) ui.notifications.warn(game.i18n.localize("MERPUI.Art.Missing"));
  const rows=await pack.getIndex({fields:["flags.merp-ui.creatureArtId","flags.merp-ui.faApplied"]});
  if (!enabled && !Array.from(rows.values()).some(r=>r.flags?.[mod]?.faApplied)) return;
  const docs=(await pack.getDocuments()).filter(d=>d.flags?.[mod]?.creatureCoreArt);
  const ids=new Set(docs.filter(d=>!reviewedArt.has(artKey(d))).map(d=>d.flags[mod].creatureArtId).filter(Boolean));
  const extras=new Set(docs.map(preferredId).filter(Boolean));
  const images=enabled ? await resolveArt(ids,extras) : new Map();
  const updates=[];
  let count=0;
  for (const doc of docs) {
    const {creatureCoreArt:base,creatureArtId:id,faApplied:last}=doc.flags[mod];
    const selection=preferredId(doc);
    const file=selection === undefined ? images.get(id) : images.get(selection);
    const next=file||base, patch={_id:doc.id};
    const managed=src=>src===base || (last && src===last);
    const token=doc.prototypeToken.texture.src;
    if (managed(doc.img) && doc.img!==next) patch.img=next;
    if (managed(token) && token!==next) patch["prototypeToken.texture.src"]=next;
    const applied=file && (managed(doc.img)||managed(token)) ? file : "";
    if (applied) count++;
    if ((last||"")!==applied) patch["flags.merp-ui.faApplied"]=applied;
    if (Object.keys(patch).length>1) updates.push(patch);
  }
  if (updates.length) {
    const locked=pack.locked;
    try {
      if (locked) await pack.configure({locked:false});
      await Actor.updateDocuments(updates,{pack:pack.collection,render:false});
    } finally { if (locked) await pack.configure({locked:true}); }
    for (const app of pack.apps instanceof Map ? pack.apps.values() : Object.values(pack.apps??{})) if (app.rendered) app.render({force:true});
  }
  if (enabled) ui.notifications.info(game.i18n.format("MERPUI.Art.Result",{count,total:docs.length}));
}

Hooks.once("ready",()=>queueCompendiumMaintenance(syncBestiaryArt)
  .catch(e=>console.error("MERP-ui | Bestiary artwork",e)));
