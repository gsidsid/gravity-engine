// A private Vite preview of the current sandbox. Only the camera is
// positioned for these photographs. The game owns streaming, weather,
// materials and detail selection. All files and cache stay beside this script.
import {tour} from './locations.mjs'
import {createServer} from '../../apps/web/node_modules/vite/dist/node/index.js'
import {chromium} from '../../apps/web/node_modules/playwright/index.mjs'
import {fileURLToPath} from 'node:url'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('../../apps/web',import.meta.url))
const [mission='dustport',folder='test']=process.argv.slice(2)
const {liftLens,liftViews}=process.env.LIFTS?await import('./liftviews.mjs'):{}
const {fleetViews,fleetAim,fleetSource}=process.env.FLEET?await import('./fleetlens.mjs'):{}
const tag=mission==='dustport'?'badlands':mission==='snowport'?'ice':'alpine'
const site=JSON.parse(readFileSync('plans/atlas11-'+mission+'.json')).site.capital
const [east,south,deck,,c,s]=site.gate
const [W,H]=[+(process.env.W||1440),+(process.env.H||810)]
const linux=process.platform==='linux'
const software=linux || process.env.SWIFTSHADER==='1'
const prefetch=software&&process.env.PREFETCH==='1'&&!!process.env.MODEL_LOG&&!process.env.FLEET
const view=([a,b,p])=>[east+a*c+p*s,b+deck,south-a*s+p*c]
const point=(name,from,at,fov=.81)=>({name,from,at,fov})
const gate=(name,from,at,fov)=>point(name,view(from),view(at),fov)
const deckView=(name,from,at,fov)=>({...gate(name,from,at,fov),metric:true})
function motorway(r){
  const [[x,y,z,id],[X,Y,Z]]=r
  const w=site.wards[id-1],base=w[4]
  const place=([a,b,p])=>[x+a*w[6]+p*w[7],y+b,z-a*w[7]+p*w[6]]
  return [
    point('viaduct',place([187,53,74]),place([5,-16,0]),.85),
    point('upper-gate',place([70,7.11,5]),place([7,3,1]),.631),
    point('car-lifts',place([32,base-y+11,.2]),place([6.9,base-y+12,1]),1.132)
  ]
}
const pick=site.motorways.filter(a=>a[0][4]===2&&a[0][1]-site.wards[a[0][3]-1][4]>54).sort((a,b)=>Math.hypot(a[0][0],a[0][2])-Math.hypot(b[0][0],b[0][2]))[0]
const plans=[
 ...(tag==='badlands'?[
   {...point('c4-skin',[-3980,1350,419],[-3550,260,869],.924),metric:true},
   {...point('c4-deck',[-3650,413,423],[-3530,248,636],.922),metric:true},
   {...point('c4-slide',[-3741,391,263],[-3523,242,441],.82),metric:true},
   {...point('c4-north',[-3990,475,-1040],[-3550,298,44],.872),metric:true},
   {...point('c4-ribs',[-3774,548,417],[-3703,423,596],.788),metric:true},
   {...point('c4-lids',[-3618,482,377],[-3486,431,558],.905),metric:true},
   {...point('c4-baffle',[-3637,613,744],[-3501,430,836],.871),metric:true},
   {...point('c4-front',[-3810,539,-567],[-3630,315,9],.866),metric:true},
   {...point('c4-south',[-3170,545,3010],[-3550,303,1954],.893),metric:true},
   {...point('crane-return',[-4237.39638284,568,-745.4774595],[-4132.933116,467.76,-553.9558963],.898),metric:true}
 ]:tag==='ice'?[
   {...point('f4-north',[2780,609,-4500],[3020,341,-3510],.944),metric:true},
   {...point('f4-lift',[3197,498,-3815],[3056,341,-3534],.817),metric:true},
 ]:[]),
 deckView('parcels-aisle',[-136,2.2,159],[-141,2.82,139],.75),
 deckView('hot-meal',[-39,2.16,157],[-34,2.45,139],.7),
 deckView('forecast-desk',[28,1.84,157],[35,2.9,139],.733),
 deckView('care',[139,2.25,159],[135,2.84,139],.704),
 deckView('glancing',[155,69,250],[18,24,137],.632),
 gate('parcels',[-134,2.3,154],[-136,2.9,139],.84),
 gate('provisions',[-36,2.15,153],[-37,2.94,139],.84),
 gate('forecast',[34,2.38,154],[35,2.78,139],.84),
 gate('equipment',[132,2.61,158],[135,3.4,139],.84),
 gate('row-west',[-120,3.16,170],[-139,4.2,139],.722),
 gate('row-east',[110,4.1,191],[140,3,136],.641),
 gate('walk-in',[-55,2.1,160],[-19,3.31,140],.87),
 gate('face',[-24,34,251],[-3,29,145],.742),
 gate('desk',[-46,26,202],[11,35,132],.733),
 gate('cold-start',[-49,3.4,175],[-60,3,155],.86),
 gate('cases',[-92.3,1.71,153.7],[-98.78,1.37,144.4],.805),
 gate('departure',[4.82,1.82,159.2],[-3.25,1.41,148.04],.837),
 gate('route',[101.4,1.71,154.49],[93.2,1.81,144.4],.83),
 gate('departure-wide',[-5.7,3.8,184],[0,4.3,151],.718),
 gate('lobby',[-86,4.1,184],[-100,4.2,145],.676),
 gate('check-in',[123,4.8,172],[93,4.4,147],.711),
 gate('counterline',[86,2.67,169],[56,2.4,150],.828),
 gate('reclaim',[-49,3.4,175],[-60,3,155],.86),
 gate('concourse',[84,16,218],[64,22,148],.78),
 gate('express',[72,3.1,172],[64,3.3,154],.86),
 gate('circuits',[37,25.5,275],[0,23,141],.82),
 deckView('utility-high',[297,22,391],[325,11.7,341],1.04),
 deckView('utility-low',[-307,13.1,309],[-325,11.8,348],1.08),
 deckView('utility-apron',[218,70,483],[314,11.8,344],.783),
 deckView('approach-control',[39.3,107.284,676],[4,125,96],.576),
 deckView('lineup',[-266.42,80,468],[7.5,116.23,103],.756),
 deckView('mist-trap',[-190,158,198],[-135,161,80],.789),
 deckView('settling-lip',[1258,116,900],[1375,-61,130],.79),
 deckView('wash-screen',[1164,-93,467],[1282,-80,136],.742),
 deckView('wash-return',[1743,-71,367],[1592,-82,148],.763),
 deckView('wash-returns',[1512,-18,410],[1390,-80,153],.8),
 deckView('jack-chase',[1670,-79,316],[1590,-64,135],.816),
 deckView('nameplate',[47.218,114.267,179.353],[-3.25,127,97.4],.608),
 deckView('roofwalk',[61,79,359],[-6.7,13.6,234],.668),
 deckView('arcade-left',[-66,31.7,239],[2,16.02,229.6],.917),
 deckView('overwalk',[3.3,43,164],[-1.6,17.14,236.8],.832),
 deckView('vault-line',[1.8,2.35,268.3],[1.3,14.2,244.1],.99),
 deckView('drain-shoe',[-43.6,2.85,232.9],[-34.65,5.4,220.49],.93),
 deckView('thermal',[-5.3,2.28,264.7],[1.3,10.89,239.8],1.01),
 deckView('recesses',[-45.6,3.15,294.4],[-31.2,8.34,279.3],.959),
 deckView('sand-bleed',[-8,2.63,261],[1,11.7,245],.94),
 deckView('dry-riser',[-43,2.47,238],[-31,8.55,218],.86),
 deckView('ceiling-aisle',[-6.7,2.385,288],[1,11.3,233.42],.898),
 deckView('knock-out',[-28.4,2.2,302.3],[-17.1,11.5,288.3],.959),
 deckView('nave',[11.7,3.04,211],[.66,12.46,239.39],.971),
 deckView('wayfinding',[24.13,1.78,211.35],[24.817,2.04,205.45],.767),
 deckView('bag-scale',[25.33,1.836,279.89],[24.715,1.99,273.56],.731),
 deckView('gauge',[-24.37,1.72,212.86],[-24.815,2.06,205.81],.76),
 deckView('claims',[-24.58,1.74,281.04],[-24.72,2.024,273.66],.765),
 deckView('cargo-train',[13.56,1.995,263.41],[24.793,1.95,270.12],.705),
 deckView('cargo-rear',[26.785,1.706,258.245],[24.69,1.833,266.062],.782),
 deckView('west-screen',[-17.922,1.885,218.5],[-24.35,1.79,205.69],.668),
 deckView('carousel',[-25.428,1.61,260.61],[-24.79,1.518,266.368],.785),
 deckView('scan',[-23.715,1.76,192.988],[-24.828,1.662,198.28],.793),
 deckView('tap',[-20.19,1.767,215.385],[-25.12,1.89,206.2],.779),
 deckView('conveyor',[-30.755,1.803,282.396],[-24.821,1.881,274.106],.813),
 deckView('return-belt',[-19.35,2.12,255.9],[-24.815,1.84,266.35],.813),
 deckView('document-check',[29.15,1.765,213.52],[25.13,1.69,206.3],.866),
 deckView('drop-hatch',[-30.8,1.84,190.9],[-24.78,1.92,198.7],.84),
 deckView('transfer-desk',[19.85,1.93,283.6],[24.815,2.11,274.16],.775),
 deckView('pier-near',[-23.7,2.28,254],[-30.98,9.41,275.383],.992),
 deckView('first-light',[31.75,2.71,194.63],[2.79,9.425,270.87],.764),
 deckView('ticketing',[1.74,2.7,299],[.8,7.43,188],.89),
 deckView('outer-hall',[-54.5,3.2,308],[-32,9.43,211],.828),
 gate('pads',[0,572,589],[0,0,349],.776),
 gate('port-pad',[-201,202,403],[-196,0,353],.863),
 gate('heel',[1042,67,292],[1001,-17,-71],.83),
 gate('west-heel',[-868,102,385],[-984,-2,-63],.78),
 gate('onward',[-264,215,751],[54,14,248],.944),
 gate('hangar-high',[1149,1181,-1136],[80,222,-105],.885),
 gate('apron-high',[27,499,524],[23,0,334],.78),
 gate('end-berth',[4,13,481],[-199,8,232],.984),
 deckView('overstreet',[-129,-283,843],[0,-304,291],.723),
 deckView('lower-name',[46,-307,tag==='alpine'?443:703],[0,-318,tag==='alpine'?255:510],.753),
 deckView('outboard',[-161,27,213],[-140,30,146],.778),
 deckView('outboard-east',[161,27,213],[140,30,146],.778),
 deckView('storm-lock',[-119,19.5,180],[-141,30,147],1.032),
 deckView('dispatch-front',[117,51,351],[55,32,152],.627),
 deckView('dock-long',[440,173,2340],[0,146,143],.702),
 gate('soffit',[-24,-198,645],[52,-127,302],.84),
 gate('grand',[-1412,1037,3556],[21,74,-472],.688),
 gate('panorama',[1926,754,2282],[52,137,-529],.811),
 ...(tag==='ice'?[
    deckView('massif',[-1941,353,763],[-1196,248,-1120],.83),
    deckView('eaves',[-1472,435,-673],[-1575,458,-1121],.687),
    deckView('cyclone',[-1747,544,-849],[-1557,467,-1098],.874),
    deckView('snow-room',[-1649,462,-965],[-1598,472,-1089],.682),
    deckView('ice-glass',[-1589.1,463,-1033],[-1596.52,471,-1097],.806),
    deckView('met',[-1548,405,-986],[-1576,418,-1065],.755),
    deckView('guardwalk',[-1512,446,-1042],[-1490.4,443.5,-1098],.58),
    deckView('optic-hood',[-1640,431,-994],[-1669.27,422.5,-1052],.582),
    deckView('storm-eye',[-1697,425,-997],[-1669.08,425,-1051],.712),
    deckView('ridgeline',[-2586,751,-151],[-1313,444,-1328],.809),
    deckView('gorge',[-2268,507,-2113],[-1475,268,-1513],.838),
    deckView('ice-axis',[0,343,435],[0,343,-180],.83),
    deckView('headworks',[235,476,712],[-17,506,3],.85),
    deckView('drains',[-235,582,231],[-146,576,59],.69),
    deckView('inlet',[227,526,177],[125,539,64],.68),
    deckView('pressure',[35,529,263],[-9,529,51],.69),
    deckView('seal',[-141,512.3,145],[-70,525,56],.806),
    deckView('relief',[-15,544,176],[-9,543.9,13],.63),
    deckView('pressure-back',[76,545,-288],[-16,528,-52],.77),
    gate('survey-flight',[-1120,236,1140],[-1060,177,-862],.79),
    gate('signal-box',[-1185,139,-662],[-1060,180,-864],.715),
    gate('lifting-shoes',[-1837,69,-695],[-1693,94.72,-900],.72),
    gate('trap',[-393,37,-807],[-486,59.8,-966],.746),
    deckView('cutwater',[-1356,401,-493],[-1268,293,-1111],.85),
    deckView('reservoir',[-1054,377,-911],[-1114,399,-1123],.731),
    deckView('air-riser',[-1034,444,-910],[-1110,430,-1150],.758),
    deckView('intake-roof',[-1586,565,-991],[-1646.5,529,-1061],.789),
    deckView('ledge-west',[-1524,471,-1063],[-1623,474,-1092],.677),
    deckView('side-return',[-924,464,-1041],[-1110,446,-1197],.675),
    deckView('heat-gallery',[-1078,452,-995],[-1114,458,-1167],.632),
    deckView('catch',[-1532,294,-776],[-1547,245,-1102],.795),
    deckView('snow-bridge',[-818,211,-846],[-660,208,-1155],.688),
    gate('vaults',[-1460,170,77],[-1030,72,-1130],1),
    gate('glacier',[-1007,-111,-1150],[-1090,-44,-1589],1),
    gate('stave',[-850,102,-718],[-798,70,-999],1),
    gate('threshold',[-1750,-98,-837],[-1593,-72,-1404],1),
    gate('express-ice',[-1660,-734,-513],[-1650,-677,-794],.94),
    gate('turn-ice',[-1338,-730,-940],[-1644,-688,-796],.789),
    gate('fault',[-25,-519,-1148],[-213,-488,-1546],.938),
    gate('rim',[-95,264,-2496],[-923,19,-1519],.907),
    gate('far-bank',[-1318,381,-2695],[-1213,-146,-1840],.949),
    gate('shale',[-1978,-756,-1212],[-2088,-727,-1138],.993),
    gate('cutting',[-1926,-711,-1211],[-2158,-548,-1225],1.014),
    gate('heel-ice',[-1926,-611,-541],[-1759,-605,-708],.9),
    gate('outfall',[-1489,-256,-1969],[-1472,-248,-1755],.871),
    gate('fan',[-367,-224,-1993],[-398,-228,-1746],.853),
    gate('vanes',[-1862,-239,-1913],[-1850,-236,-1763],.875),
    gate('backcut',[-1612,-490,-2520],[-1518,-453,-1970],.998),
    gate('moraine',[-2662,-460,-806],[-1861,-400,-1254],.919),
    gate('tooth',[-1593,-520,99],[-1677,-511,-648],.796),
    gate('brine',[-2007,-287,-182],[-1824,-267,-514],.799),
    gate('condensers',[-985,-452,64],[-1170,-311,-518],.83),
    gate('circulation',[-246,-359,-222],[-477,-305,-619],.779),
    gate('supply',[-639,-157,-1146],[-683,-169,-1256],.811),
    gate('ramp',[-1703,-137,-591],[-1656,-124,-1449],.836),
    gate('near',[-1087,-106,-756],[-1048,-78,-1442],.909),
    gate('quarry',[-2477,-385,-22],[-1266,-211,-1187],.95),
    gate('gully',[-1424,623,-2798],[-1294,160,-972],.847),
    gate('pump',[-960,504,-794],[-1097,477,-1293],.791),
    gate('west-gate',[-1591,45,168],[-1640,-51,-974],.742),
    gate('west-stop',[-1511,-101,-1089],[-1672,-28,-1462],.78),
    gate('flight-gate',[-1116,104,51],[-1059,51,-931],.83),
    gate('flight-stop',[-1064,-75,-1147],[-1061,-20,-1594],.776),
    gate('cold-gate',[-574,26,-236],[-523,-32,-1035],.742),
    gate('cold-stop',[-592,-98,-1134],[-545,-44,-1398],.86),
    gate('porters',[-1582,-115,-1272],[-1461,-92,-1372],.931),
    gate('lookout',[-1072,-96,-1289],[-1192,-74,-1361],1.0),
    point('cryo',[-1700,938,517],[-2151,941,549],.82),
    point('pallet',[-2123,904,1513],[-2604,918,1652],.94),
    point('flight-lock',[-2234,925,950],[-2695,961,1096],1.01),
    gate('court',[-1322,169,1090],[-807,71,-1067],.73)
  ]:tag==='alpine'?[
    deckView('portico-west',[-257,521,1327],[-2,397,17],.888),
    deckView('lantern',[-23,472,747],[0,477,17],.753),
    deckView('high-slot',[112,432,387],[-22,490,0],.832),
    deckView('insill',[-21,385,226],[5,583,0],.847),
    deckView('underspan',[47,535,4],[21,603,-37],.969),
    deckView('bearing-sill',[6,377,-44],[57,296,25],.822),
    deckView('pilot-view',[0,442,-162],[7,429,700],.849),
    gate('liftshop',[-1035,162,-526],[-1178,176,-832],.73),
    gate('arrivals',[-935,161,-578],[-789,174,-818],.78),
    gate('arrest',[-987,165,-653],[-988,215,-1058],.84),
    gate('railhead',[2434,319,-512],[1973,251,-694],.714),
    gate('manifest',[1082,434,308],[1091,432,-44],.893),
    gate('mail',[1702,264,-237],[1583,241,-692],.755),
    gate('hangar',[-1505,370,216],[-972,262,-864],.86),
    gate('carrier',[-970,213,-180],[-998,229,-1081],.84),
    gate('terminal-rear',[-746,319,-2071],[-440,208,-864],.869),
    gate('turbines',[-85,243,-1433],[-20,217,-977],.785),
    gate('incoming',[2100,716,-1527],[1481,285,-616],.891),
    gate('freight-sill',[-765,262,-1595],[-976,151,-1226],.79),
    gate('crew-platform',[1443,196,-690],[1392,195,-665],.84),
    gate('recovery',[1749,224,-646],[1603,223,-626],.79),
    gate('consist',[1578,202,-685],[1682,200,-743],.91),
    gate('crew-stop',[1472,211,-708],[1410,200,-660],.79),
    gate('baggage',[1338,197,-684],[1245,201,-693],.822),
    gate('belt',[1903,199,-698],[1994,199,-689],.839),
    gate('ferry',[733,393,-1410],[362,165,-861],.819),
    gate('embankment',[1292,521,-1197],[930,316,-700],.899),
    gate('crewcar',[1624,253,-672],[1428,217,-631],.912),
    gate('counter',[1500,505,631],[1210,349,-218],.858),
    gate('truss',[2391,457,-11],[1534,237,-849],.776),
    gate('reciprocal',[-354,809,-766],[0,623,-99],.69),
    gate('radome',[128,734,-289],[41,710,-66],.777),
    gate('horizon',[-89,715,-181],[-18,687,-71],.834),
    gate('inland',[-321,338,-677],[0,287,-75],.854),
    gate('quayside',[2165,741,-1955],[460,136,-481],.87),
    gate('crown',[-1560,865,-174],[-968,421,-903],.817),
    gate('grilles',[-1295,677,-494],[-1273,440,-794],.692),
    gate('purge',[-646,598,-635],[-720,437,-771],.779),
    gate('extraction',[-653,474,-729],[-733,441,-783],.828),
    gate('rooflights',[-1063,567,-531],[-996,437,-809],.753),
    gate('cables',[-876,473,-726],[-814,434,-794],.893),
    gate('transfer-yard',[-544,521,-148],[-41,146,-732],.82),
    gate('traverser',[-13,573,-665],[-8,134,-742],.755),
    gate('lift-leaves',[-420,268,-620],[-283,134,-771],.898),
    gate('table',[-482,191,-543],[-276,136,-703],.698),
    deckView('fork-main',[74,-160,681],[46,-134,440],.918),
    deckView('fork-shoe',[86,-143,503],[41,-117,454],.873),
    deckView('fork-edge',[-11,-174,541],[66,-166,451],.781),
    deckView('upper-bridge',[84,200,341],[14,178,96],.801),
    deckView('review-walk',[-90,117,222],[-21,143,90],.711),
    deckView('control-square',[15,142,421],[0,158,92],.742),
    deckView('duty-control',[57,126.5,148],[5,124.7,90],.81),
    deckView('high-catch',[129,197,172],[64,190,88],.817),
    deckView('landing-control',[-47,148,187],[6,173,99],.827),
    deckView('control-incline',[18,67,298],[-12,158,84],.914),
    gate('forecourt',[-1737,862,937],[-305,174,-599],.956)
  ]:[
    deckView('copper-transfer',[171,495,222],[143,472,13],.731),
    deckView('press-rim',[131,519,98],[145,473,15],.856),
    deckView('skip-shoe',[157,436,79],[175,429,43],.891),
    deckView('slot-distance',[221,461,672],[143,497,-15],.816),
    deckView('billets',[163,470,96],[143,462,35],.932),
    deckView('access-line',[154,478.63,77],[143,472.11,43],.701),
    deckView('ceramic-trays',[125,447,56],[143,448,32],.888),
    deckView('crosshead',[114,485,109],[146,483,40],.876),
    deckView('guide-wheels',[68,634,235],[143,542,-2],.97),
    gate('ore-lift',[-267,245,380],[-151,252,51],.765),
    gate('quench',[410,411,520],[146,393,62],.858),
    gate('shuttle',[-84,85,223],[-94,79,133],.682),
    gate('hoist',[33,256,276],[-147,269,46],.943),
    deckView('goliath',[-1302,604,1118],[-1445,538,-135],.82),
    deckView('trusswork',[-1370,648,150],[-1525,681,-82],.907),
    deckView('west-leg',[-2164,377,144],[-1819,398,-137],.884),
    deckView('climber',[-1892,441,35],[-1820,454,-33],.81),
    deckView('heavylift',[-2066,656,1037],[-1445,310,-99],.947),
    deckView('pilot-lattice',[-1445,678,180],[-1445,678,-160],.914),
    deckView('cableways',[-1157,810,-791],[-1431,539,-131],1.069),
    gate('landing-crane',[-231,88,312],[-134,149,97],.854),
    gate('feeders',[141,305,239],[134,259,78],.863),
    gate('furnace',[52,108,278],[135,136,84],.811),
    gate('winch',[-993,73,-249],[-1015,25,-351],.857),
    gate('repairs',[-1717,67,343],[-1766,20,218],.899),
    gate('drums',[-1174,79,329],[-1125,25,225],.834),
    gate('freight-lift',[-1321,-193,369],[-1168,-137,139],.928),
    gate('ballast',[-1358,-87,91],[-1727,-141,49],.81),
    gate('manifold',[-1640,-146,126],[-1714,-175,-59],.951),
    gate('mouth',[-1583,-136,1025],[-1430,-197,212],.808),
    gate('return',[-2394,-86,479],[-1905,-165,58],.84),
    gate('line',[-1318,-210,470],[-1291,-304,168],.854),
    gate('liner',[-1293,-295,353],[-1335,-307,269],.88),
    gate('certification',[-1278,-271,-75],[-1355,-303,-203],.81),
    gate('engines',[-1386,-90,562],[-1516,-222,188],.893),
    gate('bulkhead',[-1484,-92,-458],[-1506,-226,-255],.975),
    gate('assembly',[-1243,86,103],[-1522,-242,-53],1.06),
    gate('bridge',[-1420,235,572],[-1460,197,-135],.74),
    gate('trench',[-1645,18,971],[-1452,-103,-246],.859),
    gate('spreader',[-1390,106,27],[-1574,104,-134],.916),
    gate('compressor',[1124,184,337],[1263,117,-12],.904),
    gate('mill',[737,441,146],[1339,199,-308],.978),
    gate('diagonal',[-1931,638,980],[-870,38,-138],.956)
  ]),
 gate('platform',[-1813,963,2210],[-754,98,-650],.85),
 gate('tender',[-1531,-125,-37],[-1613,-146,-743],.811),
 gate('flue',[126,478,291],[143,506,-21],.816),
 gate('foreman',[-461,434,788],[48,414,-14],.84),
 gate('exhaust',[-322,680,198],[-141,514,-20],.807),
 gate('envelope',[2401,1374,3920],[0,98,-493],.662),
 gate('slip',[-1163,391,1537],[46,303,-45],.705),
 gate('dayroom',[22,530,853],[-5,654,-6],.723),
 gate('east-bank',[508,137,584],[650,25,49],.776),
 gate('west-bank',[-430,142,518],[-660,31,-14],.74),
 gate('east-bay',[534,55,365],[592,34,72],.796),
 gate('west-bay',[-544,66,279],[-620,41,-3],.842),
 gate('estuary',[1260,1038,3870],[40,153,-343],.701),
 gate('lowline',[-413,-281,1285],[-548,-282,-530],.816),
 gate('crosswind',[-849,743,2472],[-281,360,-413],.727),
 gate('across-deck',[1610,504,1312],[95,312,-334],.819),
 gate('district',[643,625,1895],[1,278,20],.834),
 gate('apron',[168,214,763],[58,74,85],.936),
 gate('command',[108,93,546],[-66,114,78],.672),
 gate('handover',[-72,16,337],[-131,6,220],.444),
 gate('board',[-36,8.6,392],[.5,8,293],.644),
 gate('east',[305,114,541],[560,15,92],.804),
 gate('freight',[-221,96,543],[-543,4,104],.767),
 gate('below',[487,-198,925],[145,-107,99],.946),
 ...(pick?motorway(pick):[]),
 ...(mission==='dustport'?[
   point('drive',[-540,849,-2773],[-845,794.386,-2719],.779),
   point('ampoules',[3240,966,-164],[3103.53,917,130.575],.749),
   point('city',[1665,968,3119],[1562,765,3985],.821)
 ]:[])
]
if(process.env.WARDS) {
  const file=tag==='alpine'?'range':tag==='ice'?'frost':'copper'
  const work=JSON.parse(readFileSync(file+'views.json'))
  const first=+(process.env.WARD_FIRST||0),last=+(process.env.WARD_LAST||work.length)
  for(const [key,from,at,fov] of work.slice(first,last))
    plans.push(deckView(key,from,at,fov))
}
let list=process.env.VIEWS?process.env.VIEWS.split(',').map(v=>plans.find(p=>p.name===v)).filter(Boolean):plans
if(process.env.WARDS) {
 const file=tag==='alpine'?'range':tag==='ice'?'frost':'copper'
 list.push(...plans.filter(p=>p.name.startsWith(file+'-')&&!list.includes(p)))
}
if(process.env.PLAN){
 const recorded=JSON.parse(readFileSync(process.env.PLAN))
 list=recorded.list??recorded
}
if(!list.length||list.some(cam=>!cam?.from||!cam.at))throw Error('Unavailable camera. Check the requested mission and view names.')
const stamp=Date.now(), log=(...a)=>console.log(Math.round((Date.now()-stamp)/1000),...a)
mkdirSync(folder,{recursive:true})
writeFileSync(folder+'/camera.json',JSON.stringify({tag,W,H,gate:site.gate,motorway:pick?.[0],list},null,2))
let server,browser
try {
 server=await createServer({root,cacheDir:resolve('.cache'),server:{fs:{allow:[resolve('../..')]},port:0,strictPort:false,host:'127.0.0.1',hmr:false,watch:null},logLevel:'error',
 plugins:[{name:'city-review',enforce:'pre',transform(src,id){
 if(process.env.FLEET&&id.endsWith('/sandbox/urban/carriageways.ts'))return fleetSource(src)
 // A camera can reach an apron while a worker still bakes its fittings.
 // Record the selected draw, not the resolution that was requested.
 if(process.env.MODEL_LOG&&id.endsWith('/sandbox/urban/batches.ts')){
   if(!src.includes('  end(){'))throw Error('Unknown street lifecycle')
   const settle=process.env.SETTLE==='1'
   src=src.replace('  end(){',`  end(){
     globalThis.__surveyModels=()=>{
       const pending=[],active=[]
       for(const p of this.models.values()){
         if(p.count&&p.mesh&&p.mesh.isVisible)active.push([p.key,p.count/16,p.mesh.getTotalIndices()/3])
         else if(p.used===this.tick&&!p.mesh&&p.distance<=500)pending.push([p.key,Math.round(p.distance)])
       }
       return {pending,active,tick:this.tick,dirty:this.refresh,loading:this.loading?.key}
     }
     // Between frames on a software GPU, spend idle time draining
     // the same production queue, with all original thresholds intact.
     if(${settle}&&!this.reviewWake){
       this.reviewWake=true
       const drain=()=>{
         if(this.root.isDisposed()||!globalThis.__cityReview){this.reviewWake=false;return}
         if(this.loading?.distance<=500||this.backlog.at(-1)?.distance<=500){
           this.stream()
           setTimeout(drain,8)
         }else this.reviewWake=false
       }
       setTimeout(drain,12)
     }`)
   if(!process.env.FOOTPRINT)return src
 }
 if(process.env.FOOTPRINT&&id.endsWith('/sandbox/urban/batches.ts')){
   if(!src.includes('  end(){'))throw Error('New model lifecycle')
   return src.replace("  end(){",`  end(){
     globalThis.__streetBytes=()=>{
       const bins={}
       let eligible=0
       const scene=this.root.getScene()
       for(const p of this.models.values()){
         const m=p.mesh
         if(!m)continue
         const kind=p.key.split(' ')[0]+(p.transient?'*':'')
         if(p.mesh.isDisposed())throw Error('Stale slot '+p.key)
         const bin=bins[kind]??=[0,0,0,0]
         const geo=m.geometry
         let bytes=0
         for(const semantic of geo?.getVerticesDataKinds?.()??[]){
           const buffer=geo.getVertexBuffer(semantic)
           if(!buffer||buffer.getIsInstanced())continue
           bytes+=m.getTotalVertices()*buffer.byteStride
         }
         bytes+=(geo?.getTotalIndices?.()??0)*(m.getTotalVertices()>65535?4:2)+p.data.byteLength
         if(p.transient&&!p.count&&!p.placements&&p!==this.loading&&this.tick-p.used>8)eligible+=bytes
         bin[0]++
         bin[2]+=bytes
         if(p.count){bin[1]++;bin[3]+=bytes}
       }
       return {bins,eligible,tick:this.tick,n:scene.meshes.length,orders:this.backlog.length,
         heap:performance.memory?.usedJSHeapSize,limit:performance.memory?.jsHeapSizeLimit}
     }`)
 }
 if(id.endsWith('/sandbox/view/reveal.ts'))return src.replace('fail(e)',"console.error('REVEAL',e.stack||e);globalThis.__failure=String(e);fail(e)")
 if(liftLens&&id.endsWith('/sandbox/urban/motorways.ts')) {
   const marker='const links = interchange(paths,chunks,registration)'
   if(!src.includes(marker)||!src.includes('const cars = moving(time, eye)'))throw Error('Traffic anchors changed')
   return "import {stop as reviewStop} from '../citykit/lifts/ride.ts'\n"+src.replace(marker,marker+
     '\n globalThis.__liftLens=(cam,time)=>('+liftLens.toString()+')(cam,time,paths,links,chunks,reviewStop)\n'
   ).replace('const cars = moving(time, eye)','globalThis.__liftTime=time;const cars = moving(time, eye)')
 }
 if(process.env.CITYLIFE&&id.endsWith('/sandbox/urban/fittings.ts')){
   const legacy='  function yards(i: number) {'
   const line=src.includes(legacy)?legacy:'  function visit(i: number, eye: Eye) {'
   if(line!==legacy)src=src.replace(line,'  const plan=(i:number)=>furnish(city.wards[i],city,kit)\n'+line)
   if(!src.includes(line))throw Error('Furnishing survey changed')
   return src.replace(line,`  globalThis.__placemarks=()=>{
     const rows=[]
     const wards=city.wards.map((w,i)=>[Math.hypot(w[0],w[1]),i]).sort((a,b)=>a[0]-b[0])
     for (const [,i]of wards.slice(0,120)){
       const [x,z,u,v,y,,c,s,start,count]=city.wards[i],all=plan(i)
       const buildings=[]
       for(let k=start;k<start+count;k++)buildings.push(address(city,k))
       for(const {x:a,z:b,y:e,piece:p,turn}of all){
         if(!/^(orchard |marquee |pavilion|garden-|daily-life-|shopfront-|construction-|kiosk-|micro-transit-|rooftop-plant-|shelter|market|street-furniture-)/.test(p.id))continue
         const ca=c*cos[turn]-s*sin[turn],sa=s*cos[turn]+c*sin[turn]
         const loc=[x+a*c+b*s,z-a*s+b*c,p.width/2,p.depth/2,y+e,p.height,ca,sa]
         let clear=30
         function occlude(x,z,width,depth,angle,lo,hi) {
           if (lo>e+4.2||hi<e+1.32)return
           const dx=x-a,dz=z-b,q=dx*sin[turn]+dz*cos[turn],w=Math.abs(dx*cos[turn]-dz*sin[turn])
           const [u,v]=(angle+turn)%2?[depth,width]:[width,depth]
           if(q+v<=p.depth*.5||w>2.63+u)return
           clear=Math.min(clear,q-v)
         }
         for(const seat of all){
           if(p===seat.piece&&a===seat.x&&b===seat.z)continue
           occlude(seat.x,seat.z,.5*seat.piece.width,.5*seat.piece.depth,seat.turn,seat.y,seat.y+seat.piece.height)
         }
         for(const [x,z,w,d,h,,,angle] of buildings)occlude(x,z,w,d,angle,0,h)
         rows.push({id:p.id,loc,clear,count:all.length,ward:i})
       }
     }
     const pick=(id,re,high=false)=>{
       const opts=rows.filter(r=>re.test(r.id)&&r.loc[5]>.7&&r.loc[5]<35)
       const score=({loc:[x,z,u,v,y,h],clear:n,count})=>Math.min(n-v,u*1.49+7)*4+Math.min(u,9)*4+Math.min(180,count)*.17+Math.min(h,12)*4+(high?y*.06:0)
       const original=({alpine:586,ice:493,badlands:625})[theme]
       const old=id==='repair'&&opts.find(r=>r.ward===original&&r.id==='shopfront-relay-service')
       const top=old||opts.sort((a,b)=>score(b)-score(a))[0]
       return top&&{...top,name:id}
     }
     return [pick('retail',/^shopfront-/),pick('repair',/^shopfront-.*(service|relay|repair|pump|spare)/),
       pick('platform-stop',/^shelter /),pick('kiosk',/^kiosk-(night-post|cell-carousel|dew-still)/),pick('steps',/^pavilion/),
       pick('bread',/^shopfront-ember-flatbread/),pick('bar',/^shopfront-(malt|brine)-window/),pick('till',/^shopfront-(stitch|dye|sole|survey)/),
       pick('marquee',/^marquee /),pick('bicycle',/^micro-transit-foldbike/),pick('walk',/^orchard /),pick('station',/^shelter 2/),
       pick('counter',/^shopfront-(chronometer|wire-bench|shard-kiln|lamp-works)/),pick('waste',/^street-furniture-(glass-hoppers|.*recycl|ash-trap)/),
       pick('garden',/^garden-/),pick('service',/^construction-/),pick('roof',/^rooftop-plant/,true),
       pick('courtyard',/^(daily-life-|street-furniture-)/)].filter(Boolean)
   }
`+line)
 }
 if(id.endsWith('/sandbox/urban/media.ts'))return src.replace('const plazas=city?projectors(city,theme):[]',`const plazas=city?projectors(city,theme):[]
 globalThis.__reviewPrints=sites.flatMap(({lot})=>(posters[lot[8]]??[]).map(slot=>({lot,slot})))
 `)
 // These studies isolate architecture. Leave the independent street
 // population system out of the private preview.
 // Private same-camera comparison for distant-deck breakup. No change to production files.
 if(process.env.HIDE_BELTS==='1'&&id.endsWith('/sandbox/urban/motorways.ts')){
   if(!src.includes('orbital.draw(eye)'))throw Error('missing belt pass')
   console.log('Comparison, orbital deck suppressed')
   return src.replace('orbital.draw(eye)','/* comparison only */')
 }
 if(id.endsWith('/sandbox/urban/capital.ts'))src=src.split('\n').filter(row=>!row.includes('promenade/walkers')&&!row.includes('walkers.')&&!row.includes('const walkers=')).join('\n').replace('const seats=streetLife.visit(i,eye)','streetLife.visit(i,eye)')
 if(id.endsWith('/sandbox/urban/capital.ts'))return src.replace('const halls=showroomPlan(city)',`const halls=showroomPlan(city)
 globalThis.__cityRoot=root
 globalThis.__actualHalls=halls.sites
 globalThis.__worksAt=()=>{
   const found=new Map()
   for(const w of city.wards){
     for(const i of worksites){
       if(i<w[8]||i>=w[8]+w[9])continue
       const lot=building(w,address(city,i)),f=lot[8]
       const radial=a=>Math.hypot(a[0]-city.gate[0],a[1]-city.gate[1])
       if(!found.has(f)||radial(lot)<radial(found.get(f)))found.set(f,lot)
     }
   }
   return [...found.values()]
 }
 globalThis.__actualPlazas=plazas.sites
 globalThis.__studyCity=city
 globalThis.__modelAt=(f,k)=>{
  const list=[]
  for(const w of city.wards)for(let n=w[8];n<w[8]+w[9];n++){
   const a=address(city,n)
   if(a[5]===f&&(k===undefined||a[6]===k))list.push(building(w,a))
   if(list.length>900)return list
  }
  return list
 }`)
 if(!id.endsWith('/sandbox/view/scene.ts'))return
 const waitMark='if(preparing?launch.submitted(complete):complete){'
 if(src.includes(waitMark))src=src.replace(waitMark,`
   if(!ready)globalThis.__opening={
     departure,rehearsed,prepared,web:lumen?.web.complete,shadow:canvas.dataset.shadows,presented:lumen?.presented,
     ready:planetScene?.ready,whole:planetScene?.whole,lens:terrainStatus?.lensReady,missing:terrainStatus?.departureMissing,
     textures:scene.getWaitingItemsCount(),complete,preparing
   }
   `+waitMark)
 
 if(!src.includes('const eye=V.TransformCoordinates')||!src.includes('scene.render(!earlyCamera)'))throw Error('Scene camera anchor changed')
 log('camera anchored')
 return src.replace('const eye=V.TransformCoordinates',`const frameView=globalThis.__cityReview
 if(frameView&&sample.air?.environment){
   const {at,from,fov}=frameView.lift&&globalThis.__liftLens?globalThis.__liftLens(frameView,t+rested):frameView
   const [a,b]=sample.air.environment.offset_m??[0,0]
   const vec=([x,y,z])=>{
     if(!frameView.metric||!globalThis.__cityRoot)return new V(x-a,y-altitude-foot,z-b)
     const p=V.TransformCoordinates(new V(x,y,z),globalThis.__cityRoot.computeWorldMatrix(true))
     p.y-=(p.x*p.x+p.z*p.z)/(2*RADIUS)
     return p
   }
   camera.seat=undefined;camera.bank=0;camera.lowerRadiusLimit=.005;camera.upperRadiusLimit=55000;camera.lowerBetaLimit=.01;camera.upperBetaLimit=3.13
   camera.minZ=Math.max(.071,Math.min(.87,.00048*V.Distance(vec(at),vec(from))));camera.fov=fov
   camera.setTarget(vec(at));camera.setPosition(vec(from));camera.targetScreenOffset.set(0,0)
   camera.getViewMatrix(true)
   ${process.env.FLEET?fleetAim:process.env.OBSERVER?`
   // The render lens already includes planetary curvature. The
   // production streaming observer expects a position in chart metres.
   // Restore the real world matrix on the very next call.
   if(frameView.metric&&globalThis.__cityRoot){
     const matrix=camera.getWorldMatrix,own=Object.hasOwn(camera,'getWorldMatrix')
     const observer=matrix.call(camera).clone()
     observer.setTranslation(V.TransformCoordinates(new V(...from),globalThis.__cityRoot.computeWorldMatrix(true)))
     camera.getWorldMatrix=function(){
       if(own)camera.getWorldMatrix=matrix
       else delete camera.getWorldMatrix
       return observer
     }
   }`:''}
   globalThis.__cityN=(globalThis.__cityN||0)+1
 }
 const eye=V.TransformCoordinates`).replace('scene.render(!earlyCamera)',`
 ${prefetch?`
   // Private software camera only. Do not rasterise the frames
   // between photographs. Run the ordinary update, visibility and
   // streaming code, wait for the nearest work, then present at
   // least two complete full-resolution frames for each exposure.
   if(ready&&globalThis.__cityReview){
     if(globalThis.__cityTarget===Infinity)return
     if(!globalThis.__photoPass){
       const state=globalThis.__surveyModels?.()
       const dt=performance.now()-globalThis.__photoStart
       if(dt<2400||dt<127000&&(!state||state.dirty||state.pending.some(([,d])=>d<94)))return
       lumen?.cut()
       globalThis.__cityTarget=globalThis.__cityN+1
       globalThis.__settleLimit=globalThis.__cityN+3
     }
     globalThis.__photoPass++
   }
 `:''}
 scene.render(!earlyCamera)
 if(globalThis.__cityN){
   globalThis.__cityFrame=[globalThis.__cityN,scene.meshes.length,scene.getActiveIndices(),engine.getGlInfo().renderer]
   if(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget){
     ${process.env.MODEL_LOG?`
     const state=globalThis.__surveyModels?.()
     if(state&&lumen?.haze){
       const h=lumen.haze
       state.light={active:h.active,usable:lumen.web?.usable,pools:h.pools,on:h.on,count:h.count,
         moon:[...lumen.evening?.disk||[]],scatter:[...lumen.evening?.scattering||[]],weather:lumen.frame?.air,
         groundWeather: lumen.frame?.weather ? {wet:lumen.frame.weather.wet,rain:lumen.frame.weather.rain,snow:lumen.frame.weather.snowfall}:null,
         urban:h.streets?.count,
         view:!!lumen.view,share:lumen.portShare,observer:camera.globalPosition.asArray(),sun:lumen.frame?.sunward?.y,
         lamps:[...lumen.lamps].filter(l=>l.reach>0).slice(0,20).map(l=>[...l.from.asArray(),l.reach,l.radius,...l.color]),
         local:[...h.local].filter(l=>l.count>0).map(l=>[l.root.name,l.root.isEnabled(),l.count,...l.data.slice(0,24)])}
     }
     if(state)state.aisle=globalThis.__aisleBench;globalThis.__savedModels=state
     if(${process.env.SETTLE==='1'}&&globalThis.__cityN<globalThis.__settleLimit&&
       (!state||state.dirty||state.pending.some(([,d])=>d<75)))globalThis.__cityTarget=globalThis.__cityN+1
     else {
     `:''}globalThis.__cityTarget=Infinity
     globalThis.__citySave=false
     globalThis.__currentCam=[eye.x-gx,eye.y+altitude+foot,eye.z-gz]
     globalThis.__fleetSaved=globalThis.__cityReview?.proof
     globalThis.__liftSaved=globalThis.__liftProof&&{...globalThis.__liftProof}
     globalThis.__cityFile=canvas.toDataURL('image/jpeg',.961)
     ${process.env.MODEL_LOG?'}':''}
   }
 }`)
 }}]})
 await server.listen()
 log('listening',server.resolvedUrls.local[0],mission)
 browser=await chromium.launch({channel:'chromium',headless:true,timeout:120000,args:[...(software?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']:['--enable-gpu','--use-gl=angle','--use-angle='+(process.env.REVIEW_ANGLE||'metal')]),'--disable-gpu-watchdog','--mute-audio','--disable-background-networking','--disable-extensions','--no-first-run','--disable-component-update','--disable-sync']})
 const opening=+(process.env.PREVIEW_WIDTH||1280)
 const small=process.env.BOOT_SMALL&&W>opening
 const page=await browser.newPage({viewport:small?{width:opening,height:Math.round(opening*H/W)}:{width:W,height:H},deviceScaleFactor:1})
 page.setDefaultTimeout(software?510000:240000)
 let compilation=''
 page.on('console',e=>{if(e.type()==='error'&&/SHADER ERROR|Offending line|Unable to compile effect/i.test(e.text()))compilation=e.text().slice(0,440);if(e.type()==='error'||/WebGL|GPU|error/i.test(e.text()))log(e.type(),e.text().slice(0,e.text().includes('REVEAL')?975:230))})
 let failed=''
 page.on('pageerror',e=>{
   failed=String(e)
   log('ERROR',failed.slice(0,600),e.stack?.slice(0,650))
   void page.evaluate(()=>{globalThis.__stopPhoto=true}).catch(()=>{})
 })
 page.on('response',e=>{if(e.status()>=400)log('HTTP',e.status(),e.url().slice(0,170))})
 await page.addInitScript(({cam,serial,drain})=>{
  globalThis.__cityReview=cam
// Runner only. Inline after globalThis.__cityReview=cam in field.mjs's
// page.addInitScript. Copy globalThis.__aisleBench to state.aisle in
// __savedModels. No scene edits. Scissor the four small diagnostic replays
// before the normal, untouched shade draw overwrites this colour attachment.
;(function(){
  const p=WebGL2RenderingContext.prototype
  const original=p.shaderSource,attach=p.attachShader
  const shaders=new WeakSet(),programs=new WeakSet(),rs=new WeakSet(),rp=new WeakSet()
  const frames=globalThis.__coats={}
  let reflect={}
  function properties(g,prog,names){
    const out={}
    for(const key of names){
      if(key.startsWith('*')){
        const name=key.slice(1)
        for(let i=0;i<64;i++){
          const loc=g.getUniformLocation(prog,name+'['+i+']')
          if(loc===null)break
          if(!out[name])out[name]=[]
          out[name].push(...g.getUniform(prog,loc))
        }
        continue
      }
      const loc=g.getUniformLocation(prog,key)
      if(loc===null)continue
      const v=g.getUniform(prog,loc)
      out[key]=typeof v==='number'?v:Array.from(v)
    }
    return out
  }
  function pack(v){
    let raw=''
    const u=new Uint8Array(v.buffer)
    for(let i=0;i<u.length;i+=16384)raw+=String.fromCharCode(...u.subarray(i,i+16384))
    return btoa(raw)
  }
  const cameras={
    'fleet-ordo-road':[1456,819,[['door',617,443,110,47],['hip',833,425,42,18],['heading',966,448,44,8],['window',718,299,38,57],['tarmac',458,630,133,61]]],
    'fleet-riva-road':[1456,819,[['door',722,462,73,55],['bonnet',334,416,71,22],['roof',698,276,42,5],['seat',765,360,31,37],['light',345,505,33,5],['tyre',602,512,39,25],['road',138,374,114,35]]],
    'fleet-vesper-road':[1456,819,[
      ['door',565,416,219,56],['waist',551,387,115,16],['hip',1070,383,87,18],
      ['side',853,453,34,30],['wing',278,432,41,55],['front',543,482,256,12],
      ['seat',709,311,85,43],['glass',614,342,52,21],['road',575,618,114,39]]],
    'fleet-nami-road':[1456,819,[
      ['door',627,473,148,64],['waist',682,444,55,11],['hip',1006,426,46,17],
      ['rear',876,482,96,38],['front',341,456,45,15],['lamp',235,512,33,11],
      ['seat',720,302,57,86],['glass',666,308,39,77],['road',594,644,102,40]]],
    'fleet-ordo-profile':[1264,711,[
      ['front',675,399,137,51],['rear',519,401,109,49],['kick',656,443,139,14],
      ['back',250,401,45,22],['pillar',264,354,17,29],['lane',550,590,132,47],
      ['reflector',632,354,9,51],['tyre',349,435,22,20]]],
    'fleet-ordo':[1264,711,[
      ['face',705,396,51,11],['wing',707,431,43,28],['waist',522,395,65,32],['side',416,371,59,22],
      ['bonnet',778,387,122,19],['lamp',913,453,35,14],['glass',699,317,64,27]]],
    'fleet-sumi':[1264,711,[
      ['door',473,365,82,57],['shoulder',569,349,27,24],['hip',388,355,35,27],
      ['roof',563,232,85,9],['bonnet',774,351,135,23],['wheel',689,464,24,22],
      ['glass',705,308,27,21],['rail',245,250,56,20],['tarmac',576,607,91,52]]],
    'fleet-sumi-tail':[1264,711,[
      ['door',712,369,55,29],['shoulder',588,387,30,20],['hip',616,394,33,26],
      ['roof',568,265,74,13],['seat',543,324,27,16],['wheel',550,479,24,22],
      ['rail',153,368,59,14],['tarmac',631,594,167,89]]]
  }
  for(const city of ['frost','range','copper']){
    cameras[city+'-avenue-terrace']=[1360,765,[
      ['streetS',546,638,117,72],['streetM',272,554,112,33],['streetF',78,490,64,22],['walk',848,534,95,26],['cover',921,460,62,12],['teal',666,311,53,21]]]
    cameras[city+'-avenue-cinema']=[1360,765,[
      ['near',207,692,70,30],['street',628,533,44,37],['under',263,533,40,33],['shop',418,461,56,32],['lane',1020,548,76,25]]]
    cameras[city+'-avenue-counter']=[1360,765,[
      ['stool',794,542,113,64],['cartFloor',513,554,151,33],['shelf',729,463,71,51],
      ['tile',702,383,78,49],['floor',946,560,184,57],['oven',453,334,94,105],
      ['concrete',512,646,219,66],['wall',1212,363,82,62]]]
    cameras[city+'-avenue-gallery']=[1360,765,[
      ['boothFloor',587,584,216,47],['centre',737,460,76,90],['aisle',451,514,71,86],
      ['plate',969,461,51,28],['head',814,109,155,70]]]
    cameras[city+'-sumi-stand']=[1360,765,[
      ['breaker',638,584,9,14],['web',651,591,16,13],['alloy',661,494,36,34],
      ['hood',408,387,52,35],['stripe',341,397,21,19],['door',778,409,72,39],
      ['splitter',402,602,51,9],['inlet',507,565,66,11],['header',646,269,44,7],
      ['crest',353,457,21,26],['glass',763,310,64,22],['panelSeal',541,446,22,11]]]
    cameras[city+'-sumi-liftback']=[1360,765,[
      ['breaker',612,621,10,14],['web',624,627,12,14],['head',353,362,94,26],
      ['deck',451,379,47,24],['seal',411,440,46,12],['door',719,424,31,50],
      ['rear',486,608,62,15],['license',360,543,44,15],['crest',360,485,27,21]]]
    cameras[city+'-rothe-panel']=[1456,819,[
      ['breaker',1069,579,15,16],['web',1039,582,15,15],['belt',1011,477,32,11],
      ['rear',530,519,11,11],['pillar',731,364,9,26],['arch',933,483,13,22],
      ['door',762,462,96,43],['beam',747,547,56,8],['rim',1006,506,29,36],
      ['glass',807,371,46,32],['hood',1012,429,75,16],['brass',674,447,26,13]]]
  }
  const info=globalThis.__aisleBench={status:'waiting'}
  p.shaderSource=function(shader,src){
    if(src.includes('streetElevation(')&&src.includes('skyGain')&&src.includes('glossLobe('))rs.add(shader)
    if(src.includes('bounceMap')&&src.includes('lampsAt(')&&src.includes('mirrorMap')){
      const insert=(a,v)=>{
        if(src.split(a).length!==2)throw Error('Shade anchor changed: '+a)
        src=src.replace(a,()=>v+a)
      }
      insert('if(kind==0||drawn.a>.5){',"if(view< -90.){\n  vec2 st=(gl_FragCoord.xy/vec2(512.,256.)-.5)*vec2(6.283185307,3.14159265);\n  vec3 d=vec3(sin(st.x)*cos(st.y),sin(st.y),cos(st.x)*cos(st.y));\n  vec3 c=skyMips>0.?textureLod(sky,d*vec3(1.,-1.,-1.),max(0.,skyMips-8.)).rgb:vec3(.1);\n  outColor=vec4(c,1.);\n  return;\n}\n"+'if(view< -79.&&(kind==0||drawn.a>.5)){outColor=vec4(0.);return;}\n')
      insert('if(pooled>.5){','float prePool=luminance(light);\n')
      insert('if(lamps>.5)light+=lampsAt','float preLamp=luminance(light);\n')
      insert('light+=body*b.rgb*ao;','float postLamp=luminance(light);\n')
      insert('light+=m.rgb*mirrored*','float preMirror=luminance(light);vec3 incidentBase=light;\n')
      insert('vec3 seen=pack(light);',[
        'if(view< -79.){',
        ' if(view> -80.5)outColor=vec4(incidentBase,rough);',
        ' else if(view> -81.5)outColor=vec4(light-incidentBase,depth);',
        ' else if(view> -82.5)outColor=vec4(N,float(code));',
        ' else if(view> -83.5)outColor=vec4(albedo,metal);',
        ' else if(view> -84.5)outColor=vec4(m.rgb,occluded);',
        ' else if(view> -85.5)outColor=vec4(b.rgb,ao);',
        ' else outColor=vec4(solar,open_);',
        ' return;',
        '}',
        'if(view< -70.){',
        '  float total=luminance(light);',
        '  if(view> -71.5) outColor=vec4(prePool-luminance(solar),luminance(solar),preLamp-prePool,postLamp-preLamp);',
        '  else if(view> -72.5) outColor=vec4(preMirror-postLamp,total-preMirror,total,rough);',
        '  else if(view> -73.5)outColor=vec4(float(code),depth,ao,metal);',
        '  else outColor=vec4(luminance(albedo),N);',
        '  return;',
        '}',''].join('\n'))
      shaders.add(shader);info.status='compiled'
    }
    return original.call(this,shader,src)
  }
  p.attachShader=function(prog,shader){
    if(rs.has(shader))rp.add(prog)
    if(shaders.has(shader))programs.add(prog)
    return attach.call(this,prog,shader)
  }
  const round=x=>Number(x.toFixed(6))
  const half=v=>((v&32768)?-1:1)*((v&31744)?1+(v&1023)/1024:(v&1023)/512)*2**(((v>>10)&31)-15)
  const labels=['base','solar','pool','lamps','indirect','mirror','total','rough','code','depth','ao','metal','pigment','nx','ny','nz']
  function bench(g,prog,invoke,[W,H,regions]){
    const fb=g.getParameter(g.DRAW_FRAMEBUFFER_BINDING)
    const old=g.getParameter(g.READ_FRAMEBUFFER_BINDING),oldRead=g.getParameter(g.READ_BUFFER)
    const scissor=g.isEnabled(g.SCISSOR_TEST),box=g.getParameter(g.SCISSOR_BOX)
    const copy=g.getParameter(g.PIXEL_PACK_BUFFER_BINDING)
    const rect=g.getParameter(g.VIEWPORT),[x0,y0,w,h]=rect
    const uniform=k=>g.getUniformLocation(prog,k)
    const at=uniform('view'),view=g.getUniform(prog,at)
    const name=globalThis.__cityReview.name
    const result={name,rect:[...rect],frame:globalThis.__cityN,pooled:g.getUniform(prog,uniform('pooled')),
      lamps:g.getUniform(prog,uniform('lamps')),readings:{}}
    try{
      if(!fb)throw Error('Missing shade colour target')
      g.bindFramebuffer(g.READ_FRAMEBUFFER,fb)
      g.readBuffer(g.COLOR_ATTACHMENT0)
      if(copy)g.bindBuffer(g.PIXEL_PACK_BUFFER,null)
      const type=g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE)
      const format=g.getParameter(g.IMPLEMENTATION_COLOR_READ_FORMAT)
      if((type!==g.FLOAT&&type!==g.HALF_FLOAT)||format!==g.RGBA)
        throw Error('Need readable RGBA float shade target. Got '+format+'/'+type)
      g.enable(g.SCISSOR_TEST)
      {
        const xyz=name.endsWith('profile')?[.135,.185,.74,.6]:[.122,.177,.769,.564]
        const [sx,sy,sw,sh]=xyz.map((v,i)=>2*Math.round(v*(i%2?h:w)*.5))
        g.scissor(x0+sx,y0+sy,sw,sh)
        const out=frames[name]={frame:globalThis.__cityN,rect:[sx,sy,sw,sh],size:[w,h],type,
          regions,source:[W,H],reflect,shade:properties(g,prog,['full','observer','lens','clip','sunward','sunLight','urbanNight','shown','streetLens','kindled','toSite','fogDensity'])}
        const data=type===g.FLOAT?new Float32Array(sw*sh*4):new Uint16Array(sw*sh*4)
        let j=0
        for(const key of ['incident','returned','normal','pigment','mirror','ambient','solar']){
          g.uniform1f(at,-80-j++)
          invoke()
          g.readPixels(x0+sx,y0+sy,sw,sh,format,type,data)
          out[key]=pack(data)
        }
        if(w>=512&&h>=256){
          g.scissor(x0,y0,512,256)
          g.uniform1f(at,-94)
          invoke()
          g.readPixels(x0,y0,512,256,format,type,data)
          out.horizon=pack(data.slice(0,512*256*4))
        }
      }
      for(const [id,u,v,width,height]of regions){
        const a=Math.round(w*u/W)+x0,b=h-Math.round(h*(v+height)/H)+y0
        const tw=Math.max(1,Math.round(w*width/W)),th=Math.max(1,Math.round(h*height/H))
        const n=tw*th,channels=[],data=type===g.FLOAT?new Float32Array(n*4):new Uint16Array(n*4)
        g.scissor(a,b,tw,th)
        for(let j=0;j<4;j++){
          g.uniform1f(at,-71-j)
          invoke()
          g.readPixels(a,b,tw,th,format,type,data)
          for(let m=0;m<4;m++)channels.push(Array.from({length:n},(_,i)=>
            type===g.FLOAT?data[i*4+m]:half(data[i*4+m])))
        }
        const readings={n,coverage:round(channels[8].filter(k=>k===255).length/n)}
        // On the same visible face, apportion local variation between
        // returning light, direct spill and pigment. Do not count edges
        // of inset blades or background samples as material roughness.
        const energy=labels.map(()=>0)
        let weight=0
        for(let i=0;i<n;i++)if(channels[8][i]>0)
          for(const j of [i%tw===0?-1:i-1,i-tw]){
            if(j<0||channels[8][j]!==channels[8][i]||Math.abs(channels[9][i]-channels[9][j])>.025)continue
            if([13,14,15].reduce((s,k)=>s+channels[k][i]*channels[k][j],0)<.93)continue
            const gap=channels[6][i]-channels[6][j]
            for(let k=0;k<labels.length;k++)energy[k]+=gap*(channels[k][i]-channels[k][j])
            weight++
          }
        readings.neighbours=weight
        readings.stepRMS=round(Math.sqrt(energy[6]/Math.max(1,weight)))
        readings.stepShare=Object.fromEntries(labels.slice(0,6).map((k,i)=>[k,round(energy[i]/Math.max(1e-12,energy[6]))]))
        for(const [i,values]of channels.entries()){
          const mean=values.reduce((x,y)=>x+y,0)/n
          const sigma=Math.sqrt(values.reduce((r,y)=>r+(y-mean)**2,0)/n)
          const order=values.slice().sort((x,y)=>x-y)
          readings[labels[i]]=[mean,sigma,order[Math.floor(n*.90)],order[n-1]].map(round)
        }
        const residual=channels[6].map((q,i)=>Math.abs(q-channels.slice(0,6).reduce((a,c)=>a+c[i],0)))
        readings.residual=round(Math.max(...residual))
        
        // Bench only. Compare band energy across each term of the
        // lighting equation on a common physical patch of paint.
        if(tw>90&&th>28&&(id==='front'||id==='rear'||id==='lane')){
          const parts=[6,4,5,12,13,14,15,7,10,11,1,3], w=tw,h=th
          const canvas=document.createElement('canvas')
          canvas.width=w*3*3+12;canvas.height=(h*3+16)*4
          const ctx=canvas.getContext('2d')
          ctx.fillStyle='#121919';ctx.fillRect(0,0,canvas.width,canvas.height)
          const stats={}
          for(const [number,index] of parts.entries()){
            const v=channels[index]
            const hi=v.map((a,i)=>i<w||i>=n-w||i%w===0||i%w===w-1?0:a-.25*(v[i+1]+v[i-1]+v[i+w]+v[i-w]))
            const scale=hi.map(Math.abs).sort((a,b)=>a-b)[Math.floor(n*.97)]
            const x=(number%3)*(w*3+6),y=Math.floor(number/3)*(h*3+16)
            ctx.font='12px monospace';ctx.fillStyle='#efebe0'
            ctx.fillText(labels[index]+'  ±'+scale.toFixed(6),x+3,y+12)
            for(let i=0;i<n;i++){
              let k=Math.round(128+Math.max(-128,Math.min(127,112*hi[i]/Math.max(scale,.000001))))
              ctx.fillStyle='rgb('+k+','+k+','+k+')'
              ctx.fillRect(x+i%w*3,y+16+(h-1-Math.floor(i/w))*3,3,3)
            }
            let lag=[]
            for(let step=1;step<=18;step++){
              const mark=[]
              for(const move of [1,w]){
                let den=0,nu=0
                for(let i=0;i<n-step*move;i++){
                  let j=i+step*move
                  if(move===1&&j%w<i%w)continue
                  let a=Math.max(-scale,Math.min(scale,hi[i])),b=Math.max(-scale,Math.min(scale,hi[j]))
                  nu+=2*a*b;den+=a*a+b*b
                }
                mark.push(round(nu/Math.max(den,1e-12)))
              }
              lag.push(mark)
            }
            stats[labels[index]]={scale:round(scale),lag}
          }
          if(!result.origins)result.origins={}
          result.origins[id]=canvas.toDataURL('image/png').split(',')[1]
          readings.texture=stats
        }
        result.readings[id]=readings
      }
      info.status='read';info[name]=result
    }finally{
      g.uniform1f(at,view)
      g.scissor(...box)
      if(!scissor)g.disable(g.SCISSOR_TEST)
      g.bindFramebuffer(g.READ_FRAMEBUFFER,old);g.readBuffer(oldRead)
      if(copy)g.bindBuffer(g.PIXEL_PACK_BUFFER,copy)
    }
  }
  for(const key of ['drawArrays','drawElements']){
    const draw=p[key]
    p[key]=function(...args){
      const id=globalThis.__cityReview?.name,regions=cameras[id]
      if(regions&&(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget)&&
        info[id]?.frame!==globalThis.__cityN){
        const prog=this.getParameter(this.CURRENT_PROGRAM)
        if(rp.has(prog)){
          try{reflect=properties(this,prog,['blockFrame','blockField','*blockRow','railCount','*railRow','sunward','sunLight','urbanNight','skyMips','shown','streetLens'])}
          catch(e){reflect={error:e.message}}
        }
        if(programs.has(prog)){
          try{bench(this,prog,()=>draw.apply(this,args),regions)}
          catch(e){info.status='error';info.error=e.stack}
        }
      }
      return draw.apply(this,args)
    }
  }
})();




// Hosted replay capture. Leave all draws and source textures intact.
;(function(){
  const p=WebGL2RenderingContext.prototype,o=p.shaderSource,a=p.attachShader
  const flags=new WeakMap(),legend=new WeakMap(),sizes=new WeakMap()
  let last,inner
  const money=globalThis.__falloff={}
  for(const key of ['texImage2D','texStorage2D']){
    const base=p[key]
    p[key]=function(...args){
      if(args[0]===this.TEXTURE_2D&&args.length>=5&&typeof args[3]==='number'&&typeof args[4]==='number'&&
        (key==='texStorage2D'||args[1]===0&&args.length>=9)){
        const tex=this.getParameter(this.TEXTURE_BINDING_2D)
        if(tex)sizes.set(tex,[args[3],args[4]])
      }
      return base.apply(this,args)
    }
  }
  p.shaderSource=function(s,src){
    if(src.includes('lampsAt(')&&src.includes('mirrorMap'))flags.set(s,'shade')
    if(src.includes('uniform sampler2D source,lamps;')&&src.includes('uniform float first;'))flags.set(s,'lower')
    if(src.includes('uniform sampler2D source,glow;')&&src.includes('exposure,raw;'))flags.set(s,'display')
    return o.call(this,s,src)
  }
  p.attachShader=function(pr,s){if(flags.has(s))legend.set(pr,flags.get(s));return a.call(this,pr,s)}
  function inspect(g,prog,key,name){
    const read=k=>g.getUniform(prog,g.getUniformLocation(prog,k))
    if(key==='shade'){inner=Array.from(read('full'));return}
    if(key==='lower'&&read('first')<.5)return
    const frame=globalThis.__cityN
    if(last!==frame){money[name]={frame};last=frame}
    const entry=money[name]
    if(!entry)return
    const copy=g.getParameter(g.PIXEL_PACK_BUFFER_BINDING)
    const old=g.getParameter(g.READ_FRAMEBUFFER_BINDING),buffer=g.getParameter(g.READ_BUFFER)
    const active=g.getParameter(g.ACTIVE_TEXTURE),tmp=g.createFramebuffer()
    try{
      if(copy)g.bindBuffer(g.PIXEL_PACK_BUFFER,null)
      g.bindFramebuffer(g.READ_FRAMEBUFFER,tmp)
      function save(nom,fallback){
        g.activeTexture(g.TEXTURE0+read(nom))
        const tex=g.getParameter(g.TEXTURE_BINDING_2D)
        if(!tex)throw Error(nom+' missing')
        const [w,h]=sizes.get(tex)||fallback
        g.framebufferTexture2D(g.READ_FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,tex,0)
        if(g.checkFramebufferStatus(g.READ_FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error(nom+' incomplete')
        g.readBuffer(g.COLOR_ATTACHMENT0)
        const type=g.getParameter(g.IMPLEMENTATION_COLOR_READ_TYPE),format=g.getParameter(g.IMPLEMENTATION_COLOR_READ_FORMAT)
        const C=type===g.HALF_FLOAT?Uint16Array:type===g.FLOAT?Float32Array:type===g.UNSIGNED_BYTE?Uint8Array:null
        if(!C||!w||!h||format!==g.RGBA)throw Error(nom+' unsupported '+w+'x'+h+' '+type+' '+format)
        const pack=new C(4*w*h)
        g.readPixels(0,0,w,h,format,type,pack)
        const u=new Uint8Array(pack.buffer)
        let text=''
        for(let i=0;i<u.length;i+=16384)text+=String.fromCharCode(...u.subarray(i,i+16384))
        return {w,h,type,bytes:btoa(text)}
      }
      if(key==='lower'){
        entry.first=read('first')
        entry.source=save('source',Array.from(read('pitch'),x=>Math.round(1/x)))
        if(entry.first>1.5)entry.lamps=save('lamps',inner)
      }else{
        entry.film={}
        for(const n of ['exposure','raw','frame','bloom'])entry.film[n]=read(n)
        entry.meter=save('meter',[1,1])
        entry.glow=save('glow',Array.from(read('pitch'),x=>Math.floor(.5/x)))
      }
    }catch(e){entry.error=e.stack}
    finally{
      g.bindFramebuffer(g.READ_FRAMEBUFFER,old);g.readBuffer(buffer)
      g.activeTexture(active);g.deleteFramebuffer(tmp)
      if(copy)g.bindBuffer(g.PIXEL_PACK_BUFFER,copy)
    }
  }
  for(const k of ['drawArrays','drawElements']){
    const draw=p[k]
    p[k]=function(...args){
      const name=globalThis.__cityReview?.name
      if(name&&(globalThis.__citySave||globalThis.__cityN>=globalThis.__cityTarget)){
        const prog=this.getParameter(this.CURRENT_PROGRAM),key=legend.get(prog)
        if(key)inspect(this,prog,key,name)
      }
      return draw.apply(this,args)
    }
  }
})()
  if(serial){
    // The macOS virtual GPU sometimes drops the first command buffer
    // during concurrent linkage. Let the client use the ordinary blocking
    // compiler path. Formats, materials and all render passes stay intact.
    const web=WebGL2RenderingContext.prototype, ext=web.getExtension
    web.getExtension=function(name){
       return name==='KHR_parallel_shader_compile'?null:ext.call(this,name)
    }
  }
  globalThis.__cityN=1
  const gl=WebGL2RenderingContext.prototype
  if(drain){
    // Work around a virtual Metal command queue timing out while the
    // next large program links. Drain outstanding draws at the first use
    // of each pipeline during launch. This is private camera tooling.
    const first=new WeakSet(), read=new Uint8Array(4)
    const original=gl.useProgram
    let n=0,open=true
    gl.useProgram=function(p){
     if(open&&p&&!first.has(p)&&!this.isContextLost()){
       first.add(p)
       if(this.canvas?.dataset?.state==='ready'){open=false}
       else{
         const fb=this.getParameter(this.READ_FRAMEBUFFER_BINDING)
         const pbo=this.getParameter(this.PIXEL_PACK_BUFFER_BINDING)
         if(fb)this.bindFramebuffer(this.READ_FRAMEBUFFER,null)
         if(pbo)this.bindBuffer(this.PIXEL_PACK_BUFFER,null)
         this.readPixels(0,0,1,1,this.RGBA,this.UNSIGNED_BYTE,read)
         if(pbo)this.bindBuffer(this.PIXEL_PACK_BUFFER,pbo)
         if(fb)this.bindFramebuffer(this.READ_FRAMEBUFFER,fb)
         if((++n)%20===0)console.log('GPU pipelines',n)
       }
     }
     return original.call(this,p)
    }
  }
  const done=new WeakSet()
  const saved=gl.getUniformLocation
  gl.getUniformLocation=function(program,name){
   if(program && !done.has(program)){
    done.add(program)
    if(!this.isContextLost()&&!this.getProgramParameter(program,this.LINK_STATUS))
      console.error('LINK ERROR',this.getProgramInfoLog(program),name)
   }
   return saved.call(this,program,name)
  }
 },{cam:process.env.HOLD_CAMERA?null:list[0],serial:!!process.env.SERIAL_GL,drain:!!process.env.DRAIN})
 if(process.env.WET_PASS==='1')await page.addInitScript((frozen)=>{
   globalThis.__weather=frozen?{wet:.62,snowfall:1.55,rain:0}:{wet:.94,snowfall:0,rain:3.1}
 },mission==='snowport')
 await page.goto(server.resolvedUrls.local[0]+'sandbox.html?flight='+mission+(process.env.QUERY||''),{waitUntil:'domcontentloaded'})
 log('modules loaded')
 const summary=()=>page.evaluate(()=>{const c=document.querySelector('#space');return [c?.dataset.state,c?.dataset.surface,c?.dataset.scenery,c?.width,c?.height,globalThis.__cityFrame,(!c||c.dataset.state!=='ready')?document.body.innerText.slice(0,150):'',globalThis.__opening]})
 let ready=false,lost=0
 for(let n=0;n<(software?395:80);n++){
  const data=await summary()
  if(data[0]==='lost'){
   if(++lost>3){await page.screenshot({path:folder+'/context-loss.jpg'});throw Error('Graphics context unavailable while assembling the first view')}
  }else lost=0
  if(compilation)throw Error(compilation)
  if(failed&&!data[0])throw Error(failed)
  if(!data[0]&&n>=16)throw Error('Missing renderer '+JSON.stringify(data))
  if(n%6===0)log('stream',JSON.stringify(data))
  if(data[6]?.includes('no spaceport'))throw Error('Flight requires matching world definitions and worker')
  if(await page.evaluate(()=>globalThis.__failure)){log('failure',await page.evaluate(()=>globalThis.__failure));break}
  if(data[0]==='ready'&&data[5]&&data[2]==='whole'){ready=true;break}
  if(data[7]?.whole&&data[7]?.ready&&data[7]?.presented&&n>=27) {
    if(!process.env.HOLD_CAMERA){
      log('Whole scene presented before controls were released. Camera study only.',JSON.stringify(data[7]))
      ready=true;break
    }
    if(n>=(software?188:40)&&n%8===0){
      const sceneState=await page.evaluate(()=>{
        const s=globalThis.__scene
        return s?.meshes.filter(m=>m.isEnabled()&&m.isVisible&&m.subMeshes?.length&&!m.isReady(true)).slice(0,4).map(m=>m.name)
      })
      log('Waiting at normal launch',JSON.stringify(data[7]),JSON.stringify(sceneState))
      if(n>=(software?388:45))break
    }
  }
  await page.waitForTimeout(4000)
 }
 if(!ready){await page.screenshot({path:folder+'/stalled.jpg'});throw Error('Scene did not become ready. '+JSON.stringify(await summary()))}
 log('ready',JSON.stringify(await summary()))
 if(small){
   await page.setViewportSize({width:W,height:H})
   await page.waitForFunction(([w,h])=>{const canvas=document.querySelector('#space');return canvas?.width===w&&canvas.height===h},[W,H],{timeout:software?335000:22000})
 }
 const anchors=await page.evaluate(()=>{
   const c=globalThis.__studyCity
   if(!c)return null
   const r=[...c.motorways].sort((a,b)=>Math.hypot(a[0][0],a[0][2])-Math.hypot(b[0][0],b[0][2]))[0]
   const w=c.wards[r[0][3]-1]
   const shots=globalThis.__reviewPrints??[]
   const prints=[shots.find(a=>a.slot[3]>a.slot[4]),shots.find(a=>a.slot[3]<a.slot[4])].filter(Boolean)
   let lifts
   try{lifts=globalThis.__liftLens?.(null,globalThis.__liftTime??0)}catch(e){console.error('LIFT PROBE',e.message)}
   return {gate:c.gate,wards:c.wards.length,r,w,plazas:globalThis.__actualPlazas,
     lifts,notes:globalThis.__placemarks?.(),
     estates:[16,17,23,31,20,76,77,78,79,80,81,103,104,109,112,115,118,120].map(i=>globalThis.__modelAt(i).sort((a,b)=>
        Math.hypot(a[0]-c.gate[0],a[1]-c.gate[1])-Math.hypot(b[0]-c.gate[0],b[1]-c.gate[1]))[0]).filter(Boolean),
     stacks:[52,61,55,60,64,67].map(i=>globalThis.__modelAt(i)[0]).filter(Boolean),
     halls:globalThis.__actualHalls,works:globalThis.__worksAt(),prints}
 })
 if(anchors) {
  log('placements',JSON.stringify([anchors.wards,anchors.gate,anchors.r[0],anchors.plazas.map(p=>[p.id,p.x,p.y,p.z])]))
  writeFileSync(folder+'/anchors.json',JSON.stringify(anchors))
  if(process.env.ESTATES) {
    if(process.env.ESTATES==='only')list=[]
    for(const [x,z,u,v,lo,h,c,s,f]of anchors.estates) {
      const p=([a,b,d])=>[x+a*c+d*s,b+lo,z-a*s+d*c]
      const frame=(id,eye,at,fov)=>list.push({...point(id,p(eye),p(at),fov),metric:true})
      if(f===20){
        frame('postal-returns',[-40,2.15,-42],[-40,1.57,-27.4],.99)
        frame('sorter',[-61.4,1.76,-17.54],[-48.75,1.41,-17.54],.83)
      }
      if(f===76){
        frame('cooling-bed',[70,25,107],[43,21,48],.912)
        frame('extractor',[-5,83,39],[-17,65,-8],.937)
        frame('presshouse',[100,93,192],[0,22,0],1.013)
      }
      if(f===77){
        frame('rail-transfer',[3,27,124],[-3,25,43],1.097)
        frame('rail-bore',[-29,6,58],[-41,11,-8],1.124)
        frame('signal-box',[7,4,76],[0,7,67],1.111)
      }
      if(f===78){
        frame('kiln-elevator',[47.085,57.712,66.2],[4.322,41.137,30.198],1.093)
        frame('kiln-control',[35,44,51],[18,43,31],.952)
        frame('kiln-head',[28,140,104],[-35,68,-7],.936)
        frame('kiln-approach',[123,92,192],[-5,40,-6],1.024)
        frame('kiln-door',[20,3.44,59],[14,10,31],1.114)
      }
      if(f===79){
        frame('northlights',[-5,59,116],[-19,28,18],1.039)
        frame('float-glass',[95.58,8,79],[72,6.5,59],.98)
        frame('float-check',[-22,2.44,78],[-12.94,7.1,61],1.125)
        frame('mixing-plant',[-50,64,19],[-1,46,-16],1.05)
      }
      if(f===80){
        frame('cold-elevator',[1.17,45.765,66.8],[37.766,31.347,34.011],1.053)
        frame('refrigerator',[18,37,35],[39,34,28],1.08)
        frame('condensate',[24,20,29],[40,18,29],1.07)
        frame('northern-air',[9,13,69],[1.4,17.2,28],1.06)
        frame('icehouse',[-47,76,145],[15,32,0],.914)
      }
      if(f===81){
        frame('assembly-hall',[15,31,141],[-8,48,17],1.064)
        frame('underslung',[37,16,38],[-38,39,-42],1.037)
        frame('flight-shed',[-58,44,97],[-88,31,67],.843)
        frame('flight-roof',[-44,144,180],[-5,62,-16],1.025)
      }
      if(f===77)frame('inspection',[-28,7,6],[-46,8,-1],.91)
      if(f===103){
        frame('studio',[27,27,68],[61,22,39],.94)
        frame('studio-joint',[70,22,51],[62,21,40],1.06)
        frame('studio-relay',[52,148,58],[68,141,27],.868)
        frame('northlight',[26,94,188],[0,68,14],1.128)
      }
      if(f===104){
        frame('tracks',[70,6,39],[80,13,1],1.025)
        frame('meridian',[69,43,80],[111,31,42],.932)
        frame('rail-depot',[79,8,50],[115,13,47],1.055)
        frame('school',[130,5,-80],[104,14,-54],.912)
      }
      if(f===109){
        frame('auction-lanes',[112,8,31],[104,12,1],1.078)
        frame('auction',[39,34,98],[5,31,-8],.912)
        frame('auction-rear',[37,16,-68],[6,10,-42],.924)
      }
      if(f===112)frame('archives',[-55,41,77],[-103,28,38],.932)
      if(f===115)frame('assay',[87.5,4,52],[87.5,4,37],.827)
      if(f===118)frame('filters',[70,4,57],[70,4,44],.844)
      if(f===120)frame('rigging',[51,4,59],[51,4,39],.865)
      if(f===16){
        frame('dovecote',[-2,31,34],[-13,28.5,13],1.004)
        frame('dovecote-west',[-28,34.7,26],[-13.5,34,13],.89)
        frame('dovecote-terrace',[17,58,65],[0,26,5],.86)
      }
      if(f===17){
        frame('fold-reveal',[49.7,43,12.1],[43,49,4.2],1.044)
        frame('fold-exit',[52,48,-7.2],[42,48,6.5],.967)
        frame('fold-bay',[59,46,20],[44,49,5.5],.94)
        frame('fold-returns',[52,50,8],[42,46,4.5],1.006)
        frame('fold-low',[5.5,18.8,19],[29,14.6,21],.945)
        frame('fold',[-6,23,18],[-4,32,-8],.91)
        frame('fold-court',[13.5,45,34],[-22,37,1],1.054)
        frame('fold-wing',[12,47,44],[32,49,17],.984)
        frame('fold-overlook',[-16,87,98],[-2,36,0],.857)
      }
      if(f===23){
        frame('lock-bay',[45,50,7],[28,47,-1],.92)
        frame('lock-bay-outer',[43,52,-16],[28,44.6,0],.994)
        frame('lock-bay-close',[38,47,4.5],[28,46,-1],.948)
        frame('lockside',[3,44,42],[10,38,7],1.037)
        frame('lock-office',[15.5,46,23],[12,43,8],.986)
        frame('lock-yard',[40,81,81],[1,41,0],.995)
      }
      if(f===31){
        frame('trefoil-spring',[-31.4,15,37],[-23,19,23],1.024)
        frame('trefoil-above',[-18,41.8,41],[-25,26,23],.965)
        frame('trefoil',[-20,21,49],[-21,21,23],1.03)
        frame('trefoil-foot',[-31,10,34],[-26.7,12,24],.915)
        frame('trefoil-east',[6,15,48],[-17,21,22],1.09)
        frame('trefoil-side',[-48,62,15],[-34,63,-2],1.006)
        frame('trefoil-court',[-14,54,39],[-18,43,18],.938)
      }
    }
    for(const lot of anchors.stacks.filter(l=>[64,67].includes(l[8]))){
      const [x,z,u,v,lo,h,c,s,f]=lot
      const a=([w,k,d])=>[x+w*c+d*s,k+lo,z-w*s+d*c]
      list.push({...point('residential-'+f,a([u*.63,h*.57,v+16]),a([-u*.2,h*.46,v-6]),1.048),metric:true})
    }
  }
  if(process.env.MAKERS){
    for(const {hall:{id},lot:[x,z,,,lo,,c,s]} of anchors.halls){
      if(id!==5&&id!==6)continue
      const p=([a,b,d])=>[x+a*c+d*s,b+lo,z-a*s+d*c]
      const solstice=id===6,line=solstice?45.86:59.86,wall=solstice?39.58:53.31
      const pitch=solstice?13.5375:17.28333,name=solstice?'solstice-':'longarc-'
      function frame(id,eye,at,fov) {list.push({...point(name+id,p(eye),p(at),fov),metric:true})}
      frame('counter',solstice?[16.47,2.65,44.8]:[-21,2.73,58.79],solstice?[20.31,2.73,40.29]:[-25.925,2.83,54.02],1.16)
      frame('walk',[4.1,2.72,line-2.877],[37.3,3.51,line-4.6],1.152)
      frame('front',[-9,5.4,line+33],[0,6.2,line],.998)
      frame('door',[3,2.22,line+5.4],[-1,3.31,wall],1.094)
      frame('receiver',[14,3.72,-line-11],[1.5*pitch,3,-wall],1.076)
    }
  }
  if(liftViews&&anchors.lifts){
    if(process.env.LIFTS==='only')list=[]
    list.push(...liftViews(anchors))
  }
  if(process.env.CITYLIFE){
    if(process.env.CITYLIFE==='only')list=[]
    if(!anchors.notes?.length)throw Error('No issued CityKit placements')
    list.push(...tour({...anchors,life:true}))
  }
  if(process.env.TOUR){
    if(process.env.TOUR==='only')list=[]
    list.push(...tour(anchors))
  }
  if(process.env.PLAZAS) {
    if(process.env.PLAZAS==='only')list=[]
    const metricPoint=(...args)=>({...point(...args),metric:true})
    for(const {x,y,z,s,c,height,id,base} of anchors.plazas) {
      const at=(a,b,h)=>[x+a*c+h*s,b,z-a*s+h*c]
      list.push({...metricPoint(id,at(-37,y+.578*height,547),at(0,y+.452*height,0),1.106),wait:54})
      list.push({...metricPoint(id+'-works',at(-10,y+56,169),at(1,base+54,0),.966),wait:31})
      list.push({...metricPoint(id+'-obelisk',at(-55,base+43,77),at(0,base+63,0),.985),wait:37})
      list.push({...metricPoint(id+'-windows',at(16,base+42.28,45.1),at(2,base+52,11.14),.852),wait:36})
      list.push({...metricPoint(id+'-rise',at(29,base+26.25,35),at(0,base+63,0),1.203),wait:32})
      list.push({...metricPoint(id+'-shaft',at(-23,base+86.49,37.6),at(0,base+67.28,11.5),.917),wait:27})
      list.push({...metricPoint(id+'-ring',at(3,base+24.7,43),at(36,base+25.02,20),.909),wait:24})
    }
    const {r,w}=anchors, [x,y,z]=r[0]
    const at=(a,b,h)=>[x+a*w[6]+h*w[7],b,z-a*w[7]+h*w[6]]
    list.push({...point('gatehouse',at(82,y+17,17),at(4,y+3,0),.782),wait:44})
    list.push({...point('loading',at(36,w[4]+4,.9),at(6,w[4]+7,6),.964),wait:41})
  }
 }
 if((process.env.PLAZAS||process.env.TOUR||liftViews)&&!anchors)throw Error('The game did not return a live city survey')
 writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))
 if(process.env.FLEET)list=fleetViews(anchors)
 if (process.env.PICK) {
    const keys=process.env.PICK.split(',')
    list=keys.map(k=>list.find(v=>v.name===k)).filter(Boolean)
    if(!list.length)throw Error('Requested visit unavailable')
    writeFileSync(folder+'/itinerary.json',JSON.stringify({mission,W,H,list},null,2))
 }
 const pending=[]
 const frameSummary=[]
 for (const cam of list){
   const n=await page.evaluate(([v,k])=>{
     globalThis.__cityFile=null
     globalThis.__savedModels=null
     globalThis.__photoStart=performance.now()
     globalThis.__photoPass=0
     globalThis.__cityReview=v
     if(k){globalThis.__cityTarget=globalThis.__cityN+k;globalThis.__settleLimit=globalThis.__cityTarget+5}
     return globalThis.__cityN
   },[cam,software?+(process.env.FRAMES||6)+1:0])
   const time=Date.now()
   if(!software){
     await page.waitForFunction(target=>globalThis.__cityN>=target,n+(cam.wait||+(process.env.FRAMES||32)),{timeout:150000})
     if(Date.now()-time<1300)await page.waitForTimeout(1300-(Date.now()-time))
     await page.evaluate(()=>{globalThis.__citySave=true})
   }
   await page.waitForFunction(()=>globalThis.__cityFile||globalThis.__stopPhoto,undefined,{timeout:software?(process.env.FLEET?5400000:1230000):60000})
   if(failed)throw Error(failed)
   const out=await page.evaluate(()=>{const f=globalThis.__cityFile;globalThis.__cityFile=null;return f})
   if(process.env.MODEL_LOG){
     const selected=await page.evaluate(()=>globalThis.__savedModels)
     if(!selected)throw Error('No model record for '+cam.name)
     const optical=await page.evaluate(()=>globalThis.__falloff?.[globalThis.__cityReview?.name]);if(optical)writeFileSync(folder+'/'+cam.name+'-optical.json',JSON.stringify(optical));const layers=await page.evaluate(()=>globalThis.__coats?.[globalThis.__cityReview?.name]);if(layers)writeFileSync(folder+'/'+cam.name+'-buffers.json',JSON.stringify(layers));for(const [key,code] of Object.entries(selected.aisle?.[cam.name]?.origins??{}))writeFileSync(folder+'/'+cam.name+'-'+key+'-texture.png',Buffer.from(code,'base64'));writeFileSync(folder+'/'+cam.name+'-models.json',JSON.stringify(selected))
     const passes=await page.evaluate(()=>globalThis.__photoPass)
     if(prefetch&&passes<2)throw Error('Unsettled photograph '+cam.name)
     log('draws',cam.name,selected.tick,selected.active.length,selected.pending.length,passes)
   }
   if(cam.fleet){
     const proof=await page.evaluate(()=>globalThis.__fleetSaved)
     if(!proof||(cam.fleet.id!==null&&proof.detail!==2)){log('Not seated',cam.name,proof);continue}
     writeFileSync(folder+'/'+cam.name+'.json',JSON.stringify(proof))
   }
   if(process.env.FOOTPRINT){
     const footprint=await page.evaluate(()=>globalThis.__streetBytes?.())
     if(!footprint)throw Error('No measured city prototypes')
     const [n,active,all,seen]=Object.values(footprint.bins).reduce((a,b)=>a.map((v,i)=>v+b[i]),[0,0,0,0])
     writeFileSync(folder+'/size-'+cam.name+'.json',JSON.stringify(footprint))
     log('MiB',cam.name,n,active,...[all,seen,footprint.heap].map(v=>Math.round(v/1048576)),footprint.orders,footprint.tick)
   }
   const buffer=Buffer.from(out.split(',')[1],'base64')
   if(buffer.length<W*H*.015){
     if(process.env.SCOUT_NEAR==='1'&&cam.metric){log('Skipping obstructed lens',cam.name);continue}
     throw Error('Capture is blank '+cam.name)
   }
   writeFileSync(folder+'/'+cam.name+'.jpg',buffer)
   if(cam.lift) {
     const proof=await page.evaluate(()=>globalThis.__liftSaved)
     log(cam.name,JSON.stringify(proof))
     writeFileSync(folder+'/'+cam.name+'.json',JSON.stringify(proof,null,2))
   }
   pending.push({name:cam.name,src:out})
   const actual=await page.evaluate(()=>globalThis.__currentCam)
   const taken=await summary().catch(()=>null)
   frameSummary.push({name:cam.name,actual,taken})
   writeFileSync(folder+'/frames.json',JSON.stringify(frameSummary,null,2))
   log(cam.name,'want',cam.from,'actual',actual,'drawn',JSON.stringify(taken))
 }
 if(!pending.length)throw Error('No usable cameras')
 if(compilation||failed)throw Error(compilation||failed)
 writeFileSync(folder+'/frames.json',JSON.stringify(frameSummary,null,2))
 const proofs=await browser.newPage()
 for(let i=0;i<pending.length;i+=12){
   const mosaic=await proofs.evaluate(async rows=>{
    const canvas=document.createElement('canvas')
    canvas.width=1080
    canvas.height=Math.ceil(rows.length/3)*222
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#10161a'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    for(const [j,r]of rows.entries()){
      const sheet=new Image();sheet.src=r.src;await sheet.decode()
      const x=j%3*360,y=Math.floor(j/3)*222
      ctx.drawImage(sheet,x+2,y+2,356,200)
      ctx.fillStyle='#dde2df';ctx.font='12px system-ui';ctx.fillText(r.name,x+9,y+216)
    }
    return canvas.toDataURL('image/jpeg',.923)
   },pending.slice(i,i+12))
   writeFileSync(folder+'/sheet-'+(1+i/12)+'.jpg',Buffer.from(mosaic.split(',')[1],'base64'))
 }
 await proofs.close()
 if (liftViews&&!anchors?.lifts)throw Error('No lift camera available')
} finally {await browser?.close();await server?.close()}
