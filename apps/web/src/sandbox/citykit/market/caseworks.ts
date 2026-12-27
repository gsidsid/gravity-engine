// Baggage refit. On the trunk the lid, return flange and rolled lining
// are separate surfaces. The work pad carries new pins, buckle blanks,
// rivet hammer and stitched samples. No overlay uses the cloth as a plane.
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, capHook, iron, label, latch, nickel, scuffs, vent } from './fabrication.ts'
import { cutout, harness, linen, mesh, mill, oxide, pewter, runoff, tar, webbing } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { jobs, signCase, sill } from './trade.ts'
import { cashbox } from './cashbox.ts'
import { canvas, luggage } from './bonds.ts'
import { cubic, pad, strand } from './tailor.ts'
import { dial } from './service.ts'
import { surveyCase } from './weigh.ts'

const hide=metal.grit(0x4d392d),twill=metal.cord(0x56574f),green=metal.enamel(0x34403c)
const level=.877

function trunk(b:Bench,[x,y,z]:V,stock:Coating){
  const {g,m,fine}=b
  const w=1.08,d=.726
  g.box(aged(mill,.738),[x,y+.051,z],[w,.107,d],.041)
  g.box(aged(twill,.711),[x,y+.092,z],[w-.041,.066,d-.051],.017)
  for(const s of sides){
    const u=x+s*.504,v=z+s*.321
    g.box(aged(stock,.683),[u,y+.174,z],[.066,.283,.683],.017)
    g.box(stock,[x,y+.178,v],[1.037,.286,.076],.023)
    g.box(aged(m.trim,.771),[x,y+.313,v],[1.062,.047,.079],.009)
    g.box(aged(m.trim,.718),[u,y+.314,z],[.071,.056,.624],.013)
    for(const t of sides){
      g.box(ash,[u,y+.081,z+t*.321],[.101,.111,.107],.017)
      if(t===1)bolt(b,[u,y+.083,z+.3745],.017)
    }
    const r=x+.334*s
    g.box(aged(hide,.681),[r,y+.173,z+.348],[.081,.297,.046],.009)
    latch(b,[r,y+.273,z+.367])
    g.pipe(pewter,[r-.091,y+.319,z-.344],[r+.097,y+.319,z-.344],.029,11)
    web(b,aged(webbing,.79),r,.078,.014,[[y+.206,z-.308],[y+.139,z-.203],[y+.121,z+.067],[y+.139,z+.333],[y+.267,z+.329]])
  }
  capHook(b,[x,y+.178,z+.359],.269,.097)
  // Liner, stitched lid seam and a sprung identification board.
  g.box(stock,[x,y+.669,z-.337],[1.136,.751,.149],.043)
  g.box(aged(mill,.779),[x,y+.679,z-.259],[1.044,.654,.067],.019)
  g.box(aged(twill,.814),[x,y+.684,z-.209],[.981,.611,.069],.019)
  pad(b,aged(twill,.632),[x,y+.619,z-.177],[.413,.179,.057],[X,Y,Z],fine?21:13,fine?16:7)
  g.box(aged(hide,.82),[x,y+.786,z-.168],[.951,.048,.057],.009)
  label(b,[x-.197,y+.884,z-.1745],.317,.089,'BAG 72',linen,tar,true)
  g.box(aged(canvas,.918),[x-.154,y+.159,z+.044],[.434,.103,.311],.029)
  g.box(aged(linen,.877),[x-.138,y+.214,z+.037],[.326,.037,.277],.017)
  if(fine){
    for(const s of sides){
      const u=x+s*.421
      g.pipe(aged(brass,.754),[u,y+.281,z+.023],[u,y+.667,z-.174],.013,8)
      bolt(b,[u,y+.689,z-.1745],.021)
      const v=x+s*.311
      g.box(ash,[v,y+.685,z-.121],[.084,.238,.041],.011)
      g.box(aged(m.trim,.782),[v,y+.711,z-.094],[.136,.073,.039],.011)
      bolt(b,[v,y+.713,z-.0745],.023)
    }
    for(let j=0;j<21;j++)g.box(aged(linen,.831),[x-.426+.041*j,y+.786,z-.139],[.021,.004,.004])
    scuffs(b,[x-.456,y+.31,z+.3605],X,Z,.891,.014,37,oxide,16)
    g.pipe(iron,[x+.231,y+.139,z+.178],[x+.349,y+.148,z-.126],.021,8)
    g.pipe(pewter,[x+.168,y+.153,z+.164],[x+.316,y+.151,z+.186],.031,10)
  }
}

