import React,{useState,useRef} from 'react'
import {Layers,ChevronDown,Plus,Minus,LocateFixed,ChartColumnIncreasing,Coins,Check} from 'lucide-react'
import {clamp,value} from '../shared/rules'
import {Flag,Delta,Line,Panel,useGame,number,percent,Feed} from './ui'

const centers=[[17,27],[50,23],[82,27],[18,72],[49,72],[81,70]]
// Paths use actual coastal ports on the original 16:9 illustration.
const coast={
  '0-1':'M300 169 Q336 201 385 144','1-2':'M622 168 Q657 219 723 170',
  '0-3':'M174 221 Q162 260 207 283','3-4':'M261 458 Q313 487 366 461',
  '4-5':'M596 444 Q648 487 703 443','1-4':'M483 232 Q452 267 420 309',
  '2-5':'M892 221 Q863 258 916 278','1-3':'M389 155 Q347 233 263 306',
  '0-4':'M259 210 Q352 238 398 335','2-4':'M779 216 Q690 228 615 326',
  '1-5':'M609 168 Q654 263 730 350','0-2':'M292 117 Q488 -28 710 97',
  '3-5':'M234 481 Q485 581 727 468','0-5':'M247 221 Q448 280 736 352',
  '2-3':'M756 215 Q493 253 258 335'
}
function Compass(){
  return <svg className="compass" viewBox="-46 -46 92 92" aria-hidden="true">
    <circle r="19" fill="#08111b80" stroke="currentColor" strokeWidth=".7"/>
    {['N','E','S','W'].map((v,i)=><g key={v} transform={'rotate('+i*90+')'}>
      <path d="M0 -32 L5 -5 L0 0 L-5 -5Z M0 0 L5 -5 L15 -15 L5 -2Z" stroke="currentColor" fill="#152134" strokeWidth=".6"/>
      <path d="M0 -32 L0 0 L-5 -5Z M0 0 L5 -5 L15 -15Z" fill="currentColor"/>
      <text textAnchor="middle" y="-35" transform={'rotate('+i*(-90)+' 0 -38)'} fill="currentColor" fontSize="11">{v}</text>
    </g>)}
  </svg>
}
function Terrain(){
  const {world:w,open}=useGame()
  const [options,setOptions]=useState(false),[mode,setMode]=useState('Trade routes')
  const [zoom,scale]=useState(1),[pan,move]=useState([0,0]),grab=useRef()
  const change=n=>{scale(clamp(n,1,2.5));move([0,0])}
  const routes=mode==='Trade routes'?w.routes:mode==='Defense pacts'?w.allies:mode==='Blockades'?w.blocks:{}
  function drag(e){
    if(!grab.current)return
    const {x,y,a,b}=grab.current
    move([clamp(a+100*(e.clientX-x)/e.currentTarget.clientWidth,50*(1-zoom),50*(zoom-1)),
          clamp(b+100*(e.clientY-y)/e.currentTarget.clientHeight,50*(1-zoom),50*(zoom-1))])
  }
  return <section className="map panel" aria-label="World map" style={{touchAction:zoom>1?'none':'pan-y'}}
    onPointerDown={e=>{
      if(e.target.closest('button'))return
      setOptions(false)
      if(zoom<=1)return
      e.currentTarget.setPointerCapture(e.pointerId)
      grab.current={x:e.clientX,y:e.clientY,a:pan[0],b:pan[1]}
    }} onPointerMove={drag} onLostPointerCapture={()=>grab.current=null} onPointerUp={()=>grab.current=null}>
    <div className="terrain" style={{transform:'translate('+pan[0]+'%, '+pan[1]+'%) scale('+zoom+')',cursor:zoom>1?'grab':'default'}}>
      <img src="/asteria.webp" alt="Six island countries and their coastal ports" draggable="false"/>
      <svg viewBox="0 0 1000 562" preserveAspectRatio="none" className="lanes" aria-hidden="true" style={{color:mode==='Blockades'?'#ff726b':mode==='Defense pacts'?'#7fceff':'#ffda70'}}>
        {Object.keys(routes).map(k=><g key={k}>
          <path d={coast[k]} fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" strokeDasharray="1 5"/>
          <circle r="3.1" fill="currentColor" className="vessel"><animateMotion dur={(10+Number(k[2]))+'s'} path={coast[k]} repeatCount="indefinite"/></circle>
          <circle r="3.3" cx={+coast[k].split(' ')[0].slice(1)} cy={+coast[k].split(' ')[1]} fill="currentColor"/>
          <circle r="3.3" cx={+coast[k].split(' ').at(-2)} cy={+coast[k].split(' ').at(-1)} fill="currentColor"/>
        </g>)}
      </svg>
      {w.countries.map((c,i)=><button key={i} aria-label={'Inspect '+c.name} className="mapLabel" onClick={()=>open('country',i)}
        style={{left:centers[i][0]+'%',top:centers[i][1]+'%',transform:'translate(-50%,-50%) scale('+(1/zoom)+')'}}>
          <Flag i={i}/><span>{c.name}{mode==='Districts'?' · '+c.land:''}</span>
      </button>)}
    </div>
    <div className="layers" onKeyDown={e=>{if(e.key==='Escape')setOptions(false)}}>
      <button className="glass" aria-expanded={options} onClick={()=>setOptions(!options)}><Layers size={19}/>{mode==='Trade routes'?'Layers':mode}<ChevronDown size={15}/></button>
      {options&&<div className="menu">{['Trade routes','Defense pacts','Blockades','Districts','Terrain'].map(item=>
        <button key={item} onClick={()=>{setMode(item);setOptions(false)}}>{item} {item===mode&&<Check size={15}/>}</button>)}
        <small>{Object.keys(routes).length} active links</small></div>}
    </div>
    <Compass/>
    <div className="zoom glass"><button disabled={zoom===2.5} aria-label="Zoom in" onClick={()=>change(zoom+.5)}><Plus/></button>
      <button disabled={zoom===1} aria-label="Zoom out" onClick={()=>change(zoom-.5)}><Minus/></button>
      <button aria-label="Recenter map" onClick={()=>change(1)}><LocateFixed/></button>
    </div>
  </section>
}
function Standings(){
  const {world:w,open,go}=useGame()
  return <Panel title="Standings" icon={ChartColumnIncreasing} tools={<span className="muted">Score</span>} extra="standings">
    <div className="ranks">{w.countries.slice().sort((a,b)=>b.score-a.score).map((c,i)=>
      <button className="rank" key={c.id} onClick={()=>open('country',c.id)}>
        <span className="place">{i+1}.</span><Flag i={c.id}/><strong>{c.name}</strong>
        <Line values={c.series} title={'Recent '+c.name+' scores'}/>
        <span className="numbers"><b>{c.score.toFixed(2)}</b><Delta n={percent(c.score,c.last)} suffix="%" digits={1}/></span>
      </button>)}</div>
    <button className="value" onClick={()=>go('Market')}><Coins/><span>World value</span>
      <strong>{number(value(w))} pts</strong><Delta n={percent(value(w),w.values.at(-2))} suffix="%" digits={1}/>
    </button>
  </Panel>
}
export default function World(){
  return <><div className="overview"><Terrain/><Standings/></div><Feed/></>
}
