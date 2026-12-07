#!/usr/bin/env python3
"""Materialise the southern cultures in the existing MERP-UI source architecture.

Run from repository root before generate:sources. Idempotent. All writes are
prepared and validated before replacing files. No native RMU rules are changed.
The mechanical preview keeps the validated short descriptions until the exact
long FR/EN texts are supplied in southern-cultures-texts.json. It must not be
published as a final release while editorialPending is true.
"""
import argparse
import copy
import hashlib
import html
import json
import pathlib
import re
import tempfile
import unicodedata

parser = argparse.ArgumentParser()
parser.add_argument("--root", type=pathlib.Path, default=pathlib.Path.cwd())
parser.add_argument("--require-editorial", action="store_true")
parser.add_argument("--check", action="store_true", help="Validate without writing")
args = parser.parse_args()
root = args.root.resolve()
stage_path = "tools/publication/southern-cultures-work.json"
texts_path = root / "tools/publication/southern-cultures-texts.json"
race_texts_path = root / "tools/publication/racial-creation-summaries.json"
base_path = "data/merp-rmu/khazad.json"
manifest_path = "source/compendiums/content-sync-manifest.json"
inventory_path = "source/compendiums/manifest.json"
identity_path = "data/merp-rmu/identity-localizations.json"
talents_path = "data/merp-rmu/talents-flaws-v2.json"
def load(path):
    return json.loads((root / path).read_text(encoding="utf-8-sig"))
