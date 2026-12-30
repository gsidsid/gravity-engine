// Enamel and slip-transfers. The steel number templates are pierced
// through their whole thickness. Each segment is a separate window so
// the centre of a six or eight remains attached to the parent sheet.
import { type V, type Coating, X, Y, Z } from '../../vessel/geometry'
import { type Bench, sides, web } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, scuffs, vent } from './fabrication.ts'
import { cutout, harness, haze, linen, mesh, mill, oxide, pewter, runoff, tar } from './salvage.ts'
import { cheek, flaps, push, shoe } from './machinery.ts'
import { bins, jobs, signCase, sill } from './trade.ts'
import { dustHood, endWheel, journal, printCabinet, inkLine } from './printRoom.ts'
import { apron } from './wearKit.ts'
import { cashbox } from './cashbox.ts'
import { encoder } from './radio.ts'
import { cup, glaze } from './pottery.ts'

const level=.914
// Segment order follows the outer ring clockwise from the top, then
// the centre bar. Crossing the three horizontal cuts needs just 9 rows.
const digits=['012345','12','01346','01236','1256','02356','023456','012','0123456','012356']
const holes=[[2,6,7,8],[6,7,4.6,6.7],[6,7,1.3,3.4],[2,6,0,1],[1,2,1.3,3.4],[1,2,4.6,6.7],[2,6,3.5,4.5]]

function screen(b:Bench,[x,y,z]:V,w:number,text:string,stock:Coating){
  const {g}=b
  const scale=w/(text.length*8+2),height=10*scale,depth=.012
  const p=(u:number,v:number,d:number):V=>[x-w*.5+u*scale,y+(v-4)*scale,z+d*depth*.5]
  const last=w/scale
  const apertures=[...text].flatMap((char,j)=>[...digits[+char]].map(k=>{
    const [l,r,t,q]=holes[+k]
    return [1+j*8+l,1+j*8+r,t,q]
  }))
  const lines=[-1,0,1,1.3,3.4,3.5,4.5,4.6,6.7,7,8,9]
  const face=(l:number,r:number,t:number,q:number)=>{
    for(const s of sides)g.face([p(l,t,s),p(r,t,s),p(r,q,s),p(l,q,s)],stock,[0,0,s])
  }
  for(let i=1;i<lines.length;i++){
    const t=lines[i-1],q=lines[i]
    let edge=0
    for(const [l,r] of apertures.filter(v=>v[2]<=t&&v[3]>=q).sort((a,b)=>a[0]-b[0])){
      if(l>edge)face(edge,l,t,q)
      edge=r
    }
    if(edge<last)face(edge,last,t,q)
  }
  const walls=(l:number,r:number,t:number,q:number,inside:number)=>{
    for(const s of sides){
      const u=s>0?r:l,v=s>0?q:t
      g.face([p(u,t,-1),p(u,q,-1),p(u,q,1),p(u,t,1)],stock,[s*inside,0,0])
      g.face([p(l,v,-1),p(r,v,-1),p(r,v,1),p(l,v,1)],stock,[0,s*inside,0])
    }
  }
  walls(0,last,-1,9,1)
  for(const [l,r,t,q] of apertures)walls(l,r,t,q,-1)
  for(const s of sides){
    const v=y+height*.43*s
    g.box(aged(iron,.833),[x,v,z-.006],[w+.069,.022,.052],.005)
    if(b.fine)for(const t of sides)bolt(b,[x+t*w*.469,v,z+.02],.013)
  }
}

function inks(b:Bench,[x,y,z]:V,n:number){
  const {g,fine}=b
  g.box(aged(mill,.792),[x,y+.023,z],[n*.197+.029,.051,.227],.008)
  for(let j=0;j<n;j++){
    const u=x+(j-.5*(n-1))*.197
    const ink=glaze[(j+2)%glaze.length]
    cup(b,[u,y+.047,z],.082,.132,aged(iron,.797))
    g.pipe(aged(ink,.697),[u,y+.127,z],[u,y+.157,z],.082,b.n)
    if(fine){
      const tip:V=[u+.029,y+.281+j%2*.041,z-.034]
      g.pipe(aged(b.m.inlay,.696),[u-.043,y+.132,z+.027],tip,.008,8)
      g.pipe(pewter,[tip[0]-.014,tip[1]-.027,tip[2]+.009],[tip[0]+.007,tip[1]+.013,tip[2]-.006],.013,8)
      g.beam(ink,tip,[tip[0]+.024,tip[1]+.049,tip[2]-.02],.017,.034,.006)
      g.box(ink,[u,y+.116,z+.073],[.113,.053,.029],.009)
    }
  }
}

