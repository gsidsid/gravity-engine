import {spawnSync} from 'node:child_process'
import {cpus,totalmem,platform,release,arch} from 'node:os'
import {createServer} from 'node:net'
import {statfsSync,readdirSync,existsSync} from 'node:fs'
const run=(command,...args)=>{
  const p=spawnSync(command,args,{encoding:'utf8',timeout:5000})
  return p.status===0 ? p.stdout.trim() : null
}
const port=number=>new Promise(resolve=>{
  const server=createServer()
  server.on('error',()=>resolve(false))
  server.listen(number,'127.0.0.1',()=>server.close(()=>resolve(true)))
})
const fs=statfsSync('.')
const local=existsSync('.local') && readdirSync('.local').find(f=>f.startsWith('wasm-bindgen-'))
const executables=['rustc','cargo','node','npm','psql','protoc','initdb','pg_ctl']
const versions=Object.fromEntries(executables.map(c=>[c,run(c,'--version')]))
versions.bindgen=(local && run('.local/'+local+'/wasm-bindgen','--version'))||run('wasm-bindgen','--version')
const targets=run('rustup','target','list','--installed')?.split('\n')
const chrome=run('defaults','read','/Applications/Google Chrome.app/Contents/Info','CFBundleShortVersionString')||run('google-chrome','--version')
const gpu=run('system_profiler','SPDisplaysDataType')?.split('\n').filter(x=>/Chipset Model|Metal Support/.test(x)).map(x=>x.trim())
console.log(JSON.stringify({system:[platform(),release(),arch()],cpu:cpus()[0].model,cores:cpus().length,memory:totalmem(),free_bytes:fs.bavail*fs.bsize,gpu,chrome,
  versions,targets,postgres_local:!!run('pg_isready','-h','127.0.0.1','-p','5432','-t','1'),
  free_loopback:{5173:await port(5173),8765:await port(8765)},
  probes:{native:!!versions.cargo,worker:!!versions.bindgen&&targets?.includes('wasm32-unknown-unknown'),browser_checks:'./gravity capture',db_test:'./gravity test-integration'}},null,2))