def serial(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
def digest(data):
    return hashlib.sha256(data).hexdigest()
def nfc(value):
    if isinstance(value, str):
        return unicodedata.normalize("NFC", value)
    if isinstance(value, list):
        return [nfc(x) for x in value]
    if isinstance(value, dict):
        return {k:nfc(v) for k,v in value.items()}
    return value
stage = nfc(load(stage_path))
data = load(base_path)
manifest = load(manifest_path)
inventory = load(inventory_path)
identity = load(identity_path)
talents = load(talents_path)
texts = nfc(json.loads(texts_path.read_text(encoding="utf-8"))) if texts_path.exists() else {}
race_texts = nfc(json.loads(race_texts_path.read_text(encoding="utf-8"))) if race_texts_path.exists() else {}
old_races = copy.deepcopy([x for x in data["items"] if x["document"].get("type") == "race"])
writes = {}
def put(path,value):
    raw = serial(value)
    json.loads(raw)
    writes[str(path)] = raw
packs = {p["name"]:p for p in manifest["packs"]}
cp,lp,tp,rp = (packs["merp-rmu-"+p] for p in ("cultures","languages","talents-flaws","races"))
ids = {r["id"] for p in manifest["packs"] for r in p["sources"]}
def source_path(pack,key):
    return "source/compendiums/"+pack["name"]+"/"+key+".json"
def index_source(pack,source):
    key = source["key"]
    path = source_path(pack,key)
    raw = serial(source)
    row = next((r for r in pack["sources"] if r["key"] == key),None)
    if row is None:
        id_ = digest((pack["name"]+":"+key).encode())[:16]
        assert id_ not in ids, key
        ids.add(id_)
        row = dict(key=key,id=id_,file=path,hash="")
        pack["sources"].append(row)
    assert row["file"] == path
    row["hash"] = digest(raw)
    writes[path] = raw
def upsert(rows,value):
    matches = [i for i,x in enumerate(rows) if x["key"] == value["key"]]
    assert len(matches) <= 1, value["key"]
    if matches: rows[matches[0]] = value
    else: rows.append(value)
def rename_document(document,localizations,names):
    if not names: return
    document["name"] = names[0]
    document["system"]["culture"] = names[0]
    for i,lang in enumerate(("fr","en")):
        if lang in localizations:
            localizations[lang]["name"] = names[i]
            localizations[lang].setdefault("system",{})["culture"] = names[i]
def summaries(p):
    return {"fr":{"text":p["sf"],"traits":p["tf"]},"en":{"text":p["se"],"traits":p["te"]}}
def intro(p,lang):
    text = p.get("introFr" if lang=="fr" else "introEn","")
    return "<p>"+html.escape(text,quote=False)+"</p>" if text else ""
def summary_html(p,lang):
    return "<p>"+html.escape(p["sf" if lang=="fr" else "se"],quote=False)+"</p><p><em>"+html.escape(p["tf" if lang=="fr" else "te"],quote=False)+"</em></p>"
# Presentation-only titles: no change to the author-approved text or traits.
RACIAL_SUMMARY_TITLES = {
    "race-humans": ("Les Humains", "Men"),
    "race-dunedain": ("Les Dúnedain", "The Dúnedain"),
    "race-elves": ("Les Elfes", "Elves"),
    "race-khazad": ("Les Khazâd", "The Khazâd"),
    "race-hobbits": ("Les Hobbits", "Hobbits"),
    "race-half-elves": ("Les Demi-Elfes", "Half-elves"),
    "race-umli": ("Les Umli", "The Umli"),
    "race-petty-dwarves": ("Les Petits-Nains", "Petty-dwarves"),
    "race-orcs": ("Les Orcs", "Orcs"),
    "race-half-orcs": ("Les Demi-Orcs", "Half-orcs"),
    "race-trolls": ("Les Trolls", "Trolls"),
    "race-half-trolls": ("Les Demi-Trolls", "Half-trolls"),
}
CULTURAL_SUMMARY_TITLES = {
    "urdwan": ("Les Urdwan", "The Urdwan"),
    "ayten": ("Les Ayten", "The Ayten"),
    "yatali-gan": ("Les Yatali-gan", "The Yatali-gan"),
    "danak": ("Les Danak", "The Danak"),
    "sirani": ("Les Sirani", "The Sirani"),
    "harani": ("Les Harani", "The Harani"),
    "mumakani": ("Les Mûmakani", "The Mûmakani"),
    "kirani-tuktan": ("Les Kirani de Tuktan", "The Kirani of Tuktan"),
    "kirani-koronande": ("Les Kirani de Koronande", "The Kirani of Koronande"),
    "hathorian": ("Les Hathoriens", "The Hathorians"),
    "dushera-hillmen": ("Les Hommes des Collines de Dûshera", "The Hill-men of Dûshera"),
    "tanturaki": ("Les Tantûraki", "The Tantûraki"),
}
def summary_heading(names,lang):
    name = names[0 if lang=="fr" else 1]
    title = name + (" en quelques lignes" if lang=="fr" else " at a Glance")
    return '<h2 class="merp-rmu-summary-heading">'+html.escape(title,quote=False)+'</h2>'
def summary_section(names,lang,body):
    return '<section class="merp-rmu-creation-summary">'+summary_heading(names,lang)+body+'</section>'
def culture_description(p,lang,full):
    title = "<h1>"+html.escape(p[lang],quote=False)+"</h1>"
    short = summary_section(CULTURAL_SUMMARY_TITLES[p["slug"]],lang,intro(p,lang)+summary_html(p,lang))
    return title+short+(full if full else "")
region_map = {key:(slug,fr,en) for slug,fr,en,keys in stage["regions"] for key in keys}
rename = dict(stage["rename"])
rename["culture-hillmen"] = ["Hommes des Collines du Rhudaur","Hill-men of Rhudaur"]
new_keys = {p["key"] for p in stage["profiles"]}
folder_keys = {x["key"] for x in data["folders"]}
age_fr = {2:"Deuxième Âge",3:"Troisième Âge",4:"Quatrième Âge"}
for i,(slug,fr,en,_) in enumerate(stage["regions"]):
    for age in range(1,5):
        key = f"cultures-age-{age}-humans-{slug}"
        if key not in folder_keys:
            data["folders"].append(dict(key=key,name=fr,parent=f"cultures-age-{age}",sort=31+i,sorting="a",localizations={"fr":{"name":fr},"en":{"name":en}}))
            folder_keys.add(key)
def age_folder(key,age,race=None):
    if race=="race-dunedain": return f"cultures-age-{age}-dunedain"
    return f"cultures-age-{age}-humans-{region_map[key][0]}"
# Existing cultures: retain all IDs, UUIDs, text and mechanical data.
for row in list(cp["sources"]):
    key=row["key"]
    if key in new_keys or key not in region_map: continue
    s=load(row["file"])
    slug,fr,en=region_map[key]
    s["compendiumFolderPath"]={"fr":[fr],"en":[en]}
    s["compendiumFolderKeyPath"]=["cultures-humans-"+slug]
    names=rename.get(key)
    rename_document(s["document"],s["localizations"],names)
    for variants in (s.get("ageVariants",{}),s["document"]["flags"]["merp-ui"].get("ageVariants",{})):
        for age,v in variants.items():
            v["folderKey"]=age_folder(key,age)
            rename_document(v["document"],v["localizations"],names)
    index_source(cp,s)
    entry=next((x for x in identity["entries"] if x["type"]=="culture" and key in x["keys"]),None)
    if names and entry:
        n=entry["names"]
        legacy=list(dict.fromkeys([n["fr"],n["en"],*n.get("legacy",[])]))
        entry["names"]={"source":n["source"],"fr":names[0],"en":names[1],"legacy":[x for x in legacy if x not in names]}
for item in data["items"]:
    if item["document"].get("type")!="culture": continue
    flags=item["document"].get("flags",{}).get("merp-ui",{})
    key=flags.get("canonicalKey")
    if key in new_keys or key not in region_map: continue
    age=flags.get("availability",{}).get("age")
    if age: item["folder"]=age_folder(key,age)
    rename_document(item["document"],item["localizations"],rename.get(key))
template=load(source_path(cp,"culture-human-haruze"))
rank_template=template["document"]["system"]["cultureRanks"]
assert len(rank_template)==len(stage["costs"])==32
labels={**data["metadata"]["languageDisplayNames"]["fr"],**{x["name"]:x["fr"] for x in stage["languageDefs"]}}
pending=[]
for p in stage["profiles"]:
    key=p["key"]; race=p["race"]
    ranks=copy.deepcopy(rank_template)
    assert len(p["r"])==32
    for i,r in enumerate(ranks): r["ranks"]=p["r"][i]
    assert sum(r["ranks"]*c for r,c in zip(ranks,stage["costs"]))==80,key
    # Kirani profiles deliberately use one common full description.
    full_key="culture-human-kirani" if p["slug"].startswith("kirani-") else key
    full=texts.get(full_key,{})
    complete=all(isinstance(full.get(lang),str) and len(full[lang])>1000 for lang in ("fr","en"))
    if not complete: pending.append(key)
    loc={lang:{"name":p[lang],"system":{"culture":p[lang],"description":culture_description(p,lang,full.get(lang,"") if complete else "")}} for lang in ("fr","en")}
    spec=copy.deepcopy(p["spec"])
    if "Animal" in spec: spec["Animal"]=["Elephant" if n=="Mûmak" else n for n in spec["Animal"]]
    if "Environmental — Piloting" in spec:
        spec["Environmental — Piloting"]=[{"Sea-going Vessel":"Sailing Ship","River Boat":"Boat"}.get(n,n) for n in spec["Environmental — Piloting"]]
    if "Environmental — Survival" in spec:
        mapping={"Desert":"Hot Deserts","Plains":"Savannas & Grasslands","Mountains":"Alpine","Forest":"Tropical Forests" if p["region"]=="far-south" or p["slug"]=="yatali-gan" else "Temperate Forests","Farmland":"Own Region","Hills":"Own Region","Coastal":"Own Region","Oasis":"Hot Deserts","Swamp":"Own Region"}
        spec["Environmental — Survival"]=list(dict.fromkeys(mapping.get(n,n) for n in spec["Environmental — Survival"]))
    flags={"canonicalKey":key,"collection":"merp-rmu","contentVersion":1,"source":{"type":"merp-rmss-to-rmu-conversion" if p["slug"]=="urdwan" else "merp-ui-cultural-conversion","reference":p["ref"]},"raceCanonicalKey":race,"recommendedSpecializations":spec,"descriptionFormat":"html","creationSummary":summaries(p),"editorialPending":not complete}
    base_doc={"name":p["fr"],"type":"culture","img":template["document"]["img"],"effects":[],"ownership":{"default":0},"flags":{"merp-ui":flags},"system":{"book":"MERP-RMU","table":"Conversion RMSS/RMFRP → RMU","culture":p["fr"],"description":loc["fr"]["system"]["description"],"cultureRanks":ranks}}
    variants={}
    for age in p["ages"]:
        k=f"{key}-age-{age}"
        doc=copy.deepcopy(base_doc)
        f=doc["flags"]["merp-ui"]
        lang_start=[{**x,"nameFr":labels.get(x["name"],x["name"]),**({} if p["slug"]=="urdwan" else {"inference":True})} for x in p["lang"]]
        f.update(key=k,raceKey=f"{race}-age-{age}",availability={"age":age,"ageLabel":age_fr[age],"restricted":False},languages={"starting":lang_start,"adolescentMaximum":p["max"],"source":p["ref"],"sourceStatus":"verified" if p["slug"]=="urdwan" else "merp-ui-adaptation"})
        if p["slug"]=="tanturaki" and age==2: f["availability"]["startQualifier"]="Vers 1300 du Deuxième Âge"
        if p["slug"]=="harani" and age==2: f["availability"]["startQualifier"]="Après la fondation de Tûl Harar"
        if age==4: f["historicalContext"]={"status":"optional-contextual-profile","age":4,"provenance":"MERP-UI extrapolation"}
        folder=age_folder(key,age,race)
        assert folder in folder_keys,folder
        assert any(x["key"]==f["raceKey"] for x in data["items"]),f["raceKey"]
        variants[str(age)]={"sourceKey":k,"folderKey":folder,"document":doc,"localizations":copy.deepcopy(loc)}
        # Keep the runtime dataset concise: reference compendiums carry the long text.
        runtime=copy.deepcopy(doc)
        runtime["system"]["description"]=culture_description(p,"fr","")
        runtime_loc={lang:{"name":p[lang],"system":{"culture":p[lang],"description":culture_description(p,lang,"")}} for lang in ("fr","en")}
        upsert(data["items"],{"key":k,"folder":folder,"document":runtime,"localizations":runtime_loc})
    doc=copy.deepcopy(base_doc)
    doc["flags"]["merp-ui"].update(key=key,availability={"ages":p["ages"],"restrictedByAge":{str(a):False for a in p["ages"]}},compendiumCanonical=True,ageVariants=copy.deepcopy(variants))
    slug,fr,en=region_map.get(key,("dunedain","Dúnedain","Dúnedain"))
    folder_key="cultures-dunedain" if race=="race-dunedain" else "cultures-humans-"+slug
    index_source(cp,{"key":key,"sourceFile":base_path,"folderKey":None,"document":doc,"localizations":loc,"ageVariants":variants,"compendiumFolderPath":{"fr":[fr],"en":[en]},"compendiumFolderKeyPath":[folder_key]})
    entry={"type":"culture","keys":[key,*[f"{key}-age-{a}" for a in p["ages"]]],"names":{"source":p["fr"],"fr":p["fr"],"en":p["en"]}}
    identity["entries"]=[x for x in identity["entries"] if key not in x["keys"]]+[entry]
# Language journals use the established native registry and consolidated source envelope.
language_template=next(x for x in data["journals"] if x["key"]=="langage-varadja")
for i,l in enumerate(stage["languageDefs"]):
    j=copy.deepcopy(language_template["document"]);loc={}
    def body(lang):
        return '<div class="merp-rmu-rules merp-rmu-language-entry"><h1>'+html.escape(l[lang],quote=False)+'</h1><p>'+html.escape(l["textFr" if lang=="fr" else "textEn"],quote=False)+'</p></div>'
    j.update(name=l["fr"],sort=400000+i*10000)
    j["flags"]["merp-ui"].update(key=l["key"],source={"reference":l["ref"],"status":l["status"]})
    j["pages"][0]["name"]=l["fr"];j["pages"][0]["text"]["content"]=body("fr")
    for lang in ("fr","en"):
        loc[lang]={"name":l[lang],"pages":[{"name":l[lang],"text":{"content":body(lang)}}]}
        data["metadata"]["languageDisplayNames"][lang][l["name"]]=l[lang]
    upsert(data["journals"],{"key":l["key"],"folder":"regles-langages","document":j,"localizations":copy.deepcopy(loc)})
    for x in loc.values():
        for page in x["pages"]: page["title"]={"show":False}
    index_source(lp,{"key":l["key"],"sourceFile":base_path,"folderKey":"regles-langages","document":j,"localizations":loc,"compendiumFolderPath":{"fr":[],"en":[]},"compendiumFolderKeyPath":[]})
data["metadata"]["languageGazetteer"]["entries"]=sum(x["key"].startswith("langage-") for x in data["journals"])
# The optional cultural flaw is already a canonical, bilingual RMU Item.
fear=load(source_path(tp,"fear-of-the-open-sea"))
upsert(talents["items"],{"key":fear["key"],"folder":fear["folderKey"],"document":fear["document"],"localizations":fear["localizations"]})
index_source(tp,fear)
# The racial mechanics must remain strictly unchanged; optional exact validated
# summaries only enrich the canonical compendium descriptions, not race Items.
missing_racial=[]
for row in rp["sources"]:
    key=row["key"]; s=load(row["file"]); summaries_=race_texts.get(key)
    if not summaries_ or not all(isinstance(summaries_.get(l,{}).get("text"),str) and summaries_[l]["text"].strip() for l in ("fr","en")):
        missing_racial.append(key);continue
    def append_intro(doc,loc):
        flags=doc["flags"]["merp-ui"]
        flags["creationSummary"]=summaries_
        for lang in ("fr","en"):
            h=summary_section(RACIAL_SUMMARY_TITLES[key],lang,'<p>'+html.escape(summaries_[lang]["text"],quote=False)+'</p><p><em>'+html.escape(summaries_[lang].get("traits",""),quote=False)+'</em></p>')
            d=loc[lang]["system"]["description"]
            if '<section class="merp-rmu-creation-summary">' in d:
                loc[lang]["system"]["description"]=re.sub(r'<section class="merp-rmu-creation-summary">.*?</section>',lambda _:h,d,count=1,flags=re.S)
            else:
                end=d.find("</h1>")
                loc[lang]["system"]["description"]=d[:end+5]+h+d[end+5:] if end>=0 else h+d
        doc["system"]["description"]=loc["fr"]["system"]["description"]
    append_intro(s["document"],s["localizations"])
    for variants in (s.get("ageVariants",{}),s["document"]["flags"]["merp-ui"].get("ageVariants",{})):
        for v in variants.values(): append_intro(v["document"],v["localizations"])
    index_source(rp,s)
if args.require_editorial and (pending or missing_racial):
    raise SystemExit("Full editorial content missing: "+", ".join(pending+missing_racial))
assert [x for x in data["items"] if x["document"].get("type")=="race"]==old_races
tested=0
for x in data["items"]:
    r=x["document"].get("system",{}).get("cultureRanks",[])
    if x["document"].get("type")=="culture" and len(r)==32:
        assert sum(a["ranks"]*c for a,c in zip(r,stage["costs"]))==80,x["key"]
        tested+=1
assert len(cp["sources"])==72 and len(lp["sources"])==40 and len(tp["sources"])==86
for p in manifest["packs"]:
    p["sources"].sort(key=lambda x:x["key"])
    assert len({x["key"] for x in p["sources"]})==len(p["sources"])
    for row in p["sources"]:
        raw=writes.get(row["file"])
        if raw is None: raw=(root/row["file"]).read_bytes()
        assert digest(raw)==row["hash"],row["file"]
for p in inventory["packs"]: p["count"]=len(packs[p["name"]]["sources"])
manifest["fingerprint"]=digest(json.dumps(manifest["packs"],ensure_ascii=False,separators=(",",":")).encode("utf-8"))
identity["entries"].sort(key=lambda x:(x["type"],x["keys"][0]))
put(base_path,data);put(talents_path,talents);put(manifest_path,manifest);put(inventory_path,inventory);put(identity_path,identity)
# Write only changed files; do not touch unrelated content or any native race.
changed={path:raw for path,raw in writes.items() if not (root/path).exists() or (root/path).read_bytes()!=raw}
if not args.check:
    for path,raw in changed.items():
        dest=root/path;dest.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as f:
            f.write(raw);tmp=pathlib.Path(f.name)
        tmp.replace(dest)
print(json.dumps({"profiles":len(stage["profiles"]),"ageVariants":sum(len(p["ages"]) for p in stage["profiles"]),"verifiedCultureBudgets":tested,"newLanguages":len(stage["languageDefs"]),"cultures":len(cp["sources"]),"languages":len(lp["sources"]),"talentsFlaws":len(tp["sources"]),"filesChanged":len(changed),"editorialPending":pending,"racialSummariesPending":missing_racial,"checkOnly":args.check},ensure_ascii=False,indent=2))
