import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { V,Coating } from '../../vessel/geometry'
import { X,Y,Z } from '../../vessel/geometry'
import { serviceLoop, streetFork } from './kerbResident'
import { formedTube,metal } from '../../port/metalwork'

const down:V=[0,-1,0]
const drain=metal.carbon(0x242c30),black=metal.elastic(0x151f21)
const strip=metal.satin(0x828a88),stud=metal.turned(0xa49e8c),copper=metal.turned(0xa4744d)
const dust=metal.enamel(0x7d4839),iron=metal.carbon(0x47403c),frost=metal.ceramic(0xa4afb2)
const slate=metal.carbon(0x424f5d),green=metal.enamel(0x345555),tin=metal.satin(0x91a29a)

// Three independent, shallow, serviceable cartridges. Keep the collector
// face a single unaltered indexed quad. Lamp energy, étendue and position
// are read directly from its four corners by urban/illuminance.
export function kerbHousing(g:Works,theme:PortTheme,lod:number,optic:Coating,
  axis:number,[x,drop,z,w,l]:[number,number,number,number,number]){
  const t=g.g
  const sign=[-1,1],ice=theme==='ice',ore=theme==='badlands',high=lod===2
  const y=axis-drop
  const at=(u:number,h:number,d:number):V=>[u+x,y+h,z+d]
  const cut=(p:number,r:number,h:number,k:number):V[]=>{
    const a=p*w,c=r*l
    if(!lod||!k)return [at(-a,h,c),at(a,h,c),at(a,h,-c),at(-a,h,-c)]
    // Short return on the rain hood, recessed on the sand casting.
    const f=k*(ice?.616:ore?1:.765),b=k*(ice?.643:ore?.53:1.13)
    return [at(f-a,h,c),at(a-f,h,c),at(a,h,c-f),at(a,h,f-c),
      at(a-b,h,-c),at(b-a,h,-c),at(-a,h,f-c),at(-a,h,c-f)]
  }
  const skirt=(a:V[],b:V[],m:Coating,edge=m)=>{
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      const n:V=[a[i][0]+a[j][0]-x*2,0,a[i][2]+a[j][2]-z*2]
      t.face([a[i],a[j],b[j],b[i]],i%2?edge:m,n)
    }
  }
  const finish=ice?slate:ore?iron:green
  const edge=ice?frost:ore?copper:tin
  const crown=ice?.152:ore?.114:.099
  const face=cut(.38,.422,0,0)
  const lip=cut(.471,.471,-.011,.034)
  t.face(face,optic,down)
  // The lip is 11 mm below the glass. Its inner return faces the
  // pavement, unlike the outward folds above the seal. This holds for
  // the rectangular resident seat as well as the clipped cartridges.
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(!lod)t.face([face[i],face[j],lip[j],lip[i]],drain,down)
    else{
      t.face([face[i],face[j],lip[2*i+1],lip[2*i]],strip,down)
      t.face([face[j],lip[2*j],lip[2*i+1]],drain,down)
    }
  }
  const bead=cut(.488,.483,.026,.043)
  const deck=cut(ice?.408:ore?.353:.291,ice?.439:ore?.389:.422,crown,.04)
  skirt(lip,bead,drain,finish)
  if(!lod){
    // Catch a narrow glint at the lower return of the cast skid.
    // The deeper cold hood sheds snow past both ends of the lens.
    const seam=cut(ice?.525:ore?.506:.494,ice?.51:.489,ice?.091:.062,0)
    skirt(bead,seam,ice?frost:drain,edge)
    skirt(seam,deck,finish,ice?slate:ore?dust:green)
  }else{
    const gasket=cut(.474,.479,.033,.047)
    const eave=cut(ice?.533:.498,ice?.506:.489,ice?.083:.059,.048)
    const step=cut(ice?.526:.486,ice?.51:.481,ice?.103:.07,.051)
    skirt(bead,gasket,black)
    skirt(gasket,eave,finish)
    skirt(eave,step,edge)
    skirt(step,deck,ice?frost:ore?dust:green,finish)
  }
  t.face(deck,finish,Y)

  if(!lod){
    streetFork(g,theme,x,z,y+crown,axis,w,l)
    return
  }

  // Daylight shows between the two trunnions. Keep the plinth
  // horizontal even though the support rolls away towards the end.
  const bridge=(d:number,depth:number)=>{
    const p=z+d*l
    t.loft(drain,[
      [y+crown-.011,w*.243,depth,.011,x*.863,p],
      [axis+.047,.093,depth*.727,.011,0,p],
    ],[0,0,0],[Y,X,Z])
  }
  for(const s of sign)bridge(s*.229,.047)
  for(const s of sign){
    const faceX:V=[s,0,0]
    if(ore){
      // Interchangeable bronze skids on the mineral side, set back
      // from the optic. The top and bottom webs shadow the vent.
      t.loft(iron,[
        [-l*.392,.019,.019,.005,.477*w,.053],
        [-l*.306,.034,.051,.011,.477*w,.071],
        [l*.324,.037,.053,.013,.477*w,.071],
        [l*.383,.019,.031,.005,.477*w,.053],
      ],[x,y,z],[Z,faceX,Y])
      t.box(copper,at(s*(.477*w+.023),.114,.009*l),[.031,.023,l*.622])
      if(high){
        t.box(drain,at(s*(.477*w+.036),.071,.008*l),[.012,.045,l*.556])
        for(const u of [-.202,-.119,.167,.238])
          t.box(strip,at(s*(.477*w+.042),.074,u*l),[.016,.058,.019])
      }
    }else if(ice){
      // Heated bright rail pressed into the insulator below the skirt.
      t.box(slate,at(s*w*.492,.051,0),[.049,.063,.746*l])
      t.box(copper,at(s*(w*.492+.021),.052,0),[.013,.014,.717*l])
      if(high)for(const d of sign){
        const q=d*l*.337
        t.box(strip,at(s*(w*.492+.017),.061,q),[.039,.091,.043])
        t.pipe(stud,at(s*(w*.492+.031),.052,q),at(s*(w*.492+.05),.052,q),.011,6)
      }
    }else{
      // A bent drip edge, with a dark break underneath. Use
      // separate returns at the ends, outside the single glass.
      t.loft(green,[
        [-l*.416,.021,.014,.004,.469*w,.075],
        [-l*.337,.05,.033,.01,.469*w,.05],
        [l*.308,.049,.038,.012,.469*w,.051],
        [l*.41,.021,.017,.004,.469*w,.075],
      ],[x,y,z],[Z,faceX,Y])
      t.box(tin,at(s*(.469*w+.044),.017,-.012*l),[.019,.024,l*.658])
      if(high)t.box(black,at(s*(.469*w+.046),.047,-.011*l),[.013,.018,l*.534])
    }
    if(!high)continue
    for(const hand of sign){
      const q=hand*.229*l
      // The transverse spindles are sleeved independently above
      // each shoe. At the turn the head itself can sit off axis.
      t.pipe(strip,at(s*.02,crown+.027,q),at(s*(w*.24+.026),crown+.027,q),.022,8)
      t.pipe(stud,at(s*(w*.24+.019),crown+.027,q),at(s*(w*.24+.035),crown+.027,q),.013,6)
      t.pipe(stud,at(s*w*.423,.012,q),at(s*(w*.492+.022),.012,q),.014,6)
      t.box(drain,at(s*w*.433,-.006,q),[.027,.041,.075],.005)
    }
    // Paired protected fin packs flank the cable gland. Size the
    // upper heat path from the real space under this particular arm.
    const q=s*w*.198
    t.box(drain,at(q,crown+.002,0),[w*.151,.018,.286*l])
    const blades=ice?3:ore?5:4
    for(let j=0;j<blades;j++){
      const pos=(j/(blades-1)-.5)*.221*l
      const k=ice?.019:ore?.039:.027
      t.box(ice?strip:edge,at(q,crown+k*.5+.008,pos),[w*.114,k,.012])
    }
  }
  if(!high)serviceLoop(g,theme,x,z,y+crown,axis,l)
  else{
    const left=x>0?-1:1
    const p=at(left*w*.043,crown+.007,-.041*l)
    formedTube(t,metal.cord(),[p,at(left*w*.06,crown+.04,.039*l),
      at(left*w*.045,drop-.051,.117*l),[0,axis+.034,z+l*.168]],.014,.026,7)
    t.pipe(iron,at(0,crown-.012,-.047*l),at(0,crown+.026,-.047*l),.051,10)
    t.pipe(strip,at(0,crown+.022,-.047*l),at(0,crown+.036,-.047*l),.032,10)
  }
}