function pantograph(b:Bench){
  const {g,m,fine}=b
  // A freehand stylus drives the cutter over the name plate at a
  // reduced scale. The arm tips can be clamped to either slide.
  for(const x of [-1.24,.043,1.173]){
    shoe(b,x,-.019,.273,.891,.139,mill)
    g.box(aged(m.inlay,.732),[x,.477,.038],[.139,.747,.689],.017)
  }
  g.box(ash,[.032,.398,-.073],[2.52,.339,.281],.041)
  bins(b,[.61,.226,.011],.901,.727,3,aged(m.panel,.761))
  sill(b,[0,level,.017],2.837,.931,aged(m.inlay,.884))
  g.box(aged(iron,.696),[-.62,level+.037,.094],[1.304,.081,.741],.011)
  g.box(aged(linen,.788),[-.624,level+.091,.116],[.853,.031,.458],.013)
  g.box(ash,[-1.156,1.134,-.031],[.193,.31,.483],.014)
  for(const s of sides){
    g.box(aged(m.frame,.876),[-.714,1.057,.111+s*.295],[.928,.133,.077],.009)
    if(fine)for(const t of sides)bolt(b,[-.719+t*.346,1.1235,.111+s*.295],.024,Y)
  }
  const joints:V[]=[[-1.163,1.411,-.033],[-.748,1.411,.264],[-.248,1.411,.086],[-.668,1.411,-.241]]
  for(const [j,a] of joints.entries()){
    const c=joints[(j+1)%4]
    const v=j%2?.024:-.024
    g.beam(j%2?aged(m.trim,.718):ash,[a[0],a[1]+v,a[2]],[c[0],c[1]+v,c[2]],.041,.071,.008)
    g.pipe(aged(iron,.771),[a[0],1.324,a[2]],[a[0],1.483,a[2]],.046,b.n)
    bolt(b,[a[0],1.483,a[2]],.027,Y)
  }
  g.pipe(aged(m.trim,.829),[-1.163,1.134,-.033],[-1.163,1.391,-.033],.071,b.n)
  g.pipe(iron,[-.248,1.016,.086],[-.248,1.674,.086],.039,b.n)
  g.pipe(aged(m.panel,.841),[-.248,1.527,.086],[-.248,1.687,.086],.067,b.n)
  g.pipe(brass,[-.748,1.011,.264],[-.748,1.355,.264],.019,9)
  // On the completed plate a dark backing makes the apertures legible.
  g.box(aged(blueing,.829),[-.626,.539,.189],[1.086,.51,.189],.019)
  g.box(aged(m.frame,.781),[-.624,.535,.291],[.941,.379,.089],.013)
  screen(b,[-.626,.534,.344],.821,'073',aged(linen,.997))
  for(const x of [.214,1.151])g.box(aged(m.frame,.776),[x,1.508,-.29],[.093,1.287,.097],.013)
  g.box(aged(m.inlay,.651),[.674,1.741,-.258],[1.042,.771,.194],.013)
  screen(b,[.684,1.603,-.153],.74,'268',pewter)
  signCase(b,[.682,1.986,-.163],.826,.191,'DIE',mill,linen)
  cashbox(b,[.931,level,.181],'77')
  inks(b,[.315,level,.137],2)
  if(fine){
    harness(b,[.185,1.923,-.267],[-.241,1.613,.091],.344,tar,2,.013)
    for(let i=0;i<3;i++){
      const u=-.738+.177*i
      g.box(aged(iron,.826),[u,1.015,.106],[.118,.022,.153],.009)
      g.box(aged(nickel,.713),[u,1.024,.106],[.088,.012,.116],.004)
      bolt(b,[u,1.03,.107],.029,Y)
    }
    scuffs(b,[-.926,1.0205,.146],X,Y,.573,.134,17,oxide,12)
  }
}

