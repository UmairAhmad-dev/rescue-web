import { useState } from 'react'
import { Ambulance, CalendarCheck, BedDouble, BellRing, ArrowUpRight, ChartNoAxesCombined, ClipboardCheck, Building2, Activity } from 'lucide-react'
import { Eta } from './Operations'
import { Empty } from './Shared'
import { time } from './format'

const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0)
const display=text=>text?.toLowerCase().replaceAll('_',' ')||'Unknown'
function Heading({icon:Icon,title,href}){
  return <div className="medTitle"><i><Icon size={20}/></i><h2>{title}</h2>
    <a href={href} aria-label={'View '+title}><ArrowUpRight size={18}/></a></div>
}

function HistoryChart({items}){
  const [limit,setLimit]=useState(8)
  const data=[...items].sort((a,b)=>a.revision-b.revision).slice(-limit).map(row=>{
    const free=sum(row.beds,'freeBeds')
    return {...row,free,used:sum(row.beds,'totalBeds')-free}
  })
  const max=Math.max(1,...data.map(d=>d.free+d.used))
  const x=i=>data.length===1?220:16+408*i/(data.length-1)
  const y=n=>155-138*n/max
  // Horizontal tangents keep each segment between its two recorded counts.
  const curve=field=>data.map((row,i)=>{
    if(!i)return 'M'+x(0)+' '+y(row[field])
    const mid=(x(i-1)+x(i))/2
    return ['C',mid,y(data[i-1][field]),mid,y(row[field]),x(i),y(row[field])].join(' ')
  }).join(' ')
  const last=data.at(-1)
  return <section className="medHistory">
    <Heading icon={ChartNoAxesCombined} title="Bed Capacity History" href="#capacity"/>
    {!last?<Empty>No bed counts recorded yet.</Empty>:<>
      <div className="medLegend"><span>Available</span><span>Occupied</span>
        <select aria-label="Capacity snapshots" value={limit} onChange={e=>setLimit(Number(e.target.value))}>
          {[8,16,32].map(n=><option key={n} value={n}>Last {n}</option>)}</select></div>
      <svg viewBox="0 0 440 190" role="img" aria-label="Bed counts by recorded revision" className="medPlot">
        {Array.from({length:6},(_,i)=><path key={i} d={'M10 '+(17+i*27.6)+'h420'} stroke="#e6e6ef" strokeDasharray="2 4"/>)}
        {['free','used'].map((field,j)=><g key={field} stroke={j?'#86b9b6':'#b5b2ef'} fill="none">
          <path d={curve(field)} strokeWidth="3" strokeDasharray={j?'6 5':undefined} strokeLinejoin="round"/>
          {data.map((d,i)=><circle key={d.revision} cx={x(i)} cy={y(d[field])} r={j?3:5} fill="white" strokeWidth="2">
            <title>{time(d.updatedAt)} · {d.free} available · {d.used} occupied</title></circle>)}
        </g>)}
        {data.map((d,i)=>i%Math.ceil(data.length/8)===0&&<text key={d.revision} x={x(i)} y="181" fontSize="11" fill="#595965" textAnchor="middle">#{d.revision}</text>)}
      </svg>
      <small>{data.length===1?'One recorded snapshot':'By revision'} · Latest {time(last.updatedAt)}</small>
      <div className="medTotals"><div>Available beds<b>{last.free}</b></div><div>Occupied beds<b>{last.used}</b></div></div>
    </>}
  </section>
}

export function Dashboard({cap,inbox,history,openCase,Freshness}){
  const rows=cap.departments
  const count=sum(rows,'totalBeds')
  const free=cap.updatedAt&&rows.every(d=>d.freeBeds!=null)?sum(rows,'freeBeds'):null
  const occupancy=count&&free!=null?Math.round((count-free)*100/count):null
  const active=inbox.handovers.filter(t=>!t.completedAt)
  const alerts=inbox.alerts.filter(a=>!a.acknowledged)
  const metrics=[
    ['Incoming Patients',inbox.incomingCount,Ambulance,'incoming','Open patient transfers'],
    ['Pending Handovers',active.length,CalendarCheck,'handovers',active.filter(t=>t.arrivedAt).length+' arrived'],
    ['Available Beds',free,BedDouble,'capacity',count+' configured beds'],
    ['Critical Alerts',inbox.criticalCount,BellRing,'alerts','Unacknowledged P1']
  ]
  return <>
    <div className="medStats">{metrics.map(([title,value,Icon,page,hint])=>
      <article key={page}><a href={'#'+page}><div><i><Icon size={21}/></i><i><ArrowUpRight size={18}/></i></div>
        <b className={page==='alerts'&&value?'critical':''}>{value??'—'}</b>
        <h2>{title}</h2><small>{hint}</small></a></article>)}</div>
    <Freshness cap={cap}/>
    <div className="medPair">
      <section className="medArrival">
        <Heading title="Incoming Patient Overview" icon={Ambulance} href="#incoming"/>
        <div className="medScroll">{active.length?active.map(t=>
          <button key={t.id} onClick={()=>openCase(t.id)} className="medCase">
            <span className={'pill '+({P1:'critical',P2:'warn',P3:'good'}[t.severity]||'')}>{t.severity||'Pending'}</span>
            <span><b>{t.caseType}</b><small>{t.ambulance} · {t.incidentId.slice(0,8).toUpperCase()}</small></span>
            <span className="capitalize">{display(t.missionStatus)}<small><Eta item={t}/></small></span>
          </button>):<Empty>No incoming patients.</Empty>}</div>
      </section>
      <HistoryChart items={history.items}/>
    </div>
    <div className="medBottom">
      <section><Heading title="Department Occupancy" icon={Building2} href="#departments"/>
        {occupancy!==null&&<div className="medRing" style={{'--percent':occupancy+'%'}}><b>{occupancy}%</b></div>}
        {rows.length?rows.map(d=><div className="medDept" key={d.id}>{d.name}<b>{d.freeBeds==null?'Unknown':d.totalBeds-d.freeBeds} / {d.totalBeds} occupied</b></div>):<Empty>No departments configured.</Empty>}
      </section>
      <section><Heading title="Patient Handovers" icon={ClipboardCheck} href="#handovers"/>
        {active.length?active.map(t=><button className="medItem" key={t.id} onClick={()=>openCase(t.id)}>
          <b>{t.caseType} · {t.ambulance}</b><small>{t.arrivedAt?'Arrived':'En route'} · {!t.acknowledgedAt?'Acknowledgment required':t.arrivedAt?'Confirm receipt':'Awaiting arrival'}</small>
        </button>):<Empty>No active handovers.</Empty>}</section>
      <section><Heading title="Emergency Notifications" icon={Activity} href="#alerts"/>
        {alerts.map(a=><a className="medItem" key={a.id} href={a.kind==='CAPACITY_REMINDER'?'#capacity':'#alerts'}>
          <b className={a.severity==='P1'?'critical':'capitalize'}>{a.severity} {display(a.kind)}</b><small>{a.message||active.find(t=>t.id===a.handoverId)?.caseType||'Review alert'} · {time(a.createdAt)}</small></a>)}
        {cap.reminderDue&&!alerts.some(a=>a.kind==='CAPACITY_REMINDER')&&<a className="medItem" href="#capacity">Capacity update due</a>}
        {!alerts.length&&!cap.reminderDue&&<Empty>No open alerts.</Empty>}
      </section>
    </div>
  </>
}
