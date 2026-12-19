import {controlAt,updateControl} from '../shared/impact.js'
import {DatabaseSync} from 'node:sqlite'
import {WORLDS,NAMES,STEP,WEEK,DAY,SEASON,house,makeWorld,advance,policy,value,round} from '../shared/rules.js'
import {blankAccount,liquidity,position,place,settle} from '../shared/exchange.js'

export class Invalid extends Error {}
function requireThat(condition,message) { if(!condition) throw new Invalid(message) }
const encode=JSON.stringify
const decode=JSON.parse
function publicWorld(w,seats) {
  return {...w,countries:w.countries.map(c=>{
    const seat=seats.find(s=>s.country===c.id)
    const {name,style,rules}=c.agent
    return {...c,agent:{name,style,mode:seat?(rules.length?'Rules':'Builder'):'House',until:seat?.end}}
  })}
}
export function createLeague(path, now=Date.now()) {
  const db=new DatabaseSync(path)
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000;')
  db.exec([
    'CREATE TABLE IF NOT EXISTS worlds(id INTEGER PRIMARY KEY, due INTEGER NOT NULL, data TEXT NOT NULL, pool TEXT NOT NULL)',
    'CREATE TABLE IF NOT EXISTS archive(w INTEGER,tick INTEGER,events TEXT,stats TEXT,PRIMARY KEY(w,tick))',
    'CREATE TABLE IF NOT EXISTS seats(w INTEGER,country INTEGER,player TEXT UNIQUE,begin INTEGER,end INTEGER,start TEXT,PRIMARY KEY(w,country))',
    'CREATE TABLE IF NOT EXISTS activity(w INTEGER,player TEXT,governed INTEGER DEFAULT -1,traded INTEGER DEFAULT -1,account TEXT,queued INTEGER,PRIMARY KEY(w,player))',
    'CREATE INDEX IF NOT EXISTS by_turn ON activity(w,queued)',
    'CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY,w INTEGER,country INTEGER,player TEXT,leader TEXT,mode TEXT,begin INTEGER,end INTEGER,points REAL,change REAL,avg REAL,edge REAL)',
    'CREATE INDEX IF NOT EXISTS personal ON records(w,player,id)',
  ].join(';'))
  const stmts=new Map()
  function sql(q){ if(!stmts.has(q))stmts.set(q,db.prepare(q));return stmts.get(q) }
  function transaction(task) {
    db.exec('BEGIN IMMEDIATE')
    try{const result=task(); db.exec('COMMIT');return result}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  const load=id=>{
    const row=sql('SELECT * FROM worlds WHERE id=?').get(id)
    return {world:decode(row.data),pool:decode(row.pool),due:row.due}
  }
  const save=({world,pool,due})=>sql('INSERT OR REPLACE INTO worlds VALUES(?,?,?,?)').run(world.id,due,encode(world),encode(pool))
  const seats=id=>sql('SELECT * FROM seats WHERE w=? ORDER BY country').all(id)
  function account(w,key) {
    const a=key&&sql('SELECT * FROM activity WHERE w=? AND player=?').get(w,key)
    return {governed:a?.governed??-1,traded:a?.traded??-1,book:a?decode(a.account):blankAccount()}
  }
  function saveAccount(w,key,a,queued=null) {
    sql('INSERT OR REPLACE INTO activity VALUES(?,?,?,?,?,?)').run(w,key,a.governed,a.traded,encode(a.book),queued)
  }
  function record(w,events) {
    const stats=w.countries.map(c=>[c.score,c.price,c.agent.name])
    sql('INSERT INTO archive VALUES(?,?,?,?)').run(w.id,w.tick,encode(events),encode(stats))
    if(w.tick%DAY===0)sql('DELETE FROM archive WHERE w=? AND tick<=?').run(w.id,w.tick-SEASON)
  }
  function retire(w,seat) {
    const c=w.countries[seat.country],start=decode(seat.start)
    const played=w.tick-seat.begin
    const avg=played?round((c.week-start.total)/played):null
    const change=round(c.score-start.score)
    sql('INSERT INTO records(w,country,player,leader,mode,begin,end,points,change,avg,edge) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(w.id,c.id,seat.player,c.agent.name,c.agent.rules.length?'Rules':'Builder',seat.begin,w.tick,
        position(start,w,c.id),change,avg,start.control.edge)
    sql('DELETE FROM seats WHERE w=? AND country=?').run(w.id,c.id)
    c.agent=house(c.id,w.id)
  }
  // The opening is a true tie. No turns are played before people can enter.
  for(let id=0;id<WORLDS.length;id++) {
    if(!sql('SELECT id FROM worlds WHERE id=?').get(id))transaction(()=>{
      const world=makeWorld(id)
      record(world,[])
      save({world,pool:liquidity(),due:now+STEP})
    })
  }
  function step(id) {
    const state=load(id)
    const {world:w,events}=advance(state.world)
    record(w,events)
    for(const a of sql('SELECT * FROM activity WHERE w=? AND queued IS NOT NULL ORDER BY queued,rowid').all(id)) {
      const book=decode(a.account)
      settle(book,w,state.pool)
      saveAccount(id,a.player,{...a,book})
    }
    for(const seat of seats(id)){
      const start=decode(seat.start)
      start.control=updateControl(start.control,state.world,w,seat.country)
      seat.start=encode(start)
      if(w.tick>=seat.end)retire(w,seat)
      else sql('UPDATE seats SET start=? WHERE w=? AND country=?').run(seat.start,id,seat.country)
    }
    save({...state,world:w,due:state.due+STEP})
  }
  function sync(time=Date.now()){
    for(const {id,due} of sql('SELECT id,due FROM worlds WHERE due<=?').all(time)) {
      const count=1+Math.floor((time-due)/STEP)
      // Commit in small batches so an interrupted recovery can resume.
      for(let n=0;n<count;n+=DAY)transaction(()=>{for(let j=n;j<Math.min(count,n+DAY);j++)step(id)})
    }
  }
  function act(id,key,data,now=Date.now()) {
    sync(now)
    return transaction(()=>{
      const state=load(id),w=state.world, i=data.country, a=account(id,key)
      const period=Math.floor(w.tick/SEASON)
      const mine=sql('SELECT * FROM seats WHERE player=?').get(key)
      requireThat(data.tick===w.tick,'A new turn has started. Review the latest prices or standings and try again.')
      if(data.type==='claim') {
        requireThat(!mine,'This browser already runs a country. Finish or resign before joining another.')
        requireThat(a.traded<period && !a.book.lots.some(l=>l.qty) && !a.book.pending,
          'You have a market position or order history here. Try the other world.')
        requireThat(a.governed<period || w.tick%WEEK===0 || !sql('SELECT 1 FROM records WHERE w=? AND player=? AND end>? LIMIT 1').get(id,key,Math.floor(w.tick/WEEK)*WEEK),
          'After resigning you can enter again next week.')
        requireThat(Number.isInteger(i)&&NAMES[i]&&!seats(id).some(s=>s.country===i),'Choose an available country.')
        const c=w.countries[i]
        try{c.agent=policy(data.agent)}catch(e){throw new Invalid(e.message)}
        const end=(Math.floor(w.tick/WEEK)+1)*WEEK
        const start={control:controlAt(w),price:c.price,world:value(w),score:c.score,total:w.tick%WEEK?c.week:0}
        sql('INSERT INTO seats VALUES(?,?,?,?,?,?)').run(id,i,key,w.tick,end,encode(start))
        a.governed=period
        save(state);saveAccount(id,key,a)
      } else if(data.type==='resign'){
        requireThat(mine?.w===id&&mine.country===i,'Only this seat’s builder can resign.')
        retire(w,mine);save(state)
      } else if(data.type==='order'){
        requireThat(a.governed<period&&mine?.w!==id,'Trade in the other world while your government sits this season.')
        try{place(a.book,w,data)}catch(e){throw new Invalid(e.message)}
        a.traded=period; saveAccount(id,key,a,now)
      } else if(data.type==='cancel'){
        requireThat(a.book.pending,'There is no open order.')
        a.book.pending=null;saveAccount(id,key,a)
      } else throw new Invalid('Unknown action.')
    })
  }
  function history(id,before=Number.MAX_SAFE_INTEGER,limit=12) {
    return sql('SELECT tick,events FROM archive WHERE w=? AND tick<? ORDER BY tick DESC LIMIT ?')
      .all(id,before,limit).flatMap(r=>decode(r.events))
  }
  function view(id,key,now=Date.now()) {
    sync(now)
    const {world:w,pool,due}=load(id),holders=seats(id),mine=holders.find(s=>s.player===key)
    const a=account(id,key), period=Math.floor(w.tick/SEASON)
    const seat=key&&sql('SELECT w,country FROM seats WHERE player=?').get(key)
    const old=sql('SELECT tick,stats FROM archive WHERE w=? AND tick>=? ORDER BY tick LIMIT 1').get(id,w.tick-DAY)
    const start=mine&&decode(mine.start)
    const records=sql('SELECT w,country,leader,mode,begin,end,points,change,avg,edge FROM records WHERE w=? AND end>begin ORDER BY id DESC LIMIT 40').all(id)
    return {world:publicWorld(w,holders),events:history(id),due,now,pool,book:a.book,seat,records,
      canTrade:a.governed<period,canJoin:a.traded<period&&!a.book.lots.some(l=>l.qty)&&!a.book.pending,
      previous:old?{tick:old.tick,stats:decode(old.stats)}:null,
      mine:mine?{country:mine.country,begin:mine.begin,end:mine.end,agent:w.countries[mine.country].agent,
        change:round(w.countries[mine.country].score-start.score),edge:start.control.edge,points:position(start,w,mine.country)}:null}
  }
  return {view,history,sync,act,close:()=>db.close()}
}
