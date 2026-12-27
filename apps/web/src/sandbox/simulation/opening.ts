import {pieces, weigh} from './pieces.ts'

type Shelf=Pick<ReturnType<typeof pieces>,'keep'|'retire'>
type Write={name:string,version:string,piece:unknown,size:number}
export type Connection={kind:'attach',port:MessagePort}|{kind:'retire'}

/** The renderer always receives the original arrays directly. Bound the extra
 * copies waiting for disk to eight jobs and 4 MiB per worker. The single large
 * paint packet gets a slot of its own. Losing a cache write is harmless. */
export function outgoing(version:string, local:Pick<Shelf,'keep'>){
 const budget=4*1024*1024
 let channel:MessagePort|undefined,waiting=0,bytes=0,large=false
 return {
   connect(port?:MessagePort){
     channel?.close()
     waiting=bytes=0
     large=false
     channel=port
     if(port)port.onmessage=({data:size}:MessageEvent<number>)=>{
       if(channel!==port)return
       waiting--
       if(size>budget)large=false
       else bytes-=size
     }
   },
   keep(name:string,piece:unknown){
     if(!channel)return local.keep(name,piece)
     if(waiting>=8)return
     try{
       const size=weigh(piece)
       if(size>budget?large:bytes+size>budget)return
       channel.postMessage({version,name,piece,size} satisfies Write)
       waiting++
       if(size>budget)large=true
       else bytes+=size
     }catch{return local.keep(name,piece)}
   }
 }
}

/** A single writer owns the read/modify/write transactions for this crew.
 * Its callbacks run independently of WASM, even on an otherwise busy launch.
 * The generator's build hash still determines which shelf receives a piece. */
export function incoming(close:()=>void,open:(version:string)=>Shelf=v=>pieces('land',v)){
 let shelf:Shelf|undefined,closed=false,submitting=0
 const batch:{port:MessagePort,size:number}[]=[]
 function committed(){
   if(submitting)return
   for(const {port,size} of batch)port.postMessage(size)
   batch.length=0
   if(closed)close()
 }
 function flush(){
   if(submitting)return
   // keep resolves when IndexedDB has copied the piece. Release the slots
   // together once all submitted transactions commit or abort.
   if(shelf)shelf.retire(committed)
   else committed()
 }
 return (message:Connection)=>{
   if(closed)return
   if(message.kind==='retire'){closed=true;flush();return}
   const {port}=message
   port.onmessage=async({data:{version,name,piece,size}}:MessageEvent<Write>)=>{
     if(closed)return
     submitting++
     try{
       shelf??=open(version)
       await shelf.keep(name,piece)
     }finally{
       batch.push({port,size})
       submitting--
       flush()
     }
   }
 }
}
