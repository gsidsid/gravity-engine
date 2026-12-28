from folio import sheet,source,sites,ports,json
titles=['Range','Frost','Copper']
names=['range','frost','copper']
row=lambda key,caps:[(64,n+'-'+key,t) for n,t in zip(names,caps)]
sheet('trunk','Highway to the port','Flight client   /   64     Approaches and suspension works before the new gantries. Exact day and weather from each city.','HOMEWORLD     /     A1',[
 row('orbital',['Across the valley','Between inhabited shelves','West of the foundry']),
 row('suspension',['Cable anchorages','Suspension over the ice','Switching towers']),
 row('mergers',['Distributor and lift houses','The crossing at grade','Feeder from the south']),
 row('signal',['High approach','Through the outer district','Approach over the rust belt']),
 [(64,'range-departure','The return lift over the canopy'),(64,'frost-departure','Sheltered boarding level'),(64,'copper-transfer','Freight deck in the cage')]
])
captions=dict(hire='Hire car',estate='Utility wagon',tractor='Heavy tractor',shuttle='District shuttle',reefer='Cold chain van',sweeper='Street sweeper')
rows=[]
for tag in ['hire','reefer','shuttle','convoy']:
 cells=[]
 for site in sites:
  name='fleet-'+tag
  p=json.loads((source/'68'/site/(name+'.json')).read_text())
  assert p['detail']==2 and p['lensRestored'] and p['workerWaits']>0
  cells.append((68,name,captions.get(p['body'],p['body'])+'   /   '+('street' if p['lane']=='street' else 'highway')))
 rows.append(cells)
sheet('traffic','At road level','Flight client   /   68     Baseline with the detailed vehicle body resident. Paint, running gear and gantry changes follow this pass.','HOMEWORLD     /     ROAD FLEET',rows)