// A separate chart on just the new metal and the three switched
// windows. The glass has the same coordinates after the night relay.
// The old sign, base inspection equipment and legends retain their UVs.
export function kerbChart(g:Works,theme:PortTheme,lod:number,start:number,heads:number){
  const {flats,norm}=g.g,end=flats.length,prior=g.chartStock
  const family=theme==='alpine'?236:theme==='ice'?240:244
  g.chartStock=(p,face)=>{
    prior?.(p,face)
    for(let f=start;f<end;f++){
      const [k,n]=flats[f],count=k+n,id=face[4*k+2]
      const glass=id===70&&n===4&&f>=heads&&norm[3*k+1]<-.99
      if(!glass&&id!==64&&id!==65&&id!==66&&id!==68&&id!==72)continue
      const axis=glass||Math.abs(norm[3*k+1])>.917?0:1
      let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity,unused=true
      for(let j=k;j<count;j++){
        if(face[4*j]||face[4*j+1]||face[4*j+2]!==id){unused=false;break}
        const u=p[j*3+axis],v=p[3*j+2]
        l=Math.min(l,u);r=Math.max(r,u);a=Math.min(a,v);b=Math.max(b,v)
      }
      if(!unused||r-l<(lod?.009:.028)||glass&&b-a<.58)continue
      const mid=(l+r)*.5,z=(a+b)*.5,tier=z<0?2:z>3?1:0
      const name=family+(glass?3:f>=heads?2:z<-.30||z>.37?1:0)
      for(let j=k;j<count;j++){
        face[4*j]=name+.64*(p[3*j+axis]-mid)/(r-l)
        face[4*j+1]=-151+(glass?2*(p[3*j+2]-z)/(b-a)-3*tier:p[3*j+2])
      }
    }
  }
}
