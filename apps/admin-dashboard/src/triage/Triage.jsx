import { useEffect, useState } from 'react'
import { CarFront, HeartPulse, Bandage, History, LogOut, Plus, RefreshCw, Clock3, UserRound, MapPin } from 'lucide-react'
import { Panel, Empty } from '../hospital/Shared'
import './triage.css'

const groups=['Pending','Assessed','Confirmed']
const historyPath=id=>'incidents/'+id+'/triage/history'
const group=row=>row.confirmed?'Confirmed':row.status?'Assessed':'Pending'
function summarize({incident,history}){
  const latest=history[0]
  return {...incident,confirmed:Boolean(latest?.decisions.length),
    level:latest?.decisions[0]?.finalSeverity||latest?.suggestedSeverity,
    decided:history.flatMap(a=>a.decisions).at(-1)?.decidedAt}
}
function duration(start,end){
  const seconds=Math.max(0,Math.floor((end-Date.parse(start))/1000))
  return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function Queue({rows,selected,tab,switchTab,open,create,query,search}){
  const [scenario,choose]=useState(0)
  const [now,tick]=useState(Date.now)
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[])
  const matches=rows.filter(i=>group(i)===tab&&[ref(i),i.type,i.address,i.level].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="cadPane cadQueue">
    <h2>Incident queue <small>Sahiwal · PKT</small></h2>
    <div className="cadTabs">{groups.map(g=><button key={g} aria-pressed={tab===g} onClick={()=>switchTab(g)}>
      {g} <b>{rows.filter(i=>group(i)===g).length}</b></button>)}</div>
    <input type="search" aria-label="Search incidents" placeholder="Search incidents, reference or location" value={query} onChange={e=>search(e.target.value)}/>
    <div className="cadList" key={tab}>
      {!matches.length&&<Empty>{query?'No matches in this tab.':'No '+tab.toLowerCase()+' incidents.'}</Empty>}
      {matches.map(i=>{
        const Icon=i.type==='Road accident'?CarFront:i.type==='Injury'?Bandage:HeartPulse
        const label=i.status==='INCOMPLETE'?'Incomplete':i.status==='FAILED'?'Failed':tab
        return <button key={i.id} className="cadRow" aria-pressed={selected===i.id} onClick={()=>open(i.id)}>
          <span className={'cadStrip '+(i.level||'')}><Icon size={21}/>{i.level||'—'}</span>
          <span className="cadInfo">
            <span><strong>{i.type}</strong><b>{ref(i)}</b></span>
            <span>{i.address}</span>
            <span><time title={stamp(i.reportedAt)}>{stamp(i.reportedAt)}</time><b>{label}</b></span>
            <span><Clock3 size={12}/>{i.decided?'Waited':'Waiting'} {duration(i.reportedAt,i.decided?Date.parse(i.decided):now)}</span>
          </span>
        </button>
      })}
    </div>
    <div className="cadSim">
      <select aria-label="Simulation type" onChange={e=>choose(Number(e.target.value))}>
        {['Road accident','Injury','Medical call'].map((name,i)=><option key={name} value={i}>{name}</option>)}
      </select>
      <button onClick={()=>create(scenario)}><Plus size={14}/>Add simulation</button>
    </div>
  </div>
}
const levels={P1:'Critical',P2:'Urgent',P3:'Non-urgent'}
const stamp=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'})
const ref=i=>'SW-'+i.id.slice(0,8).toUpperCase()
function Priority({level}){
  return level?<span className={'priority '+level}>{level} · {levels[level]}</span>:<span>Pending</span>
}

function Assessment({config,submit,submitTitle}){
  const [answers,set]=useState({})
  return <Panel title={submitTitle} action={config.ruleVersion}>
    <form className="triForm" onSubmit={e=>{e.preventDefault();submit(answers)}}>
      {config.questions.filter(q=>!q.when||q.when===answers.accidentType).map(q=>
        <fieldset key={q.code}><legend>{q.prompt}</legend><div>
          {q.options.map(option=><label key={option}><input required type="radio" name={q.code} value={option}
            checked={answers[q.code]===option} onChange={()=>{
              const next={...answers,[q.code]:option}
              for(const field of config.questions)if(field.when&&field.when!==next.accidentType)delete next[field.code]
              set(next)
            }}/>{option[0].toUpperCase()+option.slice(1)}</label>)}
        </div></fieldset>)}
      <button className="primary">Evaluate assessment</button>
    </form>
  </Panel>
}

const prompts={conscious:'Awake and responding',breathing:'Breathing',bleeding:'Uncontrolled heavy bleeding',accidentType:'Emergency type',canMove:'Can move',sweating:'Sweating'}
const readable=text=>text.toLowerCase().replaceAll('_',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
const staff=name=>/DISPATCHER|SUPERVISOR/.test(name)?readable(name):name

function Comparison({item}){
  if(!item.modelSeverity)return <div>ML advisory unavailable for this assessment. Use the rule result.</div>
  const [name,version]=item.modelVersion.split('@')
  return <div className="triCompare">
    <Result title="ML advisory prediction" level={item.modelSeverity}/><small>{name} · {version}</small>
    {item.comparison==='agree'?<b>Rule and ML predictions agree</b>:
      <strong role="alert">Predictions disagree. Review the answers before deciding. The rule priority is unchanged.</strong>}
    {item.status==='INCOMPLETE'&&<span>Experimental estimate with incomplete information. Manual review required.</span>}
  </div>
}

function Review({item,incident,save}){
  const [level,set]=useState('')
  const [reason,change]=useState('')
  const previous=incident.severity
  const suggested=item.suggestedSeverity
  const decided=item.decisions.length>0
  if(item.status==='FAILED')return <div role="alert" className="error">Evaluation failed. Review manually or start another assessment. The request remains open.</div>
  return <Panel title="Decision support">
    <div className="triReview">
      {item.status==='INCOMPLETE'&&<strong role="alert">Incomplete assessment · Dispatcher review required</strong>}
      <Result title="Rule-based result" level={suggested}/>
      {item.matchedCodes.map(code=><div key={code}><b>{code}</b> · {item.explanations?.[code]||item.reason}</div>)}
      <div>Suggested service · {item.services.map(readable).join(' or ')||'Dispatcher decides'}</div>
      <Comparison item={item}/>
      <small>ML uses simulated rule labels only. Clinical review pending. {item.notice}</small>
      <div><b>Recommended for dispatcher review</b> <Priority level={suggested}/></div>
      {decided?<div className="success" role="status">Priority saved · {previous} by {staff(item.decisions[0].actor)}</div>:
        !level&&(!previous||previous===suggested)&&<button className="primary" onClick={()=>save(suggested)}>Confirm priority · {suggested}</button>}
      <form onSubmit={e=>{e.preventDefault();save(level,reason.trim())}}>
        <label>Override priority<select required value={level} onChange={e=>set(e.target.value)}>
          <option value="">Choose priority</option>
          {Object.entries(levels).filter(([p])=>decided?p!==previous:p!==suggested||previous&&previous!==suggested).map(([p,label])=>
            <option key={p} value={p}>{p} · {label}</option>)}
        </select></label>
        {level&&<><label>Override reason<input required maxLength={200} value={reason} placeholder="Simulation details only" onChange={e=>change(e.target.value)}/></label>
          <button disabled={!reason.trim()}>Override priority</button></>}
      </form>
    </div>
  </Panel>
}

function Timeline({items}){
  return <Panel title="Assessment history">
    {!items.length?<Empty>No assessments yet.</Empty>:items.map(a=><div key={a.assessmentId} className="triReview">
      <strong>Revision {a.revision} · {staff(a.author)} · {stamp(a.submittedAt)} PKT</strong>
      <div>{a.ruleVersion} · {a.status} · {a.matchedCodes?.join(', ')} · {a.reason}</div>
      <div>Suggested {a.suggestedSeverity?<Priority level={a.suggestedSeverity}/>:'Unavailable'}</div>
      {a.suggestedSeverity&&<Comparison item={a}/>}
      <details><summary>Recorded answers</summary>{Object.entries(a.answers).map(([k,v])=><p key={k}>{prompts[k]||k} · {readable(v)}</p>)}</details>
      {a.decisions.map(d=><div key={d.id}><b>{d.reasonCode?'Override':'Confirmed'}</b> · {d.previous} → {d.finalSeverity} · {staff(d.actor)} · {stamp(d.decidedAt)} PKT {d.reasonCode&&' · '+d.reasonCode}</div>)}
    </div>)}
  </Panel>
}


function Result({title,level}){
  return <div className={'cadResult '+level}>{title}<div><b>{level}</b> {levels[level]}</div></div>
}

async function loadWorkspace(api,signal,preferred){
  const config=await api('triage/questionnaire',{signal})
  const items=await api('triage/queue',{signal})
  // The queue omits provisional priorities and decision times. Retain only summaries.
  const rows=[...items]
  const id=items.find(i=>i.id===preferred)?.id||items.find(i=>!i.status)?.id||items[0]?.id
  let record=null
  let cursor=0
  async function hydrate(){
    while(cursor<items.length){
      const index=cursor++
      const item=items[index]
      if(!item.status&&item.id!==id)continue
      const data=await api(historyPath(item.id),{signal})
      rows[index]=summarize(data)
      if(item.id===id)record=data
    }
  }
  await hydrate()
  return {config,rows,record}
}

export default function Triage({api,user,brand,logout}){
  const [config,configure]=useState(null)
  const [rows,list]=useState([])
  const [record,show]=useState(null)
  const [tab,switchTab]=useState('Pending')
  const [query,search]=useState('')
  const [history,toggle]=useState(false)
  const [busy,loading]=useState(true)
  const [error,fail]=useState('')
  const incident=record?.incident
  const current=record?.history[0]
  function select(data){
    show(data)
    toggle(false)
    if(data)switchTab(group(summarize(data)))
  }
  function apply(data){
    configure(data.config)
    list(data.rows)
    select(data.record)
  }
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    loadWorkspace(api,signal).then(data=>{if(!signal.aborted)apply(data)})
      .catch(e=>{if(!signal.aborted)fail(e.message)})
      .finally(()=>{if(!signal.aborted)loading(false)})
    return ()=>controller.abort()
  },[api])
  async function run(fn){
    if(busy)return
    loading(true);fail('')
    try{await fn()}catch(e){fail(e.message)}finally{loading(false)}
  }
  async function open(id){
    const data=await api(historyPath(id))
    const schema=await api('triage/questionnaire')
    configure(schema)
    list(old=>[summarize(data),...old.filter(i=>i.id!==id)].sort((a,b)=>Date.parse(b.reportedAt)-Date.parse(a.reportedAt)))
    select(data)
  }
  function post(resource,body){
    run(async()=>{
      await api('incidents/'+incident.id+'/'+resource,{method:'POST',body,version:incident.version,key:crypto.randomUUID()})
      search('')
      await open(incident.id)
    })
  }
  return <div className="cad">
    <header>{brand}<h1>Dispatch operations</h1>{user.dispatcher&&<a style={{color:"white"}} href="#tracking">Live Tracking</a>}
      <span className="cadHealth"><i className={config?.mlAvailable?'ready':''}/>ML {config?(config.mlAvailable?'available':'unavailable'):'checking…'}</span>
      <span><UserRound size={15}/>{staff(user.name)}</span>
      <button disabled={busy} onClick={()=>run(async()=>apply(await loadWorkspace(api,undefined,incident?.id)))} aria-label="Refresh workspace"><RefreshCw size={15}/></button>
      <button disabled={busy} onClick={()=>run(logout)}><LogOut size={15}/>Sign out</button>
    </header>
    {error&&<div className="error" role="alert">{error}</div>}
    <main inert={busy} aria-busy={busy}>
      <Queue rows={rows} selected={incident?.id} tab={tab} switchTab={switchTab} query={query} search={search}
        open={id=>run(()=>open(id))} create={scenario=>run(async()=>{
          const result=await api('dev/triage/incidents',{method:'POST',body:{scenario}})
          search('');await open(result.id)
        })}/>
      <div className="cadPane" key={incident?.id}>
        <h2>Patient assessment
          {incident&&<button aria-pressed={history} onClick={()=>toggle(!history)}><History size={15}/>{history?'Questionnaire':'History'}</button>}
        </h2>
        {!incident?<Empty>Select an incident to begin.</Empty>:<>
          <div className="cadSummary"><b>{ref(incident)} · {incident.type}</b>
            <span><MapPin size={14}/>{incident.address}</span>
            <small>{stamp(incident.reportedAt)} PKT · {current?'Revision '+current.revision:'Pending assessment'}</small>
          </div>
          <div hidden={history}>
            {current&&<details className="cadAnswers" open><summary>Latest assessment · {current.status}</summary>
              {Object.entries(current.answers).map(([key,value])=><p key={key}>{prompts[key]} · <b>{readable(value)}</b></p>)}</details>}
            <Assessment submitTitle={current?"New assessment":"Quick emergency check"} key={current?.assessmentId} config={config} submit={answers=>post('assessments',{ruleVersion:config.ruleVersion,checkRevision:(current?.revision||0)+1,answers})}/>
          </div>
          {history&&<Timeline items={record.history}/>}
        </>}
      </div>
      <div className="cadPane" key={'review'+incident?.id+record?.version}>
        {current?<Review incident={incident} item={current} save={(finalSeverity,reasonCode)=>post('triage-decisions',{assessmentId:current.assessmentId,finalSeverity,reasonCode})}/>:
          <><h2>Decision support</h2><Empty>Evaluate the assessment to see the rule result and ML advisory.</Empty></>}
      </div>
    </main>
    <footer><b role="status">{busy?'Loading…':'Sahiwal simulation'}</b> · Simulated cases only · Rescue 1122 clinical review pending · Dispatcher makes the final decision</footer>
  </div>
}
