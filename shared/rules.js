// The browser's practice arena and the live referee use the same rules.
export const STEP = 15 * 60 * 1000, DAY = 96, WEEK = DAY * 7, SEASON = WEEK * 4
export const NAMES = ['Vesper','Nordholm','Kairo','Solis','Delta','Meridian']
export const WORLDS = ['Asteria','Caldera']
export const ACTIONS = ['trade','industry','relief','harvest','defend','sanction','raid','treaty','tax','repay']
export const STYLES = {
  Merchant: ['trade','industry','trade','treaty','tax','trade','harvest','defend'],
  Diplomat: ['treaty','trade','relief','industry','trade','treaty','defend','trade'],
  Marshal: ['defend','trade','raid','tax','defend','industry','sanction','raid'],
  Steward: ['harvest','industry','trade','relief','tax','defend','treaty','industry']
}
export const METRICS = ['cash','debt','food','support','defense','gdp','ports','land','score']
export const clamp = (n,lo,hi) => Math.min(hi, Math.max(lo,n))
export const round = n => Math.round(n*100)/100
export const season = t => Math.floor(Math.max(0,t-1)/SEASON)+1
export const day = t => 1+Math.floor((Math.max(1,t)-1)%SEASON/DAY)
export const score = c => round(Math.min(40,c.gdp*.04)+c.support*.30+c.ports*1.5)
export const value = w => w.countries.reduce((n,c)=>n+c.price*10,0)
export const cashLabel = n => (n>0?'+':'')+round(n)
export const metricNames = {cash:'Treasury',debt:'Debt',food:'Grain',support:'Political support',defense:'Defense',gdp:'GDP',ports:'Port agreements',land:'Districts',score:'Score'}
export function policy(raw) {
  const {name,style,reserve,guard,target,rules=[]}=raw||{}
  if (typeof name!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,21}$/u.test(name) ||
      typeof style!=='string'||!Object.hasOwn(STYLES,style)||
      !Number.isInteger(reserve)||reserve<10||reserve>70||
      !Number.isInteger(guard)||guard<15||guard>80||
      !Number.isInteger(target)||target < -1||target>5||
      !Array.isArray(rules)||rules.length>12) throw Error('Check the agent name, doctrine and limits.')
  return {name,style,reserve,guard,target,rules:rules.map(r=>{
    if(!r||!METRICS.includes(r.when)||!['<','>'].includes(r.op)||
       !Number.isFinite(r.value)||Math.abs(r.value)>100000||!ACTIONS.includes(r.do))
      throw Error('A rule needs a valid metric, comparison, number and action.')
    return {when:r.when,op:r.op,value:r.value,do:r.do}
  })}
}
export function house(i,variant=0) {
  const k=(i+variant)%6
  return {name:['Orchid','Frostline','Ember','Helios','Tidepool','Sirocco'][i],
    style:['Diplomat','Steward','Marshal','Merchant','Merchant','Marshal'][k],
    reserve:[33,35,18,26,30,20][k],guard:[39,46,60,35,31,55][k],target:-1,rules:[]}
}
export function makeWorld(id=0) {
  const countries=NAMES.map((name,i)=>{
    const k=(i+id*2)%6
    const c={id:i,name,gdp:[791,892,745,878,815,776][k],cash:105+6*k,
      food:64-3*k,support:[79,83,64,81,76,72][k],defense:[40,62,71,49,35,65][k],
      debt:10+k*3,land:6,ports:[14,16,12,15,14,13][k],agent:house(i,id),
      total:0,week:0,series:[],last:0,threat:-1,price:1000}
    c.score=score(c); c.price=price(c);c.last=c.score
    c.series=[c.score];c.prices=[c.price]
    return c
  })
  const w={id,tick:0,countries,routes:{'0-1':12,'1-2':14,'0-3':8,'3-4':12,'1-4':11,'4-5':10,'2-5':13},allies:{},blocks:{},titles:[]}
  w.values=[value(w)]
  return w
}
// Quote in hundredths of a point. One thousand units per country.
// This pilot values production, institutions and credit independently of thin trades.
export function price(c) {
  return Math.round(clamp(108+c.gdp*.5+5.2*c.score+c.land*13+Math.min(c.cash,200)*.36-c.debt*.7,100,2200))
}
export const pair=(i,j)=>i<j?i+'-'+j:j+'-'+i
const one = (arr,key) => arr[(key%arr.length+arr.length)%arr.length]
const links=(set,i)=>Object.keys(set).filter(k=>k.split('-').includes(String(i)))
export function order(w,i) {
  const c=w.countries[i], a=c.agent, tick=w.tick
  const peers=w.countries.filter(p=>p.id!==i)
  const rival=peers.slice().sort((a,b)=>b.score-a.score)[0]
  const hit=a.rules.find(r=>r.op==='<'?c[r.when]<r.value:c[r.when]>r.value)
  let act, why
  if(hit){act=hit.do;why=metricNames[hit.when]+' reached '+c[hit.when]+'. A custom rule took priority.'}
  else if(c.food<a.reserve){act='harvest';why='Grain fell below the reserve of '+a.reserve+'.'}
  else if(c.support<52 && c.food>=18){act='relief';why='Support fell below 52%. The government risks losing its majority.'}
  else if(c.cash<14){act='tax';why='The treasury fell below 14. Taxes can prevent another loan.'}
  else if(c.debt>=36&&c.cash>=40){act='repay';why='Debt service is weighing on public finances.'}
  else if(c.defense<a.guard-7||c.threat>=0&&c.defense<a.guard+8){act='defend';why='The cabinet detected a threat to its districts.'}
  else if(c.land<6&&c.defense>=a.guard&&peers.some(p=>p.land>6&&p.defense-6*(p.land-6)<c.defense)){
    act='raid';why='An overstretched rival offers a chance to regain a district.'
  }
  else if(c.threat>=0&&a.style==='Marshal'){act='sanction';why='The government is answering the previous attack.'}
  else {
    act=one(STYLES[a.style],tick+3*i+Math.floor(tick/11))
    why={trade:'Exports bring in cash and strengthen port ties.',industry:'Factories can lift production in later turns.',
      relief:'The cabinet wants to protect its majority.',harvest:'A grain buffer helps absorb future shortages.',
      defend:'Stronger defenses reduce the chance of losing a district.',sanction:'Restricting commerce can slow a rival.',
      raid:'The cabinet is seeking a larger share of the islands.',treaty:'An ally can help repel a challenge.',
      tax:'Taxes pay for the next investment.',repay:'Lower debt reduces interest.'}[act]
  }
  const hostile=act==='raid'||act==='sanction'
  let target=peers.find(p=>p.id===a.target)
  if(!target&&hostile) {
    target=(c.land<6&&peers.filter(p=>p.land>6).sort((a,b)=>b.land-a.land)[0])||
      peers.find(p=>p.id===c.threat)||peers.filter(p=>!w.allies[pair(i,p.id)]&&p.land>1)
      .sort((a,b)=>a.defense-b.defense||b.score-a.score)[0]||rival
    if(act==='sanction'&&c.threat<0)target=rival
  }
  if(!target) {
    const possible=peers.filter(p=>!w.blocks[pair(i,p.id)]&&!(act==='treaty'?w.allies:w.routes)[pair(i,p.id)])
    target=one(possible.length?possible:peers,tick+2*i+Math.floor(tick/5))
  }
  return {i,act,j:target.id,why}
}
const limits={cash:[0,600],debt:[0,350],defense:[0,100],support:[5,100],food:[0,120],ports:[0,20],gdp:[80,1100]}
function age(set) {return Object.fromEntries(Object.entries(set).flatMap(([k,n])=>n>1?[[k,n-1]]:[]))}
const seq=(ls,n)=>[...ls.slice(-23),n]
function champion(w,field,turns,kind) {
  const max=Math.max(...w.countries.map(c=>c[field]))
  const winners=w.countries.filter(c=>c[field]===max)
  w.titles.unshift({kind,tick:w.tick,winners:winners.map(c=>c.name).join(' & '),score:round(max/turns)})
  w.titles.length=Math.min(52,w.titles.length)
}
export function advance(w) {
  // Collect every order first. Apply additive changes before settling conflicts.
  const orders=w.countries.map(c=>order(w,c.id))
  const t=w.tick+1
  const out={...w,tick:t,routes:age(w.routes),allies:age(w.allies),blocks:age(w.blocks),
    titles:w.titles.slice(),countries:w.countries.map(c=>({...c,threat:-1}))}
  const rows=[], duels=[]
  const embargo=new Set(orders.filter(o=>o.act==='sanction'||o.act==='raid').map(o=>pair(o.i,o.j)))
  for(const k of embargo){delete out.routes[k];delete out.allies[k];out.blocks[k]=5}
  for(const {i,j,act,why} of orders) {
    const c=out.countries[i],p=out.countries[j], before=w.countries[i],k=pair(i,j)
    const e={tick:t,i,j:null,act,why,agent:before.agent.name}
    const story=(kind,title,detail,paired=false)=>Object.assign(e,{kind,title:c.name+' '+title,detail,j:paired?j:null})
    switch(act) {
      case 'trade':
      case 'treaty': {
        const deal=act==='treaty'
        if(out.blocks[k]) {
          c.cash-=3;c.support-=1
          story('Diplomacy','fails to reach '+p.name,'A blockade halts talks. The delegation still costs 3.',true)
        } else {
          const set=deal?out.allies:out.routes
          const renew=!!set[k]
          set[k]=deal?15:10
          c.cash+=deal?-6:9;p.cash+=deal?-1:4
          c.ports+=1;p.ports+=renew?0:1
          if(deal){c.support+=2;p.defense+=2}
          else {c.gdp+=7;p.gdp+=3}
          story(deal?'Diplomacy':'Trade',(renew?'renews ':'opens ')+(deal?'a pact with ':'a trade route with ')+p.name,
            deal?'Both capitals gain mutual defense for 15 turns.':'Ships bring 9 to '+c.name+' and 4 to '+p.name+'. The route lasts 10 turns.',true)
        }
        break
      }
      case 'industry':
        c.cash-=16;c.gdp+=36;c.food-=3;c.support+=2
        story('Economy','expands its factories','Investing 16 adds 36 to output before upkeep.');break
      case 'harvest':
        c.cash-=5;c.food+=29;c.gdp+=5
        story('Economy','restocks its granaries','The farms supply 29 grain at a cost of 5.');break
      case 'relief':
        if(before.food<12){c.support-=3;story('Politics','suspends food aid','Less than 12 grain was available. Public support falls.')}
        else {c.food-=12;c.cash-=6;c.support+=12;story('Politics','delivers food aid','Families share 12 grain. Support rises before upkeep.')}
        break
      case 'tax':
        c.cash+=24;c.support-=6;c.gdp-=6
        story('Politics','raises tariffs','The treasury gains 24 while producers lose output and voters push back.');break
      case 'repay': {
        const amount=Math.min(before.cash,before.debt,20);c.debt-=amount;c.cash-=amount
        story('Economy','reviews its loans',amount+' in debt repaid from the treasury.');break
      }
      case 'defend':
        c.cash-=9;c.defense+=17
        story('Security','reinforces its ports','A new coastal patrol adds 17 defense before upkeep.');break
      case 'sanction':
        c.cash-=3;p.gdp-=17;p.ports-=2;c.ports-=1
        story('Diplomacy','sanctions '+p.name,'Trade stops for five turns. Both countries lose port agreements.',true);break
      case 'raid':
        c.cash-=14;c.defense-=9;p.defense-=6;p.threat=i;c.ports-=1
        duels.push({i,j,story});break
    }
    rows.push(e)
  }
  // Rotating priority only allocates scarce districts when several raids succeed.
  duels.sort((a,b)=>(a.i+t)%6-(b.i+t)%6)
  for(const {i,j,story} of duels) {
    const c=out.countries[i],p=out.countries[j]
    const power=Math.max(0,w.countries[i].defense+6+(6-w.countries[i].land)*10)
    const guard=Math.max(0,w.countries[j].defense+(6-w.countries[j].land)*6+links(out.allies,j).length*5+(orders[j].act==='defend'?17:0))
    const win=power>guard+4 && p.land>1 && w.countries[j].land>1
    if(win){c.land++;p.land--;c.support+=4;p.support-=5;p.gdp-=30}
    else c.support-=6
    story('Security',(win?'takes a district from ':'is repelled by ')+p.name,
      'Strength '+power+' vs '+guard+' defense. '+(win?'One district changes hands.':'The border holds.')+' The trade lane closes.',true)
  }
  for(const c of out.countries) {
    const i=c.id,b=w.countries[i],count=links(out.routes,i).length
    const pressure=(Math.floor((t+5*i+w.id*11)/12)%8)
    const shortage=pressure===3
    c.food-=shortage?9:4
    const garrison=Math.max(0,b.land-6)
    c.defense-=3+garrison
    c.cash-=garrison
    c.ports-=((t+i)%5===0?1:0)+(t%12===0?1:0)
    c.support+=Math.round((68-b.support)/12)+(c.food<10?-6:0)+(c.debt>100?-2:0)
    c.gdp+=Math.round((652+16*c.land+count*14-b.gdp)/9)+(shortage?-12:0)+(c.food<10?-20:0)
    c.cash+=Math.round(b.gdp/180)+count-5-Math.ceil(b.debt/50)-Math.floor(b.defense/45)
    if(c.cash<0){c.debt+=-c.cash;c.cash=0}
    if(c.debt>350){c.support-=15;c.gdp-=90;c.debt=180}
    for(const [key,[low,high]] of Object.entries(limits))c[key]=clamp(c[key],low,high)
    c.last=b.score;c.score=score(c);c.price=price(c)
    c.total=round(((t-1)%SEASON?b.total:0)+c.score)
    c.week=round(((t-1)%WEEK?b.week:0)+c.score)
    c.series=seq(b.series,c.score);c.prices=seq(b.prices,c.price)
    Object.assign(rows[i],{shortage,from:b.score,to:c.score,
      changes:METRICS.filter(k=>k!=='score').map(k=>[k,b[k],c[k]]),price:c.price})
  }
  if(t%WEEK===0)champion(out,'week',WEEK,'Week')
  if(t%SEASON===0)champion(out,'total',SEASON,'Season')
  out.values=seq(w.values,value(out))
  return {world:out,events:rows.sort((a,b)=>Math.abs(b.to-b.from)-Math.abs(a.to-a.from))}
}
