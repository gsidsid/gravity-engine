import { metal } from '../../port/metalwork'
import { along, type V } from '../../vessel/geometry'
import { brass, carbon, glass, joint, lip, pair, steel, type Vessel } from './exhibit'
import { graphite, nickel, oxide, type Tool } from './yardTooling'
import { fittings } from './articleHardware'

const acid=metal.glass(0x245054)
const bead=metal.satin(0x67675a)
const shale=metal.carbon(0x172125)
const cream=metal.ceramic(0xb2ad98)

// One cold trap cartridge at the centre, a latching service head aft,
// a smaller three-channel pickup forward. The drain lines follow the
// two long rails beneath the detachable sounder.
export function sampler(f:Tool){
  const {theme,detail,accent}=f.p
  const {cap,collar,tube,gauge}=fittings(f)
  const ice=theme==='ice',dust=theme==='badlands'
  f.pad(shale,.042,.001,4.473,.813,.043,.096,.122)
  for(const s of pair){
    const a:V=[-2.143,s*.413,.127],b:V=[2.173,s*.413,.127]
    f.pad(steel,.022,s*.414,4.427,.143,.026,.127,.049)
    tube(s<0?oxide:lip,a,b,.042)
    f.pad(graphite,s*2.173,.001,.187,.798,.074,.18,.054)
    if(detail){
      for(const h of pair){
        collar(nickel,a,b,2.121+h*.803,.063,.109)
        f.bolt(s*2.174,h*.273,.18,.044)
      }
      f.pad(shale,s*.922,.003,.189,.786,.073,.197,.044)
      f.pad(steel,s*.924,.007,.118,.708,.162,.216,.029)
    }
  }
  const a:V=[-.966,.007,.221],b:V=[.982,.007,.221]
  tube(graphite,a,b,.127)
  tube(dust?oxide:ice?cream:accent,[-.689,.005,.222],[.66,.005,.222],.189,detail>1?24:12)
  for(const s of pair){
    collar(brass,a,b,.965+s*.713,.192,.161,detail>1?16:10)
    cap(shale,s*1.507,.03,.061,.148,.319,0,.015)
    cap(s===1?steel:accent,1.507*s,.03,.128,.224,.278,.193,.014)
  }
  if(!detail)return
  for(const s of pair){
    collar(nickel,a,b,.967+s*.496,.204,.081,20)
    collar(joint,a,b,.967+s*.423,.197,.032,20)
    f.pad(bead,s*.494,-.195,.157,.266,.088,.302,.021)
    f.bolt(s*.494,-.273,.303,.039)
  }
  // The contact strap spans just the cylindrical part of the vessel.
  f.pad(carbon,.011,.009,.729,.204,.357,.419,.057)
  f.pad(glass,.01,.001,.619,.122,.397,.438,.024)
  for(let j=0;j<7;j++)if(detail>1){
    f.pad(j===5?brass:nickel,-.242+.076*j,-.026,.014,j%3===0?.091:.045,.431,.45)
  }
  if(ice)for(const s of pair)f.pad(cream,.024,s*.267,.717,.091,.074,.286,.034)
  else if(dust)f.grille(1.49,-.004,.732,.456,.184,5,oxide)
  else {
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3
      const x=1.507+.127*Math.cos(a),y=.03+.127*Math.sin(a)
      cap(shale,x,y,.115,.207,.079,0,.009,12)
      gauge(x,y,.19,.083,j===0?acid:glass)
    }
  }
  cap(joint,-1.507,.03,.136,.253,.196,.13,.008)
  cap(brass,-1.507,.03,.131,.236,.142,0,.01,12)
  cap(shale,-1.507,.03,.211,.264,.09,0,.006,6)
  f.pad(nickel,-1.523,.029,.548,.073,.247,.306,.014)
  f.pad(accent,-1.351,.032,.218,.097,.291,.33,.017)
  f.bolt(-1.71,.029,.306,.027)
}

// Compression struts below the wing. The coloured sleeve on each lower
// rail has a split bushing and a clamp where the load enters its fork.
export function knuckleJoint(p:Vessel,k:number,z:number){
  if(!p.detail)return
  const a:V=[k*12.097,4.756,z+1.361],b:V=[k*15.817,5.027,z]
  const axis=along(a,b)
  for(const s of pair){
    const station=s<0?.451:3.518
    p.t.band(steel,a,station-.159,station+.147,.139,.072,.017,12,axis)
    p.t.band(s>0?nickel:brass,a,station-.087,station+.035,.158,.109,0,12,axis)
    if(p.detail>1)p.t.band(joint,a,station+.051,station+.098,.147,.117,0,12,axis)
  }
}

export function throughKeel(f:Tool){
  const {detail,accent}=f.p
  const {cap,collar,tube,gauge}=fittings(f)
  const lo:V=[-3.189,-.429,.126],hi:V=[2.923,-.429,.126]
  f.pad(carbon,-.084,.092,5.942,.878,.055,.133,.074)
  tube(brass,lo,hi,.078)
  f.pad(oxide,-2.261,.058,1.664,.844,.124,.201,.089)
  f.pad(steel,2.112,.069,1.662,.873,.119,.209,.12)
  cap(accent,-.059,.094,.113,.263,.382,.169,.036)
  if(!detail)return
  f.grille(-2.219,.102,1.43,.595,.195,9,bead)
  cap(joint,-.059,.094,.121,.23,.231,0,0)
  gauge(-.059,.094,.211,.209,acid)
  for(const s of pair){
    const x=2.096+s*.379
    cap(shale,x,.109,.187,.292,.301,0,.023,16)
    gauge(x,.109,.288,.232,s<0?acid:glass)
    collar(nickel,lo,hi,3.106+s*1.191,.104,.224)
    collar(graphite,lo,hi,3.129+s*2.737,.119,.27)
    f.pad(steel,s*.714,.042,.422,.716,.112,.217,.084)
    f.pad(s>0?accent:oxide,s*.715,.044,.234,.672,.197,.26,.073)
    for(const h of pair)f.bolt(s*.715,.05+h*.216,.258,.051)
  }
}
