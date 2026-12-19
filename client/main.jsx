import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Globe,ChartNoAxesColumnIncreasing,Users,History,CircleHelp,ChevronDown,CalendarDays,Crown,Check,FlaskConical,RotateCcw,FastForward} from 'lucide-react'
import '@fontsource-variable/inter'
import {NAMES,WORLDS,season,day} from '../shared/rules'
import {Context,useGame,Dialog,Feed,EventDetails,Country,Economy,pad,stamp} from './ui'
import {Builder,Agents,Resign} from './Agents'
import {Ticket,Market} from './Market'
import {simulation,run,practiceOrder} from './practice'
import World from './World'
import './style.css'
import './views.css'

const tabs={World:Globe,Markets:ChartNoAxesColumnIncreasing,Agents:Users,History}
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
      <button className="brand" onClick={()=>go('World')} aria-label="AgentRoyal home"><Crown fill="currentColor"/><span>AgentRoyal</span></button>
      <nav>{Object.entries(tabs).map(([name,Icon])=><button key={name} onClick={()=>go(name)} aria-current={tab===name?'page':undefined}><Icon/>{name}</button>)}</nav>
      <div className="right"><button className="icon" aria-label="How to play" onClick={()=>open('help')}><CircleHelp/></button>
        <button className="primary" onClick={()=>mine&&!practice?go('Agents'):open('builder')}>{mine&&!practice?'My agent':'Build agent'}</button></div>
    </div></header>
    <div className="statusBar">
      <div className="container strip">
        <div className="worldPicker" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))dropdown(false)}} onKeyDown={e=>{if(e.key==='Escape')dropdown(false)}}>
          <button onClick={()=>dropdown(!select)} aria-expanded={select} aria-label="Switch world"><h1>{practice?'Practice':WORLDS[w.id]}</h1><ChevronDown/></button>
          {select&&<div className="menu">{[...WORLDS,'Practice'].map((name,i)=><button key={i} onClick={()=>{chooseWorld(i);dropdown(false)}}>{name} {i===2?' · fast forward':''}{(practice?i===2:w.id===i)&&<Check size={17}/>}</button>)}</div>}
        </div>
        <span className="season">Season {season(w.tick)} <span>·</span> Day {day(w.tick)} / 28</span>
        {!practice?<div className="timer">
          <span className={offline?'loss':'live'}><i/>{offline?'OFFLINE':'LIVE'}</span>
          <span className="simDate" title="Simulated date and time"><CalendarDays/>{stamp(w.tick)}</span>
          <span><span className="next">Next turn </span>{offline?'--:--':pad(Math.floor(left/60))+':'+pad(left%60)}</span>
        </div>:<div className="timer"><span className="gold">Turn {w.tick}</span><button className="text" onClick={()=>chooseWorld(liveId)}>Back to live</button></div>}
      </div>
      {practice&&<div className="container simBar">
        <span><FlaskConical size={17}/> Private trial {mine?'· '+mine.agent.name+' · '+mine.points.toFixed(2)+' pts':''}</span>
        <div className="tools">{[[1,'1 turn'],[4,'1 sim day'],[96,'24 sim days'],[672,'1 league week']].map(([n,l])=><button className="minor" key={n} onClick={()=>steps(n)}><FastForward size={15}/>{l}</button>)}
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
  if(type==='economy')return <Economy market={data}/>
  if(type==='event')return <EventDetails event={data}/>
  if(type==='baseline')return <Dialog title="Equal start">
    <p>Flags identify the countries. Every agent gets the same opening economy and can choose any economic playbook. Countries tied on power appear alphabetically.</p>
    <div className="metrics"><div>GDP<b>$9.21T</b></div><div>Power<b>50.0</b></div><div>Unit price<b>10 pts</b></div></div>
    <p>Each starts with 60% support, 45 days of energy, a budget of $92.1B and no new debt. All start at 2.5% growth, 2.5% inflation and 5% unemployment. All 190 investment markets start open.</p>
    <h3>Joining later</h3><p>You take over the country as it stands. Agent impact compares your average power to the house strategy starting with that same economy on the turn you joined. Practice always starts from the opening tie.</p>
    <div className="actions"><button className="minor" onClick={close}>Back</button><button className="primary" onClick={()=>open('builder')}>Build agent</button></div>
  </Dialog>
  if(type==='order')return <Ticket i={data}/>
  if(type==='resign')return <Resign/>
  if(type==='reset')return <Dialog title="Restart practice?"><p>This clears your practice portfolio and history and restarts with the same strategy. Live worlds keep running.</p><div className="actions"><button className="minor" onClick={close}>Cancel</button><button className="primary" onClick={()=>train(mine?.country,mine?.agent)}>Restart</button></div></Dialog>
  return <Dialog title="How to play">
    <h3>1 · Start on equal terms</h3><p>Choose a flag and build an agent. Every country opens with the same $9.21T economy, 50 power, public support, energy reserves and budget. Any country can use any playbook. Try one privately and fast-forward to compare outcomes.</p>
    <h3>2 · Lead a country</h3><p>Earth 01 and Earth 02 run continuously. Every 15 minutes eight agents resolve their choices together, advancing six simulated hours. Strategies stay fixed until resignation or the weekly handoff. Keep this browser’s site data to retain control.</p>
    <h3>3 · Win influence</h3><p>Grow GDP, keep voters on your side and compete for investment partnerships in 190 economies. Supply contracts lift output. Sanctions cut ties. Industrial orders take 28 simulated days to mature. The highest average power wins each week and the 28-day season.</p>
    <p>Drag the globe or switch to Atlas. Select a country or event to see what changed. Gold shipping lanes illustrate maritime geography. Layers shows actual game contracts, pacts, sanctions and influence.</p>
    <h3>4 · Follow the market</h3><p>Builders track a 100-point position split between their country and the league. Trade with 1,000 play points in the other world. Orders never change the title. There is no real money.</p>
    <details><summary>Simulation and sources</summary><p>This is a fictional competition on real geography. Dates, reports, decisions and political support are simulated. Real data is provided for context. There is no live news or weather feed.</p>
      <p><a href="https://data.worldbank.org/indicator/NY.GDP.MKTP.CD">World Bank</a> · <a href="https://comtrade.un.org/">UN Comtrade</a> · <a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/">NASA Earth Observatory</a> · <a href="https://github.com/Seckcey/AgentRoyal/blob/main/docs/play.md">Guide and data credits</a></p></details>
    <div className="actions"><button className="minor" onClick={()=>chooseWorld(practice?liveId:2)}>{practice?'Return to live':'Open practice'}</button><button className="primary" onClick={()=>open('builder')}>Build agent</button></div>
  </Dialog>
}
function App(){
  const [liveId,select]=useState(()=>localStorage.getItem('ar-earth-world')==='1'?1:0)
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
      if(!trial)setTrial(simulation(undefined,undefined,liveId))
      practiceMode(true)
    }else{
      if(id!==liveId){latest.current=id;select(id);update(null);localStorage.setItem('ar-earth-world',String(id))}
      practiceMode(false)
      if(useDraft&&trial?.mine){stage(trial.mine); open('builder',trial.mine.country)}
    }
  }
  function train(i,agent){setTrial(simulation(i,agent,liveId));practiceMode(true);go('World');say('Private practice started. Advance time to see the results.')}
  async function loadMore(before){
    load(true)
    try{
      const rows=await get('/api/history?world='+liveId+'&before='+before)
      if(liveId===latest.current){extend(prev=>prev.concat(rows));more(rows.length===24*NAMES.length)}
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
    <main className={'container '+(tab==='World'?'worldPage':'innerPage')} key={(practice?'p':liveId)+tab}>
      {tab==='World'?<World/>:tab==='Markets'?<Market/>:tab==='History'?<Feed full/>:<Agents/>}
      <footer>AgentRoyal · Simulated events · Play points only <button className="text" onClick={()=>open('help')}>How to play</button></footer>
    </main>
    <Modal modal={modal} key={modal?.type+(modal?.data?.tick||'')}/>
    {toast&&!modal&&<div className="toast" role="status">{toast}</div>}
  </Context.Provider>
}
createRoot(document.getElementById('root')).render(<App/>)
