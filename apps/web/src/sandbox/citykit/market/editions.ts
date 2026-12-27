import { type V, X, Z, add } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, forward, tin, coal } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, noise, scuffs, plate } from './fabrication.ts'
import { letters } from './signs.ts'
import { haze, linen, mill, oxide, pewter, runoff, scale } from './salvage.ts'
import { strand, skin } from './tailor.ts'

export const vellum=metal.grit(0xc9bea2), leather=metal.grit(0x493a32)
const navy=metal.grit(0x243c46),ink=metal.grit(0x32362d),signed=metal.grit(0x6c4033)
const covers=[navy,leather,signed,metal.grit(0x414f4b),metal.grit(0x6d5c49),metal.grit(0x45404c)]

// Latitude, longitude and the actual station sequence are stamped into a
// flat portion of the paper web. A reader can follow the route between
// two gates in either direction.
export function printChart(b:Bench,[x,y,z]:V,w:number,h:number,legend:string){
  const {g,fine}=b
  const color=aged(navy,1.17),lines=metal.grit(0x908c7b)
  g.box(vellum,[x,y,z],[w,h,.007])
  g.box(color,[x,y+h*.346,z+.003],[w*.92,h*.197,.005])
  letters(b,legend,[x,y+h*.344,z+.0067],Math.min(w*.107,h*.118),vellum)
  const path:[number,number][]=legend==='GATE'?
    [[-.359,-.317],[-.341,-.138],[-.178,-.138],[-.063,.065],[.279,.065],[.367,.109]]:
    [[-.359,-.317],[-.259,-.221],[-.099,-.221],[.062,-.038],[.279,-.038],[.367,.109]]
  const p=(a:number,u:number,d=.004):V=>[x+a*w,y+u*h,z+d]
  if(fine){
    for(let i=-3;i<=3;i++){
      g.box(lines,p(.113*i,-.097,.0037),[.0018,h*.478,.001])
      g.box(lines,p(0,-.097+i*.078,.0039),[w*.808,.0018,.0012])
    }
    // Shorelines use a mirrored-stamp register mark in a different ink.
    for(let j=0;j<2;j++){
      const shore=Array.from({length:21},(_,i):V=>{
        const a=i/20-.5
        return p(a*.791,-.097+(j?-.111:.116)+a*.061+.042*Math.sin(i*.77+.74*j),.0049)
      })
      strand(b,lines,shore,.0017,5)
    }
    for(const s of sides)g.box(ink,p(s*.207,-.417),[.31*w,.009,.0012])
    letters(b,'A1',p(-.319,-.108,.0057),w*.051,ink)
    letters(b,'B2',p(.219,.051,.0057),w*.052,ink)
  }
  strand(b,signed,path.map(([a,v])=>p(a,v,.0049)),w*.0087,6)
  for(const j of [0,2,4,5]){
    const [a,v]=path[j]
    g.pipe(ink,p(a,v,.002),p(a,v,.008),w*.021,10)
    if(fine)g.pipe(vellum,p(a,v,.007),p(a,v,.01),w*.01,8)
  }
}

function book(b:Bench,[x,y,z]:V,w:number,h:number,d:number,seed:number){
  const {g,fine}=b
  const cover=covers[Math.floor(noise(seed+6.747)*covers.length)]
  g.box(cover,[x,y+h*.5,z],[w,h,d],fine?.004:0)
  if(!fine)return
  g.box(aged(vellum,.833+.155*noise(seed-.23)),[x,y+h-.006,z-.01],[w-.012,.019,d-.038],.004)
  const front=z+d*.5
  for(const v of [.172,.825]){
    g.box(aged(cover,.742),[x,y+h*v,front],[w-.003,.014,.007],.002)
    g.box(brass,[x,y+h*v,front+.003],[w*.649,.004,.003])
  }
  g.box(aged(cover,.582),[x,y+h*.576,front],[w-.007,h*.255,.006],.002)
  for(const i of [-1,0,1])g.box(buff,[x,y+h*.573+i*.013,front+.003],[w*(i===1?.43:.667),.004,.002])
  g.box(buff,[x,y+h*.253,front],[w*.511,.023,.005])
}

