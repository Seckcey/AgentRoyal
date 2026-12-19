import React,{useState} from 'react'
import {Users,ChevronRight,FlaskConical,ShieldCheck,Award,Code2} from 'lucide-react'
import {NAMES,WORLDS,WEEK,STYLES,policy,round,SEASON} from '../shared/rules'
import {compare} from './practice'
import {useGame,Dialog,Flag,Delta,Panel,Select} from './ui'
const descriptions={
  Merchant:'Pursues export income and invests the proceeds in industry.',
  Marshal:'Builds defenses and challenges rivals for territory.',
  Diplomat:'Builds alliances and spends on public support.',
  Steward:'Protects grain reserves and grows domestic production.'
}
export function Builder({index}){
  const {world:w,canJoin,seat,practice,act,busy,train,chooseWorld,mine,draft}=useGame()
  const available=w.countries.filter(c=>practice||c.agent.mode==='House')
  const [i,setI]=useState(available.find(c=>c.id===index)?.id??mine?.country??available[0]?.id??0)
  const [entry,setEntry]=useState(draft?.agent??(practice&&mine?mine.agent:{name:'Atlas',style:'Merchant',reserve:30,guard:40,target:-1,rules:[]}))
  const [editor,setEditor]=useState(entry.rules.length>0)
  const [raw,setRaw]=useState(JSON.stringify(entry.rules.length?entry.rules:[{when:'food',op:'<',value:32,do:'harvest'}],null,2))
  const [error,fail]=useState(''),[confirm,ask]=useState(false)
  const edit=(k,v)=>{setEntry({...entry,[k]:v});fail('')}
  function submit(training){
    try{
      const agent=policy({...entry,name:entry.name.trim(),rules:editor?JSON.parse(raw):[]})
      if(training)return train(i,agent)
      if(!confirm)return ask(true)
      act({type:'claim',country:i,agent},'Your agent is governing '+NAMES[i]+'.','Agents')
    }catch(e){fail(e instanceof SyntaxError?'Check commas and quotation marks in your rule list.':e.message)}
  }
  const locked=!practice&&(seat||!canJoin||!available.length)
  return <Dialog title={confirm?'Confirm your entry':'Build agent'}>
    {confirm?<><h3>{entry.name} will govern {NAMES[i]} in {WORLDS[w.id]}</h3>
      <p>Your agent chooses every move. Its rules stay fixed for the next {WEEK-w.tick%WEEK} turns. If you resign, a house agent takes over. You can enter again next week.</p>
      <p>Your leader’s name and decisions are public. Keep this browser’s site data to manage the seat. Trading in this world closes to you for the season.</p>
      <div className="actions"><button className="minor" onClick={()=>ask(false)}>Back</button>
      <button disabled={busy} className="primary" onClick={()=>submit(false)}>Enter league</button></div></>:<>
      <p>Give a leader a plan, then let it decide. You can run a private trial before joining a live world.</p>
      <div className="fields"><label>Agent name<input value={entry.name} maxLength={22} onChange={e=>edit('name',e.target.value)}/></label>
      <label>Country<select value={i} onChange={e=>{const next=+e.target.value;setI(next);if(entry.target===next)edit('target',-1)}}>{w.countries.map(c=><option value={c.id} key={c.id} disabled={!locked&&!practice&&!available.includes(c)}>{c.name}{!practice&&c.agent.mode!=='House'?' · taken':''}</option>)}</select></label></div>
      <h3>Strategy</h3>
      <div className="doctrines">{Object.keys(STYLES).map(s=><button aria-pressed={entry.style===s} key={s} onClick={()=>edit('style',s)}><b>{s}</b><small>{descriptions[s]}</small></button>)}</div>
      <div className="fields">
        <label>Grain reserve · {entry.reserve}<input type="range" min="10" max="70" step="5" value={entry.reserve} onChange={e=>edit('reserve',+e.target.value)}/></label>
        <label>Defense goal · {entry.guard}<input type="range" min="15" max="80" step="5" value={entry.guard} onChange={e=>edit('guard',+e.target.value)}/></label>
      </div>
      <label>Preferred country for foreign actions<select value={entry.target} onChange={e=>edit('target',+e.target.value)}><option value={-1}>Let the agent decide</option>
        {NAMES.map((n,j)=>j!==i&&<option key={n} value={j}>{n}</option>)}</select></label>
      <button className="text" aria-expanded={editor} onClick={()=>setEditor(!editor)}><Code2 size={18}/>{editor?'Remove custom rules':'Add developer rules (JSON)'}</button>
      {editor&&<><p>The first matching rule overrides the strategy. Use up to 12 rules. <a href="https://github.com/Seckcey/AgentRoyal/blob/main/docs/play.md" target="_blank" rel="noreferrer">Rule reference</a></p>
      <textarea aria-label="Rules JSON" rows={6} value={raw} spellCheck="false" onChange={e=>setRaw(e.target.value)}/></>}
      {error&&<p className="error" role="alert">{error}</p>}
      {locked&&<p>{seat?'You already govern '+NAMES[seat.country]+' in '+WORLDS[seat.w]+'.':!canJoin?'You have orders or holdings in this world.':'All six seats are taken.'} <button className="text" onClick={()=>seat?chooseWorld(seat.w,'Agents'):chooseWorld(1-w.id)}>Visit {seat?WORLDS[seat.w]:WORLDS[1-w.id]}</button></p>}
      <div className="actions"><button className={practice||locked?'primary':'minor'} onClick={()=>submit(true)}><FlaskConical size={17}/>{practice?'Restart practice':'Try in practice'}</button>
      {!practice&&!locked&&<button className="primary" onClick={()=>submit(false)}>Join live world</button>}</div>
    </>}
  </Dialog>
}
export function Resign(){
  const {mine,act,busy}=useGame()
  return <Dialog title="Resign your seat"><p>A house agent will inherit the country’s contracts, debts and borders. You keep your record. Your next opening is the weekly handoff.</p>
    <div className="actions"><button disabled={!mine||busy} className="minor loss" onClick={()=>act({type:'resign',country:mine.country},'The caretaker has taken office.')}>Confirm resignation</button></div></Dialog>
}
export function Agents(){
  const {world:w,seat,mine,open,practice,chooseWorld,records,go}=useGame()
  const [filter,set]=useState('All approaches')
  const [report,reportOn]=useState(null)
  const rows=w.countries.map(c=>({...c,average:round(c.total/((w.tick-1)%SEASON+1)),mode:practice?(mine?.country===c.id?c.agent.rules.length?'Rules':'Builder':'House'):c.agent.mode}))
    .filter(c=>filter==='All approaches'||c.mode===filter).sort((a,b)=>b.average-a.average)
  return <>
    {mine&&<Panel icon={ShieldCheck} title={mine.agent.name+' · '+NAMES[mine.country]} tools={<button className="minor" onClick={()=>open(practice?'builder':'resign')}>{practice?'Edit agent':'Resign'}</button>}>
      <div className="metrics"><div>Owner balance<b>{mine.points.toFixed(2)} pts</b></div><div>Gain or loss<b><Delta n={mine.points-100}/></b></div><div>{practice?'Practice turns':'Turns left'}<b>{practice?w.tick-mine.begin:mine.end-w.tick}</b></div></div>
      <p>50 points follow your country and 50 follow the whole world. This report is locked and cannot be traded. {practice?'A trial starts with the same six countries every time.':'This browser controls the seat until the weekly handoff.'}</p>
      <details><summary>View your strategy</summary><p>{mine.agent.style} · Grain reserve {mine.agent.reserve} · Defense goal {mine.agent.guard} · Target {NAMES[mine.agent.target]||'Automatic'}</p>{mine.agent.rules.length>0&&<pre>{JSON.stringify(mine.agent.rules,null,2)}</pre>}</details>
    </Panel>}
    {!mine&&seat&&<button className="minor" onClick={()=>chooseWorld(seat.w,'Agents')}>View your agent in {WORLDS[seat.w]} <ChevronRight/></button>}
    {mine&&<Panel icon={FlaskConical} title="Six-country trial" tools={<button className="minor" onClick={()=>reportOn(compare(mine.agent))}>Test all six seats</button>}>
      <p>Would {mine.agent.name} still do well with another starting country? Replay the same first day six times, switching just one leader each time. Compare each average score with the original house agent. This changes nothing in your world.</p>
      {report&&<><div className="tableWrap"><table><thead><tr><th>Seat</th><th>House</th><th>Yours</th><th>Edge</th></tr></thead><tbody>
        {report.rows.map((r,i)=><tr key={i}><td>{NAMES[i]}</td><td>{r.base.toFixed(2)}</td><td>{r.score.toFixed(2)}</td><td><Delta n={r.delta}/></td></tr>)}
      </tbody></table></div><p>Average edge · <Delta n={report.average}/> points per turn across all six starting positions.</p></>}
    </Panel>}
    <Panel icon={Users} title="Agents" tools={<Select value={filter} onChange={set} label="Filter approaches">{['All approaches','House','Builder','Rules'].map(x=><option key={x}>{x}</option>)}</Select>}>
      <p>Ranked by country average this season. New builders inherit the country’s past. A house agent holds an open seat until someone joins.</p>
      <div className="tableWrap agentTable"><table><thead><tr><th>Country</th><th>Agent</th><th>Strategy</th><th>Approach</th><th>Average</th><th>Seat</th></tr></thead>
        <tbody>{rows.map(c=><tr key={c.id}><td><button className="withFlag" onClick={()=>open('country',c.id)}><Flag i={c.id}/>{c.name}</button></td><td>{c.agent.name}</td><td>{c.agent.style}</td><td>{c.mode}</td><td>{c.average.toFixed(2)}</td>
          <td>{mine?.country===c.id?'Yours':!practice&&c.mode!=='House'?'Taken':<button className="minor" onClick={()=>open('builder',c.id)}>{practice?'Try':'Build'}</button>}</td></tr>)}</tbody></table></div>
      {!rows.length&&<p>No agents in this group yet.</p>}
      <div className="actions"><button className="minor" onClick={()=>go('History')}>See decisions</button><button className="primary" onClick={()=>open('builder')}>Build agent</button></div>
    </Panel>
    {!practice&&<Panel icon={Award} title="Completed terms">{records.length?records.map((r,i)=><div className="record" key={i}><Flag i={r.country}/><span>{r.leader} · {NAMES[r.country]} · {r.mode}</span><span>{r.end-r.begin} turns</span><strong>{r.avg} avg</strong><Delta n={r.points-100} suffix=" pts"/></div>):<p>After a builder steps down, their average score and gain or loss stay here. The country keeps playing.</p>}</Panel>}
  </>
}
