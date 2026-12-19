import http from 'node:http'
import {randomBytes} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {join,extname,relative} from 'node:path'
import {gzipSync} from 'node:zlib'
import {createLeague,Invalid} from './league.js'
import {WORLDS} from '../shared/rules.js'

const league=createLeague(process.env.DB_PATH||'earth-v1.sqlite')
const types={'.json':'application/json','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.woff':'font/woff','.png':'image/png','.webp':'image/webp','.html':'text/html'}
const files=new Map()
function collect(folder){
  for(const entry of readdirSync(folder,{withFileTypes:true})){
    const path=join(folder,entry.name)
    if(entry.isDirectory()){collect(path);continue}
    const type=types[extname(path)]
    if(!type)continue
    const data=readFileSync(path)
    files.set('/'+relative('dist',path).replaceAll('\\','/'),{type,data,zip:type.startsWith('text/')||type==='application/json'?gzipSync(data):null})
  }
}
collect('dist')
const actionLimits=new Map()
function limit(req) {
  const key=req.headers['cf-connecting-ip']||req.socket.remoteAddress
  const n=actionLimits.get(key)||0
  if(n>=60)throw new Invalid('Too many changes. Give it a minute.')
  actionLimits.set(key,n+1)
}
setInterval(()=>actionLimits.clear(),60000).unref()
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}
function readWorld(url) {
  const raw=url.searchParams.get('world')??'0'
  if(!/^\d$/.test(raw)||!WORLDS[Number(raw)])throw new Invalid('Unknown world.')
  return Number(raw)
}
function tick(){league.sync()}
tick()
setInterval(tick,5000).unref()
const server=http.createServer({maxHeaderSize:16384,requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  const compress=/(^|,)\s*gzip\b/.test(req.headers['accept-encoding']||'')
  function send(status,data,type='application/json',zipped=null,extra={}) {
    const zip=compress&&zipped
    const body=zip||data
    res.writeHead(status,{...headers,...extra,'Content-Type':type,'Content-Length':body.length,Vary:'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{})})
    res.end(req.method==='HEAD'?undefined:body)
  }
  function json(data,status=200) {
    const buf=Buffer.from(JSON.stringify(data))
    send(status,buf,'application/json',buf.length>1024?gzipSync(buf,{level:2}):null)
  }
  try{
    const url=new URL(req.url,'http://local')
    const path=url.pathname
    const get=['GET','HEAD'].includes(req.method)
    const player=(req.headers.cookie||'').match(/(?:^|;\s*)ar_earth=([0-9a-f]{48})(?:;|$)/)?.[1]
    if(get && path==='/healthz') {
      tick()
      return json({ok:true,game:'AgentRoyal',revision:process.env.REVISION||'local',worlds:WORLDS})
    }
    if(get&&path==='/api/state')return json(league.view(readWorld(url),player))
    if(get&&path==='/api/history'){
      const before=Number(url.searchParams.get('before'))
      if(!Number.isSafeInteger(before)||before<1)throw new Invalid('Select a turn number.')
      return json(league.history(readWorld(url),before,24))
    }
    if(req.method==='POST'&&path==='/api/action'){
      if(req.headers['content-type']!=='application/json'||req.headers['x-agentroyal']!=='1'||
        (req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))
        return json({error:'Use the AgentRoyal game page to make changes.'},403)
      limit(req)
      let bytes=0,chunks=[]
      for await(const chunk of req){
        bytes+=chunk.length
        if(bytes>8192)return json({error:'Keep your entry under 8 KB.'},413)
        chunks.push(chunk)
      }
      let command
      try{command=JSON.parse(Buffer.concat(chunks).toString())}catch{throw new Invalid('Expected a JSON command.')}
      if(!command||typeof command!=='object')throw new Invalid('Choose an action.')
      const key=player||randomBytes(24).toString('hex')
      const id=readWorld(url)
      league.act(id,key,command)
      const secure=req.headers['x-forwarded-proto']==='https'||req.headers.host?.split(':')[0]==='ar.8westit.com'
      res.setHeader('Set-Cookie','ar_earth='+key+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'+(secure?'; Secure':''))
      return json(league.view(id,key))
    }
    const file=files.get(path==='/'?'/index.html':path)
    if(get&&file)return send(200,file.data,file.type,file.zip,path.startsWith('/assets/')?{'Cache-Control':'public, max-age=31536000, immutable'}:{})
    json({error:'Not found.'},404)
  }catch(e){
    if(e instanceof Invalid)return json({error:e.message},400)
    console.error('Request failed',e.name,e.code||'')
    if(!res.headersSent)json({error:'Unable to complete this request. Refresh and try again.'},500)
  }
})
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('AgentRoyal league ready'))
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{league.close();process.exit(0)}))