function exposure(b:Bench){
  const {g,m,fine,tube}=b
  shoe(b,0,-.033,2.967,.983,.132,blueing)
  g.box(aged(m.inlay,.821),[.014,.51,-.117],[2.734,.781,.839],.083)
  sill(b,[.017,level,.023],2.881,1.197,aged(m.trim,.761))
  cutout(b,[.91,.463,.297],.611,.543,'UV',aged(m.panel,.719))
  vent(b,[-.451,.458,.303],1.571,.394,aged(m.frame,.861),7)
  cashbox(b,[-.997,level,.184],'23')
  g.box(aged(m.frame,.839),[.487,1.062,.094],[1.664,.301,.862],.053)
  g.box(blueing,[.49,1.174,.073],[1.497,.144,.728],.027)
  g.box(aged(m.panel,.831),[.491,1.243,.074],[1.446,.033,.557],.006)
  for(const x of [-.283,1.25]){
    cheek(b,aged(m.panel,.842),x,.157,[[1.067,-.38],[1.073,.299],[1.814,-.161],[1.774,-.411]])
    g.pipe(nickel,[x-.113,1.537,-.186],[x+.111,1.537,-.186],.083,b.n)
  }
  g.box(aged(m.frame,.729),[.484,1.662,-.269],[1.513,.967,.291],.043)
  g.box(aged(m.signal,.63),[.479,1.667,-.119],[1.361,.574,.057],.009)
  screen(b,[.482,1.673,-.083],1.243,'1357',aged(m.inlay,.524))
  signCase(b,[.472,2.111,-.184],1.171,.202,'COAT',aged(m.frame,.767),m.signal)
  flaps(b,[.139,1.047,.527],.126,'044')
  for(let j=0;j<3;j++)push(b,[.571+.19*j,1.054,.523],.051,j===2?m.accent:nickel)
  tube(ash,[[-.147,1.934,-.341],[-.137,2.383,-.337],[1.087,2.382,-.334],[1.097,1.841,-.338]],.033,.087)
  if(fine){
    g.box(ash,[-.997,1.204,-.316],[.533,.647,.219],.027)
    encoder(b,[-1.141,1.398,-.202],.047,.734)
    label(b,[-.961,1.398,-.2065],.211,.083,'FOIL',linen,tar,true)
    harness(b,[.783,1.387,-.366],[-1.056,1.264,-.337],.289,tar,2,.021)
    boltSet(b,[.476,1.056,.525],1.451,.197,.019)
    for(let j=0;j<5;j++)g.box(aged(haze,.696),[-.037+j*.247,1.264,.11],[.221,.014,.312],.003)
  }
}

function pattern(b:Bench){
  const {g,m,fine,n}=b
  g.box(aged(oxide,.822),[0,.067,.011],[2.932,.134,1.151],.021)
  // Guarded etching reel with a fresh web, offcut trough and brass
  // index wheel. Proofs remain clipped under the worktop.
  const c:V=[-.921,1.239,.052]
  for(const s of sides){
    const x=-.921+s*.391
    journal(b,c,s)
    // The axle ends beneath the bronze sleeve on both journals.
    g.pipe(aged(iron,.696),[x-.1,c[1],c[2]],[x+.1,c[1],c[2]],.107,n)
    endWheel(b,c,s)
    g.box(aged(m.trim,.731),[x,.198,.004],[.164,.164,.87],.011)
  }
  dustHood(b)
  g.band(aged(brass,.662),c,-.277,.273,.426,0,.021,n*2)
  // The winding already supplies the hub. Turn the exposed ridges only;
  // the inside and side faces of a closed annulus would be buried.
  for(let j=-3;j<=3;j++){
    const x=j*.069
    g.turn(aged(oxide,.721),c,[[x-.023,.422],[x-.014,.431],[x+.014,.431],[x+.023,.422]],n*2)
  }
  web(b,aged(linen,.691),-.918,.307,.011,[[1.508,.355],[1.409,.464],[1.309,.503],[1.167,.506],[1.046,.458],[.956,.403],[.881,.315],[.826,.238],[.703,.155]])
  g.box(ash,[.493,.494,-.053],[1.861,.737,.951],.019)
  g.box(aged(m.inlay,.687),[.567,.461,.406],[1.561,.593,.209],.029)
  screen(b,[.574,.449,.519],1.286,'7042',aged(linen,.958))
  sill(b,[.503,level,.037],1.927,1.078,aged(nickel,.694))
  cashbox(b,[1.069,level,.241],'42')
  printCabinet(b)
  apron(b)
  inks(b,[.174,level,.212],4)
  jobs(b,[.557,level,-.307],1.267,['30','45','57','74'],.717)
  // Keep the fixed trough 15 mm below the flange at bottom dead centre.
  g.box(aged(m.frame,.817),[-.937,.633,.179],[1.029,.176,.734],.023)
  signCase(b,[-.932,.677,.511],.877,.186,'INK',mill,linen)
  if(fine){
    mesh(b,[-1.424,.727,-.042],[-1,0,0],.731,1.029,.143)
    g.box(ash,[-1.387,.731,.21],[.104,1.162,.154],.009)
    inkLine(b)
    for(let j=0;j<5;j++){
      const v=1.159+.031*j
      g.box(aged(iron,.741),[-.929,v,.51],[.116+.026*(j%3),.013,.012])
      g.box(aged(iron,.741),[-.819,v,.511],[.023,.013,.012])
    }
    runoff(b,[.613,.69,.5105],Z,.884,.371,oxide,64,17)
  }
}

export function stencils(b:Bench){
  if(b.theme==='alpine')pantograph(b)
  else if(b.theme==='ice')exposure(b)
  else pattern(b)
}
