import {geoEquirectangular,geoOrthographic,geoPath,geoDistance,geoContains} from 'd3-geo'
import {clamp} from '../shared/rules'
import {MARKETS,standings} from '../shared/earth'

export const capitals=[[-77.04,38.91],[116.41,39.9],[13.405,52.52],[139.69,35.69],[-.128,51.507],[77.21,28.61],[2.35,48.86],[37.62,55.75]]
const colors=['#51a7ff','#ff6767','#ffca53','#ed7cba','#9978ff','#f3a35c','#52e0de','#88cc84']
const marketById=new Map(MARKETS.map(m=>[m.iso,m]))
// Illustrative sea corridors through ports and straits. Policy lines between
// capitals are a separate layer and never imply physical ship positions.
const suez=[[32.35,31.3],[32.6,29.8],[36.5,24],[40,18],[43.35,12.55],[51.6,11.8],[57.5,13.5],[72.84,18.94]]
const med=[[-5.7,35.95],[.3,37],[10.9,37.55],[14.8,35.6],[24,33.6],[32.35,31.3]]
const lanes=[
  [[-74,40.6],[-61,42],[-38,48.8],[-12,49],[-4.5,49.5],[1.4,50.9],[4.1,52]],
  [[-80.14,25.8],[-65,29],[-38,35],[-18,35.8],...med],
  [[-74,40.6],[-69,35],[-54,27],[-35,20],[-17.5,14.7]],
  [[-3.3,50],[-7,48],[-11,43],[-10,37],...med.slice(0,3)],
  [[-9.2,38.69],[-13,34],[-18.2,27],[-19.2,16],[-17.5,14.7],[-15,6],[-9,2],[1,3],[3.37,6.42]],
  [[-43.13,-22.9],[-32,-17],[-20,-5],[-4,1],[3.37,6.42]],
  [[-46.3,-23.95],[-32,-20],[-13,-24],[9,-32],[18.4,-33.94],[23,-36],[34,-32],[41,-20],[45,-11],[54,0],[72.84,18.94]],
  [[-46.3,-23.95],[-35,-14],[-33,-6],[-36,4],[-50,13],[-63,19.6],[-74.5,23],[-80.14,25.8]],
  suez,[[55,25],[56.58,26.55],[58.7,23],[62,21],[72.84,18.94],[75.9,7.8],[80,5],[94,5.5],[100,3],[103.8,1.25],[113,10],[121,22],[122.5,29],[121.5,31]],
  [[139.7,35.4],[142,34],[160,41],[179,47],[-160,47],[-140,41],[-118.25,33.7]],
  [[121.5,31],[127,30.4],[131,30],[138.5,33.4],[139.7,35.4]],
  [[103.8,1.25],[106,-3],[106.8,-6.1]],
  [[-118.25,33.7],[-116,26],[-105,15],[-88,6],[-79.55,8.9]],
  [[-79.9,9.4],[-81,15],[-85.4,21.55],[-87.3,24],[-94.9,29.3]]
]
const rad=Math.PI/180
const tau=Math.PI*2
let textures,geography
export function boundaries(){
  return geography??=fetch('/borders.json').then(r=>r.json()).then(d=>d.features)
}
export function texture(){
  if(textures)return textures
  const size=innerWidth<720?2304:4608
  // Store the source layers in the same equirectangular coordinate space.
  // The composite uses MODIS blue-channel brightness as a cloud proxy.
  return textures=Promise.all(['blue-marble','city-lights','clouds'].map(async name=>{
    const img=new Image()
    img.src='/'+name+'.webp'
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=size;canvas.height=size/2
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.drawImage(img,0,0,size,size/2)
    const pixels=ctx.getImageData(0,0,size,size/2).data
    canvas.width=0
    return pixels
  })).then(([day,night,cloud])=>{
    const height=size/2
    // Precompute color and light intensity once, avoiding multiple texture
    // reads in the interactive projection. Alpha stores brightness of cities.
    for(let i=0;i<day.length;i+=4){
      const light=Math.max(0,night[i]-17)
      const clouds=Math.max(0,cloud[i]-115)*.52*clamp((.82-i/day.length)*15,0,1)
      day[i]=day[i]*1.15+clouds
      day[i+1]=day[i+1]*1.15+clouds*1.04
      day[i+2]=day[i+2]*1.08+clouds*1.16
      day[i+3]=light*1.72
    }
    return {day,size,height}
  })
}

export const home={lon:0,lat:14,zoom:1}
export function projection(view,width,height){
  const {lon,lat,zoom,flat}=view
  if(flat){
    const scale=Math.min(width/tau,height/Math.PI)*zoom
    return geoEquirectangular().scale(scale).translate([width/2-lon*rad*scale,height/2+lat*rad*scale])
  }
  const r=Math.min(width*.506,height*1.02)
  const cy=height/2+Math.min(.475*height,r*.465)*clamp(1-Math.abs(zoom-1)*2,0,1)
  return geoOrthographic().scale(r*zoom).translate([width/2,cy]).rotate([-lon,-lat]).precision(.45)
}
export function point(p,view,pos){
  if(!view.flat&&geoDistance([view.lon,view.lat],pos)>Math.PI/2-.01)return null
  return p(pos)
}
export function identify(p,view,features,x,y){
  const [cx,cy]=p.translate()
  if(!view.flat&&Math.hypot(x-cx,y-cy)>p.scale())return
  const where=p.invert([x,y])
  if(!where||Math.abs(where[1])>90||Math.abs(p(where)[0]-x)>1)return
  return features.find(f=>geoContains(f,where))
}

