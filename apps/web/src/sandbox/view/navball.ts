// Orthographic cockpit globe. All vectors are ECI observations transformed
// into the pilot's actual frame. A marker beyond the limb points to its bearing.
import type {Tick,Triple} from '../simulation/schema'
import {add,body,clamp,dot,local,mag,scale,sub,surfaceVelocity,unit} from '../simulation/frames'
import {clear,legible} from './reader'
import {diameter,horizon} from './horizon.ts'

const tau=2*Math.PI, rad=Math.PI/180
type Icon='velocity'|'retro'|'target'|'node'

// Keep the engraved grid in local up, north and east coordinates. Only
// the projection changes during a roll. Each curve includes both ends.
function curve(n:number,latitude:(i:number)=>number,longitude:(i:number)=>number){
 const points=new Float64Array((n+1)*3)
 for(let i=0;i<=n;i++){
   const lat=latitude(i),theta=longitude(i)
   points[3*i]=Math.sin(lat)
   points[3*i+1]=Math.cos(lat)*Math.cos(theta)
   points[3*i+2]=Math.cos(lat)*Math.sin(theta)
 }
 return points
}

export function instrument(canvas:HTMLCanvasElement,glass=false){
 const ctx=canvas.getContext('2d')!
 const globe=document.createElement('canvas')
 globe.width=globe.height=diameter
 const face=globe.getContext('2d')!
 const pixels=face.createImageData(diameter,diameter)
 const shade=horizon(pixels.data,glass)
 const meridians=new Map<number,Float64Array>(),parallels=new Map<number,Float64Array>()
 const steps=glass?56:48
 for(let lon=0;lon<360;lon+=glass?45:15)
   meridians.set(lon,curve(steps,i=>-Math.PI/2+i*Math.PI/steps,()=>lon*rad))
 for(let lat=glass?-75:-80;lat<90;lat+=glass?15:10)
   parallels.set(lat,curve(120,()=>lat*rad,i=>i*tau/120))
 canvas.width=600;canvas.height=456
 ctx.scale(2,2);ctx.translate(150,116)
 const c=ctx,R=77,plain=clear()
 const arc=(r:number,a:number,b:number,color:string,w=1)=>{
   c.beginPath();c.arc(0,0,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 const line=(a:number,b:number,x:number,y:number,color:string,w=1)=>{
   c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 const tick=(r:number,angle:number,n:number,color:string,w=1)=>line(r*Math.cos(angle),r*Math.sin(angle),(r+n)*Math.cos(angle),(r+n)*Math.sin(angle),color,w)
 function text(x:number,y:number,s:string,size:number,col:string){
  c.font='500 '+size+'px "IBM Plex Mono",monospace';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y)
 }
 function paint(t:Tick,force:number,mode:'orbit'|'target'|'surface',node?:Triple){
  const {position_m:r,velocity_m_s:v}=t.craft.state
  const {up,north,east}=local(r)
  const {nose,roof,right}=body(t.pose)
  function project(p:Triple):Triple{return [dot(right,p),-dot(roof,p),dot(nose,p)]}
  c.clearRect(-150,-116,300,228)
  if(!glass){c.beginPath();c.arc(0,0,90,0,tau);c.fillStyle='#03090ff2';c.fill()}
  const [ux,uy,uz]=project(up)
  shade(ux,uy,uz)
  face.putImageData(pixels,0,0)
  c.save()
  c.beginPath();c.arc(0,0,R,0,tau);c.clip()
  c.drawImage(globe,-R,-R,2*R,2*R)
  function latLon(lat:number,theta:number){
    return add(scale(up,Math.sin(lat)),add(scale(north,Math.cos(lat)*Math.cos(theta)),scale(east,Math.cos(lat)*Math.sin(theta))))
  }
  function grid(points:Float64Array,color:string,w:number) {
   c.beginPath()
   let open=false
   const p:Triple=[0,0,0]
   for(let i=0;i<points.length;i+=3){
     const u=points[i],n=points[i+1],e=points[i+2]
     for(let j=0;j<3;j++)p[j]=up[j]*u+(north[j]*n+east[j]*e)
     if(dot(nose,p)<-.001){open=false;continue}
     const x=dot(right,p),y=-dot(roof,p)
     if(open)c.lineTo(x*R,y*R);else c.moveTo(x*R,y*R)
     open=true
   }
   c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  if(glass){
    // A wire gyro. Broken parallels denote negative pitch. Keep heading
    // inscriptions and linework clear of the velocity and target marks.
    for(const [lon,points] of meridians){
      grid(points,lon%90?'#60939570':'#78aaac96',lon%90?1.15:1.55)
    }
    for(const [lat,points] of parallels){
      const horizon=lat===0
      if(lat<0)c.setLineDash([5.6,4.2])
      grid(points,horizon?'#bbdedb':lat%30?'#699b9b8a':'#8dbab8c0',horizon?2.18:lat%30?1.15:1.55)
      c.setLineDash([])
    }
    for(let lon=0;lon<360;lon+=30){
      const [x,y,z]=project(latLon(0,lon*rad))
      if(z<.31)continue
      const t0=project(latLon(0,(lon+.5)*rad))
      c.save();c.translate(x*R,y*R);c.rotate(Math.atan2(t0[1]-y,t0[0]-x))
      // A taller index points into the unhatched hemisphere.
      line(0,-(lon%90?4:8),0,2,'#bdddd9',1.8)
      if(lon%90===0&&Math.hypot(x,y)>.35)text(0,-16,'NESW'[lon/90],14,'#aecfca')
      c.restore()
    }
  }else{
  for(const [lon,points] of meridians){
   grid(points,lon%90?'#e6f6ff38':'#e7f8ff8a',lon%90?.46:.85)
  }
  for(const [lat,points] of parallels){
   grid(points,lat===0?'#fff9e8':lat%30?'#e4f7ff4c':'#eaf7ff99',lat===0?1.8:lat%30?.58:1)
  }
  for(let lon=0;lon<360;lon+=30){
   for(let lat=-60;lat<=60;lat+=30){
     const [x,y,z]=project(latLon(lat*rad,lon*rad))
     if(z<.48)continue
     const a=project(latLon(lat*rad,(lon+.5)*rad))
     c.save();c.translate(x*R,y*R);c.rotate(Math.atan2(a[1]-y,a[0]-x))
     if(!lat) {
       const label=['N','030','060','E','120','150','S','210','240','W','300','330'][lon/30]
       c.fillStyle='#102b3aed';c.fillRect(-9,-5,18,10);text(0,0,label,lon%90?7:9,lon===0?'#77fbff':'#f6faff')
     }else text(0,0,String(Math.abs(lat)),7,'#e3f3fece')
     c.restore()
   }
  }
  const wash=c.createRadialGradient(-25,-56,0,0,0,82)
  wash.addColorStop(0,'#b9fcff31');wash.addColorStop(.6,'#0b243a00');wash.addColorStop(1,'#020b17a9')
  c.fillStyle=wash;c.fillRect(-84,-84,168,168)
  }
  function marker(p:Triple,col:string,kind:Icon){
    if(mag(p)<1e-7)return
    const [x,y,z]=project(unit(p)),l=Math.hypot(x,y)
    if(glass&&z<0&&l<.001&&kind!=='node')return
    c.save()
    const factor=Math.min(R,65/Math.max(l,.01))
    const off=z<0
    const theta=l<.001?Math.PI:Math.atan2(y,x)
    c.translate(off?68*Math.cos(theta):x*factor,off?68*Math.sin(theta):y*factor)
    if(glass){
      col={velocity:'#e5f5e8',retro:'#8eb5b3',target:'#7ac6c9',node:'#c7ffff'}[kind]
      c.scale(1.15,1.15)
    }
    c.strokeStyle=col;c.fillStyle=col;c.lineWidth=1.9;c.shadowColor='#000';c.shadowBlur=4
    if(off){
      c.rotate(theta);c.beginPath();c.moveTo(-5,-4);c.lineTo(3,0);c.lineTo(-5,4);c.stroke()
      if(glass){
        if(kind==='node'){c.beginPath();c.moveTo(-10,-4);c.lineTo(-2,0);c.lineTo(-10,4);c.stroke()}
        if(kind==='target'){c.beginPath();c.arc(-5,0,1.6,0,tau);c.fill()}
        if(kind==='retro')line(-4,-3,-4,3,col,1.5)
      }
    }else if(kind==='node'||kind==='target'){
      c.beginPath();c.moveTo(0,-9);c.lineTo(9,0);c.lineTo(0,9);c.lineTo(-9,0);c.closePath();c.stroke()
      if(kind==='node'){for(let i=0;i<4;i++)tick(8,i*Math.PI/2,6,col,1.7)}
      else arc(2,0,tau,col,1.5)
    }else{
      arc(5.7,0,tau,col,1.8)
      for(const a of [0,Math.PI,kind==='retro'?Math.PI/2:-Math.PI/2])tick(5,a,6,col,1.8)
      if(kind==='retro'){line(-4,-4,4,4,col,1.6);line(-4,4,4,-4,col,1.6)}
      else arc(1,0,tau,col,1.6)
    }
    c.restore()
  }
  const vel=mode==='target'?sub(v,t.station.state.velocity_m_s):mode==='surface'?surfaceVelocity(t.craft.state):v
  marker(vel,'#bcff75','velocity')
  marker(scale(vel,-1),'#e7ec80','retro')
  if(t.setup.mission==='station')marker(sub(t.station.state.position_m,r),'#ff82cc','target')
  if(node)marker(node,'#55f5ff','node')
  c.restore()
  arc(77.5,0,tau,'#0a131d',2)
  arc(79.5,0,tau,'#90b7c199',1)
  for(let i=0;i<72;i+=glass?3:1)tick(81,i*tau/72,i%6?3.5:6.5,i%6?'#7896a6ba':'#e3ecee',i%6?.7:1.3)
  const bank=Math.atan2(ux,-uy)
  if(Math.hypot(ux,uy)>1e-5)tick(80,bank-Math.PI/2,9,glass?'#bbdcd8':'#ffc261',3)
  // The labels beside the ball have room for a third more. The rest comes
  // from the ball itself, which the style sheet enlarges with the text.
  const grown=clamp(legible(1),1,4/3)
  function dial(left:boolean,n:number,col:string,label:string){
   const sign=left?-1:1
   const start=left?.75*Math.PI:-.25*Math.PI
   arc(97,start,start+Math.PI/2,'#000b11dd',12)
   arc(97,start,start+Math.PI/2,'#7396aa55',4)
   arc(97,left?start:start+Math.PI/2*(1-n),left?start+n*Math.PI/2:start+Math.PI/2,col,4)
   for(let j=0;j<=20;j++)tick(101,start+j*Math.PI/40,j%5?2:6,'#dbe8eaab',j%5?.55:1)
   if(plain.matches){c.fillStyle='#00070c';c.fillRect(sign*127-20*grown,-14*grown,40*grown,30*grown)}
   text(sign*127,-6*grown,label,9*grown,plain.matches?'#fff':'#cfdae4')
   text(sign*127,8*grown,Math.round(n*100)+'%',12*grown,col)
  }
  if(!glass)dial(true,clamp(force),'#ffb44d','THR')
  if(!glass)dial(false,clamp(t.craft.state.fuel_kg/t.setup.fuel),'#a1e7e4','FUEL')
  const sight=glass?'#e2d2a9':'#ffb945'
  for(const side of [-1,1]){
    line(8*side,0,18*side,0,'#051020',4);line(18*side,0,24*side,6,'#051020',4)
    line(8*side,0,18*side,0,sight,2.2);line(18*side,0,24*side,6,sight,2.2)
  }
  arc(3.3,0,tau,'#122133',3.8);arc(3.3,0,tau,glass?'#f2ebce':'#ffca66',1.9)
 }
 return paint
}
