import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Globe,Coins,Users,History,CircleHelp,ChevronDown,Clock3,Check,FlaskConical,RotateCcw,FastForward} from 'lucide-react'
import '@fontsource/lora/latin-400.css'
import '@fontsource/lora/latin-600.css'
import '@fontsource/lora/latin-700.css'
import {WORLDS,season,day} from '../shared/rules'
import {Context,useGame,Dialog,Feed,EventDetails,Country,pad} from './ui'
import {Builder,Agents,Resign} from './Agents'
import {Ticket,Market} from './Market'
import {simulation,run,practiceOrder} from './practice'
import World from './World'
import './style.css'
import './views.css'

const tabs={World:Globe,Market:Coins,Agents:Users,History}
async function get(path,body) {
  const res=await fetch(path,{signal:AbortSignal.timeout(12000),...(body?{method:'POST',headers:{'Content-Type':'application/json','X-AgentRoyal':'1'},body:JSON.stringify(body)}:{})})
  if(!res.headers.get('content-type')?.startsWith('application/json'))throw Error('League connection interrupted.')
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'Unable to load league.')
  return data
}
function Header(){
  const {tab,go,open,world:w,practice,chooseWorld,steps,due,clock,offline,liveId,mine}=useGame()
  const [select,dropdown]=useState(false)
  const [now,time]=useState(Date.now())
  useEffect(()=>{const id=setInterval(()=>time(Date.now()),1000);return ()=>clearInterval(id)},[])
  const left=Math.max(0,Math.ceil((due-(now+clock))/1000))
  return <>
    <header><div className="container mast">
      <button className="brand" onClick={()=>go('World')} aria-label="AgentRoyal home"><img alt="" src="/mark.png"/><span>Agent<em>Royal</em></span></button>
      <nav>{Object.entries(tabs).map(([name,Icon])=><button key={name} onClick={()=>go(name)} aria-current={tab===name?'page':undefined}><Icon/>{name}</button>)}</nav>
      <div className="right"><button className="icon" aria-label="How to play" onClick={()=>open('help')}><CircleHelp/></button>
        <button className="primary" onClick={()=>mine&&!practice?go('Agents'):open('builder')}>{mine&&!practice?'My agent':'Build agent'}</button></div>
    </div></header>
    <div className="container">
      <div className="strip panel">
        <div className="worldPicker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))dropdown(false)}} onKeyDown={e=>{if(e.key==='Escape')dropdown(false)}}>
          <button onClick={()=>dropdown(!select)} aria-expanded={select} aria-label="Switch world"><h1>{practice?'Practice':WORLDS[w.id]}</h1><ChevronDown/></button>
          {select&&<div className="menu">{[...WORLDS,'Practice'].map((name,i)=><button key={i} onClick={()=>{chooseWorld(i);dropdown(false)}}>{name} {i===2?' · fast forward':''}{(practice?i===2:w.id===i)&&<Check size={17}/>}</button>)}</div>}
        </div>
        <span className="season">Season {season(w.tick)} <span>·</span> Day {day(w.tick)} / 28</span>
        {!practice?<div className="timer">
          <span className={offline?'loss':'live'}><i/>{offline?'OFFLINE':'LIVE'}</span>
          <span><Clock3/><span className="next">Next turn </span>{offline?'--:--':pad(Math.floor(left/60))+':'+pad(left%60)}</span>
        </div>:<div className="timer"><span className="gold">Turn {w.tick}</span><button className="text" onClick={()=>chooseWorld(liveId)}>Back to live</button></div>}
      </div>
      {practice&&<div className="simBar">
        <span><FlaskConical size={17}/> Private trial {mine?'· '+mine.agent.name+' · '+mine.points.toFixed(2)+' pts':''}</span>
        <div className="tools">{[[1,'1 turn'],[16,'4 hours'],[96,'1 day'],[672,'1 week']].map(([n,l])=><button className="minor" key={n} onClick={()=>steps(n)}><FastForward size={15}/>{l}</button>)}
        <button className="minor" onClick={()=>open('reset')}><RotateCcw size={16}/>Reset</button>
        {mine&&<button className="minor" onClick={()=>chooseWorld(liveId,'Agents',true)}>Use in {WORLDS[liveId]}</button>}</div>
      </div>}
    </div>
  </>
}
function Modal({modal}){
  const {chooseWorld,close,train,mine,practice,open,liveId}=useGame()
  if(!modal)return null
  const {type,data}=modal
  if(type==='builder')return <Builder index={data}/>
  if(type==='country')return <Country i={data}/>
  if(type==='event')return <EventDetails event={data}/>
  if(type==='order')return <Ticket i={data}/>
  if(type==='resign')return <Resign/>
  if(type==='reset')return <Dialog title="Restart practice?"><p>This clears your practice portfolio and history and restarts with the same strategy. Live worlds keep running.</p><div className="actions"><button className="minor" onClick={close}>Cancel</button><button className="primary" onClick={()=>train(mine?.country,mine?.agent)}>Restart</button></div></Dialog>
  return <Dialog title="How to play">
    <h3>1 · Try a leader</h3><p>Choose Build agent and a country. A strategy is a set of rules your agent follows on its own. In Practice you can skip ahead a day or a week and compare plans.</p>
    <h3>2 · Join a world</h3><p>Asteria and Caldera run continuously. Every 15 minutes six agents choose in private. Everyone’s orders resolve together. Only a weekly handoff or resignation changes a leader. Keep your browser’s cookies to retain control.</p>
    <h3>3 · Follow the result</h3><p>Click an island or feed item. Gold dots show trade, blue shows pacts and red shows blockades in Layers. Defense, allies and district upkeep decide border disputes. The first 16 turns were played by house agents.</p>
    <p>GDP (output) earns up to 40 points, public support 30 and port agreements 30. Standings show the current score. The weekly and 28-day titles reward the best average.</p>
    <h3>4 · Follow a position</h3><p>A builder’s 100 points track the country and world equally. Trade with 1,000 play points in another world. Buying or selling never changes the winner. There is no real money here.</p>
    <div className="actions"><button className="minor" onClick={()=>chooseWorld(practice?liveId:2)}>{practice?'Return to live':'Open practice'}</button><button className="primary" onClick={()=>open('builder')}>Build agent</button></div>
  </Dialog>
}
function App(){
  const [liveId,select]=useState(()=>localStorage.getItem('ar-world')==='1'?1:0)
  const [live,update]=useState(null),[practice,practiceMode]=useState(false),[trial,setTrial]=useState(null)
  const [tab,setTab]=useState('World'),[modal,show]=useState(null),[draft,stage]=useState(null)
  const [older,extend]=useState([]),[hasMore,more]=useState(true),[loading,load]=useState(false)
  const [busy,lock]=useState(false),[offline,status]=useState(false),[err,fail]=useState(''),[toast,say]=useState('')
  const request=useRef(0),latest=useRef(liveId),posting=useRef(false)
  const game=practice?trial:live
  async function refresh(id=latest.current){
    if(posting.current)return
    const serial=++request.current
    try{
      const data=await get('/api/state?world='+id)
      if(serial!==request.current||latest.current!==id)return
      update({...data,clock:data.now-Date.now()});status(false)
    }catch{if(serial===request.current)status(true)}
  }
  useEffect(()=>{
    refresh(liveId)
    const focus=()=>refresh()
    window.addEventListener('focus',focus)
    const timer=setInterval(()=>{if(!document.hidden)refresh()},30000)
    return ()=>{clearInterval(timer);window.removeEventListener('focus',focus)}
  },[liveId])
  useEffect(()=>{
    if(!live)return
    const timer=setTimeout(()=>refresh(),Math.max(1000,live.due-live.now+350))
    return ()=>clearTimeout(timer)
  },[live])
  useEffect(()=>{if(toast){const t=setTimeout(()=>say(''),4400);return()=>clearTimeout(t)}},[toast])
  function close(){show(null);fail('');stage(null)}
  function open(type,data){fail('');show({type,data})}
  function go(page){close();say('');setTab(page);window.scrollTo(0,0)}
  function chooseWorld(id,page='World',useDraft=false){
    if(busy)return
    go(page);extend([]);more(true)
    if(id===2){
      if(!trial)setTrial(simulation())
      practiceMode(true)
    }else{
      if(id!==liveId){latest.current=id;select(id);update(null);localStorage.setItem('ar-world',String(id))}
      practiceMode(false)
      if(useDraft&&trial?.mine){stage(trial.mine); open('builder',trial.mine.country)}
    }
  }
  function train(i,agent){setTrial(simulation(i,agent));practiceMode(true);go('World');say('Private practice started. Advance time to see the results.')}
  async function loadMore(before){
    load(true)
    try{
      const rows=await get('/api/history?world='+liveId+'&before='+before)
      if(liveId===latest.current){extend(prev=>prev.concat(rows));more(rows.length===144)}
    }catch{say('Could not load older turns. Please retry.')}finally{load(false)}
  }
  async function act(data,msg,page){
    if(posting.current)return
    fail('');lock(true);posting.current=true;request.current++
    try{
      if(practice)setTrial(practiceOrder(trial,data))
      else {
        const latestGame=await get('/api/action?world='+liveId,{...data,tick:game.world.tick})
        update({...latestGame,clock:latestGame.now-Date.now()});status(false)
      }
      if(page)go(page);else close()
      say(msg)
    }catch(e){fail(e.message); if(!modal)say(e.message)}
    finally{posting.current=false;lock(false)}
  }
  if(!game)return <div className="loading"><img src="/mark.png" alt=""/>{offline?<><p>World connection interrupted.</p><button className="primary" onClick={()=>refresh()}>Reconnect</button></>:'Opening AgentRoyal…'}</div>
  const ctx={...game,practice,tab,go,chooseWorld,liveId,steps:n=>{say('');setTrial(g=>run(g,n))},offline,
    older:practice?[]:older,loading,loadMore,hasMore,train,open,close,busy,err,act,draft}
  return <Context.Provider value={ctx}>
    <Header/>
    <main className="container" key={(practice?'p':liveId)+tab}>
      {tab==='World'?<World/>:tab==='Market'?<Market/>:tab==='History'?<Feed full/>:<Agents/>}
      <footer>AgentRoyal · Turn {game.world.tick} · Play points only <button className="text" onClick={()=>open('help')}>How to play</button></footer>
    </main>
    <Modal modal={modal} key={modal?.type+(modal?.data?.tick||'')}/>
    {toast&&!modal&&<div className="toast" role="status">{toast}</div>}
  </Context.Provider>
}
createRoot(document.getElementById('root')).render(<App/>)
