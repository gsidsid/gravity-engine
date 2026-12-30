import { metal } from '../../port/metalwork'
import { add, cross, dot, mul, sub, unit, Y, type Coating, type V } from '../../vessel/geometry'
import { facade, plane, plate, rect } from '../transfer/folds.ts'
import { both, copper, dark, edge, iron, nickel, seal, type Drawing } from './stock.ts'

const graphite=metal.carbon(0x242c30)
const bronze=metal.turned(0x886746)
const enamel=metal.enamel(0x315453)
const pewter=metal.satin(0x646d6b)
const glass=metal.glass(0x1c3339)
const pilot=metal.optic(0x8ec6b6)

// A longitudinal mounting plane read from two points on a pressure
// vessel. V runs across a shell flat, U always increases toward the bow.
// Use the actual slant length for the cover, not the length in plan.
function mount(d:Drawing,start:V,end:V,v:V,normal:V){
  const a=unit(cross(sub(end,start),v))
  const n=dot(a,normal)>0?a:mul(a,-1)
  const b=unit(cross(v,n)),u=b[2]>0?b:mul(b,-1)
  const f=plane(d.g,u,v,n)
  f.slab=0
  const zero=dot(start,n)
  return (z:number)=>{
    const p=add(start,mul(sub(end,start),(z-start[2])/(end[2]-start[2])))
    const x=dot(u,p),y=dot(v,p)
    return (m:Coating,du:number,dv:number,w:number,h:number,r:number,base:number,top:number,web=graphite)=>{
      plate(f,rect(x+du-w/2,x+du+w/2,y+dv-h/2,y+dv+h/2,r),
        zero+base,zero+top,m,web,d.fine&&r>.081?.017:0,edge)
    }
  }
}

// The showroom sounder carries a removable transect array. The receiving
// plates occupy the 45-degree lower land of each pressure hull. Three
// separately surveyed flats meet at the two knees of the tapered bow.
function belly(d:Drawing,s:number){
  const a:V=[s*12.055,3.305,-11.23],b:V=[s*12.055,3.305,5.66]
  const c:V=[s*10.95,3.66,13.4],e:V=[s*9.755,4.445,19.2]
  const v=unit([s,1,0]),out:V=[s,-1,0]
  const axial=mount(d,a,b,v,out),fore=mount(d,b,c,v,out),rake=mount(d,c,e,v,out)
  const m=d.ice?pewter:d.sand?bronze:enamel
  function sensor(at:ReturnType<typeof axial>,width:number,height:number,index:number){
    at(seal,0,0,width,height,.206,-.037,.061)
    at(index%3===1?m:iron,.022,.009,width-.192,height-.176,.147,.042,.134,edge)
    // The two banks point in different directions. One has a continuous
    // black receiver, the other carries alternating calibration segments.
    if(s<0||index%2){
      at(dark,.063,.094,width-.57,height*.344,.123,.113,.187)
      if(d.mid){
        at(index===4?pilot:pewter,.129,.114,width-.996,.093,.026,.166,.202)
        at(bronze,-width*.5+.219,-.17,.197,.416,.038,.118,.171)
      }
    }else{
      const n=d.mid?5:3
      for(let i=0;i<n;i++){
        const step=(width-.662)/n
        at(i===0?copper:glass,(i-(n-1)/2)*step,.063,step-.071,height*.413,.073,.122,.184)
      }
    }
    if(d.fine)for(const q of both){
      at(nickel,q*(width/2-.283),height*.307,.122,.108,.034,.121,.174)
      at(graphite,q*(width/2-.283),height*.307,.064,.058,.014,.159,.182)
    }
  }
  for(const [i,z] of [-8.983,-4.361,.01,4.209].entries()){
    sensor(axial(z),[4.064,4.784,3.674,2.602][i],1.714,i)
  }
  sensor(fore(8.547),2.617,1.464,4)
  sensor(fore(11.692),3.287,1.47,5)
  sensor(rake(15.219),3.214,1.307,6)
  sensor(rake(17.911),1.855,1.084,7)
}

// Cartridge mounts straddle the ceramic pressure doors. Ferrules, short
// heat tabs and an inspection window stand off the panel by 90–160 mm.
// The surrounding ceramic joints, title and original locks remain visible.
function doors(d:Drawing,s:number){
  const n:V=[s,0,0]
  const a:V=[s*12.47,6.76,7.27],b:V=[s*11.78,6.58,13.05],c:V=[s*10.551,6.266,18.24]
  const near=mount(d,a,b,Y,n),tip=mount(d,b,c,Y,n)
  const vents=near(10.417)
  vents(graphite,0,0,2.21,.642,.147,-.044,.093)
  vents(iron,0,0,1.924,.529,.116,.067,.134)
  const count=d.mid?7:4
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*1.674/count
    vents(i===0?copper:edge,x,.018,1.093/count,.361,.024,.113,.186)
    if(d.fine)vents(seal,x,.068,.829/count,.133,.014,.17,.201)
  }
  const service=tip(14.693)
  service(pewter,0,0,2.78,.576,.144,-.061,.098,seal)
  service(enamel,.316,.011,1.847,.442,.101,.073,.149)
  service(seal,-.836,-.009,.667,.338,.093,.084,.157)
  service(d.sand?bronze:glass,-.851,-.012,.52,.203,.052,.145,.183)
  if(d.mid){
    for(const side of both)service(nickel,.332+side*.672,.02,.131,.36,.03,.141,.179)
    service(iron,.367,.016,.776,.105,.024,.14,.173)
    const last=near(8.282)
    last(seal,0,0,.415,.659,.083,-.069,.129)
    last(copper,0,.103,.23,.304,.041,.114,.176)
    last(edge,0,-.14,.217,.088,.018,.106,.154)
  }
  // A sealed reference strip between the existing two cooling lines and
  // the ceramic fairings, well clear of the side identity cassette.
  const pickup=mount(d,[s*12.77,5.799,5.66],[s*11.58,5.799,13.4],Y,n)(9.834)
  pickup(graphite,0,0,5.036,.471,.116,-.063,.082)
  pickup(enamel,-.277,.021,4.178,.329,.085,.056,.152)
  pickup(nickel,.118,.027,2.893,.096,.024,.14,.174)
  pickup(d.ice?pilot:bronze,2.164,0,.433,.202,.067,.074,.141)
  if(d.fine)for(const sign of both)pickup(iron,sign*1.637,0,.166,.392,.025,.066,.214)
}

export function soundings(d:Drawing){
  const f=facade(d.g)
  f.slab=0
  for(const s of both){
    belly(d,s)
    doors(d,s)
    // The forward windows stand in the open space between the end flange
    // and objective. None of the gold alignment marks enters the lens.
    for(const q of both){
      const x=8.35*s+.895*q
      plate(f,rect(x-.127,x+.127,5.22,6.101,.083),20.49,20.571,pewter,seal)
      plate(f,rect(x-.083,x+.083,5.335,5.982,.042),20.553,20.619,glass,iron)
      plate(f,rect(x-.063,x+.063,5.757,5.925,.021),20.602,20.647,q===s?pilot:copper,iron)
    }
  }
}
