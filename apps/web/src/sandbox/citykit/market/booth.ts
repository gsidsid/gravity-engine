import { type V, type Coating, X, Z } from '../../vessel/geometry'
import { type Bench, sides, coal, lamp, milk, tin, reed, upright } from './craft.ts'
import { mill, oxide, runoff, scale } from './salvage.ts'
import { paperworks } from './paperworks.ts'
import { bay } from './architecture.ts'
import { fieldShop } from './fieldShop.ts'
import { bakehouse } from './bakehouse.ts'
import { deck, rear } from './structure.ts'
import { aged, blueing, brass, bolt, buff, capHook, iron, label, latch, nickel, plate, scuffs, vent } from './fabrication.ts'

export { floor } from './structure.ts'
export const counterTop=1.027

export function counter(b:Bench,x:number,z:number,width:number,depth:number,tile:Coating){
  const {g,m,theme,fine}=b, front=z+depth*.5
  // Exposed front and working drawers share a hollow cabinet shell.
  g.box(m.frame,[x,.182,z],[width-.181,.164,depth-.143],.022)
  g.box(m.trim,[x,.252,z],[width-.122,.034,depth-.087],.009)
  g.box(blueing,[x,.589,z],[width-.092,.664,depth-.103],.026)
  g.box(m.trim,[x,.921,z],[width-.048,.049,depth-.072],.014)
  g.box(m.seam,[x,.954,z],[width-.011,.026,depth-.01],.008)
  g.box(aged(milk,.752),[x,.994,z],[width,.066,depth],.015)
  g.box(nickel,[x,.978,front-.003],[width-.026,.026,.029],.006)
  const cells=Math.max(2,Math.floor(width/.673)), span=(width-.14)/cells
  for(let j=0;j<cells;j++){
    const u=x+(j-(cells-1)/2)*span
    const stock=aged(j===1&&theme!=='ice'?mill:tile,.71+.097*Math.cos(22.3*j))
    plate(b,[u,.585,front-.043],span-.009,.603,.054,stock,.043)
    g.box(m.frame,[u,.588,z-depth/2+.046],[span-.011,.617,.048],.012)
    if(j===cells-1){
      vent(b,[u,.504,front-.019],span-.117,.257,iron,6)
      if(fine)label(b,[u-.059,.754,front-.016],.281,.063,'COLD',buff,coal,true)
    }else{
      // Shallow return on each panel, field of independent worn tiles.
      const cols=fine?5:2,rows=fine?3:1,dx=(span-.062)/cols,dy=.384/rows
      g.box(m.seam,[u,.519,front-.015],[span-.05,.397,.014])
      for(let i=0;i<cols;i++)for(let k=0;k<rows;k++){
        const face=aged((i+j+k)%7?tile:mill,.728+.154*Math.sin(i*3.331+j*8.17+k*5.771))
        g.box(face,[u+(i-(cols-1)/2)*dx,.519+(k-(rows-1)/2)*dy,front-.006],[dx-.005,dy-.005,.017],fine?.004:0)
      }
      if(fine){
        latch(b,[u+span*.391,.797,front-.022])
        runoff(b,[u,.851,front-.016],Z,span-.067,.165,aged(stock,.711),63+7*j,11)
        runoff(b,[u,.691,front+.0025],Z,span-.102,.337,j===1?oxide:mill,21+j*2.91,14)
        for(const s of sides)bolt(b,[u-span*.391,.785+s*.047,front-.016],.019)
      }
    }
    if(fine){
      for(const y of [.431,.746])g.box(iron,[u,y,z-depth/2+.023],[span-.041,.272,.032],.012)
      for(const y of [.497,.814])g.box(tin,[u,y,z-depth/2+.009],[span*.434,.043,.037],.008)
    }
  }
  // Foot rest secured by cast elbows and lock collars. Appropriate exposed
  // material changes with salt, frost and abrasive dust, as does the rail.
  if(width>1.9){
    const r=theme==='ice'?.038:.029, finish=theme==='alpine'?brass:nickel
    for(const s of sides){
      const u=x+s*(width*.5-.27)
      g.beam(iron,[u,.22,front-.094],[u,.269,front+.144],.044,.051,.008)
      g.pipe(finish,[u-.033,.273,front+.126],[u+.033,.273,front+.126],r*1.39,10)
    }
    g.pipe(finish,[x-width*.5+.15,.273,front+.126],[x+width*.5-.15,.273,front+.126],r,b.n)
    if(theme==='ice')g.pipe(m.tread,[x-.411,.273,front+.126],[x+.411,.273,front+.126],r+.008,12)
  }
  if(fine){
    runoff(b,[x,.927,front-.036],Z,width-.109,.017,scale,39,51)
    scuffs(b,[x-width*.38,.979,front+.0115],X,Z,width*.748,.006,28,iron,17)
    scuffs(b,[x-width*.359,.926,front-.036],X,Z,width*.711,.012,64,nickel,11)
    capHook(b,[x,.785,front-.02],.201,.068)
    g.box(theme==='alpine'?reed:m.panel,[x,.178,front-.066],[width-.207,.068,.032],.009)
  }
}

export function booth(b:Bench,width:number,depth:number,kind:'hearth'|'print'|'repair'){
  // For the covered stalls the drain, grating and walking panels form
  // one heating circuit. Leave the roof and outside shutters exposed.
  if (b.theme === 'ice') b.w.heatedFloor(() => deck(b, width, depth))
  else deck(b, width, depth)
  rear(b,width*.5-.246,-depth*.5+.193,kind==='print'?-1:1,kind==='hearth'?aged(b.m.panel,.746):iron)
  if(kind==='hearth')return bakehouse(b,bay(width,depth))
  if(kind==='repair')return fieldShop(b,bay(width,depth))
  paperworks(b,bay(width,depth))
}

// Articulated counter light with a rolled reflector, an insulated arm
// and a small cast foot. The housing points at the item being serviced.
export function taskLight({g,m,n,fine,w}:Bench,[x,y,z]:V,direction:number){
  const root:V=[x,y,z], joint:V=[x-direction*.151,y+.482,z], shade:V=[x+direction*.287,y+.635,z+.167]
  g.band(m.frame,root,-.002,.065,.121,0,.016,n,upright)
  g.beam(m.inlay,root,joint,.047,.051)
  g.beam(m.trim,joint,shade,.046,.041)
  g.pipe(coal,[joint[0],joint[1],z-.041],[joint[0],joint[1],z+.041],.056,n)
  g.turn(m.panel,shade,[[-.12,.127],[-.108,.144],[.006,.07],[.068,.053],[.068,0]],n,upright)
  g.band(lamp,shade,-.119,-.107,.139,0,0,n,upright)
  if(fine)g.pipe(tin,[joint[0],joint[1],z+.037],[joint[0],joint[1],z+.051],.028,8)
  w.lamp([shade[0],shade[1]-.138,shade[2]],0xffdea4,.871,-.379)
}
