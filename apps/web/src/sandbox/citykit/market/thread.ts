// Industrial alterations. The canvas turns over the edge of the table
// and passes between a roll foot and the inseam gauge. The thread stand,
// bobbin case, drive wheel and clutch remain reachable from the rear.
import { type V, type Coating, X, Z, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Bench, sides, forward, upright, web, coal } from './craft.ts'
import { aged, ash, blueing, bolt, boltSet, brass, iron, label, nickel, noise, plate, scuffs } from './fabrication.ts'
import { harness, haze, linen, mill, oxide, patch, pewter, runoff, scale, tar, webbing } from './salvage.ts'
import { jobs, sill } from './trade.ts'
import { arch, endWall } from './architecture.ts'
import { register } from './orders.ts'
import { cubic, skin, strand } from './tailor.ts'

export const canvas=metal.grit(0x5a5141), sail=metal.grit(0x767261), denim=metal.grit(0x303d44)
const waxed=metal.enamel(0x263334)
export const threads=[ash,oxide,linen,denim,scale,haze,sail]

export function cone(b:Bench,c:V,r:number,h:number,stock:Coating){
  const {g,n,fine}=b
  g.band(ash,c,0,h,r*.581,r*.389,.003,n,upright)
  g.band(aged(nickel,.817),c,.003,h*.076,r*1.042,r*.454,.003,n,upright)
  g.turn(stock,c,[[h*.071,r*.538],[h*.071,r],[h*.139,r],[h*.856,r*.691],[h*.91,r*.619],[h*.906,r*.481]],n,upright)
  if(!fine)return
  for(let i=0;i<6;i++){
    const u=h*(.17+i*.111),v=r*(1.028-i*.048)
    g.band(aged(stock,i%2?1.211:.817),c,u,u+.006,v,v*.864,0,n,upright)
  }
}

export function textile(b:Bench,c:V,l:number,r:number,stock:Coating){
  const {g,n,fine}=b
  g.band(aged(linen,.744),c,-l*.5-.041,l*.5+.034,r*.427,r*.278,.003,n)
  g.band(stock,c,-l*.5,l*.5,r,r*.389,.008,n*2)
  const [x,y,z]=c
  for(const s of sides){
    const v=s*l*.337
    g.band(aged(mill,.849),c,v-.023,v+.023,r+.008,r-.007,.003,n*2)
    if(fine)g.box(aged(iron,.774),[x+v,y,z+r+.006],[.057,.033,.023],.004)
  }
  if(fine){
    g.box(ash,[x+.091,y,z+r],[.174,.117,.031],.007)
    label(b,[x+.09,y+.004,z+r+.0155],.121,.061,'B5',linen,tar,true)
  }
}

function workpiece(b:Bench,[x,y,z]:V){
  const cols=b.fine?24:11
  const stations:[number,number,number][]=[
    [.009,-.271,0],[.017,-.166,0],[.012,-.061,0],[.009,.02,0],[.021,.228,.083],[.012,.431,.131],
    [.009,.525,.149],[-.034,.575,.182],[-.109,.611,.313],[-.248,.641,.713],[-.383,.628,.841],[-.424,.663,1],
  ]
  const rows=stations.map(([v,d,t])=>Array.from({length:cols+1},(_,i):V=>{
    const u=i/cols,a=19*u+1.31*t
    const seam=.027*Math.sin(a)+.012*Math.cos(9*u-4*t)
    return [x+(u-.5)*(.476+.024*t)+.117*t*t,y+v+.011*Math.sin(12*u)*t,z+d+t*seam]
  }))
  const under=rows.map((row,j)=>row.map(([x,y,z]):V=>[x,y-(j<7?.008:.001),z-(j<7?.001:.008)]))
  const shell=b.theme==='alpine'?denim:b.theme==='ice'?sail:canvas
  skin(b,shell,rows.map(row=>[...row].reverse()),false)
  skin(b,aged(shell,.693),under,false)
  for(const s of sides){
    const i=s<0?0:cols,j=s<0?0:rows.length-1
    const edge=rows.map((row,k)=>[row[i],under[k][i]])
    skin(b,mill,s<0?edge:edge.reverse(),false)
    skin(b,mill,s<0?[rows[j],under[j]]:[under[j],rows[j]],false)
    strand(b,aged(shell,.717),rows.map(row=>row[i]),.006,7)
    strand(b,aged(shell,.829),rows[j].slice(1,-1),.005,6)
  }
  if(b.fine){
    for(const i of [1,Math.floor(cols/2),cols-1])strand(b,aged(linen,.718),rows.map(row=>row[i]),.0017,6)
    strand(b,aged(linen,.857),rows.at(-2)!, .002,7)
  }
}

