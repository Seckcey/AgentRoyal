import React,{useEffect,useState,useRef,useMemo} from 'react'
import {Layers,LocateFixed,Minus,Plus,Clock3,Trophy,Check,Ship} from 'lucide-react'
import {geoInterpolate} from 'd3-geo'
import {NAMES,clamp} from '../shared/rules'
import {worldGDP,MARKETS} from '../shared/earth'
import {boundaries,texture,home,projection,point,identify,drawEarth,overlay,capitals,colors,lanes} from './planet'
import {useGame,Panel,Feed,Flag,Delta,trillions} from './ui'

const layerTitles={borders:'Country borders',labels:'Capitals',shipping:'Shipping lanes',influence:'Influence',routes:'Supply contracts',allies:'Economic pacts',blocks:'Sanctions'}
const defaults={borders:true,labels:true,shipping:true,influence:false,routes:false,allies:false,blocks:false}
const flatHome={flat:true,lon:0,lat:0,zoom:1}
function limited(view,w,h){
  if(!view.flat)return {...view,lon:((view.lon+540)%360)-180,lat:clamp(view.lat,-89,89)}
  const pixels=projection(view,w,h).scale()*Math.PI/180
  const x=Math.max(0,180-w/(2*pixels)),y=Math.max(0,90-h/(2*pixels))
  return {...view,lon:clamp(view.lon,-x,x),lat:clamp(view.lat,-y,y)}
}
function Labels({p,view,width,height}){
  const {open}=useGame()
  const used=[]
  const mobile=width<640
  const fs=mobile?11:clamp(width/74,12,16),h=fs*1.8
  const adjust=[[.31,-1.55],[0,-1.7],[.53,-.72],[.5,1.4],[-.6,-1.7],[-.22,-1.7],[-.64,1],[.41,-1.8]]
  return capitals.map((pos,i)=>{
    const pt=point(p,view,pos)
    if(!pt)return null
    const [x,y]=pt
    if(x<0||x>width||y<0||y>height)return null
    const w=fs*(3.15+NAMES[i].length*.555)
    // Anchor to the capital, then move nearby labels apart without obscuring
    // the toolbar. In the atlas, the dense European group needs extra room.
    const candidates=[adjust[i],[-.6,0],[.6,.1],[0,1.5],[0,-1.6],[-.6,1.6],[.6,-1.6],[-.6,2.7],[.6,2.7],[0,3.7]]
    for(const [dx,dy] of candidates){
      const left=clamp(x+w*(dx-.5),5,width-w-5),top=y+dy*h-h/2
      if(top<6||top+h>height-6||top<60&&(left<126||left+w>width-170))continue
      if(top+h>height-142&&left+w>width-62||top+h>height-58&&left<184)continue
      if(used.some(r=>left+w+3>r.left&&left<r.right+3&&top+h+3>r.top&&top<r.bottom+3))continue
      used.push({left,top,right:left+w,bottom:top+h})
      const endX=clamp(x,left+4,left+w-4),endY=clamp(y,top,top+h)
      return <React.Fragment key={i}>
        <svg className="leader" width={width} height={height} aria-hidden="true"><line x1={x} x2={endX} y1={y} y2={endY}/></svg>
        <button className="mapLabel" style={{left,top,fontSize:fs,height:h}} aria-label={'Inspect '+NAMES[i]} onClick={()=>open('country',i)}><Flag i={i}/>{NAMES[i]}</button>
      </React.Fragment>
    }
    return null
  })
}
function Vessels({p,view}){
  const root=useRef()
  useEffect(()=>{
    const paths=[0,1,4,6,7,8,9,10].map(k=>lanes[k].slice(1).map((v,i)=>geoInterpolate(lanes[k][i],v)))
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    function move(){
      if(!root.current)return
      const now=reduced?0:performance.now()/1000
      paths.forEach((list,i)=>{
        const u=((now/84+i*.18+.46)%1)*list.length
        const xy=point(p,view,list[Math.floor(u)](u%1))
        const icon=root.current.children[i]
        icon.style.visibility=xy?'visible':'hidden'
        if(xy)icon.style.transform='translate('+(xy[0]-8)+'px,'+(xy[1]-12)+'px)'
      })
    }
    move()
    if(!reduced){const id=setInterval(move,85);return()=>clearInterval(id)}
  },[view,p])
  return <div className="vessels" ref={root} aria-hidden="true">{Array.from({length:8},(_,i)=><Ship key={i}/>)}</div>
}
function MapView({layers,toggle}){
  const {world:w,open}=useGame()
  const [view,setView]=useState(home),[menu,show]=useState(false)
  const [size,resize]=useState([0,0]),[features,setGeo]=useState(null),[tex,load]=useState(null)
  const [error,fail]=useState(false),[moving,motion]=useState(false)
  const root=useRef(),base=useRef(),ink=useRef(),drag=useRef(),frame=useRef()
  const [width,height]=size
  const p=useMemo(()=>projection(view,width,height),[view,width,height])
  useEffect(()=>{
    const ro=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect
      if(width&&height)resize([Math.round(width),Math.round(height)])
    })
    ro.observe(root.current)
    boundaries().then(setGeo).catch(()=>fail(true))
    texture().then(load).catch(()=>fail(true))
    return()=>{ro.disconnect();cancelAnimationFrame(frame.current)}
  },[])
  useEffect(()=>{
    if(tex&&width)drawEarth(base.current,tex,p,view,width,height,moving)
  },[tex,p,width,height,view,moving])
  useEffect(()=>{
    if(features&&width)overlay(ink.current,p,view,features,w,layers,width,height,moving)
  },[features,p,width,height,view,w,layers,moving])
  const zoom=delta=>setView(v=>limited({...v,zoom:clamp(v.zoom*delta,v.flat?1:.65,5)},width,height))
  function pan(from,dx,dy){
    const factor=180/Math.PI/projection(from,width,height).scale()
    return limited({...from,lon:from.lon-dx*factor,lat:from.lat+dy*factor},width,height)
  }
  function start(e){
    show(false)
    if(e.button!==0||!e.isPrimary)return
    drag.current={x:e.clientX,y:e.clientY,from:view,moved:false}
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e){
    const d=drag.current
    if(!d||!e.isPrimary)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(!d.moved&&Math.hypot(dx,dy)<4)return
    d.moved=true
    cancelAnimationFrame(frame.current)
    frame.current=requestAnimationFrame(()=>{motion(true);setView(pan(d.from,dx,dy))})
  }
  function stop(e){
    const d=drag.current
    if(!d||!e.isPrimary)return
    cancelAnimationFrame(frame.current)
    drag.current=null;motion(false)
    if(e.type==='pointercancel')return
    if(d.moved)return setView(pan(d.from,e.clientX-d.x,e.clientY-d.y))
    const rect=root.current.getBoundingClientRect()
    const f=identify(p,view,features||[],e.clientX-rect.left,e.clientY-rect.top)
    if(!f)return
    const i=w.countries.findIndex(c=>c.name===f.properties.name)
    if(i>=0)open('country',i)
    else open('economy',MARKETS.find(m=>m.iso===f.id)||{iso:f.id,name:f.properties.name})
  }
  const reset=()=>setView(view.flat?flatHome:home)
  function keydown(e){
    const dir={ArrowLeft:[52,0],ArrowRight:[-52,0],ArrowUp:[0,52],ArrowDown:[0,-52]}[e.key]
    if(dir){e.preventDefault();setView(pan(view,...dir))}
    if(e.key==='+'||e.key==='=')zoom(1.3)
    if(e.key==='-')zoom(1/1.3)
    if(e.key==='Home')reset()
  }
  return <section className="map" aria-label="Earth map" ref={root}>
    <canvas className="planet" ref={base} aria-hidden="true"/>
    <canvas className="overlay" ref={ink} tabIndex={0} aria-label="Explore Earth. Drag or use arrow keys to pan. Plus and minus zoom. Home resets."
      onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onKeyDown={keydown}/>
    {error?<span className="loadMap">Map unavailable. Reload to reconnect.</span>:!tex&&<span className="loadMap">Loading Earth…</span>}
    {features&&width>0&&<>
      {layers.shipping&&!moving&&<Vessels p={p} view={view}/>}
      {layers.labels&&<Labels p={p} view={view} width={width} height={height}/>}
    </>}
    <div className="layers" onKeyDown={e=>{if(e.key==='Escape')show(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}>
      <button className="glass" aria-expanded={menu} onClick={()=>show(!menu)}><Layers/>Layers</button>
      {menu&&<div className="menu">{Object.entries(layerTitles).map(([key,title])=><button key={key} aria-pressed={layers[key]}
        onClick={()=>toggle({...layers,[key]:!layers[key]})}>{title}{layers[key]&&<Check size={16}/>}</button>)}</div>}
    </div>
    <div className="modes glass">{[home,flatHome].map((v,i)=><button key={i} aria-pressed={!!view.flat===!!i} onClick={()=>setView(v)}>{i?'Atlas':'Globe'}</button>)}</div>
    <div className="zoom glass">
      <button onClick={()=>zoom(1.3)} disabled={view.zoom>=5} aria-label="Zoom in"><Plus/></button>
      <button onClick={()=>zoom(1/1.3)} disabled={view.zoom<=(view.flat?1:.65)} aria-label="Zoom out"><Minus/></button>
      <button onClick={reset} aria-label="Recenter map"><LocateFixed/></button>
    </div>
    <div className="mapTime glass"><Clock3/>Simulation time · Turn {w.tick}</div>
  </section>
}
function Powers({influence}){
  const {world:w,open}=useGame()
  const countries=[...w.countries].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name))
  return <Panel title="World powers" icon={Trophy} extra="standings" tools={<button className="baseline" onClick={()=>open('baseline')}>Equal start</button>}>
    <div className="rank columns"><span>Country</span><span>GDP</span><span>Power</span></div>
    <div className="ranks">{countries.map(c=><button className="rank" key={c.id} onClick={()=>open('country',c.id)} aria-label={'View '+c.name}>
      <span className="rankName" style={influence?{boxShadow:`-5px 0 0 -1px ${colors[c.id]}`,paddingLeft:6}:undefined}><Flag i={c.id}/>{c.name}</span><span>{trillions(c.gdp)}</span>
      <span><b>{c.score.toFixed(1)}</b><Delta n={c.score-c.last} digits={1}/></span>
    </button>)}</div>
    <div className="value">World GDP <strong>{trillions(worldGDP(w))}</strong></div>
  </Panel>
}
export default function World(){
  const [layers,toggle]=useState(defaults)
  return <><div className="overview"><MapView layers={layers} toggle={toggle}/><Powers influence={layers.influence}/></div><Feed/></>
}
