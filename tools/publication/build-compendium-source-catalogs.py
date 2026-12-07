import json, pathlib, hashlib, collections, shutil, zipfile
# Usage: python build-compendium-source-catalogs.py REPOSITORY_ROOT OUTPUT_DIRECTORY
# REPOSITORY_ROOT must contain the canonical individual JSON files and runtime data.
import argparse
parser=argparse.ArgumentParser(description="Generate lossless MERP-ui runtime source recipes")
parser.add_argument("repository",type=pathlib.Path)
parser.add_argument("output",type=pathlib.Path)
args=parser.parse_args()
base=args.repository.resolve()
target=args.output.resolve()
def dump(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
def key(v):return hashlib.sha256(dump(v).encode()).digest()
def nodes(v,path=()):
 yield v,path
 if isinstance(v,dict):
  for k,x in v.items():yield from nodes(x,path+(k,))
 elif isinstance(v,list):
  for i,x in enumerate(v):yield from nodes(x,path+(i,))
# References to exact values in existing runtime datasets. Only sizeable values; small values are simpler inline.
datafiles=['khazad.json','talents-flaws-v2.json','non-rmu-spell-lists.json','honnin-priest-beta-v1.json','special-power-skills.json','introduction-v1.json','herbs-v1.json','profession-descriptions.json']
index={}; data={}
for name in datafiles:
 d=json.loads((base/'data/merp-rmu'/name).read_text());data[name]=d; idx={}
 for v,path in nodes(d):
  if isinstance(v,(str,list,dict)) and len(dump(v))>=160:
   h=key(v); candidate=[name,*path]
   if h not in idx or len(dump(candidate))<len(dump(idx[h])):idx[h]=candidate
 index[name]=idx
manifest=json.loads((base/'source/compendiums/content-sync-manifest.json').read_text())
target.mkdir(parents=True,exist_ok=True)
summary=[]
for pack in manifest['packs']:
 name=pack['name']; path=base/'source/compendiums'/name
 if name in {'merp-rmu-languages','merp-rmu-herbs'}:continue
 if not path.is_dir():raise FileNotFoundError(path)
 entries={r['key']:json.loads((base/r['file']).read_text()) for r in pack['sources']}
 for r in pack['sources']:assert hashlib.sha256((base/r['file']).read_bytes()).hexdigest()==r['hash']
 # Use only the catalogues of provenance for this pack, plus editorial profession descriptions.
 allowed=list(dict.fromkeys(s['sourceFile'].split('#')[0].split('/')[-1] for s in entries.values()))
 if name=='merp-rmu-professions':allowed.append('profession-descriptions.json')
 merged={}
 for n in allowed:merged.update(index[n])
 counts=collections.Counter()
 for s in entries.values():
  for v,p in nodes(s):
   if isinstance(v,(str,dict,list)) and len(dump(v))>=256:counts[key(v)]+=1
 pool=[];poolmap={}; stats=collections.Counter()
 def encode(v, allowpool=True):
  if isinstance(v,(str,dict,list)):
   raw=dump(v)
   if len(raw)>=160:
    h=hashlib.sha256(raw.encode()).digest()
    ref=merged.get(h)
    if ref is not None:
     token={'$merpData':ref}
     if len(dump(token))<len(raw):stats['data_refs']+=1;return token
    if allowpool and len(raw)>=256 and counts[h]>1:
     if h not in poolmap:
      # Pool entries are encoded without referring to themselves. Children may use existing or newly allocated pool slots.
      i=len(pool);poolmap[h]=i;pool.append(None);pool[i]=encode(v,False)
     stats['pool_refs']+=1;return {'$merpValue':poolmap[h]}
  if isinstance(v,dict):
   assert '$merpData' not in v and '$merpValue' not in v
   return {k:encode(x) for k,x in v.items()}
  if isinstance(v,list):return [encode(x) for x in v]
  return v
 catalog={'schemaVersion':1,'pack':name,'datasets':allowed,'values':pool,'sources':{}}
 for k,s in entries.items():catalog['sources'][k]=encode(s)
 def decode(v,seen=()):
  if isinstance(v,dict):
   if '$merpData' in v:
    d,*p=v['$merpData'];x=data[d]
    for k in p:x=x[k]
    return x
   if '$merpValue' in v:
    i=v['$merpValue'];assert i not in seen;return decode(pool[i],seen+(i,))
   return {k:decode(x,seen) for k,x in v.items()}
  if isinstance(v,list):return [decode(x,seen) for x in v]
  return v
 for k,s in entries.items():assert dump(decode(catalog['sources'][k]))==dump(s),k
 file=target/(name+'.json');file.write_text(dump(catalog),encoding='utf8')
 before=sum(x.stat().st_size for x in path.glob('*.json'));after=file.stat().st_size
 print(name,len(entries),before,after,dict(stats),allowed,flush=True)
 summary.append((name,len(entries),before,after,dict(stats)))
print('TOTAL',sum(s[1] for s in summary),sum(s[2] for s in summary),sum(s[3] for s in summary))
assert sum(s[1] for s in summary)==247, 'Unexpected source inventory; review release mapping'
assert len(summary)==7
