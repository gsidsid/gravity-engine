from folio import sheet
names=['range','frost','copper']
def row(n,key,caps):
    if isinstance(key,str):key=[key]*3
    if isinstance(caps,str):caps=[caps]*3
    return [(n,t+'-'+k,cap) for t,k,cap in zip(names,key,caps)]
sheet('arteries','Port approaches','Game captures from the same alignment pass. Road lamps and backlit signs are in a later pass.','HOMEWORLD     /     ROAD ACCESS',[
 row(80,'suspension',['Stay cables and anchor frame','Ice gallery and compression ribs','Exposed girder and transfer towers']),
 row(80,'orbital','At the inner ring'),
 row(80,'mergers','Highway interchange'),
 row(80,'car-transfer','Vehicle transfer'),
 row(80,'fork','Route from the district')
])
sheet('streetscene','At the kerb','Street repairs, pavement and traffic controls. Each frame keeps the original light and weather.','HOMEWORLD     /     STREET WORKS',[
 row(83,['works-mains','works-rail','works-feeder'],['Pipe work','Barrier replacement','Feeder renewal']),
 row(83,['crews-drain','crews-mains','crews-paving'],['Drainage','Heating main','Surface repairs']),
 row(83,'intersection','Intersection'),
 row(83,'zebra','Pedestrian crossing'),
 row(83,'median','Road studs and paint'),
])
sheet('connecting','From the pad to the city','The local shuttle stands and the first public transfer level of each port. All frames are from the flight client.','HOMEWORLD     /     CONNECTIONS',[
 row(84,'taxi-basin','High landing stands'),
 row(84,'taxi-high-quarter','Liftcraft and ground access'),
 row(84,'airlock','Link to the station'),
 row(84,'transfer','P1 transfer'),
 row(84,'concourse','Concourse'),
])
sheet('gantries','After dark','In-game exposures from the first road lighting pass. Further changes to haze, windows and signs follow these frames.','HOMEWORLD     /     A1',[
 row(85,'gantry','Lane lighting'),
 row(85,'crew','Surface and parapet'),
 row(85,'toll-in','Toll readers'),
 row(85,'security-in','Security lanes'),
 row(85,'repairs','Work zone')
])