// Inverse orthographic projection. The raster and d3's geographic overlay
// share the same rotation, pixel center and scale, even on software renderers.
export function drawEarth(canvas,tex,p,view,width,height,moving){
  const ratio=moving?.48:Math.min(Math.max(1.25,devicePixelRatio||1),1.6,1900/width)
  const W=canvas.width=Math.round(width*ratio),H=canvas.height=Math.round(height*ratio)
  const ctx=canvas.getContext('2d',{alpha:true})
  const {day,size,height:rows}=tex
  const [ox,oy]=p.translate(),scale=p.scale()*ratio,cx=ox*ratio,cy=oy*ratio
  const {flat,lon,lat}=view
  const s=Math.sin(lat*rad),c=Math.cos(lat*rad),offset=lon*rad
  const pixels=ctx.createImageData(W,H),a=pixels.data
  for(let y=0;y<H;y++){
    const dy=(cy-y-.5)/scale,dy2=dy*dy
    if(flat?Math.abs(dy)>Math.PI/2:dy2>1)continue
    const half=flat?Math.PI:Math.sqrt(1-dy2)
    const right=Math.min(W,Math.floor(cx+half*scale+.5))
    for(let x=Math.max(0,Math.ceil(cx-half*scale-.5));x<right;x++){
      const dx=(x+.5-cx)/scale
      const z=flat?1:Math.sqrt(Math.max(0,1-dy2-dx*dx))
      const u=flat?dx:offset+Math.atan2(dx,z*c-dy*s)
      const v=flat?dy:Math.asin(clamp(dy*c+z*s,-1,1))
      const tx=((u/tau+2.5)*size|0)%size,ty=Math.min(rows-1,(.5-v/Math.PI)*rows|0)
      const k=(ty*size+tx)*4,j=(y*W+x)*4
      const rim=1-z,air=rim*rim*rim,edge=air*air*air
      const dusk=flat?0:clamp((.64-z)*1.7-dx*.23,0,.82)
      const light=day[k+3]*(.52+dusk*1.8)
      const gain=.96-dusk*.83
      a[j]=day[k]*gain+light+air*22+edge*112
      a[j+1]=day[k+1]*gain+light*.69+air*111+edge*167+4
      a[j+2]=day[k+2]*(1.1-dusk*.42)+light*.16+air*221+edge*172+11
      a[j+3]=255
    }
  }
  ctx.putImageData(pixels,0,0)
  if(!flat){
    ctx.beginPath();ctx.arc(cx,cy,scale,0,tau)
    ctx.strokeStyle='#bceaff';ctx.lineWidth=1.6*ratio;ctx.shadowColor='#178cff';ctx.shadowBlur=14*ratio
    ctx.stroke();ctx.strokeStyle='#409aff';ctx.shadowBlur=26*ratio;ctx.stroke()
  }
}
export function overlay(canvas,p,view,features,w,layers,width,height,moving){
  const dpr=Math.min(devicePixelRatio||1,2)
  canvas.width=width*dpr;canvas.height=height*dpr
  const ctx=canvas.getContext('2d')
  ctx.scale(dpr,dpr)
  const path=geoPath(p,ctx)
  if(!moving&&(layers.borders||layers.influence)){
    ctx.lineWidth=.68;ctx.strokeStyle='rgba(233,243,255,.6)'
    for(const feature of features){
      ctx.beginPath();path(feature)
      const m=marketById.get(feature.id)
      if(layers.influence&&m&&w.bids[m.iso]){
        const {leader}=standings(m,w.bids[m.iso])
        if(leader>=0){ctx.fillStyle=colors[leader]+'98';ctx.fill()}
      }
      if(layers.borders)ctx.stroke()
    }
  }
  const marker=(pos,r,color)=>{
    const xy=point(p,view,pos)
    if(!xy)return
    ctx.beginPath();ctx.arc(...xy,r,0,tau);ctx.fillStyle=color;ctx.fill()
  }
  function line(coords,color,dash,weight){
    ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=weight
    ctx.beginPath();path({type:'LineString',coordinates:coords});ctx.stroke()
    ctx.setLineDash([])
  }
  if(layers.shipping){
    ctx.shadowBlur=4;ctx.shadowColor='#e59218'
    for(const lane of lanes){
      line(lane,'#ffcf64f2',[2.6,3.2],1.2)
      marker(lane[0],2.7,'#fff4b5');marker(lane.at(-1),2.7,'#fff4b5')
    }
  }
  ctx.shadowBlur=0
  for(const [key,color] of [['routes','#fbd556'],['allies','#52dafa'],['blocks','#ff6259']]){
    if(!layers[key])continue
    for(const k of Object.keys(w[key]))line(k.split('-').map(i=>capitals[i]),color,key==='blocks'?[6,4]:[],1.5)
  }
  if(layers.labels)for(const pt of capitals){
    marker(pt,5.7,'#231d16');marker(pt,4.2,'#ffd555');marker(pt,2.9,'white')
  }
}
export {lanes,colors}