function rivets(b:Bench,[x,y,z]:V){
  const {g,m,fine}=b
  g.box(aged(hide,.774),[x,y+.027,z],[.691,.056,.533],.017)
  for(const s of sides){
    const u=x+s*.144
    g.box(aged(twill,.704),[u,y+.061,z-.149],[.231,.031,.141],.009)
    for(let j=-1;j<=1;j++){
      g.pipe(brass,[u+.069*j,y+.076,z-.151],[u+.069*j,y+.109,z-.151],.021,8)
      bolt(b,[u+.069*j,y+.109,z-.151],.024,Y)
    }
    g.box(ash,[u,y+.068,z-.016],[.176,.034,.076],.009)
    g.box(aged(m.trim,.652),[u,y+.081,z-.011],[.147,.023,.051],.007)
  }
  g.pipe(aged(m.inlay,.668),[x-.274,y+.068,z+.173],[x+.155,y+.089,z+.134],.019,11)
  g.pipe(ash,[x+.156,y+.093,z+.041],[x+.157,y+.095,z+.222],.039,b.n,.026)
  g.pipe(nickel,[x+.156,y+.093,z+.033],[x+.156,y+.093,z+.069],.041,9)
  if(fine)scuffs(b,[x-.271,y+.023,z+.2665],X,Z,.492,.013,33,pewter,9)
}

function straps(b:Bench){
  const {g,m,fine}=b
  // A cut-down freight car. Locks, a side-door kick plate and the
  // lower pallet cavity survive underneath the trunk workbench.
  g.box(aged(oxide,.791),[-.051,.061,.011],[2.947,.122,1.179],.029)
  g.box(aged(m.inlay,.714),[-.498,.429,-.073],[1.811,.686,.876],.031)
  for(const s of sides){
    const x=-.518+s*.663
    g.box(aged(m.frame,.832),[x,.472,.399],[.157,.643,.171],.014)
    g.box(ash,[x,.447,.472],[.231,.461,.128],.019)
    for(const t of sides)g.box(aged(m.trim,.607),[x,.451+t*.134,.522],[.163,.079,.079],.011)
    g.pipe(iron,[x,.251,.546],[x,.679,.546],.029,b.n)
    g.box(mill,[x,.454,.537],[.147,.109,.083],.011)
    bolt(b,[x,.454,.5785],.028)
  }
  g.box(mill,[-.517,.486,.433],[1.172,.441,.201],.043)
  signCase(b,[-.509,.534,.514],.973,.206,'CASE',aged(m.panel,.735),linen)
  g.box(ash,[1.052,.424,.016],[.217,.674,.746],.011)
  g.box(aged(iron,.789),[1.008,.176,.001],[.37,.129,.907],.017)
  sill(b,[-.018,level,.016],3.014,1.157,aged(m.inlay,.803))
  trunk(b,[-.769,level,.03],aged(m.panel,.68))
  rivets(b,[.296,level,.203])
  cashbox(b,[1.036,level,.174],'46')
  jobs(b,[.561,level,-.399],1.263,['16','20','41'],.762)
  if(fine){
    mesh(b,[.682,.434,-.268],Z,.743,.536,.123,aged(iron,.774))
    harness(b,[.421,.566,-.306],[1.061,.567,-.303],.344,tar,2,.014)
    g.box(aged(iron,.741),[-.334,.403,-.452],[.736,.41,.217],.017)
    label(b,[1.053,.456,.389],.161,.103,'R2',linen,tar,true)
  }
}

