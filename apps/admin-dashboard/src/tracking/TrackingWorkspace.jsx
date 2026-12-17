import {useState,useEffect,useCallback,useMemo} from 'react'
import {Ambulance,Activity,History as Journey,PanelLeftClose,PanelLeftOpen,Radio,LogOut,RefreshCw,X,LocateFixed,FlaskConical,MapPin} from 'lucide-react'
import {trackingApi} from './api'
import {useFleet,ageOf,freshness,label,clock,eta} from './useFleet'
import {Vehicles,Activity as Feed,Simulator,History} from './Panels'
import FleetMap from './FleetMap'
import './tracking.css'

const tabs=[['Vehicles',Ambulance],['Activity',Activity],['History',Journey],['Simulator',FlaskConical]]
const distance=n=>n==null?'—':n<1000?n+' m':(n/1000).toFixed(2)+' km'

function Details({row,route,close,follow,setFollow,replaying}){
  const position=row.point?.coordinates
  return <div className="trkDetails">
    <div><Ambulance size={21}/><b>{row.call}</b>{row.simulated&&<em>Simulation</em>}
      <button aria-label="Deselect vehicle" onClick={close}><X size={16}/></button></div>
    <p><strong data-status={row.display}>{position?row.display:'Waiting'}</strong> · {label(row.missionState)} · {row.missionId.slice(0,8).toUpperCase()}</p>
    {row.call!==row.code&&<small>Vehicle ID · {row.code}</small>}
    <dl>
      <div><dt>Speed</dt><dd>{row.speedMps==null?'—':Math.round(row.speedMps*3.6)+' km/h'}</dd></div>
      <div><dt>Remaining</dt><dd>{distance(route?.distanceM)}</dd></div>
      <div><dt>Travel time</dt><dd>{eta({etaSeconds:route?.durationS})}</dd></div>
      <div><dt>ETA · PKT</dt><dd>{route?.estimatedArrivalAt?clock(route.estimatedArrivalAt):'—'}</dd></div>
    </dl>
    <small>{position?'Last GPS · '+clock(row.capturedAt)+' PKT · '+Math.floor(row.age)+'s ago':'Awaiting first GPS update.'}</small>
    {position&&<small>Measured · {position[1].toFixed(5)}, {position[0].toFixed(5)}</small>}
    {route?.updating&&<small role="status">Updating · Last estimate {clock(route.asOf)} PKT</small>}
    <p><MapPin size={14}/>{'Destination · '+((route?.leg==='HOSPITAL'||['PATIENT_LOADED','AT_HOSPITAL'].includes(row.missionState))?'Hospital':'Incident')}{!route?.polyline&&' (route unavailable)'}</p>
    {!replaying&&<button disabled={!position} aria-pressed={follow} onClick={()=>setFollow(!follow)}><LocateFixed size={14}/>{follow?'Following':'Follow vehicle'}</button>}
  </div>
}

