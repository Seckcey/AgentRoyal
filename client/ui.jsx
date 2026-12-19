import React,{createContext,useContext,useEffect,useRef,useState} from 'react'
import {X,ChevronDown,ChevronRight,Coins,Handshake,Shield,Landmark,Factory,Scale,Radio,Trophy,Ship,ArrowLeft,ArrowRight,Zap,Globe,TrendingUp} from 'lucide-react'
import us from 'flag-icons/flags/4x3/us.svg'
import cn from 'flag-icons/flags/4x3/cn.svg'
import de from 'flag-icons/flags/4x3/de.svg'
import jp from 'flag-icons/flags/4x3/jp.svg'
import gb from 'flag-icons/flags/4x3/gb.svg'
import india from 'flag-icons/flags/4x3/in.svg'
import fr from 'flag-icons/flags/4x3/fr.svg'
import ru from 'flag-icons/flags/4x3/ru.svg'
import {MARKETS,REFERENCE,standings} from '../shared/earth'
import goods from './merchandise.json'
const flags=[us,cn,de,jp,gb,india,fr,ru]
import {NAMES,dateAt,season,round,metricNames,cashLabel} from '../shared/rules'
export const Context=createContext(null)
export const useGame=()=>useContext(Context)
export const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
export const trillions=n=>'$'+(n/1000).toFixed(2)+'T'
export const pts=n=>(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
export const percent=(n,b)=>b?((n/b-1)*100):0
export function Delta({n,suffix='',digits=2}) {
  const precision=digits===1&&Math.abs(n)<.05?2:digits
  const shown=Number(n.toFixed(precision))
  return <span className={shown>0?'gain':shown<0?'loss':'muted'}>{shown>0?'+':''}{shown.toFixed(precision)}{suffix}</span>
}
export function Flag({i}){return <img className="flag" alt="" src={flags[i]}/>}
export const pad=n=>String(n).padStart(2,'0')
const dateFormat=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const calendar=t=>dateFormat.format(dateAt(t))
const hours=t=>pad(dateAt(t).getUTCHours())+':00 UTC'
export const stamp=t=>calendar(t)+' · '+hours(t)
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
const icons={trade:TrendingUp,treaty:Handshake,energy:Zap,outreach:Globe,sanction:Scale,tax:Landmark,relief:Shield,repay:Coins,industry:Factory}
const opening=[
  {act:'industry',kind:'Economy',title:'Eight countries start on equal terms',detail:'Each opens with $9.21T in GDP, 50 power, 45 days of energy and 60% public support.'},
  {act:'outreach',kind:'Diplomacy',title:'190 economies open for investment',detail:'Every partnership starts unclaimed. Send an agent to compete for influence in a region.'},
  {act:'trade',kind:'Trade',title:'All eight markets open at 10 points',detail:'Back a country with play points. The first orders settle after the opening turn.'}
].map(e=>({...e,tick:0}))
export function EventRow({event:e}){
  const {open,go}=useGame(), Icon=icons[e.act]||Ship
  return <button className="event" onClick={()=>e.tick?open('event',e):e.act==='trade'?go('Markets'):e.act==='outreach'?open('builder'):open('help')}>
    <span className="when">{hours(e.tick)}<small>{calendar(e.tick)}</small></span>
    <span className={'symbol '+e.act}><Icon/></span>
    <strong>{e.title}</strong><span className="sub">{e.detail}</span><ChevronRight className="arrow"/>
  </button>
}
export function Feed({full=false}){
  const {events,world:w,tab,older,go,practice,loadMore,hasMore,loading,previous}=useGame()
  const [filter,setFilter]=useState('All events'),[country,choose]=useState('All countries')
  const [turn,setTurn]=useState(0)
  const rows=w.tick===0?opening:full?[...events,...older.filter(e=>e.tick<events.at(-1)?.tick)]:events
  const oldest=rows.at(-1)?.tick||w.tick
  const visible=rows.filter(e=>(!turn||turn===e.tick)&&(filter==='All events'||e.kind===filter)&&
    (country==='All countries'||e.tick===0||NAMES[e.i]===country||NAMES[e.j]===country))
  const filters=<div className="tools">
    {full&&<Select value={country} label="Filter country" onChange={choose}>{['All countries',...NAMES].map(n=><option key={n}>{n}</option>)}</Select>}
    <Select value={filter} label="Filter events" onChange={setFilter}>{['All events','Trade','Economy','Politics','Diplomacy','Energy'].map(n=><option key={n}>{n}</option>)}</Select>
  </div>
  const ranked=previous?w.countries.map(c=>({name:c.name,change:round(c.score-previous.stats[c.id][0])})).sort((a,b)=>b.change-a.change):[]
  return <>
    {full&&previous&&w.tick>0&&<Panel title="Daily briefing" icon={Trophy} tools={<span className="muted">Last {w.tick-previous.tick} turns</span>}>
      <div className="brief">{ranked.map(c=><div key={c.name}>{c.name} <Delta n={c.change}/></div>)}</div>
    </Panel>}
    <Panel title={full?'Decision history':'World brief'} icon={Radio} tools={filters} extra="feed">
      {full&&w.tick>0&&<div className="replay">
        <button className="icon" disabled={(turn||w.tick)<=oldest} onClick={()=>setTurn((turn||w.tick)-1)} aria-label="Previous turn"><ArrowLeft/></button>
        <label>Turn {turn||w.tick}<input type="range" min={oldest} max={w.tick} value={turn||w.tick} onChange={e=>setTurn(+e.target.value)}/></label>
        <button className="icon" disabled={!turn||turn===w.tick} onClick={()=>setTurn(turn+1)} aria-label="Next recorded turn"><ArrowRight/></button>
        <button className="minor" disabled={!turn} onClick={()=>setTurn(0)}>All turns</button>
      </div>}
      {visible.filter((e,i)=>full||visible.findIndex(a=>a.act===e.act)===i).slice(0,full?480:3).map(e=><EventRow event={e} key={e.tick+'-'+(e.i??e.act)}/>)}
      {!visible.length&&<p className="empty">No matching decisions in these turns. Change a filter or view more turns.</p>}
      {full&&w.tick>0&&
        <div className="tools more">{!practice&&hasMore&&oldest>1&&<button className="minor" disabled={loading} onClick={()=>loadMore(oldest)}>{loading?'Loading…':'Load earlier turns'}</button>}
        <span className="muted">{oldest}–{w.tick} loaded{visible.length>480?' · Select an older turn with the slider':''}</span></div>}
    </Panel>
    {full&&<Panel title="Honors" icon={Trophy}>{w.titles.length?w.titles.map(t=><p key={t.kind+t.tick}>{t.kind} ending on turn {t.tick} · {t.winners} averaged {t.score} power</p>):<p>The first weekly title goes to the highest average power after 672 turns. A season lasts four weeks.</p>}</Panel>}
  </>
}
export function EventDetails({event:e}) {
  const {open,events,older}=useGame()
  const response=[...events,...older].find(r=>r.tick===e.tick+1&&r.i===(e.j??e.i))
  return <Dialog title={e.title} flag={e.i}>
    <p className="gold">Season {season(e.tick)} · {stamp(e.tick)} · Turn {e.tick}</p>
    <h3>Why {e.agent} chose this</h3><p>{e.why}</p><p>{e.detail}</p>
    <h3>All effects on {NAMES[e.i]} this turn</h3>
    <p className="muted">Totals include other countries’ decisions and economic conditions. Figures are rounded.</p>
    <div className="changeList">{[...e.changes.filter(([,a,b])=>a!==b),['score',e.from,e.to]].map(([k,a,b])=><div key={k}><span>{metricNames[k]}</span><span>{a} → {b}</span><strong>{cashLabel(b-a)}</strong></div>)}</div>
    {e.market&&<button className="text" onClick={()=>open('economy',MARKETS.find(m=>m.iso===e.market))}>View investment partners <ChevronRight/></button>}
    <div className="actions"><button className="minor" onClick={()=>open('country',e.i)}>View {NAMES[e.i]}</button>
    {response&&<button className="primary" onClick={()=>open('event',response)}>{NAMES[response.i]}’s next move <ArrowRight size={17}/></button>}</div>
  </Dialog>
}
export function Economy({market:m}){
  const {world:w,open}=useGame(),bids=w.bids[m.iso]
  const result=bids?standings(m,bids):null
  return <Dialog title={m.name}>
    {m.gdp?<><p className="gold">{m.region} · {m.iso} · 2025 GDP ${number(m.gdp)}B</p>
      <h3>{!result?'Open to investment':result.leader<0?'Shared leadership':NAMES[result.leader]+' leads here'}</h3>
      <p>Investment attracts economic influence. Uncommitted output stays independent. Borders stay fixed.</p>
      {result&&<div className="stats">{w.countries.filter(c=>bids[c.id]>0).map(c=><div key={c.id}><button className="text" onClick={()=>open('country',c.id)}>{c.name}</button><strong>{number(result.shares[c.id]*100)}%</strong></div>)}</div>}
      <p>Choose {m.region} as the investment focus in Build agent to compete in this region.</p></>:<p>Geographic reference only. This location has no separate economy in the simulation.</p>}
    <button className="minor" onClick={()=>open('builder')}>Build agent</button>
  </Dialog>
}
export function Country({i}) {
  const {world:w,events,open,go,practice,mine}=useGame(),c=w.countries[i],ref=REFERENCE[i]
  const list=set=>Object.keys(set).filter(k=>k.split('-').includes(String(i))).map(k=>NAMES[+k.split('-').find(x=>+x!==i)]+ ' ('+set[k]+')').join(', ')||'None'
  const ties=MARKETS.filter(m=>w.bids[m.iso]?.[i]).map(m=>({...m,...standings(m,w.bids[m.iso])}))
    .sort((a,b)=>b.shares[i]*b.gdp-a.shares[i]*a.gdp)
  const e=events.find(r=>r.i===i)
  const builder=practice||(!mine&&c.agent.mode==='House')
  return <Dialog title={c.name} flag={i}>
    <p className="gold">{c.agent.name} · {c.agent.style} · {mine?.country===i?'Your agent':(c.agent.mode||'House')}</p>
    <div className="metrics"><div>Power<b>{c.score.toFixed(2)}</b></div><div>Last turn<b><Delta n={c.score-c.last}/></b></div><div>Quote<b>{pts(c.price)} pts</b></div></div>
    {c.series.length>1&&<Line values={c.series} title="Recent power" wide/>}
    <div className="stats">{Object.entries(metricNames).filter(([k])=>k!=='score').map(([k,label])=><div key={k}><span>{label}</span><strong>{number(c[k])}</strong></div>)}</div>
    <p>Energy index {w.fuel} · {c.projects.length?c.projects.length+' production lines pending. Next opening on turn '+c.projects[0].due+'.':'No production lines under construction.'}</p>
    {e&&<button className="text" onClick={()=>open('event',e)}>{e.title} <ChevronRight size={16}/></button>}
    <details><summary>Relationships and influence</summary>
      <p>Turns remaining<br/>Supply contracts · {list(w.routes)}<br/>Pacts · {list(w.allies)}<br/>Sanctions · {list(w.blocks)}</p>
      {ties.length>0&&<><h3>Largest investment interests</h3>{ties.slice(0,8).map(m=><p key={m.iso}><button className="text" onClick={()=>open('economy',m)}>{m.name} · {number(m.shares[i]*100)}% {m.leader===i?'· Leading':''}</button></p>)}</>}
    </details>
    <details><summary>Real-world reference · {ref.iso}</summary>
      <p>Historical context only. Every country starts with equal resources and access to all playbooks.</p>
      <p>2025 · GDP {trillions(ref.gdp)} · Population {number(ref.population/1e6)}M</p>
      <p>2024 · Growth {ref.growth}% · Consumer inflation {ref.inflation}% · Unemployment {ref.unemployment}% · Trade {ref.trade}% of GDP · Net energy imports {ref.imports}% of energy use. Negative imports indicate a net exporter.</p>
      <h3>2024 goods trade · US$ billions</h3>
      <div className="stats">{goods.filter(([a,b])=>a===i||b===i).sort((a,b)=>b[2]-a[2]).map(([a,b,total,n])=><div key={a+'-'+b}><span>{NAMES[a===i?b:a]}</span><strong>{number(total)}{n===1?'*':''}</strong></div>)}</div>
      <p>World Bank and UN Comtrade. Two-way trade values average available reports. * One reporting partner.</p>
    </details>
    <div className="actions"><button className="minor" onClick={()=>go('Markets')}>Markets</button>
    <button className="primary" onClick={()=>builder?open('builder',i):go('Agents')}>{builder?'Build agent':'View agents'}</button></div>
  </Dialog>
}
