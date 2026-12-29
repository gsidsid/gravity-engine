// Hosted supplement to consulTour. Keep its production build, facing,
// camera, paint and lens checks. Put the distant radiator in the first
// two rows of the sheet. Usage THEMES=alpine SHEET=1 node .../consulFlutesSeat.mjs
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,unlinkSync} from 'node:fs'
let text=readFileSync(new URL('./consulTour.mjs',import.meta.url),'utf8')
function change(a,b){
  assert.equal(text.split(a).length,2,'fixture seam '+a)
  text=text.replace(a,()=>b)
}
function flutes(g,key){
  const ray=planes(g,2,2.67)
  const bright=0xbabeba,seen=(x,y)=>first(ray,1,x,y)
  let cuts=0,tips=0,lands=0,depth=1
  for(const hand of [-1,1])for(let i=0;i<6;i++){
    const x=.327*(i+.55)/6
    for(const h of [.491,.535,.586,.62,.665,.808,.827,.852,.881,.895]){
      const gap=seen(hand*(x-.024),h)
      for(const dx of [-.0032,0,.0032]){
        const a=seen(hand*(x+dx),h),rise=(a?.d??0)-(gap?.d??3)
        check(a?.rgb===bright&&a.d>2.818&&a.d<2.89,key,'blade',i,hand,h,dx,JSON.stringify(a))
        check(gap&&gap.rgb!==bright&&rise>(h>.8?.007:.012),key,'lost dark slot',i,hand,h,rise)
        depth=Math.min(depth,rise)
        cuts++
        if(h>.8)tips++
      }
    }
    if(x>.193)for(const h of [.697,.749,.783]){
      const a=seen(hand*x,h)
      check(a?.rgb===bright,key,'outer continuity',x,h,JSON.stringify(a))
      lands++
    }
  }
  for(const x of [-.073,0,.073])for(const y of [.715,.739,.763]){
    const a=seen(x,y)
    check(a?.rgb===0x3e181f&&Math.abs(a.d-2.85)<.00001,key,'tinted socket',x,y,JSON.stringify(a))
  }
  // The existing consulTop survey also requires this glass datum to be
  // bare at LOD0. Its perimeter is metal, recessed by four millimetres.
  for(const x of [-.17,.17])for(const y of [.708,.739,.767]){
    const a=seen(x,y)
    check(a?.rgb===0xb68864&&Math.abs(a.d-2.846)<.00001,key,'locking rim',x,y,JSON.stringify(a))
  }
  const triangles=g.idx.length/3
  check(triangles<=6000,key,'coarse budget',triangles)
  console.log(key,'radiator',{cuts,tips,lands,leastRecessMM:mm(depth),triangles})
}
change('const tiles=[]','const tiles=[]\n'+flutes.toString())
change('fleet(full,theme,13,d)','fleet(full,theme,13,d)\n    if(!d)flutes(full.g,key)')
change('poses.slice(0,d===2?6:3)','poses.slice(0,d===0?6:3)')
change('d===2?Math.floor(j/3):3-d','d===0?Math.floor(j/3):d+1')
change('[[10,1.075,.076],[0,.816,-.02],1.339]', '[[.01,.653,5.778],[0,.639,2.86],1.245]')
change('[[5.026,1.51,-6.072],[0,.821,-.184],.913]', '[[5.026,1.51,6.072],[0,.821,.184],.913]')
change('[[-.924,.851,-4.894],[0,.62,-2.73],.824]', '[[-.192,.764,4.185],[0,.682,2.84],1.135]')
change("toFile('consulTour-'","toFile('consulFlutesSeat-'")
const test=new URL('./.consulFlutesSeat-'+process.pid+'.mjs',import.meta.url)
writeFileSync(test,text,{flag:'wx'})
try{await import(test.href)}finally{unlinkSync(test)}
