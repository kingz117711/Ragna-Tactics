import csv, glob, json, statistics as stat
from pathlib import Path
d=Path('review-data')
out=Path('delivery')
out.mkdir(exist_ok=True)
def data(pattern):
    return [json.loads(l) for file in sorted(glob.glob(str(d/pattern))) for l in Path(file).read_text().splitlines() if l]
def write(name,rows):
    if not rows:return
    with (out/name).open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(dict.fromkeys(k for x in rows for k in x)))
        w.writeheader();w.writerows(rows)
c=json.loads((d/'calibration.json').read_text())
tuned=[x for x in c if x['level']>=30 and x['roleProbeCount']>=3]
write('All-maps-and-monsters.csv',[{k:v for k,v in x.items() if k!='samples'} for x in c])
write('Cast-breakpoints.csv',[dict(map=x['map'],monster=x['kind'],level=x['level'],job=a['job'],gear=a['stage'],weapon=a['weapon'],basic=round(a['hits']*x['unit']),skill=a['skill'] and a['skill']['id'],cast=a['skill'] and round(a['skill']['total']*x['unit']),mobHp=x['tunedHP']) for x in c for a in x['samples']])
ro={v:{(x['job'],x['level']):x for x in data('roster-'+v+'-*.jsonl')} for v in ['live','tuned']}
write('Roster-damage.csv',[dict(job=k[0],level=k[1],map=a['map'],monster=a['kind'],weapon=a['weapon'],refine=a['refine'],liveBasic=a['basic'],tunedBasic=b['basic'],liveDPS=a['dps'],tunedDPS=b['dps'],liveCasts=json.dumps(a['casts'],separators=(',',':')),tunedCasts=json.dumps(b['casts'],separators=(',',':'))) for k,a in ro['live'].items() if (b:=ro['tuned'].get(k))])
f={v:data('v4/farm-'+v+'-*.jsonl') for v in ['live','tuned']}
write('Adjacent-map-farming.csv',[dict(build=v,**x) for v,rows in f.items() for x in rows])
a={v:data('acolyte-'+v+'.jsonl') for v in ['live','tuned']}
write('Acolyte-SP.csv',[dict(build=v,**{k:i for k,i in x.items() if k!='mode'}) for v,rows in a.items() for x in rows])
q={'live':data('boss-live.jsonl'),'tuned':data('boss-candidate.jsonl')}
write('Dedicated-boss-runs.csv',[dict(build=v,**{k:(json.dumps(i) if isinstance(i,list) else i) for k,i in x.items()}) for v,rows in q.items() for x in rows])
l={v:data('final-long/'+v+'-*.jsonl') for v in ['live','tuned']}
write('Endgame-upgrade-runs.csv',[dict(build=v,**x) for v,rows in l.items() for x in rows])
m=data('smoke-*.jsonl')
write('All-map-smoke.csv',m)
ledger=json.loads((d/'skills-ledger.json').read_text())
write('Skill-policy-ledger.csv',ledger)
def med(xs):return stat.median(xs) if xs else None
def fm(level,index,stage,key):
 return {v:med([r[key] for r in rows if (r['level'],r['index'],r['stage'])==(level,index,stage)]) for v,rows in f.items()}
metrics={
 'maps':len({x['map'] for x in c}),'tunedMaps':len({x['map'] for x in tuned}),'speciesLanes':len(c),'retunedSpeciesLanes':len(tuned),
 'bestNormalMin':min(x['normalBest'] for x in tuned),
 'oldCastMedian':med([x['oldCastMedian'] for x in tuned]),'onCastMedian':med([x['onCastMedian'] for x in tuned]),
 'twoCastShare':stat.mean(x['onTwoCastRate'] for x in tuned),
 'roster':{v:len({x['job'] for x in rows.values()}) for v,rows in ro.items()},
 'Ranger':{v:{str(l):rows[('ranger',l)] for l in [100,150]} for v,rows in ro.items()},
 'farms':{v:len(rows) for v,rows in f.items()},
 'Hive':{s:{k:fm(38,2,s,k) for k in ['kills','hp','sp','netZeny']} for s in ['old','on','up']},
 'Nogg':{s:{k:fm(100,2,s,k) for k in ['kills','hp','sp','netZeny']} for s in ['old','on','up']},
 'Crucible':{s:{k:fm(150,2,s,k) for k in ['kills','hp','sp','netZeny']} for s in ['old','on','up']},
 'smokeRuns':len(m),'smokeMaps':len({x['map'] for x in m}),'downs':sum(x['down'] for x in m),
 'upgradeEvents':{v:{map:[len(c:= [x for x in rows if x['map']==map and x['stage']=='old']),sum(x['firstUpgrade'] is not None for x in c)] for map in ['biolabs-vanguard','biolabs-crucible']} for v,rows in l.items()},
 'skills':len(ledger),'sourcedSkills':sum(x['publisherSource'] is not None for x in ledger)}
(out/'Review-numbers.json').write_text(json.dumps(metrics,indent=2))
print(json.dumps(metrics))
