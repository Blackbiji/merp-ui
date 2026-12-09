#!/usr/bin/env python3
"""Regenerate runtime Bard definitions from canonical editorial JSON.
No LevelDB or Foundry world is read. The tracked runtime catalogues are legacy
inputs for other content; the Bard's canonical source wins at build time.
"""
import json
from pathlib import Path
import copy
import hashlib
root = Path(__file__).resolve().parents[2]
def load(path):
    return json.loads((root / path).read_text(encoding="utf-8"))
def write(path, value):
    out = root / path
    raw = (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    if out.read_bytes() != raw:
        out.write_bytes(raw)
        return True
    return False
bard_path = "source/compendiums/merp-rmu-professions/bard.json"
lores_path = "source/compendiums/merp-rmu-spell-lists/bard-lores.json"
bard, lores = load(bard_path), load(lores_path)
manifest = load("source/compendiums/content-sync-manifest.json")
for path in (bard_path, lores_path):
    record = next(r for p in manifest["packs"] for r in p["sources"] if r["file"] == path)
    assert record["hash"] == hashlib.sha256((root / path).read_bytes()).hexdigest(), path
defn = bard["document"]["flags"]["merp-ui"]["nativeProfessionDefinition"]
assert bard["document"]["system"]["numberOfBaseLists"] == defn["document"]["system"]["numberOfBaseLists"] == 7
assert defn["document"]["system"]["realms"] == "Essence"
assert defn["document"]["system"]["spellCastingGroup"] == "Semi"
base_path = "data/merp-rmu/khazad.json"
base = load(base_path)
target = next(d for d in base["rmuNativeProfessions"] if d["key"] == "bard")
# Preserve native source selection and folder; derive only editorial overrides.
target["document"] = copy.deepcopy(defn["document"])
target["localizations"] = copy.deepcopy(defn["localizations"])
native = [d for d in base["rmuNativeSpellLists"] if d.get("targetProfession") == "Bard"]
assert len(native) == 6 and all(d["sourceProfession"] == "Bard" and d["realm"] == "Essence" for d in native)
desc_path = "data/merp-rmu/profession-descriptions.json"
desc = load(desc_path)
target = next(d for d in desc["professions"] if d["key"] == "bard")
target["description"] = bard["localizations"]["fr"]["system"]["description"]
for lang in ("fr", "en"):
    target["localizations"][lang]["description"] = bard["localizations"][lang]["system"]["description"]
lists_path = "data/merp-rmu/non-rmu-spell-lists.json"
lists = load(lists_path)
entry = {"key": lores["key"], "folder": lores["folderKey"], "document": lores["document"], "localizations": lores["localizations"]}
assert sum(x["key"] == entry["key"] for x in lists["spellLists"]) <= 1
lists["spellLists"] = [x for x in lists["spellLists"] if x["key"] != entry["key"]] + [entry]
changed = sum([write(base_path, base), write(desc_path, desc), write(lists_path, lists)])
print(json.dumps({"bardBaseLists": 7, "nativeLists": 6, "loresSpells": len(entry["document"]["system"]["spells"]), "runtimeFilesChanged": changed}))
