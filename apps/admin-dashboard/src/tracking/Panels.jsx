import {useEffect,useState} from 'react'
import {Ambulance,Bike,ChevronRight,Search,Pause,Play,Radio,RadioTower,RadioOff,MapPin,Flag,Clock3} from 'lucide-react'
import {clock,label,eta} from './useFleet'

export function Vehicles({rows,select,id}){
  const [q,search]=useState(''),[filter,set]=useState('')
  const matches=rows.filter(r=>(!filter||r.display===filter)&&[r.call,r.code].join(' ').toLowerCase().includes(q.toLowerCase().trim()))
  return <>
    <div className="trkSearch"><Search size={15}/><input type="search" aria-label="Vehicle search" placeholder="Search vehicle ID" value={q} onChange={e=>search(e.target.value)}/></div>
    <div className="trkFilters">
      {['','Live','Stale','Offline','Unknown'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>set(f)}>
        {f==='Unknown'?'Waiting':f||'All'} {rows.filter(r=>!f||r.display===f).length}</button>)}
    </div>
    {!matches.length&&<p className="trkHint">No matching active vehicles.</p>}
    {matches.map(r=><button className="trkRow" key={r.missionId} aria-pressed={id===r.missionId} onClick={()=>select(r.missionId)}>
      {r.kind==='RESCUE_BIKE'?<Bike/>:<Ambulance/>}
      <span><b>{r.call}</b><small>{label(r.missionState)}</small>{r.simulated&&<em>Simulation</em>}</span>
      <span>{r.point?<><strong data-status={r.display}>{r.display}</strong><small>ETA {eta(r)}</small></>:<small className="trkWaiting">Awaiting first GPS update</small>}</span><ChevronRight size={14}/>
    </button>)}
  </>
}

const icons={Live:RadioTower,Offline:RadioOff,Stale:Clock3,Destination:MapPin,Ended:Flag}
export function Activity({events}){
  return <div className="trkFeed">
    {!events.length&&<p className="trkHint">No activity this session.</p>}
    {events.map(e=>{
      const Icon=icons[e.type]||Radio
      return <div key={e.key} data-status={e.type}>
        <Icon size={15}/><span><b>{e.code}</b>{e.message}</span><time>{clock(e.at)}</time>
      </div>
    })}
  </div>
}

export function History({client,id,replay,change}){
  const [error,fail]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    client.history(id,controller.signal).then(points=>{
      if(!controller.signal.aborted)change({id,points,index:0,speed:1,playing:false})
    }).catch(()=>{if(!controller.signal.aborted)fail('History unavailable for this mission.')})
    return ()=>controller.abort()
  },[client,id,change])
  useEffect(()=>{
    if(!replay?.playing)return
    const {points,index,speed}=replay
    const delay=(Date.parse(points[index+1].capturedAt)-Date.parse(points[index].capturedAt))/speed
    const timer=setTimeout(()=>change({...replay,index:index+1,playing:index+2<points.length}),Math.max(20,delay))
    return ()=>clearTimeout(timer)
  },[replay,change])
  if(!replay?.points.length)return <p className="trkHint">{error||(replay?'No recorded positions.':'Loading journey…')}</p>
  const {points,index,playing,speed}=replay
  return <div className="trkPlayback">
    <b>Recorded journey · {points.length} samples</b>
    <p>{new Date(points[index].capturedAt).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</p>
    <input type="range" aria-label="Journey timeline" min="0" max={points.length-1} value={index} onChange={e=>change({...replay,playing:false,index:Number(e.target.value)})}/>
    <div><button disabled={points.length<2} onClick={()=>change({...replay,index:index===points.length-1?0:index,playing:!playing})}>
      {playing?<Pause size={14}/>:<Play size={14}/>}{playing?'Pause':'Play'}</button>
      <select aria-label="Playback speed" value={speed} onChange={e=>change({...replay,speed:Number(e.target.value)})}>
        {[1,2,5,10].map(n=><option key={n} value={n}>{n}×</option>)}</select></div>
    <small>Dashed trail connects recorded fixes. It is not a calculated road route.</small>
  </div>
}

export function Simulator({client,runs,rows,refresh}){
  const [fixture,setFixture]=useState('A'),[speed,setSpeed]=useState('8')
  const [busy,setBusy]=useState(false),[error,fail]=useState('')
  async function command(fn){
    setBusy(true);fail('')
    try{await fn()}catch(e){fail(e.status===409?'Simulation changed or fixture already active. Check the current state.':e.message)}
    finally{refresh();setBusy(false)}
  }
  if(!runs)return <small className="trkHint">Simulation controls unavailable.</small>
  const active=rows.filter(row=>/^TRK-[ABC]-/.test(row.code))
  return <div className="trkSim">
    <b>SIMULATION · Sahiwal</b>
    <form onSubmit={e=>{e.preventDefault();command(()=>client.start(fixture,Number(speed)))}}>
      <label>Scene fixture<select value={fixture} onChange={e=>setFixture(e.target.value)}>{['A','B','C'].map(code=><option key={code}>{code}</option>)}</select></label>
      <label>Speed m/s<input type="number" min="1" max="25" step="any" required value={speed} onChange={e=>setSpeed(e.target.value)}/></label>
      <button disabled={busy||active.some(r=>r.code.startsWith('TRK-'+fixture+'-'))}>Start</button>
    </form>
    {error&&<p role="alert">{error}</p>}
    {active.map(row=>{
      const run=runs.find(r=>r.missionId===row.missionId)
      const state=run?.state
      const toggle=state==='running'?'pause':'resume'
      return <div className="trkRun" key={row.missionId}><b>{row.call} · {state||'No runner'}</b>
        <div>{['running','paused'].includes(state)&&<>
          <button disabled={busy} onClick={()=>command(()=>client.action(run,toggle))}>{toggle}</button>
          <button disabled={busy} onClick={()=>command(()=>client.action(run,'stop'))}>Stop</button>
        </>}
        <button disabled={busy} onClick={()=>{if(window.confirm('Close this simulated mission and end tracking?'))command(()=>client.close(row.missionId))}}>Close</button></div>
      </div>
    })}
  </div>
}
