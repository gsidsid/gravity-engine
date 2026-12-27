import { type V, X, Y, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, upright, steel, coal, web } from './craft.ts'
import { aged, ash, blueing, bolt, brass, buff, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { linen, mill, tar } from './salvage.ts'
import { pad, sewn, strand } from './tailor.ts'
import { letters } from './signs.ts'
import { serving, spoon } from './supper.ts'

const celadon=metal.enamel(0x36574f), wood=metal.grit(0x65402a), blue=metal.enamel(0x2e4558)
const snow=metal.ceramic(0xa8ac9e), red=metal.enamel(0x803822), slate=metal.grit(0x434440)
const cream=metal.enamel(0xb39661), dough=metal.grit(0xc6b081), herb=metal.grit(0x496040)
const pork=metal.grit(0x86482d), soy=metal.enamel(0x573322), chilli=metal.enamel(0x99301a)
const brothOil=metal.enamel(0xac6528)
const pottery=metal.ceramic(0x8e5b37), charcoal=metal.grit(0x372a20), stew=metal.enamel(0x783b1d)

function noodleHouse(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[0,0,0]
  g.band(coal,c,0,.009,.071,0,.002,n*2,upright)
  g.turn(celadon,c,[[.006,.054],[.01,.079],[.021,.084],[.025,.084],[.025,0]],n*2,upright)
  g.band(brass,c,.018,.022,.085,.079,.001,n*2,upright)
  serving(b,[0,.025,0])
  g.band(aged(iron,.873),c,.078,.092,.097,.086,.002,n*2,upright)
  for(let j=0;j<6;j++){
    const a=tau*j/6
    const p=(h:number,r:number):V=>[r*Math.cos(a),h,r*Math.sin(a)]
    g.pipe(aged(nickel,.791),p(.019,.076),p(.085,.094),.004,n)
  }
  for(const s of sides){
    const x=s*.101
    g.box(aged(iron,.815),[x,.087,0],[.021,.043,.043],.005)
    g.pipe(aged(brass,.886),[x,.094,.001],[x+.019*s,.094,.001],.014,n)
    bolt(b,[x+.019*s,.094,.001],.015,[s,0,0])
  }
  tube(steel,[[-.112,.095,0],[-.112,.19,-.083],[.112,.19,-.083],[.112,.095,0]],.0045,.036)
  g.turn(wood,[0,.19,-.083],[[-.068,.004],[-.066,.012],[-.053,.014],[-.041,.011],[.04,.011],[.059,.014],[.066,.011],[.068,.004]],n)
  for(const s of sides)g.band(brass,[0,.19,-.083],s*.06-.004,s*.06+.004,.014,.009,.001,n)
  plate(b,[0,.084,.094],.069,.043,.012,celadon,.008)
  label(b,[0,.083,.1],.052,.027,'27',buff,tar)
  if(fine){
    for(const s of sides)bolt(b,[.029*s,.084,.1],.006)
    scuffs(b,[-.023,.101,.1],X,Z,.048,.003,99,steel,6)
  }
}

// A reusable hot cup with a partially peeled foil lid. The edge of the
// foil still follows the back of the curl, well below the folding pull.
function hotPot(b:Bench){
  const {g,n,m,fine}=b
  const c:V=[.015,0,-.01]
  g.box(coal,[.013,.01,0],[.246,.02,.22],.008)
  g.loft(blue,[[.012,.109,.129,.032],[.028,.123,.144,.043],[.068,.118,.134,.043],[.076,.109,.124,.032]],[.013,0,0],upright)
  g.band(mill,c,.061,.079,.109,0,.005,n*2,upright)
  g.turn(snow,c,[[.069,0],[.069,.087],[.073,.099],[.086,.104],[.132,.107],[.139,.104],[.139,.096],[.088,.092],[.081,0]],n*2,upright)
  g.band(steel,c,.131,.143,.11,.094,.003,n*2,upright)
  g.band(cream,c,.12,.132,.098,0,.001,n*2,upright)
  for(const s of sides){
    g.box(blueing,[.016+.119*s,.099,-.021],[.051,.047,.079],.009)
    g.box(blue,[.016+.141*s,.101,-.021],[.039,.036,.067],.005)
    bolt(b,[.016+.141*s,.119,-.021],.013,Y)
  }
  web(b,nickel,.013,.119,.002,[[.136,-.093],[.144,-.081],[.16,-.077],[.189,-.111],[.194,-.096]])
  g.box(blueing,[.018,.192,-.101],[.038,.017,.023],.004)
  for(let j=0;j<6;j++){
    const a=tau*j/6+.272,x=c[0]+.051*Math.sin(a),z=c[2]+.051*Math.cos(a)
    if(j%2===0){
      const c:V=[x,.132,z]
      sewn(b,dough,c,[[-.008,.016,.021],[.004,.02,.024],[.012,.017,.019],[.018,.006,.009],[.021,.008,.008]],
        upright,n,(_,a,i)=>.00063*(i===4?0:i)*Math.cos(6*a+j),true)
      if(fine)for(let i=0;i<6;i++){
        const a=tau*i/6
        g.pipe(aged(dough,.77),[x+.009*Math.cos(a),.146,z+.008*Math.sin(a)],[x+.026*Math.cos(a),.136,z+.021*Math.sin(a)],.0014,5)
      }
    }else pad(b,pork,[x,.132,z],[.011,.014,.019],upright,n,6)
  }
  for(let j=0;j<(fine?27:8);j++){
    const t=j*2.415,r=.089*Math.sqrt(noise(j+.311)),x=c[0]+r*Math.cos(t),z=c[2]+r*Math.sin(t)
    g.pipe(j%3?aged(herb,.877+.318*noise(j)):soy,[x,.129,z],[x+.006,.134,z+.002],.0026+.0016*noise(j+.51),6)
  }
  // A split length of leek catches on the inside of the rolled lip.
  for(let j=0;j<4;j++){
    const path=Array.from({length:9},(_,k):V=>[.037+.026*Math.cos(k*.4+j*.21),.131+.004*Math.sin(k*.53),-.048+.006*j+.073*Math.sin(k*.374)])
    strand(b,aged(herb,1+.108*j),path,.0017,5)
  }
  spoon(b,[.002,.056,-.017])
  plate(b,[.013,.047,.121],.183,.063,.022,blueing,.011)
  g.box(m.glass,[-.004,.047,.132],[.107,.039,.009],.004)
  letters(b,'43C',[-.004,.047,.137],.023,m.glow)
  g.pipe(red,[.077,.046,.13],[.077,.046,.139],.012,n)
}

function harvest(b:Bench){
  const {g,n,fine,tube}=b
  const c:V=[.021,.021,-.019]
  // Serving dish and two spice wells share a battered wooden trivet.
  for(const s of sides)g.box(charcoal,[s*.111,.006,-.003],[.043,.012,.228],.004)
  for(let i=0;i<7;i++){
    const z=-.108+i*.036
    g.box(aged(wood,.855+.239*noise(i+.37)),[0,.015,z],[.328-.007*noise(i+7),.014,.034],.003)
    if(fine)for(const s of sides)bolt(b,[s*.145,.022,z],.006,Y)
  }
  g.turn(pottery,c,[[0,0],[0,.077],[.005,.081],[.012,.078],[.018,.089],[.052,.105],[.062,.109],
    [.066,.107],[.067,.099],[.059,.097],[.026,.086],[.021,0]],n*2,upright)
  g.band(aged(charcoal,.897),c,.057,.062,.109,.104,.0007,n*2,upright)
  g.band(stew,c,.036,.054,.098,0,.001,n*2,upright)
  for(const s of sides){
    const x=c[0]+s*.096
    tube(pottery,[[x,.07,-.051],[x+s*.028,.07,-.051],[x+s*.028,.07,.014],[x,.07,.014]],.007,.013)
  }
  for(let j=0;j<(fine?45:17);j++){
    const r=.083*Math.sqrt(noise(j+3.18)),a=j*2.391
    const q:V=[c[0]+r*Math.sin(a),.075,c[2]+r*Math.cos(a)]
    const glaze=j%5===0?herb:j%3?aged(dough,.66+.167*noise(j)):pork
    pad(b,glaze,q,[.004+.005*noise(j+8),.005+.003*noise(j+4),.009],upright,fine?8:6,5)
  }
  // The braised cuts have broken edges, a rendered fat cap and short
  // pieces of exposed bone. The spice oil pools along the outer edge.
  for(const s of sides){
    const x=.031+.016*s,z=-.027+.034*s
    g.loft(aged(pork,.732),[[-.007,.016,.038,.007],[.004,.021,.04,.009],
      [.013,.019,.036,.009,.003,.006],[.017,.014,.029,.009,.001,.008]],[x,.075,z],upright)
    g.pipe(aged(dough,.921),[x+.018,.082,z],[x+.051,.088,z-.003],.006,n,.008)
    if(fine)for(let j=0;j<5;j++){
      const q=x-.014+j*.01
      g.pipe(j===4?aged(dough,.721):charcoal,[q,.089,z-.013],[q-.004,.093,z+.011],j===4?.003:.0016,6)
    }
  }
  if(fine)for(let j=0;j<32;j++){
    const a=j*2.399,r=.059+.032*noise(j+.56)
    const p:V=[.021+r*Math.cos(a),.075,-.019+r*Math.sin(a)]
    g.band(j%3?aged(chilli,.768):aged(brothOil,1.16),p,-.0012,.00039+.00013*noise(j),.002+.005*noise(j+1.12),0,0,7,upright)
  }
  for(const x of [.004,.107])g.box(aged(pottery,.641),[x,.025,.105],[.016,.012,.046],.003)
  for(let j=0;j<2;j++){
    const y=.033+j*.001
    g.pipe(aged(wood,.78+.15*(j%2)),[-.052,y,.094+.008*j],[.143,y,.087+.008*j],.0032,6)
  }
  for(const [i,x] of [-.127,-.066].entries()){
    const p:V=[x,.021,.086]
    g.turn(i?slate:ash,p,[[0,0],[0,.021],[.027,.029],[.032,.028],[.032,.023],[.013,.021],[.006,0]],n,upright)
    g.band(i?chilli:soy,p,.016,.027,.024,0,.001,n,upright)
  }
  spoon(b,[.017,0,-.056])
  if(fine)for(let j=0;j<11;j++){
    const x=-.146+.279*noise(31*j+3.17)
    g.pipe(aged(linen,.818),[x,.021,.121],[x+.004,.023,.12],.0019,5)
  }
}

export function broth(b:Bench){
  if(b.theme==='alpine')noodleHouse(b)
  else if(b.theme==='ice')hotPot(b)
  else harvest(b)
}
