import csv, json, statistics as st
from pathlib import Path
d=Path('evidence')
out=Path('delivery')
out.mkdir(exist_ok=True)
def read(pattern):
 return [json.loads(line) for path in sorted(d.glob(pattern)) for line in path.read_text().splitlines() if line]
def write(name,rows):
 assert rows
 with (out/name).open('w',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for x in rows for k in x)))
  w.writeheader();w.writerows(rows)
farm={v:read('farm-'+v+'-*.jsonl') for v in ['live','tuned']}
def key(row):return tuple(row[k] for k in ['seed','map','job','stage'])
assert len(farm['live'])==len(farm['tuned'])==112, [len(x) for x in farm.values()]
assert {key(x) for x in farm['tuned']}=={key(x) for x in farm['live']}
boss={}
for v in ['live','tuned']:
 boss[v]={(r['kind'],r['lineup'],r['seed']):r for r in read('boss-'+v+'-*.jsonl')+read('boss-recheck-'+v+'.jsonl')+read('eremes-final-'+v+'-*.jsonl')}
 assert len(boss[v])==19,len(boss[v])
 assert not any('error' in x for x in boss[v].values())
write('32-minute-farm-trials.csv',[dict(build=k,**r) for k,v in farm.items() for r in v])
write('Native-boss-runs.csv',[dict(build=k,**r) for k,v in boss.items() for r in v.values()])
summary=[]
for v,rows in farm.items():
 for route in list(dict.fromkeys(x['map'] for x in rows)):
  for stage in ['old','on']:
   a=[x for x in rows if x['map']==route and x['stage']==stage]
   summary.append(dict(build=v,map=route,stage=stage,samples=len(a),medianKills=st.median(x['kills'] for x in a),medianHP=st.median(x['hp'] for x in a),medianSP=st.median(x['sp'] for x in a),medianNetZeny=st.median(x['pocketNet'] for x in a),medianMaterials=st.median(x['materialItems'] for x in a),downs=sum(x['downAt'] is not None for x in a),redStockouts=sum(x['redEmptyAt'] is not None for x in a),strictHigherGearRuns=sum(x['firstUpgradeAt'] is not None for x in a)))
write('Farm-summary.csv',summary)
for r in summary:
 print(json.dumps(r))
offline=json.loads((d/'offline-tuned-basic.jsonl').read_text())
assert offline['hours']==4 and offline['parity'] is True
(out/'Offline-checkpoint-parity.json').write_text(json.dumps({'tunedBasic':offline,'liveBasic':read('offline-live-basic.jsonl'),'tunedUpgraded':read('offline-tuned-upgraded.jsonl')},indent=2)+'\n')
