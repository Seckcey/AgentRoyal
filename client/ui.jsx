import React,{createContext,useContext,useEffect,useRef,useState} from 'react'
import {X,ChevronDown,ChevronRight,Coins,Anchor,Handshake,Shield,Swords,Landmark,Factory,Scale,Wheat,Rss,Trophy,Ship,ArrowLeft,ArrowRight} from 'lucide-react'
import {NAMES,day,season,round,metricNames,cashLabel} from '../shared/rules'
export const Context=createContext(null)
export const useGame=()=>useContext(Context)
export const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
export const pts=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export const percent=(n,b)=>b?((n/b-1)*100):0
export function Delta({n,suffix='',digits=2}) {
  const precision=digits===1&&Math.abs(n)<.05?2:digits
  const shown=Number(n.toFixed(precision))
  return <span className={shown>0?'gain':shown<0?'loss':'muted'}>{shown>0?'+':''}{shown.toFixed(precision)}{suffix}</span>
}
export function Flag({i}){return <span className="flag" aria-hidden="true" style={{backgroundPosition:(i%3*50)+'% '+(i>2?100:0)+'%'}}/>}
export const pad=n=>String(n).padStart(2,'0')
export const stamp=t=>'Day '+day(t)+', '+pad(Math.floor(((t-1)%96)/4))+':'+pad(((t-1)%4)*15)
export function Line({values,title,wide}) {
  const min=Math.min(...values),max=Math.max(...values)
  const width=wide?420:75,height=wide?80:27
  const points=values.map((n,i)=>[i*(width-4)/(values.length-1||1)+2,2+(height-4)*(max===min?.5:1-(n-min)/(max-min))].join(',')).join(' ')
  const up=values.at(-1)>=values.at(-2)
  return <svg className={'spark '+(up?'gain':'loss')+(wide?' wide':'')} viewBox={'0 0 '+width+' '+height} preserveAspectRatio="none" role="img" aria-label={title}>
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}
export function Panel({title,icon:Icon,tools,children,extra=''}) {
  return <section className={'panel '+extra}><div className="sectionHead"><h2>{Icon&&<Icon/>}{title}</h2>{tools}</div>{children}</section>
}
export function Select({value,onChange,label,children}) {
  return <div className="pick"><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{children}</select><ChevronDown size={17}/></div>
}
export function Dialog({title,children,flag}) {
  const {close,err}=useGame(), dialog=useRef(null)
  useEffect(()=>{const d=dialog.current; d.showModal();return ()=>d.close()},[])
  return <dialog ref={dialog} onCancel={close} aria-label={title} onClick={e=>{if(e.target===dialog.current)close()}}>
    <div className="dialogBody"><div className="dialogHead"><h2>{flag!==undefined&&<Flag i={flag}/>}{title}</h2>
      <button className="icon" aria-label="Close" onClick={close}><X/></button></div>{children}
    {err&&<p className="error" role="alert">{err}</p>}</div></dialog>
}
const icons={trade:Handshake,treaty:Handshake,harvest:Wheat,raid:Swords,defend:Anchor,sanction:Scale,tax:Landmark,relief:Shield,repay:Coins,industry:Factory}
export function EventRow({event:e}){
  const {open}=useGame(), Icon=icons[e.act]||Ship
  return <button className="event" onClick={()=>open('event',e)}>
    <span className="when">{stamp(e.tick)}</span>
    <span className={'symbol '+e.act}><Icon/></span>
    <strong>{e.title}</strong><span className="sub">{e.detail}</span><ChevronRight className="arrow"/>
  </button>
}
export function Feed({full=false}){
  const {events,world:w,tab,older,go,practice,loadMore,hasMore,loading,previous}=useGame()
  const [filter,setFilter]=useState('All events'),[country,choose]=useState('All countries')
  const [turn,setTurn]=useState(0)
  const rows=full?[...events,...older.filter(e=>e.tick<events.at(-1)?.tick)]:events
  const oldest=rows.at(-1)?.tick||w.tick
  const visible=rows.filter(e=>(!turn||turn===e.tick)&&(filter==='All events'||e.kind===filter)&&
    (country==='All countries'||NAMES[e.i]===country||NAMES[e.j]===country))
  const filters=<div className="tools">
    {full&&<Select value={country} label="Filter country" onChange={choose}>{['All countries',...NAMES].map(n=><option key={n}>{n}</option>)}</Select>}
    <Select value={filter} label="Filter events" onChange={setFilter}>{['All events','Trade','Economy','Politics','Diplomacy','Security'].map(n=><option key={n}>{n}</option>)}</Select>
  </div>
  const ranked=previous?w.countries.map(c=>({name:c.name,change:round(c.score-previous.stats[c.id][0])})).sort((a,b)=>b.change-a.change):[]
  return <>
    {full&&previous&&<Panel title="Daily briefing" icon={Trophy} tools={<span className="muted">Last {w.tick-previous.tick} turns</span>}>
      <div className="brief">{ranked.map(c=><div key={c.name}>{c.name} <Delta n={c.change}/></div>)}</div>
    </Panel>}
    <Panel title={full?'Decision history':'World feed'} icon={Rss} tools={filters} extra="feed">
      {full&&<div className="replay">
        <button className="icon" disabled={(turn||w.tick)<=oldest} onClick={()=>setTurn((turn||w.tick)-1)} aria-label="Previous turn"><ArrowLeft/></button>
        <label>Turn {turn||w.tick}<input type="range" min={oldest} max={w.tick} value={turn||w.tick} onChange={e=>setTurn(+e.target.value)}/></label>
        <button className="icon" disabled={!turn||turn===w.tick} onClick={()=>setTurn(turn+1)} aria-label="Next recorded turn"><ArrowRight/></button>
        <button className="minor" disabled={!turn} onClick={()=>setTurn(0)}>All turns</button>
      </div>}
      {visible.filter((e,i)=>full||visible.findIndex(a=>a.act===e.act)===i).slice(0,full?480:3).map(e=><EventRow event={e} key={e.tick+'-'+e.i}/>)}
      {!visible.length&&<p className="empty">No matching decisions in these turns. Change a filter or view more turns.</p>}
      {!full?<button className="text more" onClick={()=>go('History')}>View history <ChevronRight size={16}/></button>:
        <div className="tools more">{!practice&&hasMore&&oldest>1&&<button className="minor" disabled={loading} onClick={()=>loadMore(oldest)}>{loading?'Loading…':'Load earlier turns'}</button>}
        <span className="muted">{oldest}–{w.tick} loaded{visible.length>480?' · Select an older turn with the slider':''}</span></div>}
    </Panel>
    {full&&<Panel title="Honors" icon={Trophy}>{w.titles.length?w.titles.map(t=><p key={t.kind+t.tick}>{t.kind} ending on turn {t.tick} · {t.winners} averaged {t.score} points</p>):<p>The first weekly title goes to the highest average score after 672 turns. A season lasts four weeks.</p>}</Panel>}
  </>
}
export function EventDetails({event:e}) {
  const {open,events,older}=useGame()
  const response=[...events,...older].find(r=>r.tick===e.tick+1&&r.i===(e.j??e.i))
  return <Dialog title={e.title} flag={e.i}>
    <p className="gold">Season {season(e.tick)} · {stamp(e.tick)} · Turn {e.tick}</p>
    <h3>Why {e.agent} chose this</h3><p>{e.why}</p><p>{e.detail}</p>
    <h3>All effects on {NAMES[e.i]} this turn</h3>
    <p className="muted">{e.shortage?'A poor harvest raised food costs. ':''}These totals include rivals’ orders and upkeep.</p>
    <div className="changeList">{[...e.changes,['score',e.from,e.to]].map(([k,a,b])=><div key={k}><span>{metricNames[k]}</span><span>{a} → {b}</span><strong>{cashLabel(b-a)}</strong></div>)}</div>
    <div className="actions"><button className="minor" onClick={()=>open('country',e.i)}>View {NAMES[e.i]}</button>
    {response&&<button className="primary" onClick={()=>open('event',response)}>{NAMES[response.i]}’s next move <ArrowRight size={17}/></button>}</div>
  </Dialog>
}
export function Country({i}) {
  const {world:w,events,open,go,practice,mine}=useGame(),c=w.countries[i]
  const list=set=>Object.keys(set).filter(k=>k.split('-').includes(String(i))).map(k=>NAMES[+k.split('-').find(x=>+x!==i)]+ ' ('+set[k]+')').join(', ')||'None'
  const e=events.find(r=>r.i===i)
  return <Dialog title={c.name} flag={i}>
    <p className="gold">{c.agent.name} · {c.agent.style} · {mine?.country===i?'Your agent':(c.agent.mode||'House')}</p>
    <div className="metrics"><div>Score<b>{c.score.toFixed(2)}</b></div><div>Last turn<b><Delta n={c.score-c.last}/></b></div><div>Quote<b>{pts(c.price)} pts</b></div></div>
    <Line values={c.series} title="Recent scores" wide/>
    <div className="stats">{Object.entries(metricNames).filter(([k])=>k!=='score').map(([k,label])=><div key={k}><span>{label}</span><strong>{c[k]}{k==='support'?'%':''}</strong></div>)}</div>
    <p>GDP means economic output. The score counts up to 40 points for GDP, 30 for support and 30 for port agreements.</p>
    <h3>Relationships · turns left</h3>
    <p>Trade · {list(w.routes)}<br/>Defense · {list(w.allies)}<br/>Blockades · {list(w.blocks)}</p>
    {e&&<button className="text" onClick={()=>open('event',e)}>{e.title} <ChevronRight size={16}/></button>}
    <div className="actions"><button className="minor" onClick={()=>go('Market')}>Market</button>
    <button className="primary" onClick={()=>mine||c.agent.mode&&c.agent.mode!=='House'?go('Agents'):open('builder',i)}>{mine||c.agent.mode&&c.agent.mode!=='House'?'View agents':'Build agent'}</button></div>
  </Dialog>
}
