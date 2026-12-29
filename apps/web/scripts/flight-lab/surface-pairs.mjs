// Offline. Decode the original RGB readbacks. Never feed a thumbnail,
// recompressed image or translated crop into the error measurements.
import {readFileSync, readdirSync, mkdirSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

export function compare(a,b,w,h,last) {
  if(a.length!==w*h*3||b.length!==a.length||Math.min(w,h)<16||last&&last.length!==a.length)throw Error('Invalid input image')
  const delta=new Int16Array(a.length), out=new Uint8Array(a.length)
  const col=new Uint32Array(w),tcol=new Uint32Array(w), q=new Uint16Array(w*16), tq=new Uint16Array(w*16)
  const hist=new Uint32Array(256)
  let total=0,seq=0,candidate=0,reference=0,energy=0,peak=0,tp=0,rect=[0,0],tRect=[0,0],over8=0,over24=0,center=0,inside=0,edgeA=0,edgeB=0
  for(let y=0;y<h;y++){
    let row=0,tm=0
    for(let x=0;x<w;x++){
      let diff=0,flicker=0,highest=0
      const i=3*(y*w+x),j=(y%16)*w+x
      for(let c=i;c<i+3;c++){
        const d=b[c]-a[c],u=Math.abs(d)
        delta[c]=d;out[c]=Math.min(255,4*u)
        diff+=u;energy+=d*d;highest=Math.max(highest,u)
        reference+=a[c];candidate+=b[c]
        if(x&&y){
          edgeA+=Math.abs(a[c]-a[c-3])+Math.abs(a[c]-a[c-w*3])
          edgeB+=Math.abs(b[c]-b[c-3])+Math.abs(b[c]-b[c-w*3])
        }
        if(last)flicker+=Math.abs(d-last[c])
      }
      if(x>=w*.3&&x<w*.7&&y>=h*.3&&y<h*.7){center+=diff;inside++}
      hist[highest]++
      if(highest>8)over8++
      if(highest>24)over24++
      total+=diff;seq+=flicker
      col[x]+=diff-q[j];q[j]=diff;tcol[x]+=flicker-tq[j];tq[j]=flicker
      row+=col[x]-(x>=16?col[x-16]:0)
      tm+=tcol[x]-(x>=16?tcol[x-16]:0)
      if(x>=15&&y>=15){
        if(row>peak){peak=row;rect=[x-15,y-15]}
        if(tm>tp){tp=tm;tRect=[x-15,y-15]}
      }
    }
  }
  const n=w*h, quant=p=>{let sum=0;for(let i=0;i<256;i++){sum+=hist[i];if(sum>=p*n)return i}}
  return {delta,out,scores:{meanRGB:total/a.length,centerRGB:center/(3*inside),rms:Math.sqrt(energy/a.length),maxPatch:peak/768,rect,
    reference:reference/a.length,candidate:candidate/a.length,p95:quant(.95),p99:quant(.99),over8:over8/n,over24:over24/n,edgeRatio:edgeA?edgeB/edgeA:null,
    ...(last?{temporal:seq/a.length,localTemporal:tp/768,tRect}:{})}}
}

export async function study(A,B,out,site,keys='all'){
  const {default:sharp}=await import('sharp')
  const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const entry=dir=>join(dir,site+'-0-0-A')
  A=entry(A);B=entry(B);mkdirSync(out,{recursive:true})
  const work=read(A,'run'),other=read(B,'run')
  for(const x of [work,other])if(!x.done||!x.files.length||x.issues.length||x.errors.length)throw Error('Incomplete or failed session')
  if(work.files.join()!==other.files.join())throw Error('Case mismatch')
  const frames=[]
  for(const file of work.files){
    const a=read(A,file),b=read(B,file)
    if(a.camera.errors.length||b.camera.errors.length||a.frames.length!==b.frames.length)throw Error('Camera or length')
    let last
    for(const x of a.frames)if(x.image){
      const y=b.frames[x.i],key=file+'-'+x.i
      if(!y?.image||y.i!==x.i||x.output.join()!==y.output.join()||x.image!==y.image)throw Error('Mismatched image '+key)
      const error=(k)=>Array.isArray(x[k])&&Array.isArray(y[k])?Math.max(...x[k].map((v,i)=>Math.abs(v-y[k][i]))):Infinity
      const pose=error('pose'),eye=error('eye'),axes=error('view'),sun=error('sun')
      const [w,h]=x.output
      const raw=async(d,p)=>{
        const {data,info}=await sharp(join(d,p)).removeAlpha().raw().toBuffer({resolveWithObject:true})
        if(info.width!==w||info.height!==h||info.channels!==3)throw Error('Source dimensions')
        return data
      }
      const ref=await raw(A,x.image),trial=await raw(B,y.image)
      const {delta,out:diff,scores}=compare(ref,trial,w,h,last);last=delta
      const same=pose<1e-5&&eye<1e-4&&axes<1e-4&&Math.abs(x.fov-y.fov)<1e-6&&sun<1e-5&&x.ready&&y.ready
      const keep=keys==='all'||keys.split(',').includes(key)
      const row={key,site,w,h,pose,eye,axes,sun,same,phase:[x.phase,y.phase],ready:[x.ready,y.ready],lab:y.lab,scores}
      if(keep){
        row.images=[]
        for(const [source,label] of [[ref,'reference'],[trial,'trial'],[diff,'delta']]){
          const name=key+'-'+label+'.webp'
          await sharp(source,{raw:{width:w,height:h,channels:3}}).webp({quality:94,effort:3}).toFile(join(out,name))
          row.images.push(name)
        }
      }
      frames.push(row)
    }
  }
  writeFileSync(join(out,'pairs.json'),JSON.stringify(frames,null,2))
  console.log(site,frames.length,frames.filter(r=>r.same).length,Math.max(...frames.map(r=>r.scores.meanRGB)))
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)await study(...process.argv.slice(2))
