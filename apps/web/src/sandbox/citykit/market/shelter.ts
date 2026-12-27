import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, web, reed, tin, coal } from './craft.ts'
import { aged, brass, bolt, iron, label, nickel, ash, scuffs, buff, rust } from './fabrication.ts'
import { skin, strand } from './tailor.ts'

const zinc=metal.satin(0x747979), ceramic=metal.ceramic(0xacb2ab), canvas=metal.grit(0x5c5351)

// Standard weather interface. Y is the top of the host cabinet. The
// lower 310 mm at the back of the cap overlap its vertical structure.
// The half-width and depth include seams, rain shoes and cantilevered trim.
export function hood(b:Bench,width:number,y:number,z:number,depth:number){
  const {g,fine,m,theme,tube}=b,front=z+depth/2,back=z-depth/2
  g.box(m.frame,[0,y+.024,z],[width*.914,.107,depth*.78],fine?.037:.016)
  if(theme==='alpine'){
    // A sheet-zinc ridge and returned gutter. Removable brass hangers
    // saddle the half-round trough. The downpipes clear the service doors.
    const profile:[number,number][]=[
      [y+.081,back+.025],[y+.253,z-depth*.135],[y+.115,front-.119],[y+.132,front-.061],
    ]
    web(b,m.panel,0,width*.959,.047,profile)
    const lip=front-.071
    g.turn(aged(brass,.851),[0,y+.133,lip],[
      [-width*.5,.059],[width*.5,.059],[width*.5,.048],[-width*.5,.048],
    ],fine?16:8,undefined,Math.PI*.481,Math.PI*1.519)
    g.pipe(nickel,[-width*.5+.009,y+.134,lip+.059],[width*.5-.009,y+.134,lip+.059],.008,8)
    for(const s of sides){
      const x=s*(width*.5-.066)
      tube(m.trim,[[x,y+.103,front-.068],[x,y+.103,z+.053],[x,y-.284,z+.053],[s*width*.329,y-.284,z+.053]],.027,.057)
      g.beam(reed,[s*width*.344,y,z-.073],[s*width*.344,y+.237,z-.135*depth],.052,.081)
      g.pipe(iron,[s*(width*.5-.016),y+.118,lip],[s*(width*.5-.004),y+.118,lip],.058,12)
      if(fine){
        g.box(iron,[x,y-.103,z+.053],[.084,.033,.079],.011)
        g.pipe(m.trim,[x,y-.118,z+.049],[x,y-.089,z+.106],.012,8)
        web(b,iron,s*width*.475,.023,.059,profile.map(([h,d])=>[h+.006,d]))
      }
    }
    if(fine){
      const count=Math.max(4,Math.ceil(width/.488))
      for(let j=0;j<count;j++){
        const x=(j-(count-1)*.5)*width*.924/count
        const line=profile.map(([h,d]):[number,number]=>[h+.026,d])
        web(b,j%2?zinc:m.trim,x,.027,.021,line)
        g.box(m.frame,[x,y+.067,front-.174],[.041,.149,.063],.008)
        g.beam(iron,[x,y+.028,front-.255],[x,y+.092,front-.09],.025,.032)
        g.turn(iron,[x,y+.133,lip],[[-.014,.064],[.015,.064],[.015,.054],[-.014,.054]],12,undefined,Math.PI*.503,Math.PI*1.497)
        g.box(m.trim,[x,y+.108,lip+.058],[.046,.071,.019],.005)
        bolt(b,[x,y+.117,lip+.067],.018)
      }
      scuffs(b,[-width*.391,y+.134,lip+.06687],X,Z,width*.77,.001,17,rust,Math.max(7,count))
    }
  }else if(theme==='ice'){
    // The insulated cap folds around both jambs. A jacket joint and
    // a pair of recessed heater channels span the exposed ice edge.
    g.box(m.panel,[0,y+.151,z],[width,.251,depth],.086)
    g.box(iron,[0,y+.089,front-.033],[width*.897,.103,.051],.011)
    g.box(m.inlay,[0,y+.081,front-.024],[width*.861,.064,.052],.006)
    g.box(m.glow,[0,y+.067,front+.001],[width*.81,.012,.011])
    for(const s of sides){
      g.box(m.panel,[s*(width*.5-.079),y-.064,z-.041],[.149,.482,depth*.79],.044)
      g.beam(m.inlay,[s*(width*.458-.033),y-.227,z],[s*(width*.5-.211),y-.227,z],.094,.127)
      if(fine){
        g.box(ash,[s*(width*.5-.07),y-.059,z+.162],[.132,.192,.044],.016)
        g.pipe(nickel,[s*(width*.5-.071),y-.208,z+.162],[s*(width*.5-.071),y+.023,z+.162],.016,9)
        label(b,[s*width*.364,y+.188,front-.004],.141,.059,'ICE',m.accent,coal)
      }
    }
    if(fine){
      const count=Math.ceil(width/.581)
      for(let j=0;j<count;j++){
        const x=width*.903*((j+.5)/count-.5)
        g.box(j%2?ceramic:m.panel,[x,y+.279,z],[width*.892/count,.027,depth*.754],.009)
        for(const t of sides)bolt(b,[x,y+.292,z+t*depth*.283],.018,Y)
      }
      g.box(nickel,[0,y+.201,front-.004],[width*.51,.071,.021],.008)
      for(const s of sides)g.box(m.inlay,[s*width*.134,y+.198,front+.006],[width*.231,.029,.008])
      scuffs(b,[-width*.318,y+.084,front+.002],X,Z,width*.498,.007,29,zinc)
    }
  }else{
    // Tensioned aluminised fly. The catenary sags differently across
    // warp and weft. An exposed air gap vents the cabinet underneath.
    for(const s of sides){
      const x=s*(width*.5-.096)
      g.beam(m.trim,[s*width*.389,y-.053,z-.139],[x,y+.191,back+.039],.042,.042)
      g.beam(m.trim,[s*width*.367,y-.116,z-.064],[x,y+.211,front-.069],.047,.038)
    }
    const count=fine?Math.ceil(width/.189):6
    const rows=Array.from({length:fine?12:5},(_,j)=>{
      const t=j/(fine?11:4)
      return Array.from({length:count+1},(_,i):V=>{
        const k=i/count
        const sag=.069*(.638+.29*Math.sin(k*Math.PI)+.091*Math.cos(k*21))*Math.sin(t*Math.PI)
        return [(k-.5)*(width-.061),y+.193+.049*t-sag,back+.04+t*(depth-.121)]
      })
    })
    const bottom=rows.map(row=>row.map(([x,y,z]):V=>[x,y-.009,z]).reverse())
    skin(b,canvas,rows.map(row=>[...row].reverse()),false)
    skin(b,m.inlay,bottom.map(row=>[...row].reverse()),false)
    const drape:[number,number][]=[[y+.244,front-.081],[y+.047,front-.038]]
    web(b,m.inlay,0,width-.025,.024,drape)
    for(const [iy,iz] of [[y+.193,back+.04],drape[0]])g.pipe(tin,[-width/2,iy,iz],[width/2,iy,iz],.026,fine?10:6)
    for(const s of sides)g.box(m.accent,[s*width*.391,y+.067,front-.041],[width*.137,.038,.031])
    if(fine){
      for(let i=0;i<=count;i+=2){
        const points=rows.map(row=>row[i])
        strand(b,i===0||i===count?buff:m.trim,points,.006,6)
        const x=points[0][0]
        bolt(b,[x,y+.168,front-.052],.019)
        g.pipe(iron,[x,y+.167,front-.107],[x,y+.17,front-.049],.013,8)
      }
      for(const s of sides){
        const x=s*(width*.5-.096)
        g.pipe(iron,[x,y+.218,front-.114],[x,y+.22,front-.051],.027,9)
      }
    }
  }
  if(fine)for(const s of sides){
    const x=s*.277*width
    g.box(coal,[x,y-.026,front-.183],[width*.282,.043,.098],.009)
    g.box(m.glow,[x,y-.047,front-.183],[width*.264,.014,.059],.006)
  }
}
