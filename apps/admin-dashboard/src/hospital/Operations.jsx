import { useState, useEffect, useRef } from 'react'
import { Check, Clock3, X } from 'lucide-react'
import { Table, Panel, Empty } from './Shared'
import { time, nameOf } from './format'

const display=value=>value?.replaceAll('_',' ').toLowerCase()||'Not recorded'
function Priority({level}){
  return <span className={'pill '+(level==='P1'?'critical':level==='P2'?'warn':level==='P3'?'good':'')}>{level||'Unclassified'}</span>
}
export function Eta({item}){
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    const id=setInterval(()=>setNow(Date.now()),30000)
    return ()=>clearInterval(id)
  },[])
  if(item.arrivedAt)return <span className="good">Arrived · {time(item.arrivedAt)}</span>
  const late=item.etaAt && new Date(item.etaAt).getTime()<now
  return <span className={late?'warn':''}>{late?'Overdue · ':''}{time(item.etaAt)}</span>
}
function Filters({priority,setPriority,status,setStatus,options,search,setSearch}){
  return <div className="filter controls">
    <input type="search" aria-label="Search cases" placeholder="Search reference, ambulance or case" value={search} onChange={e=>setSearch(e.target.value)}/>
    <select aria-label="Priority" value={priority} onChange={e=>setPriority(e.target.value)}>
      <option value="">All priorities</option>{['P1','P2','P3'].map(v=><option key={v}>{v}</option>)}
    </select>
    <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}>
      <option value="">All statuses</option>{options.map(v=><option key={v}>{v}</option>)}
    </select>
  </div>
}
function useFilters(){
  const [priority,setPriority]=useState('')
  const [status,setStatus]=useState('')
  const [search,setSearch]=useState('')
  return {priority,setPriority,status,setStatus,search,setSearch}
}
function matches(t,f,status){
  return (!f.status||status===f.status)&&(!f.priority||t.severity===f.priority)&&
    [t.incidentId,t.caseType,t.ambulance,t.message,t.kind].join(' ').toLowerCase().includes(f.search.trim().toLowerCase())
}
function state(t){
  if(t.completedAt)return 'Completed'
  if(t.arrivedAt)return 'Arrived'
  return t.acknowledgedAt?'Acknowledged':'En route'
}
export function Cases({inbox,transfers,current,openCase,simulation,action,busy,path}){
  const filters=useFilters()
  const history=current==='handovers'
  const items=(history?transfers.items:inbox.handovers).filter(t=>matches(t,filters,state(t)))
  return <Panel title={history?'Transfer register':'Expected arrivals'} action={simulation&&!history&&
    <form className="controls" onSubmit={e=>{
      e.preventDefault()
      action('dev/'+path+'/pre-arrival',{priority:new FormData(e.target).get('priority')},'Simulated notification sent.')
    }}>
      <label>Simulation<select name="priority" aria-label="Simulated priority"><option>P1</option><option>P2</option><option>P3</option><option value="MAJOR">Major incident</option></select></label>
      <button disabled={busy}>Send simulation</button>
    </form>}>
    <Filters {...filters} options={['En route','Acknowledged','Arrived',...(history?['Completed']:[])]}/>
    {items.length?<Table headers={['Incident','Case type','Priority','Ambulance','Mission','Arrival','Handover']}>
      {items.map(t=><tr key={t.id}>
        <td><button className="link" onClick={()=>openCase(t.id)}>{t.incidentId.slice(0,8).toUpperCase()}</button></td>
        <td>{t.caseType}</td><td><Priority level={t.severity}/></td><td>{t.ambulance}</td>
        <td className="capitalize">{display(t.missionStatus)}</td><td><Eta item={t}/></td>
        <td><button onClick={()=>openCase(t.id)}>{state(t)} · View</button></td>
      </tr>)}
    </Table>:<Empty>No matching transfers.</Empty>}
  </Panel>
}