function pressure(b:Bench){
  const {g,m,n,fine,tube}=b
  shoe(b,0,-.016,2.928,1.128,.141,blueing)
  g.box(aged(m.frame,.812),[.267,.449,-.098],[1.259,.714,.923],.087)
  g.box(aged(m.inlay,.712),[1.072,.398,-.221],[.513,.513,.676],.029)
  for(const s of sides){
    const x=1.193+s*.186
    g.box(aged(iron,.767),[x,.436,.053],[.077,.646,.713],.017)
    g.box(mill,[x,.716,.091],[.141,.099,.811],.019)
  }
  sill(b,[.514,level,.024],1.883,1.157,aged(m.trim,.798))
  g.box(aged(m.panel,.858),[-.878,.99,-.039],[1.091,1.794,.953],.094)
  g.box(aged(m.inlay,.783),[-.896,1.151,.361],[.851,1.206,.293],.071)
  dial(b,[-.895,1.413,.491],.256)
  flaps(b,[-1.022,.881,.507],.128,'047')
  push(b,[-.677,.882,.508],.059,m.accent)
  signCase(b,[-.879,1.857,.379],.81,.202,'TEST',mill,m.signal)
  tube(aged(iron,.797),[[-1.092,1.841,-.073],[-1.097,2.092,-.077],[-.647,2.091,-.077],[-.643,1.812,-.073]],.047,.091)
  vent(b,[.216,.444,.3635],.756,.434,aged(m.inlay,.869),7)
  cutout(b,[1.014,.446,.302],.467,.412,'K2',aged(m.panel,.744))
  surveyCase(b,[.173,level,.098],'TK 16',aged(green,.846))
  cashbox(b,[1.067,level,.232],'64')
  // Inspection hood lights the replacement gasket above the case. Both
  // connection lines terminate in plugs behind the gauge.
  const x=.181
  for(const s of sides){
    const u=x+s*.437
    g.box(aged(m.frame,.748),[u,1.361,-.252],[.077,.973,.124],.019)
    g.pipe(pewter,[u-.071,1.728,-.251],[u+.067,1.728,-.251],.061,n)
    tube(aged(m.inlay,.723),[[u,1.389,-.248],[u,1.688,.154],[u,1.793,-.226]],.024,.087)
  }
  g.box(aged(m.panel,.846),[x,1.756,-.106],[.991,.157,.583],.029)
  g.box(ash,[x,1.663,.174],[.949,.093,.083],.009)
  g.box(m.glow,[x,1.624,.177],[.746,.019,.033],.006)
  tube(aged(oxide,.737),[[-.923,1.793,-.261],[-.919,1.92,-.301],[.244,1.927,-.319],[.242,1.791,-.261]],.029,.061)
  if(fine){
    strand(b,tar,cubic([-.538,1.48,.371],[-.267,1.091,.738],[.03,.909,.584],[.202,1.164,.287],19),.021,8)
    const base:V=[-.897,.34,.416]
    g.box(ash,base,[.537,.277,.131],.019)
    for(const s of sides)g.pipe(nickel,[-.899+s*.147,.336,.473],[-.899+s*.147,.337,.513],.063,9)
    label(b,[-.892,.347,.4815],.113,.063,'LP',linen,tar,true)
    boltSet(b,[x,1.686,.2155],.866,.031,.014)
    runoff(b,[-1.07,1.191,.5075],Z,.241,.191,tar,18,11)
  }
}

function sling(b:Bench){
  const {g,m,fine,tube}=b
  for(const x of [-1.148,-.371,.657,1.331]){
    shoe(b,x,.006,.271,.899,.147,aged(mill,.787))
    cheek(b,aged(m.panel,.579),x,.143,[[.141,-.271],[.132,.364],[.819,.189],[.821,-.149]])
  }
  g.box(aged(iron,.719),[.151,.471,.061],[2.546,.303,.179],.017)
  sill(b,[.046,level,.034],2.923,.927,aged(m.trim,.812))
  cashbox(b,[-.994,level,.166],'7 5')
  rivets(b,[-.258,level,.184])
  const x=.823
  tube(aged(m.inlay,.731),[[x-.533,.752,-.141],[x-.54,2.216,-.161],[x+.533,2.241,-.159],[x+.531,.749,-.136]],.061,.119)
  g.box(mill,[x,2.117,-.016],[.416,.251,.493],.057)
  flaps(b,[x-.043,2.124,.234],.096,'022')
  push(b,[x+.123,2.114,.23],.036,m.signal)
  g.pipe(iron,[x,1.854,.074],[x,2.167,.071],.047,10)
  g.box(ash,[x,1.889,.073],[.657,.079,.159],.013)
  // Wide folded webbing supports the load, with the stitched seams on
  // the two outward bends. The scale is clear of the repair surface.
  for(const s of sides){
    const u=x+s*.234
    web(b,aged(webbing,.716),u,.089,.019,[[1.892,.093],[1.521,-.219],[1.181,-.157],[1.128,-.031],[1.137,.246],[1.283,.341],[1.536,.294],[1.89,.123]])
    g.pipe(nickel,[u-.081,1.887,.101],[u+.081,1.887,.101],.034,b.n)
  }
  luggage(b,[x,1.144,.069],canvas,'R9')
  g.box(aged(m.inlay,.739),[-.553,.523,.138],[1.094,.416,.233],.027)
  signCase(b,[-.544,.553,.241],.966,.221,'SLING',mill,linen)
  jobs(b,[-.487,level,-.283],1.012,['11','58'],.673)
  g.box(aged(iron,.816),[x,.931,.061],[.96,.117,.584],.021)
  for(const s of sides){
    const u=x+.376*s
    g.pipe(pewter,[u,.998,-.257],[u,.998,.376],.031,b.n)
    g.box(ash,[u,1.031,.319],[.103,.093,.081],.009)
    bolt(b,[u,1.033,.3595],.024)
  }
  if(fine){
    mesh(b,[1.411,1.461,-.037],X,.561,1.183,.123,aged(iron,.761))
    g.box(ash,[1.379,1.484,.173],[.104,1.29,.111],.009)
    harness(b,[.343,2.136,-.124],[1.303,2.171,-.137],.213,oxide,2,.014)
  }
}

export function cases(b:Bench){
  if(b.theme==='alpine')straps(b)
  else if(b.theme==='ice')pressure(b)
  else sling(b)
}