export function editions(b:Bench,[x,y,z]:V,width:number,rows:number,count:number){
  const {g,fine,m}=b
  const pitch=.399
  for(const s of sides)g.box(leather,[x+s*width*.5,y+pitch*rows*.5,z],[.042,pitch*rows+.073,.356],.009)
  g.box(ash,[x,y+pitch*rows*.5,z-.148],[width+.031,pitch*rows,.057],.018)
  for(let row=0;row<=rows;row++){
    const shelf=y+row*pitch
    g.box(m.inlay,[x,shelf,z],[width+.027,.038,.36],.007)
    g.box(brass,[x,shelf-.008,z+.18],[width-.016,.023,.018],.005)
    if(row===rows)continue
    const span=(width-.091)/count
    for(let i=0;i<count;i++){
      const seed=i+31.16*row+x
      const h=.211+.134*noise(seed)
      const offset=-.009+.036*noise(seed+.14)
      const d=.201+noise(34+i+row*.93)*.066
      const u=x+(i-(count-1)*.5)*span
      book(b,[u,shelf+.018,z+offset],span*(.816+.162*noise(.44+seed)),h,d,seed)
    }
    if(fine){
      for(const s of sides)bolt(b,[x+s*(width*.5-.062),shelf-.008,z+.189],.012)
      label(b,[x,shelf+.001,z+.19],.162,.044,'0'+(row+1),buff,coal,true)
    }
  }
}

// A folio opened on a sloping cradle. The height profile dips into the
// binding, rises over the sewing and settles again toward the fore edge.
// The index ribbon, glued spine and boards meet along the same hinge.
export function folio(b:Bench,[x,y,z]:V,w:number,h:number){
  const {g,m,fine}=b
  const slope=.421
  const board=(a:number,v:number,d:number):V=>[x+a,y+v,z-v*slope+d]
  g.box(m.frame,[x,y+.026,z-.123],[w+.042,.059,.332],.016)
  for(const s of sides){
    const u=w*.317*s
    g.beam(brass,board(u,.017,-.264),board(u,h*.829,-.076),.037,.036)
    g.beam(leather,board(.254*w*s,.028,-.048),board(.254*w*s,h+.032,-.048),.043,w*.486)
    const points=(v:number,t:number,d=0):V=>board(t*w*.494*s,h*v+.036,.019*Math.sin(Math.PI*t)+.011*(1-t)+d)
    const cuts=fine?16:6
    const rows=Array.from({length:5},(_,i)=>Array.from({length:cuts+1},(_,j)=>points(i/4,j/cuts)))
    skin(b,vellum,rows.map(row=>s>0?row:[...row].reverse()),false)
    const rim=rows.map(row=>[row[cuts],add(row[cuts],[0,0,-.036])])
    skin(b,aged(vellum,.668),s<0?rim.reverse():rim,false)
    g.beam(m.trim,board(s*w*.243,.059,-.022),board(s*w*.243,.062,.037),.021,.071)
    if(fine){
      const lines=s===1?14:10
      for(let i=0;i<lines;i++){
        const level=.127+i*.052
        const strip=Array.from({length:8},(_,k)=>points(level,.109+k*.102*(i%4===0?.74:1),.00074))
        strand(b,ink,strip,.0013,5)
      }
      const ribbon=Array.from({length:10},(_,j)=>points(j/9,.038,.001))
      strand(b,brass,ribbon,.004,6)
      for(const i of [1,5,9,13]){
        const t=(i+.2)/16
        g.box(signed,points(1,t,.001),[.016,.027,.004])
      }
    }
  }
  g.beam(coal,board(0,.029,.006),board(0,h+.038,.006),.021,.027)
}

