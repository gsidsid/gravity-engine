import {metal} from '../../../port/metalwork'
import {add,Y,Z,type V,type Coating} from '../../../vessel/geometry'
import {vertical,lateral,sides,shade,socketHead,steel} from '../form.ts'
import {scuff,weep} from '../wear.ts'
import {letters} from '../../market/signs.ts'
import {black,bronze,iron,gum,boltSet,dim,type Bench} from '../kiosk/fixtures.ts'
import {lead,japanned,nickel,pitch,vermilion,wick,arc,tag} from './hardware.ts'

const ash=metal.grit(0x5d5d56),lime=metal.grit(0x777268),loam=metal.grit(0x705744)
export const sandcrete=metal.grit(0x886d5c),cement=metal.grit(0x727269)
export const char=metal.grit(0x484642),dark=metal.carbon(0x23292b)

// The floor is a 104 mm build-up, including the anti-slip nosing.
// Assets can expose catwalk ends, dry aprons and stepped thresholds separately.
export function pavers(b:Bench,x:number,z:number,w:number,d:number,nx:number,nz:number,lot=16,stock?:Coating){
  const {g,theme,fine}=b
  const base=stock??(theme==='ice'?ash:theme==='badlands'?loam:lime)
  g.box(char,[x,.038,z],[w,.076,d],.008)
  for(let j=0;j<nz;j++)for(let k=0;k<nx;k++){
    const dx=w/nx,dz=d/nz,a=x-w/2+(k+.5)*dx,c=z-d/2+(j+.5)*dz
    const m=shade(base,.938+.061*Math.sin(lot*3+k*11.88+j*6.19),3*Math.cos(j*8+k*7.118))
    g.box(m,[a,.089,c],[dx-.006,.03,dz-.006],fine?.0034:0)
    if(fine&&j===nz-1&&dx>.16){
      for(let t=0;t<3;t++)
        g.box(shade(m,.591),[a,.104,c+dz/2-.041-t*.024],[dx-.068,.002,.008])
      if(k%3===1)scuff(g,[a-.36*dx,.104,c+.11*dz],[a-.095*dx,.104,c-.232*dz],Y,.029,lot+k,shade(m,.721))
    }
  }
}

// Trapped gutter set flush into the paving. Every opening exposes a recessed
// black bed. A removable slotted cover shares the footfall datum.
export function gutter(b:Bench,x:number,z:number,w:number,d:number){
  const {g,fine}=b
  g.box(pitch,[x,.049,z],[w,.098,d],.008)
  for(const s of sides)g.box(lead,[x,.092,z+s*(d*.5-.019)],[w-.011,.025,.037],.0026)
  const n=Math.round(w/(fine?.033:.064))
  for(let j=0;j<n;j++){
    const a=x-w/2+w*(j+.5)/n
    g.box(j%3===1?steel:iron,[a,.101,z],[w/n*.48,.009,d-.053],fine?.001:0)
  }
  if(fine)for(const s of sides)for(let k=0;k<4;k++)
    socketHead(g,[x+(k-1.5)*w*.24,.1045,z+s*(d*.5-.018)],Y,.0042)
}

// Strip light suspended from sockets in the actual canopy. Leads fold back
// onto the channel at the two hanger locations. One lamp record per fixture.
export function pendant(b:Bench,p:V,w:number,canopy:number,warm=true){
  const {g,fine}=b
  for(const s of sides){
    const x=p[0]+s*w*.376
    g.pipe(black,[x,p[1]+.017,p[2]],[x,canopy,p[2]],.019,8)
    g.band(lead,[x,canopy,p[2]],-.041,.012,.073,0,.006,b.n,vertical)
    if(fine){
      g.band(steel,[x,p[1],p[2]],.051,.081,.038,0,.003,6,vertical)
      b.tube(gum,[[x,p[1]+.064,p[2]],[x+.131*s,p[1]+.094,p[2]-.023],
        [x+.083*s,canopy-.061,p[2]],[x,canopy-.036,p[2]]],.007,.018)
    }
  }
  g.box(dark,p,[w,.127,.208],.016)
  g.box(iron,add(p,[0,-.041,0]),[w+.046,.049,.226],.007)
  for(const s of sides){
    g.band(warm?wick:arc,add(p,[0,-.078,s*.044]),-w*.465,w*.465,.034,0,.003,b.n,lateral)
    g.box(lead,add(p,[w*.475*s,-.071,0]),[.048,.091,.181],.009)
  }
  if(fine){
    const k=Math.max(3,Math.round(w/.226))
    for(let j=0;j<k;j++){
      const x=p[0]+w*((j+.5)/k-.5)*.921
      b.tube(lead,[[x,p[1]-.049,p[2]-.091],[x,p[1]-.13,p[2]-.091],
        [x,p[1]-.13,p[2]+.091],[x,p[1]-.049,p[2]+.091]],.004,.019)
    }
    for(const s of sides)g.pipe(iron,add(p,[-.49*w,-.13,.058*s]),add(p,[.49*w,-.13,.058*s]),.004,6)
  }
  b.w.lamp(add(p,[0,-.128,0]),warm?0xffc080:0xb9d4db,Math.max(1.1,w*1.243))
}

