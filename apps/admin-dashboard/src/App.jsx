import Triage from './triage/Triage'
import { useHospitalLive } from './hospital/useHospitalLive'
import { LiveTools } from './hospital/Live'
import { Cases, Alerts, Patient } from './hospital/Operations'
import { Ambulance, Bell, ClipboardCheck, Eye, EyeOff } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Activity, LayoutDashboard, BedDouble, Building2, Hospital, Users, LogOut, Menu, X, ChevronDown, ShieldCheck, RefreshCw, ArrowRight, AlertTriangle } from 'lucide-react'
import { createHospitalApi } from './hospital/api'
import { Dashboard, Capacity, Departments, Profile, Staff } from './hospital/Pages'
import './App.css'
import './hospital/portal.css'
import { Search, Cross } from 'lucide-react'

const TrackingWorkspace=lazy(()=>import('./tracking/TrackingWorkspace'))
const pages = {
  dashboard: ['Dashboard',LayoutDashboard,Dashboard],
  incoming: ['Incoming patients',Ambulance,Cases],
  alerts: ['Emergency alerts',Bell,Alerts],
  handovers: ['Patient handovers',ClipboardCheck,Cases],
  capacity: ['Bed capacity',BedDouble,Capacity],
  departments: ['Departments',Building2,Departments],
  staff: ['Staff management',Users,Staff],
  profile: ['Hospital profile',Hospital,Profile],
}
const section = () => window.location.hash.slice(1) || 'dashboard'

function Brand() {
  return <div className="brand"><span><Activity size={23} /></span>RESCUE-IQ</div>
}

function PortalBrand(){
  return <div className="medBrand"><Cross size={34} strokeWidth={2.3}/><b>RESCUE<span>-IQ</span></b></div>
}

function PortalSearch({admin,inbox,openCase}){
  const [query,set]=useState('')
  const term=query.trim().toLowerCase()
  const links=Object.entries(pages).filter(([id,[label]])=>(admin||id!=='staff')&&label.toLowerCase().includes(term))
  const cases=(inbox?.handovers||[]).filter(t=>[t.ambulance,t.caseType,t.incidentId].join(' ').toLowerCase().includes(term))
  return <div className="medSearch" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))set('')}}>
    <Search size={18}/><input type="search" placeholder="Search here" aria-label="Search pages and incoming cases" value={query}
      onKeyDown={e=>{if(e.key==='Escape')set('')}} onChange={e=>set(e.target.value)}/>
    {term&&<div>{links.map(([id,[label]])=><a key={id} href={'#'+id} onClick={()=>set('')}>{label}</a>)}
      {cases.map(t=><button key={t.id} onClick={()=>{set('');openCase(t.id)}}>{t.caseType} · {t.ambulance}</button>)}
      {!links.length&&!cases.length&&<small>No matching pages or cases</small>}</div>}
  </div>
}

function Login({onLogin,error}) {
  const [visible,show]=useState(false)
  const [working,setWorking]=useState(false)
  return <main className="login med">
    <div className="loginBox">
      <PortalBrand/>
      <form onSubmit={async e=>{
        e.preventDefault()
        setWorking(true)
        await onLogin(Object.fromEntries(new FormData(e.currentTarget)))
        setWorking(false)
      }}>
        <div className="eyebrow">Emergency operations</div>
        <h1>Sign in to your portal</h1>
        <p>Use your authorized account to continue.</p>
        {error && <div className="error" role="alert">{error}</div>}
        <label>Phone or account ID<input autoComplete="username" name="phone" required autoFocus /></label>
        <label htmlFor="password">Password</label>
        <div className="password"><input id="password" type={visible?'text':'password'} autoComplete="current-password" name="password" required />
          <button type="button" onClick={()=>show(!visible)} aria-label={visible?'Hide password':'Show password'}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button></div>
        <button className="primary" disabled={working}>{working?'Signing in…':'Sign in'} <ArrowRight size={16}/></button>
      </form>
      <div className="restricted"><ShieldCheck size={16}/> Authorized personnel only</div>
    </div>
  </main>
}