export function drawerBank(b:Bench,[x,y,z]:V,w:number,rows:number,columns:number){
  const {g,fine,m}=b
  const d=.688, h=rows*.168+.112,step=(w-.153)/columns
  g.box(m.frame,[x,y+.054,z],[w-.128,.116,d-.109],.024)
  g.box(aged(leather,.668),[x,y+h*.5+.039,z],[w-.057,h-.066,d-.037],.026)
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
    const u=x+(i-(columns-1)/2)*step,v=y+.187+.168*j,off=i===1&&j===rows-1?.19:0
    const front=z+.346+off
    if(off){
      g.box(blueing,[u,v-.021,z+.387],[step-.051,.091,.268],.011)
      if(fine)for(let k=-2;k<=2;k++){
        g.box(k%2?vellum:buff,[u+k*.073,v+.033,z+.411],[.065,.049,.167],.004)
      }
    }
    const stock=b.theme==='ice'?i===j?haze:b.m.frame:b.theme==='alpine'?i+j===5?mill:leather:(i+j)%3?oxide:haze
    const plateFinish=aged(stock,.782+.301*noise(i+7.527*j))
    plate(b,[u,v,front],step-.01,.157,.056,plateFinish,.017)
    g.box(pewter,[u,v+.013,front+.03],[step*.439,.067,.012],.004)
    g.box(ink,[u,v+.016,front+.036],[step*.363,.052,.005])
    g.box(aged(linen,.878+.244*noise(i+j*11)),[u,v+.016,front+.039],[step*.321,.042,.003])
    g.box(aged(pewter,.846+.178*noise(j+12*i)),[u,v-.032,front+.049],[step*.437,.024,.052],.008)
    if(fine){
      for(const s of sides){
        const x=u+step*.397*s
        bolt(b,[x,v,front+.028],.016)
        runoff(b,[x,v-.003,front+.028],Z,.063,.061,aged(plateFinish,.663),17.218*i+4.739*j+s,4)
      }
      scuffs(b,[u-step*.188,v-.032,front+.075],X,Z,step*.382,.0024,37*i+j,scale,7)
      letters(b,String(i+1)+String(j+1),[u,v+.016,front+.042],.029,ash)
    }
  }
  g.box(iron,[x,y+h+.014,z],[w,.058,d+.038],.017)
  g.box(aged(m.inlay,.79),[x,y+h+.056,z],[w+.027,.049,d+.058],.013)
  if(fine){
    scuffs(b,[x-w*.408,y+h+.056,z+.373],X,Z,w*.833,.018,8,nickel,14)
    for(const s of sides)g.box(tin,[x+s*(w*.5-.031),y+h*.5,z+.319],[.017,h,.019])
  }
  return y+h+.0805
}

export function rollStock(b:Bench,[x,y,z]:V,h:number,r:number){
  const {g,n,m}=b
  const c:V=[x,y,z]
  g.band(buff,c,0,h,r,r*.591,.004,n,upright)
  g.band(aged(vellum,.631),c,.012,h+.016,r*.617,r*.484,.003,n,upright)
  g.band(m.inlay,c,h*.404,h*.506,r*1.041,r*.853,.003,n,upright)
  g.box(brass,[x,y+h*.45,z+r],[.032,.029,.009],.004)
}

export function wheel(b:Bench,c:V,r:number){
  const {g,n,fine}=b
  g.band(aged(brass,.882),c,-.042,.037,r,r*.844,.013,n*2,forward)
  g.band(blueing,c,-.063,.074,r*.187,0,.007,n,forward)
  g.band(tin,c,.068,.091,r*.137,0,.004,8,forward)
  for(let j=0;j<7;j++){
    const a=j*Math.PI*2/7
    const p=(h:number,t:number,d:number):V=>[c[0]+h*Math.cos(t)*r,c[1]+h*Math.sin(t)*r,c[2]+d]
    strand(b,j===0?iron:leather,[p(.129,a,0),p(.296,a-.047,0),p(.533,a-.122,0),p(.891,a-.213,0)],
      [.027,.034,.023,.027],fine?11:7)
    if(fine)bolt(b,p(.917,a-.213,.037),.018)
  }
  const u=c[0]+r*.708,v=c[1]-r*.548
  g.pipe(tin,[u,v,c[2]],[u,v,c[2]+.212],.02,n)
  g.band(leather,[u,v,c[2]],.071,.233,.035,0,.012,n,forward)
}
