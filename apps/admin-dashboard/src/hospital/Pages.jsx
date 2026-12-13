import { Eta } from './Operations'
import { Panel, Table, Empty } from './Shared'
import { time, nameOf } from './format'
import { useState, useEffect } from 'react'
import { Ambulance, BedDouble, BedSingle, CircleAlert, Clock3, Plus, Pencil, ArrowUpRight } from 'lucide-react'

const total=(list,key)=>list.reduce((sum,item)=>sum+item[key],0)
const values=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget))}
function Freshness({cap}) {
  const [now,tick]=useState(Date.now)
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(timer)},[])
  const age=(now-new Date(cap.updatedAt))/3600000
  return <div className="line">
    <span className={'pill '+(cap.emergencyStatus==='NORMAL'?'good':'warn')}>Emergency · {cap.emergencyStatus||'Unknown'}</span>
    {cap.busy&&<span className="pill warn">Busy / Beds full · {cap.reason}</span>}
    <span className="timestamp"><Clock3 size={14}/>Capacity updated {cap.updatedAt?time(cap.updatedAt):'— no current snapshot'}</span>
    {(!cap.updatedAt||age>=2)&&<span className="pill warn">{!cap.updatedAt?'Update required':age>4?'Old data · update now':'2-hour update due'}</span>}
  </div>
}
export function Dashboard({cap,inbox,openCase}) {
  const rows=cap.departments
  const free=cap.updatedAt?total(rows,'freeBeds'):null
  const count=total(rows,'totalBeds')
  const alerts=inbox.alerts.filter(a=>!a.acknowledged)
  const metrics=[
    ['Available beds',free,BedDouble,free>0?'good':'',count+' configured beds'],
    ['Occupied beds',free===null?null:count-free,BedSingle,'',free!==null&&count?Math.round(100*(count-free)/count)+'% occupancy':'No occupancy data'],
    ['Incoming patients',inbox.incomingCount,Ambulance,'','Open handovers'],
    ['Critical alerts',inbox.criticalCount,CircleAlert,inbox.criticalCount?'critical':'','Unacknowledged P1'],
  ]
  return <>
    <Freshness cap={cap}/>
    <div className="metrics">{metrics.map(([text,value,Icon,tone,hint],i)=>
      <article key={text}><a href={i<2?"#capacity":i===2?"#incoming":"#alerts"}><div>{text}<Icon size={18} className={tone}/></div><strong className={tone}>{value??'—'}</strong><small>{hint}</small></a></article>)}</div>
    <Panel title="Department capacity" action={<a href="#capacity">Update beds <ArrowUpRight size={15}/></a>}>
      {rows.length?<Table headers={['Department','Total','Available','Occupied','Occupancy']}>{rows.map(d=>{
        const used=d.freeBeds===null?null:d.totalBeds-d.freeBeds
        const pct=used===null||!d.totalBeds?null:Math.round(100*used/d.totalBeds)
        return <tr key={d.id}><td>{d.name}</td><td>{d.totalBeds}</td><td className={d.freeBeds>0?'good':''}>{d.freeBeds??'—'}</td>
          <td>{used??'—'}</td><td><div className="bar">{pct===null?'—':<><progress aria-label={d.name+' occupancy'} value={pct} max="100"/>{pct}%</>}</div></td></tr>
      })}</Table>:<Empty>No departments configured.</Empty>}
    </Panel>
    <div className="split">
      <Panel title="Incoming patients">
        {inbox.handovers.length?<Table headers={['Case type','Priority','Estimated arrival','Status']}>
          {inbox.handovers.map(t=><tr key={t.id}><td><button className="link" onClick={()=>openCase(t.id)}>{t.caseType}</button></td><td><span className={'pill '+(t.severity==='P1'?'critical':t.severity==='P2'?'warn':'')}>{t.severity||'Pending'}</span></td><td><Eta item={t}/></td><td>{t.arrivedAt?'Arrived':t.state==='SENT'?'Incoming':'Acknowledged'}</td></tr>)}
        </Table>:<Empty>No incoming patients.</Empty>}
      </Panel>
      <Panel title="Open alerts">{alerts.length?alerts.slice(0,5).map(a=>{
        const patient=inbox.handovers.find(t=>t.id===a.handoverId)
        return <a href={a.kind==="CAPACITY_REMINDER"?"#capacity":"#alerts"} className="alertRow" key={a.id}><CircleAlert size={18} className={patient?.severity==='P1'?'critical':''}/>
          <div><strong>{patient?.severity && patient.severity+' · '}{a.kind.replaceAll('_',' ').toLowerCase()}</strong>
          <small>{patient?.caseType||a.message} · {time(a.createdAt)}</small></div></a>
      }):<Empty>No open alerts.</Empty>}</Panel>
    </div>
  </>
}
export function Capacity({cap:latest,history,save,busy,profile,setDirty}) {
  const [draft,setDraft]=useState(null)
  const cap=draft?.cap||latest
  const changed=draft&&draft.version!==profile.version
  function update(change){
    setDraft({cap:{...cap,...change},version:draft?.version??profile.version})
    setDirty(true)
  }
  return <>
    <Freshness cap={latest}/>
    {draft&&<div className="line"><strong className="warn">{changed?"Newer data available. Your edits are preserved. Review before discarding.":"Unsaved changes"}</strong><button onClick={()=>{setDraft(null);setDirty(false)}}>Discard and reload</button></div>}
    <Panel title="Update bed availability">
      {cap.departments.length?<form onSubmit={e=>{
        const form=values(e)
        save('/capacity',{emergencyStatus:form.status,beds:cap.departments.map(d=>({departmentId:d.id,freeBeds:Number(form[d.id])}))},'Capacity updated.','PUT',draft?.version??profile.version)
      }}>
        <Table headers={['Department','Total beds','Available beds','Occupied']}>{cap.departments.map(d=>
          <tr key={d.id}><td>{d.name}</td><td>{d.totalBeds}</td><td><input type="number" aria-label={d.name+' available beds'} name={d.id} min="0" max={d.totalBeds} required value={d.freeBeds??''} onChange={e=>update({departments:cap.departments.map(row=>row.id===d.id?{...row,freeBeds:e.target.value}:row)})}/></td><td>{d.freeBeds==null||d.freeBeds===''||d.freeBeds>d.totalBeds||d.freeBeds<0?'—':d.totalBeds-d.freeBeds}</td></tr>)}</Table>
        <div className="actions"><label>Emergency status<select required value={cap.emergencyStatus||''} onChange={e=>update({emergencyStatus:e.target.value})} name="status">
          <option disabled value="">Choose status</option><option value="NORMAL">Normal</option><option value="LIMITED">Limited</option>
        </select></label><button className="primary" disabled={busy||!!changed}>Save capacity</button></div>
      </form>:<Empty>Set up departments before recording capacity.</Empty>}
    </Panel>
    <Panel title="Capacity history">{history.items.length?<Table headers={['Revision','Recorded','Available / total','Emergency status']}>
      {history.items.map(item=><tr key={item.revision}><td>#{item.revision}</td><td>{time(item.updatedAt)}</td><td>{total(item.beds,'freeBeds')} / {total(item.beds,'totalBeds')}</td><td>{item.emergencyStatus}</td></tr>)}
    </Table>:<Empty>No capacity history yet.</Empty>}</Panel>
  </>
}

export function Departments({cap,admin,busy,save}) {
  const [edit,setEdit]=useState(null)
  return <>
    <Panel title="Hospital departments" action={admin&&<button onClick={()=>setEdit({})}><Plus size={15}/>Add department</button>}>
      {cap.departments.length?<Table headers={['Department','Specialty','Total beds','Available','Capacity',...(admin?['Actions']:[])]}>
        {cap.departments.map(d=><tr key={d.id}><td>{d.name}</td><td>{d.specialty}</td><td>{d.totalBeds}</td><td>{d.freeBeds??"—"}</td><td>{d.freeBeds===null?"Update due":d.freeBeds===0?"Full":"Available"}</td>
          {admin&&<td><button onClick={()=>setEdit(d)}><Pencil size={14}/>Edit</button></td>}</tr>)}
      </Table>:<Empty>No departments yet.</Empty>}
    </Panel>
    {edit&&<Panel title={edit.id?'Edit department':'Add department'}>
      <form className="fields" key={edit.id||'new'} onSubmit={e=>{
        const data=values(e)
        save('/departments/'+(edit.id||crypto.randomUUID()),{...data,totalBeds:Number(data.totalBeds)},'Department saved. Check current bed availability.')
      }}>
        <label>Department name<input name="name" required defaultValue={edit.name}/></label>
        <label>Specialty<input name="specialty" required defaultValue={edit.specialty}/></label>
        <label>Total beds<input name="totalBeds" type="number" min="0" required defaultValue={edit.totalBeds}/></label>
        <div className="buttons"><button type="button" onClick={()=>setEdit(null)}>Cancel</button><button className="primary" disabled={busy}>Save department</button></div>
      </form>
    </Panel>}
  </>
}

export function Profile({profile,cap,admin,busy,save}){
  const [advisory,setAdvisory]=useState(cap.busy)
  return <>
    <Panel title="Facility details" action={<span className="pill">{profile.code} · {profile.ownership}</span>}>
      <form className="fields" onSubmit={e=>{
        const {name,address,longitude,latitude}=values(e)
        save('',{name,address,point:{type:'Point',coordinates:[Number(longitude),Number(latitude)]}},'Profile saved.','PATCH')
      }}>
        <label>Hospital name<input name="name" readOnly={!admin} required defaultValue={profile.name}/></label>
        <label>Address<input name="address" readOnly={!admin} required defaultValue={profile.address}/></label>
        <strong className="full">Facility coordinates · WGS84</strong>{['Longitude','Latitude'].map((text,i)=><label key={text}>{text}<input readOnly={!admin} type="number" step="any" min={i?-90:-180} max={i?90:180} required name={text.toLowerCase()} defaultValue={profile.point.coordinates[i]}/></label>)}
        {admin&&<div className="buttons"><button className="primary" disabled={busy}>Save profile</button></div>}
      </form>
    </Panel>
    <Panel title="Busy / Beds full">
      <form className="fields" onSubmit={e=>{
        const {reason}=values(e)
        save('/advisory',{busy:advisory,reason},'Advisory updated.')
      }}>
        <label>Dispatch advisory<select disabled={!admin} value={advisory?'yes':'no'} onChange={e=>setAdvisory(e.target.value==='yes')}>
          <option value="no">No advisory</option><option value="yes">Busy / Beds full</option></select></label>
        <label>Reason<input name="reason" readOnly={!admin} disabled={!advisory} defaultValue={cap.reason} required={advisory} maxLength={300}/></label>
        <small className="full">This informs dispatchers. The hospital remains available for emergency recommendations.</small>
        {admin&&<div className="buttons"><button className="primary" disabled={busy}>Save advisory</button></div>}
      </form>
    </Panel>
  </>
}

export function Staff({staff,busy,save,userId}){
  const [adding,toggle]=useState(false)
  const [search,setSearch]=useState('')
  const [role,setRole]=useState('')
  const [access,setAccess]=useState('')
  const members=staff.members.filter(m=>(!role||role===m.role)&&(!access||access===String(m.active))&&(m.name+' '+m.phone).toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    {adding&&<Panel title="New staff account"><form className="fields" onSubmit={e=>save('/staff',{...values(e),role:'HOSPITAL_STAFF'},'Staff account created.','POST')}>
      <label>Full name<input name="name" required/></label><label>Mobile number<input name="phone" pattern="03[0-9]{9}" placeholder="03XXXXXXXXX" required/></label>
      <label>Initial password<input type="password" name="password" autoComplete="new-password" minLength="8" pattern="(?=.*[A-Za-z])(?=.*[0-9]).{8,}" required/><small>At least 8 characters, including a letter and a digit.</small></label>
      <div className="buttons"><button type="button" onClick={()=>toggle(false)}>Cancel</button><button className="primary" disabled={busy}>Create account</button></div>
    </form></Panel>}
    <Panel title="Staff directory" action={!adding&&<button onClick={()=>toggle(true)}><Plus size={15}/>Add staff</button>}>
      <div className="filter controls"><input type="search" aria-label="Find staff" placeholder="Search name or phone" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select aria-label="Role" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option><option value="HOSPITAL_ADMIN">Administrator</option><option value="HOSPITAL_STAFF">Staff</option></select>
        <select aria-label="Access" value={access} onChange={e=>setAccess(e.target.value)}><option value="">All access</option><option value="true">Active</option><option value="false">Disabled</option></select></div>
      {members.length?<Table headers={['Name','Account','Role','Access','Actions']}>{members.map(m=>
        <tr key={m.membershipId}><td>{nameOf(m.name)}</td><td>{m.phone}</td><td>{m.role==='HOSPITAL_ADMIN'?'Administrator':'Staff'}</td>
          <td><span className={'pill '+(m.active?'good':'warn')}>{m.active?'Active':'Disabled'}</span></td>
          <td>{m.userId===userId?'You':<button disabled={busy} onClick={()=>{
            if(!m.active || window.confirm('Disable access and sign out '+m.name+'?'))save('/staff/'+m.membershipId,{active:!m.active},'Membership updated.','PATCH')
          }}>{m.active?'Disable':'Enable'}</button>}</td></tr>)}</Table>:<Empty>No matching staff.</Empty>}
    </Panel>
  </>
}