export default function App() {
  const [user,setUser]=useState()
  const [error,setError]=useState('')
  const [note,setNote]=useState('')
  const [selected,setSelected]=useState('')
  const [page,setPage]=useState(section)
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const [bundle,setBundle]=useState(null)
  const [refresh,setRefresh]=useState(0)
  const [dirty,setDirty]=useState(false)
  const [patient,openCase]=useState(null)
  const [updates,pulse]=useState(0)
  const sync=useCallback(()=>pulse(v=>v+1),[])
  const revoked=useCallback(()=>{
    setUser(null);setDirty(false);setBundle(null);openCase(null);setSelected('');setError('Session ended or access revoked. Sign in again.')
  },[])
  const [api]=useState(()=>createHospitalApi({onExpired(){
    setUser(null); setDirty(false); setBundle(null);openCase(null); setSelected(''); setNote('')
  }}))
  const accept=useCallback(async me=>{
      const available=me.roles.filter(g=>g.hospital?.ownership==='PUBLIC' && ['HOSPITAL_STAFF','HOSPITAL_ADMIN'].includes(g.role))
      if(!available.length && me.roles.some(g=>['DISPATCHER','SUPERVISOR'].includes(g.role))){
        setUser({...me,triage:true,dispatcher:me.roles.some(g=>g.role==='DISPATCHER'),roles:[]})
        setError('')
        return
      }
      if(!available.length){
        await api('sessions/current',{method:'DELETE'})
        throw new Error('Your account has no active public hospital membership.')
      }
      setError('')
      setUser({...me,roles:available})
  },[api])
  async function identify(credentials){
    try{
      await api('sessions',{method:'POST',body:credentials})
      await accept(await api('me'))
    }catch(e){setUser(null);setError(e.message)}
  }
  useEffect(()=>{
    const controller=new AbortController()
    api('me',{signal:controller.signal})
      .then(me=>{if(!controller.signal.aborted)return accept(me)})
      .catch(e=>{
        if(controller.signal.aborted)return
        setUser(null)
        if(e.status!==401)setError(e.message)
      })
    return ()=>controller.abort()
  },[api,accept])
  useEffect(()=>{
    const prevent=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
    window.addEventListener('beforeunload',prevent)
    const navigate=()=>{if(dirty && section()!=='capacity'&&!window.confirm('Discard unsaved capacity edits?')){history.replaceState(null,'','#capacity');return} setDirty(false);openCase(null);setPage(section()); setOpen(false); setError(''); setNote('')}
    window.addEventListener('hashchange',navigate)
    return ()=>{window.removeEventListener('beforeunload',prevent);window.removeEventListener('hashchange',navigate)}
  },[dirty])
  const membership=user?.roles.find(g=>g.hospitalId===selected) || user?.roles[0]
  const h=membership?.hospitalId
  const connection=useHospitalLive(h,sync,revoked)
  const inbox=bundle?.h===h?bundle?.inbox:null
  const admin=user?.roles.some(g=>g.hospitalId===h && g.role==='HOSPITAL_ADMIN')
  const simulation=admin&&inbox?.simulation
  const current=Object.hasOwn(pages,page) && (page!=='staff'||admin) ? page:'dashboard'
  const loading=(!bundle || bundle.h!==h || bundle.current!==current || bundle.refresh!==refresh) && !error
  const path='hospitals/'+h
  const [title,,Page]=pages[current]
  useEffect(()=>{
    if(!h)return
    const controller=new AbortController()
    const get=s=>api(path+s,{signal:controller.signal})
    Promise.all([get(''),get('/capacity'),get('/inbox'),current==='handovers'?get('/handovers'):null,
      ['capacity','dashboard'].includes(current)?get('/capacity/history'):null,current==='staff'?get('/staff'):null])
      .then(([profile,cap,inbox,transfers,history,staff])=>{
        if(controller.signal.aborted)return
        if([cap,inbox,history,staff].some(v=>v && v.version!==profile.version))throw new Error('Data changed during loading. Refresh to continue.')
        setBundle({profile,cap,inbox,transfers,history,staff,current,h,refresh})
      }).catch(e=>{if(!controller.signal.aborted)setError(e.message)})

    return ()=>controller.abort()
  },[h,current,path,api,refresh,updates])
  const reload=()=>{setRefresh(v=>v+1);setError('')}
  async function action(endpoint,body,message){
    if(busy)return
    setBusy(true);setError('');setNote('')
    try{
      await api(endpoint,{method:'POST',body})
      setNote(message);sync()
    }catch(e){setError(e.message);sync()}
    finally{setBusy(false)}
  }
  async function save(endpoint,body,message,method='PUT',version=bundle.profile.version){
    if(busy)return
    setBusy(true);setNote('');setError('')
    try{
      await api(path+endpoint,{method,body,version})
      setDirty(false);setNote(message);reload();return true
    }catch(e){setError(e.message);if(e.status===412)sync();return false}
    finally{setBusy(false)}
  }
  if(user===undefined)return <div className="empty">Checking session…</div>
  if(!user)return <Login onLogin={identify} error={error}/>
  if(user.dispatcher&&page==='tracking')return <Suspense fallback={<div className="empty">Loading map…</div>}>
    <TrackingWorkspace api={api} user={user} revoked={revoked} logout={async()=>{
      await api('sessions/current',{method:'DELETE'})
      setUser(null)
      window.location.hash='triage'
    }}/>
  </Suspense>
  if(user.triage)return <Triage api={api} user={user} brand={<Brand/>} logout={async()=>{
    await api('sessions/current',{method:'DELETE'})
    setUser(null)
  }}/>
  return <div className={'shell med '+(open?'opened':'')}>
    {open&&<button aria-label="Close navigation" className="backdrop" onClick={()=>setOpen(false)}/>}
    <aside>
      <PortalBrand/>
      <nav>{[['Main Menu',['dashboard','incoming','alerts','handovers']],['Resource Management',['capacity','departments']],['Administration',['staff','profile']]].map(([group,ids])=>
        <div key={group}><div className="navLabel">{group}</div>
        {ids.map(id=>{
          const [text,Icon]=pages[id]
          if(id==='staff'&&!admin)return null
          const count=id==='incoming'?inbox?.incomingCount:id==='alerts'?inbox?.unacknowledgedCount:null
          return <a href={'#'+id} key={id} onClick={()=>setOpen(false)} aria-current={current===id?'page':undefined}>
            <Icon size={17}/>{text}{count>0&&<span className="navCount">{count}</span>}</a>
        })}</div>)}</nav>
      <div className="sideFoot"><ShieldCheck size={16}/> {inbox?.simulation?"Simulation environment":"Hospital operations"}</div>
    </aside>
    <div className="workspace">
      <header>
        <button className="mobile" aria-label="Menu" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
        <PortalSearch key={'search-'+h} admin={admin} inbox={inbox} openCase={openCase}/>
        {user.roles.length>1?<select aria-label="Hospital" value={h} onChange={e=>{openCase(null);setDirty(false);setSelected(e.target.value);setNote('');setError('')}}>
          {[...new Map(user.roles.map(g=>[g.hospitalId,g.hospital.name]))].map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select>:<strong>{membership.hospital.name}</strong>}
        <LiveTools key={h} connection={connection} critical={inbox?.criticalCount||0}/>
        <button aria-label="Refresh" title="Refresh" onClick={()=>{if(!dirty||window.confirm("Discard edits and refresh?")){setDirty(false);reload()}}} disabled={busy||loading}><RefreshCw size={15}/></button><a href="#alerts" className="medBell" aria-label={'Emergency alerts, '+(inbox?.unacknowledgedCount??0)+' pending'}><Bell size={18}/>{inbox?.unacknowledgedCount>0&&<i/>}</a>
        <details className="account">
          <summary><span className="avatar">{user.name.slice(0,1)}</span><span className="who">{user.name.replace('HOSPITAL_ADMIN','admin').replace('HOSPITAL_STAFF','staff')}<small>{admin?'Hospital administrator':'Hospital staff'}</small></span><ChevronDown size={16}/></summary>
          <button onClick={async()=>{try{await api('sessions/current',{method:'DELETE'});setUser(null);setDirty(false);setBundle(null);setOpen(false);setError('');setNote('');window.location.hash='dashboard'}catch(e){setError(e.message)}}}><LogOut size={16}/>Sign out</button>
        </details>
      </header>
      <main className="content">
        {inbox?.criticalCount>0&&<a href="#alerts" role="alert" className="error persistent"><AlertTriangle size={18}/>{inbox.criticalCount} unacknowledged P1 · Review emergency alerts <ArrowRight size={16}/></a>}
        {current!=='dashboard'&&bundle?.h===h&&bundle?.cap?.reminderDue&&<a className="pill warn reminder" href="#capacity">{bundle.cap.oldData?'Capacity data is stale':'Capacity update due'} · Review beds</a>}
        {current!=='dashboard'&&<div className="heading"><h1>{title}</h1></div>}
        {error&&<div className="error" role="alert"><AlertTriangle size={17}/>{error}</div>}
        {note&&<div className="success" role="status">{note}</div>}
        {loading?<div role="status" className="empty">Loading hospital data…</div>:
          bundle?.current===current && bundle.h===h && bundle.refresh===refresh && <Page setDirty={setDirty} key={refresh} userId={user.id} path={path} action={action} openCase={openCase} simulation={simulation} {...bundle} admin={admin} busy={busy} save={save}/>}
        {patient&&<Patient key={patient} id={patient} api={api} close={()=>openCase(null)} action={action} busy={busy} simulation={simulation} revision={updates} error={error} note={note}/>}
      </main>
    </div>
  </div>
}