function stitcher(b:Bench,[x,y,z]:V){
  const {g,fine,n,m}=b
  const c:V=[x,y,z]
  g.box(iron,[x,y+.024,z],[1.056,.064,.518],.013)
  g.box(aged(nickel,.811),[x-.138,y+.056,z+.019],[.574,.026,.364],.006)
  g.box(aged(waxed,.819),[x+.321,y+.127,z-.013],[.309,.143,.372],.027)
  endWall(b,waxed,[
    [x+.198,y+.163],[x+.464,y+.113],[x+.488,y+.456],[x+.327,y+.544],[x+.171,y+.449],
  ],z-.023,.219)
  endWall(b,waxed,[
    [x-.43,y+.366],[x-.041,y+.32],[x+.316,y+.337],[x+.439,y+.466],[x+.337,y+.532],[x-.382,y+.525],
  ],z,.179)
  g.box(aged(waxed,.877),[x-.36,y+.348,z+.002],[.168,.378,.237],.037)
  plate(b,[x-.349,y+.352,z+.123],.122,.291,.038,pewter,.031)
  g.pipe(nickel,[x-.34,y+.078,z+.028],[x-.34,y+.281,z+.028],.011,10)
  g.pipe(iron,[x-.319,y+.097,z+.054],[x-.319,y+.264,z+.054],.014,8)
  g.box(ash,[x-.319,y+.094,z+.04],[.057,.037,.072],.006)
  g.pipe(brass,[x-.325,y+.089,z+.048],[x-.366,y+.089,z+.048],.014,9)
  const hub:V=[x,y+.407,z-.011]
  g.pipe(pewter,[x+.382,hub[1],hub[2]],[x+.654,hub[1],hub[2]],.049,n)
  g.band(mill,hub,.511,.599,.168,.129,.013,n*2)
  for(let j=0;j<5;j++){
    const a=j*tau/5
    g.beam(iron,[x+.554,hub[1]+.044*Math.sin(a),hub[2]+.044*Math.cos(a)],
      [x+.554,hub[1]+.144*Math.sin(a),hub[2]+.144*Math.cos(a)],.022,.027)
  }
  g.band(aged(m.inlay,.718),hub,.595,.638,.127,.041,.009,n)
  bolt(b,[x+.654,hub[1],hub[2]],.031,X)
  g.box(aged(m.trim,.732),[x-.031,y+.428,z+.092],[.326,.111,.031],.007)
  label(b,[x-.037,y+.425,z+.1075],.227,.059,'CLOSE',linen,tar,true)
  g.band(iron,[x+.316,y+.32,z+.076],-.036,.11,.079,0,.007,n,forward)
  g.band(nickel,[x+.316,y+.32,z+.076],.088,.131,.052,0,.006,n,forward)
  workpiece(b,[x-.34,y+.069,z+.029])
  g.pipe(ash,[x+.281,y-.011,z-.304],[x+.281,y+.91,z-.304],.014,n)
  g.pipe(pewter,[x-.224,y+.901,z-.304],[x+.356,y+.901,z-.304],.011,8)
  g.box(mill,[x+.264,y+.013,z-.321],[.387,.04,.164],.009)
  cone(b,[x+.218,y+.032,z-.311],.074,.299,linen)
  const thread:V[]=[[x+.217,y+.308,z-.32],[x+.215,y+.901,z-.304],[x-.217,y+.901,z-.304],[x-.341,y+.508,z+.031]]
  for(let i=0;i<thread.length-1;i++)g.pipe(linen,thread[i],thread[i+1],.0025,5)
  if(fine){
    boltSet(b,[x-.349,y+.352,z+.142],.073,.219,.013)
    g.pipe(nickel,[x+.232,y+.328,z+.211],[x+.37,y+.324,z+.201],.009,8)
    g.box(m.trim,[x+.316,y+.321,z+.211],[.019,.051,.016],.003)
    scuffs(b,[x-.482,y+.012,z+.259],X,Z,.88,.017,31,nickel,13)
    strand(b,webbing,cubic([c[0]+.223,y+.056,z-.146],[x+.65,y+.039,z-.27],[x+.62,y+.017,z-.248],[x+.632,y-.021,z-.336],19),.009,7)
  }
}