export default function TrackingWorkspace({api,user,revoked,logout}){
  const client=useMemo(()=>trackingApi(api),[api])
  const [tab,view]=useState('Vehicles'),[open,expand]=useState(true)
  const [focus,choose]=useState(null),[follow,setFollow]=useState(false)
  const [replay,change]=useState(null),[estimate,update]=useState(null)
  const [runs,list]=useState(null),[revision,refresh]=useState(0)
  const [now,tick]=useState(Date.now),[error,fail]=useState('')
  const clear=useCallback(removed=>{
    choose(current=>!removed||current?.id===removed?null:current)
    change(current=>!removed||current?.id===removed?null:current)
    update(current=>!removed||current?.id===removed?null:current)
    if(!removed)list(null)
  },[])
  const fleet=useFleet(client,revoked,clear)
  const reload=fleet.refresh
  const connected=fleet.status==='Connected'
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[])
  const rows=fleet.rows.map(row=>{
    const age=ageOf(row,now),display=freshness(age)
    return {...row,display,age,etaSeconds:display==='Live'?row.etaSeconds:null,
      simulated:/^(SIM-|TRK-[ABC]-)/.test(row.code)||!!runs?.some(r=>r.missionId===row.missionId)}
  })
  rows.sort((a,b)=>Number(!!b.point)-Number(!!a.point))
  const selected=rows.find(row=>row.missionId===focus?.id)
  const id=selected?.missionId
  const select=useCallback(value=>{
    choose(value?{id:value}:null);setFollow(false);change(null);view('Vehicles')
    if(window.innerWidth<=760)expand(false)
  },[])
  function show(name){
    if(tab===name&&open){expand(false);return}
    if(name!=='History')change(null)
    if(name==='History')setFollow(false)
    view(name);expand(true)
  }
  const membership=rows.map(r=>r.missionId).join(',')
  useEffect(()=>{
    if(!connected)return
    const ctrl=new AbortController()
    async function reload(){
      try{
        const result=await client.runs(ctrl.signal)
        if(!ctrl.signal.aborted)list(result)
      }catch{if(!ctrl.signal.aborted)list(null)}
    }
    reload()
    const timer=tab==='Simulator'?setInterval(reload,15000):null
    return ()=>{ctrl.abort();clearInterval(timer)}
  },[client,revision,connected,membership,tab])

  const vehicleId=selected?.vehicleId
  const key=selected?.routeKey,version=selected?.version,missionVersion=selected?.missionVersion
  useEffect(()=>{
    if(!id)return
    const ctrl=new AbortController()
    const {signal}=ctrl
    let timer
    async function read(attempt=0){
      try{
        const route=await client.route(id,signal)
        if(signal.aborted||route.version!==version)return
        if(route.degraded&&!route.asOf&&attempt<2){
          timer=setTimeout(()=>read(attempt+1),800)
          return
        }
        update({id,route,missionVersion})
      }catch(e){
        if(signal.aborted)return
        update(null)
        if([403,404].includes(e.status))reload()
      }
    }
    read()
    return ()=>{ctrl.abort();clearTimeout(timer)}
  },[client,id,key,version,missionVersion,reload])
  useEffect(()=>{
    if(!id)return
    const ctrl=new AbortController()
    const {signal}=ctrl
    async function verify(){
      try{
        const detail=await client.details({missionId:id,vehicleId},signal)
        const snap=await client.snapshot(id,signal)
        if(!signal.aborted&&(detail.mission.version!==missionVersion||snap.missionVersion!==missionVersion))reload()
      }catch(e){
        if(!signal.aborted&&[403,404].includes(e.status))reload()
      }
    }
    verify()
    return ()=>ctrl.abort()
  },[client,id,vehicleId,missionVersion,reload])
  const route=selected&&estimate?.id===id&&estimate.missionVersion===missionVersion&&selected.display==='Live'&&
    !estimate.route.degraded&&Date.parse(estimate.route.asOf)+30000>now?
    {...estimate.route,updating:estimate.route.version!==version}:null
  const playback=id&&tab==='History'&&replay?.id===id?replay:null
  return <div className="trk">
    <div className="trkTop"><b><Activity size={19}/>RESCUE-IQ</b><a href="#triage">Smart Triage</a><a aria-current="page" href="#tracking">Live Tracking</a>
      <span className="trkConnection" data-status={connected?'Live':'Stale'}><Radio size={15}/>{fleet.status}</span>
      <span className="trkUser">{user.name.replace('DISPATCHER','Dispatcher')}</span>
      <button aria-label="Sign out" title="Sign out" onClick={()=>logout().catch(e=>fail(e.message))}><LogOut size={17}/></button>
    </div>
    <div className="trkBody">
      <div className="trkRail">
        {tabs.map(([name,Icon])=><button key={name} title={name} aria-label={name} aria-pressed={open&&name===tab} onClick={()=>show(name)}><Icon size={19}/></button>)}
        <button title="Refresh fleet" aria-label="Refresh fleet" onClick={fleet.refresh}><RefreshCw size={18}/></button>
        <button title="Toggle sidebar" aria-label="Toggle sidebar" onClick={()=>expand(!open)}>{open?<PanelLeftClose/>:<PanelLeftOpen/>}</button>
      </div>
      <div className="trkSide" hidden={!open}>
        <div className="trkHeading"><b>{tab}</b><span>Sahiwal</span></div>
        <div className="trkList">
          {tab==='Vehicles'&&<><Vehicles rows={rows} id={id} select={select}/>
            <div className="trkHeading"><b>Recent activity</b></div><Feed events={fleet.events.slice(0,5)}/></>}
          {tab==='Activity'&&<Feed events={fleet.events}/>}
          {tab==='History'&&(id?<History key={id} client={client} id={id} replay={playback} change={change}/>:<p className="trkHint">Select an active vehicle first.</p>)}
          {tab==='Simulator'&&<Simulator client={client} runs={runs} rows={rows} refresh={()=>refresh(n=>n+1)}/>}
        </div>
        <div className="trkFoot">{tab==='Simulator'?<button onClick={()=>show('Vehicles')}>Return to vehicles</button>:<button onClick={()=>show('Simulator')}><FlaskConical size={15}/>Simulator</button>}</div>
      </div>
      <FleetMap key={fleet.session} rows={rows} selected={selected} select={select} focus={focus} route={route}
        follow={!!id&&follow} setFollow={setFollow} replay={playback}>
        {(error||fleet.error)&&<div className="trkIssue" role="alert">{error||fleet.error}</div>}
        {selected&&!playback&&<Details row={selected} route={route} follow={follow} setFollow={setFollow} close={()=>select(null)}/>}
        {playback&&<button className="trkExit" onClick={()=>show('Vehicles')}>Return to live fleet</button>}
      </FleetMap>
    </div>
  </div>
}