export function Alerts({inbox,openCase,busy,action,userId}){
  const filters=useFilters()
  const alerts=inbox.alerts.filter(a=>matches(a,filters,a.kind==='CAPACITY_REMINDER'?'Reminder':a.acknowledged?'Acknowledged':'Open'))
  return <Panel title={'Notification log · '+inbox.unacknowledgedCount+' open'}>
    <Filters {...filters} options={['Open','Acknowledged','Reminder']}/>
    {alerts.length?<Table headers={['Received','Notification','Priority','Acknowledgment','Action']}>
      {alerts.map(a=><tr key={a.id}>
        <td>{time(a.createdAt)}</td>
        <td className="wrap"><strong className="capitalize">{display(a.kind)}</strong><small>{a.caseType||a.message}</small>
          {a.handoverId&&<button className="link" onClick={()=>openCase(a.handoverId)}>View patient</button>}</td>
        <td>{a.severity?<Priority level={a.severity}/>:'—'}</td>
        <td>{a.acknowledged?a.history.map((v,i)=><small key={i}>{nameOf(v.name)} · {time(v.at)}</small>):a.kind==='CAPACITY_REMINDER'?'Due':'Awaiting staff'}</td>
        <td>{a.kind==='CAPACITY_REMINDER'?<a href="#capacity">Update capacity</a>:a.acknowledged&&(a.kind!=='MAJOR_INCIDENT'||a.history.some(v=>v.userId===userId))?
          <span className="good">Acknowledged</span>:<button className="primary" disabled={busy}
            onClick={()=>action((a.handoverId?'handovers/'+a.handoverId:'alerts/'+a.id)+'/acknowledgments',{},'Alert acknowledged.')}>Acknowledge</button>}</td>
      </tr>)}
    </Table>:<Empty>No matching notifications.</Empty>}
  </Panel>
}

export function Patient({id,api,close,action,busy,simulation,revision,error,note}){
  const dialog=useRef(null)
  const [detail,setDetail]=useState(null)
  useEffect(()=>{
    const element=dialog.current
    element.showModal()
    return ()=>element.close()
  },[])
  useEffect(()=>{
    const c=new AbortController()
    api('handovers/'+id,{signal:c.signal}).then(data=>{if(!c.signal.aborted)setDetail(data)})
      .catch(e=>{if(!c.signal.aborted)setDetail({error:e.message})})
    return ()=>c.abort()
  },[api,id,revision])
  const t=detail
  return <dialog ref={dialog} aria-labelledby="patient-heading" onCancel={close}>
    <div className="panelHead"><h2 id="patient-heading">Transfer details</h2><button onClick={close} aria-label="Close"><X size={16}/></button></div>
    {error&&<div className="error" role="alert">{error}</div>}{note&&!error&&<div role="status" className="success">{note}</div>}
    {!t?<Empty>Loading patient information…</Empty>:t.error?<div role="alert" className="error">{t.error}</div>:<>
      <div className="detail">
        <div className="line"><Priority level={t.severity}/><strong>{t.caseType}</strong><span className="pill">{state(t)}</span></div>
        <dl>{[
          ['Incident',t.incidentId],['Ambulance',t.ambulance],['Mission',display(t.missionStatus)],
          ['Pre-arrival sent',time(t.sentAt)],['Arrival',<Eta key="eta" item={t}/>],
          ['Vitals',t.vitals||'Not available'],['First aid',t.firstAid||'Not available'],
          ['Consented history',t.history||'No authorized history available'],
          ['Acknowledged by',t.acknowledgedAt?nameOf(t.acknowledgedBy)+' · '+time(t.acknowledgedAt):'Pending'],
          ['Received by',t.completedAt?nameOf(t.confirmedBy)+' · '+time(t.completedAt):'Pending'],
          ['Transfer time',t.elapsedMs!==null?Math.round(Number(t.elapsedMs)/1000)+' seconds':'—']
        ].map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        {!t.completedAt&&<>
          {!t.arrivedAt&&<small><Clock3 size={13}/> Receipt requires both arrival and staff acknowledgment.</small>}
          <div className="buttons">
            {simulation&&t.simulated&&!t.arrivedAt&&<button disabled={busy} onClick={()=>action('dev/handovers/'+id+'/arrival',{},'Arrival simulated.')}>Simulate arrival</button>}
            {!t.acknowledgedAt?<button disabled={busy} className="primary" onClick={()=>action('handovers/'+id+'/acknowledgments',{},'Acknowledged.')}>Acknowledge</button>:
              <button className="primary" disabled={busy||!t.arrivedAt||t.missionStatus!=='AT_HOSPITAL'} onClick={()=>{
                if(window.confirm('Confirm patient receipt and close this handover?')) action('handovers/'+id+'/confirm',{},'Patient receipt recorded.')
              }}><Check size={15}/>Confirm receipt</button>}
          </div></>}
      </div>
    </>}
  </dialog>
}