export function needleTable(b:Bench){
  const {g,m,fine}=b
  const top=.953
  for(const x of [-1.634,.317]){
    g.box(mill,[x,.161,.806],[.213,.119,.966],.017)
    g.box(ash,[x,.528,.741],[.096,.686,.371],.009)
    arch(b,aged(m.frame,.769),[[x-.107,.201],[x,.498],[x+.092,.878]],.934,.049,.139)
    g.beam(pewter,[x,.392,.764],[x,.848,1.263],.059,.073)
  }
  sill(b,[-.674,top,.894],2.517,1.127,aged(m.inlay,.77))
  g.box(iron,[-.672,.797,.793],[2.381,.129,.791],.013)
  g.box(aged(m.frame,.676),[-.669,.421,.582],[2.012,.089,.168],.009)
  g.box(aged(ash,.739),[-.687,.695,.743],[.619,.211,.347],.019)
  web(b,pewter,-.736,.569,.039,[[.14,.939],[.218,.611],[.312,.483]])
  for(let i=-3;i<=3;i++)web(b,coal,-.736+i*.072,.041,.014,[[.171,.898],[.245,.602]])
  g.pipe(iron,[-.731,.229,.658],[-.713,.836,.702],.014,8)
  stitcher(b,[-.87,top,.831])
  register(b,[.163,top,1.028],'16')
  jobs(b,[.03,top,.437],.719,['62','71'],.616)
  for(let i=0;i<3;i++)cone(b,[-1.711+.178*i,top,.501],.066,.189+noise(i+.17)*.066,threads[2*i+1])
  if(fine){
    harness(b,[-1.573,.847,.822],[.319,.711,.876],.268,tar,2,.013)
    label(b,[-.813,.711,.9165],.207,.073,'C 73',linen,tar,true)
    patch(b,[.365,.491,.732],X,.241,.342,aged(m.panel,.712))
    runoff(b,[-.161,.902,1.4695],Z,.475,.025,oxide,72,14)
  }
}

export function stackRolls(b:Bench,[x,y,z]:V,w:number,count:number){
  const {g,m,fine}=b
  for(const s of sides){
    g.box(aged(m.frame,.781),[x+s*w*.5,y+.864,z],[.079,1.731,.516],.009)
    g.box(ash,[x+s*w*.5,y+.067,z],[.137,.147,.603],.011)
  }
  for(let j=0;j<count;j++){
    const v=y+.127+j*.294
    g.box(aged(iron,.717),[x,v,z],[w+.118,.047,.463],.009)
    textile(b,[x,v+.146,z+.014],w-.171,.124,threads[j%threads.length])
    g.box(blueing,[x,v+.079,z+.189],[w+.076,.069,.042],.005)
    if(fine)label(b,[x-.246,v+.081,z+.21],.183,.052,'F'+(j+2),linen,tar,true)
  }
}