// Brass channel letters. Each is returned into the face of the sign body.
// Only the inset has an optic finish, exterior service text is unlit.
export function fascia(b:Bench,p:V,w:number,h:number,title:string,base=japanned,paint=dim){
  const {g,fine}=b
  g.box(black,p,[w,h,.123],.016)
  g.box(base,add(p,[0,0,.063]),[w-.038,h-.036,.053],.009)
  letters(b,title,add(p,[0,0,.092]),Math.min(h*.723,w*.961/title.length),paint)
  for(const s of sides){
    g.box(iron,add(p,[0,s*(h*.5-.018),.084]),[w+.025,.029,.054],.004)
    g.box(lead,add(p,[s*(w*.5-.01),.002,.043]),[.038,h-.086,.089],.008)
    if(fine){
      for(let j=0;j<3;j++){
        const a=add(p,[s*(w*.5-.057),h*.305*j-.305*h,.0895])
        socketHead(g,a,Z,.008)
        if(j)weep(g,a,[s*.005,-.171*h,0],Z,.031,69+j)
      }
    }
  }
}

// A wet-service line with bolted unions. This places a continuous bore-size
// pipe and carries the support collar back to the nearest backing plane.
export function riser(b:Bench,x:number,z:number,a:number,c:number,r:number,wall:number,paint:Coating=iron){
  const {g,fine,n}=b,p:V=[x,0,z]
  g.band(paint,p,a,c,r,0,.006,n*2,vertical)
  for(const f of [.183,.698]){
    const y=a+f*(c-a)
    g.band(black,p,y-r*.49,y+r*.42,r*1.309,r*.91,.008,n*2,vertical)
    for(const s of sides)g.band(lead,p,y+r*(s*.217-.143),y+r*(s*.217+.143),
      r*1.46,r*1.01,.004,n*2,vertical)
    g.box(shade(iron,.72),[x,y,(wall+z)/2],[r*.97,r*.83,Math.abs(z-wall)+.023],.012)
    if(fine)for(let k=0;k<6;k++){
      const t=k*Math.PI/3
      g.band(nickel,add(p,[r*1.334*Math.sin(t),y,r*1.334*Math.cos(t)]),
        -.5*r,.501*r,r*.118,0,.002,6,vertical)
    }
  }
}

export function purge(b:Bench,x:number,y:number,z:number,w:number,h:number){
  const {g,fine}=b
  g.box(lead,[x,y,z],[w,h,.139],.012)
  g.box(pitch,[x,y,z+.072],[w-.074,h-.075,.036],.009)
  const n=Math.max(3,Math.round((h-.094)/(fine?.066:.121)))
  for(let i=0;i<n;i++){
    const step=(h-.094)/n
    g.loft(i===1?bronze:iron,[[-w/2+.031,.35*step,.022,.004],[w/2-.031,.35*step,.022,.004]],
      [x,y+step*(i-(n-1)*.5),z+.089])
    if(fine)g.box(lead,[x,y+step*(i-(n-1)*.5-.24),z+.11],[w-.065,.014,.026],.002)
  }
  if(fine){
    boltSet(g,[x,y,z+.0695],w-.037,h-.051,.009)
    for(const s of sides)weep(g,[x+s*(w*.5-.023),y+.42*h,z+.0695],[0,-.293*h,0],Z,.024,13)
  }
}

// Municipal service cabinet with a sealed rebate, a physical latch, a
// replaceable stamped number, and a small luminous state indicator.
export function locker(b:Bench,p:V,w:number,h:number,key:string,field=lead,latched=true){
  const {g,fine}=b
  g.box(dark,p,[w,h,.082],.012)
  g.box(field,add(p,[0,0,.051]),[w-.026,h-.026,.053],.009)
  g.box(black,add(p,[w*.273,0,.078]),[.069,h*.323,.031],.006)
  g.box(latched?steel:vermilion,add(p,[w*.273,-.04*h,.094]),[.042,.173*h,.029],.006)
  g.box(latched?arc:wick,add(p,[w*.273,.117*h,.095]),[.027,.013,.008],.002)
  if(!fine)return
  tag(b,add(p,[-.151*w,.271*h,.0775]),.48*w,.172*h,key)
  for(const u of sides)g.band(iron,add(p,[-.469*w,.283*u*h,.064]),-.079*h,.079*h,.018,0,.002,8,vertical)
  for(let i=0;i<3;i++)
    g.box(dark,add(p,[-.107*w,(-.256-.047*i)*h,.079]),[.446*w,.009,.011],.002)
}
