import {useEffect,useState,useCallback} from 'react'
import {bearing} from './direction'
import {trackingSocket} from './socket'

export const ageOf=(row,now)=>row.capturedAt?Math.max(0,row.ageSeconds+(now-row.received)/1000):null
export const freshness=age=>age==null?'Unknown':age>180?'Offline':age>90?'Stale':'Live'
export const label=s=>s?.replaceAll('_',' ').toLowerCase()
export const clock=s=>new Date(s).toLocaleTimeString('en-GB',{timeZone:'Asia/Karachi'})
export const eta=row=>row?.etaSeconds==null?'—':Math.ceil(row.etaSeconds/60)+' min'

// Reserve official codes first. Fixture letters are stable across restarts.
function callsigns(rows,previous){
  const used=new Set(rows.filter(r=>!/^TRK-[ABC]-/.test(r.code)).map(r=>r.code.toUpperCase()))
  for(const row of rows){
    const match=/^TRK-([ABC])-/.exec(row.code)
    if(!match){row.call=row.code;continue}
    let n=match[1].charCodeAt(0)-64
    let call=previous.get(row.missionId)?.call
    while(!call||used.has(call))call='AMB-'+String(n++).padStart(2,'0')
    used.add(call)
    row.call=call
  }
}

function gpsChange(old,row){
  if(!row.point||!row.capturedAt)return
  if(!old?.point)return row.freshness==='LIVE'?['Live','First GPS fix received']:null
  if(row.freshness===old.freshness)return
  if(row.freshness==='STALE')return ['Stale','GPS signal became stale']
  if(row.freshness==='OFFLINE')return ['Offline','GPS went offline']
  if(row.freshness==='LIVE')return ['Live','GPS connection restored']
}

export function useFleet(client,revoked,onRemove){
  const [rows,set]=useState([])
  const [status,connect]=useState('Connecting')
  const [events,feed]=useState([])
  const [error,fail]=useState('')
  const [refresh,setRefresh]=useState(0)
  const [session,setSession]=useState(0)
  useEffect(()=>{
    const socket=trackingSocket()
    const fleet=new Map(),subscribed=new Set(),seen=new Set()
    let generation=0,request,disposed=false
    const publish=()=>set([...fleet.values()])
    function log(row,type,message){
      const item={key:crypto.randomUUID(),id:row.missionId,code:row.call,type,message,at:Date.now()}
      feed(old=>[item,...old].slice(0,75))
    }
    function accept(row,old){
      if(!old)log(row,'Mission','In fleet · '+label(row.missionState))
      else{
        if(row.missionState!==old.missionState)log(row,'Mission','Mission · '+label(row.missionState))
        const change=gpsChange(old,row)
        if(change)log(row,...change)
      }
      if(!row.point)row.previous=null
      else if(old?.point&&row.version!==old.version)row.previous=old.point
      row.direction=row.point?(bearing(row)??old?.direction):null
      fleet.set(row.missionId,row)
    }
    function remove(id){
      const row=fleet.get(id)
      if(!row)return
      fleet.delete(id);onRemove(id)
      if(subscribed.delete(id)&&socket.connected)socket.emit('tracking.unsubscribe',{missionId:id},()=>{})
      feed(old=>old.filter(e=>e.id!==id))
      log({missionId:null,call:row.call},'Ended','Tracking ended or access removed')
      publish()
    }
    function merge(event){
      const row=fleet.get(event.missionId)
      if(!row||!subscribed.has(event.missionId))return
      if(event.eventId){
        if(seen.has(event.eventId))return
        seen.add(event.eventId)
        if(seen.size>500)seen.delete(seen.values().next().value)
      }
      if(event.version&&BigInt(event.version)<BigInt(row.version))return
      if(event.missionVersion!=null&&event.missionVersion!==row.missionVersion){
        if(event.missionVersion<row.missionVersion)return
        void reconcile()
      }
      // ETA and freshness are partial messages. Never replace a fix with
      // telemetry from a different version or treat an acknowledgement as movement.
      if(event.point===undefined&&event.version!==row.version)return
      if(event.point===undefined&&event.freshness&&(!row.point||event.freshness==='UNKNOWN'))return
      if(event.point===undefined&&event.freshness&&event.ageSeconds<row.ageSeconds)return
      accept({...row,...event,confirmed:true,
        received:event.ageSeconds!==undefined?Date.now():row.received,
        routeKey:event.eventId||row.routeKey},row)
      publish()
    }
    async function reconcile(){
      if(!socket.connected||disposed)return
      request?.abort()
      request=new AbortController()
      const {signal}=request,epoch=++generation
      try{
        const data=await client.fleet(signal)
        if(epoch!==generation)return
        callsigns(data,fleet)
        const ids=new Set(data.map(r=>r.missionId))
        for(const id of fleet.keys())if(!ids.has(id))remove(id)
        for(const row of data){
          const id=row.missionId,old=fleet.get(id)
          if(old&&BigInt(old.version)>BigInt(row.version))continue
          if(old&&old.missionVersion>row.missionVersion)continue
          // A fleet refresh can race a more restrictive subscription snapshot.
          if(old?.confirmed&&old.version===row.version&&old.missionVersion===row.missionVersion){
            fleet.set(id,{...old,call:row.call,missionState:row.missionState})
            continue
          }
          accept({...old,...row,confirmed:false,received:Date.now()},old)
        }
        publish()
        fail('')
        for(const row of data){
          const id=row.missionId
          if(subscribed.has(id))continue
          if(subscribed.size>=100){fail('Live subscription limit reached. Refresh for remaining vehicles.');break}
          subscribed.add(id)
          socket.timeout(5000).emit('tracking.subscribe',{missionId:id},(err,ack)=>{
            if(!socket.connected||disposed||!subscribed.has(id))return
            if(err){subscribed.delete(id);fail('Subscription timeout. Refresh to reconnect.');return}
            if(!ack?.ok){remove(id);return}
            const existing=fleet.get(id)
            if(existing&&existing.version===ack.data.version&&existing.routeKey&&existing.point)return
            merge({...ack.data,confirmed:true})
          })
        }
        connect('Connected')
      }catch(e){
        if(signal.aborted)return
        if(e.status===401||e.status===403)return revoke()
        fail('Fleet unavailable. Retry the connection.')
      }
    }
    function clear(){
      generation++;request?.abort();subscribed.clear();fleet.clear();seen.clear()
      onRemove();set([]);feed([]);setSession(s=>s+1)
    }
    function revoke(){clear();socket.disconnect();revoked()}
    socket.on('connect',reconcile)
    socket.on('disconnect',reason=>{
      if(disposed)return
      clear();connect('Reconnecting')
      if(reason==='io server disconnect')revoked()
    })
    socket.on('connect_error',()=>{connect('Disconnected');if(!socket.active)revoked()})
    socket.on('tracking.fleetChanged',reconcile)
    for(const key of ['position','eta','freshness'])socket.on('tracking.'+key,merge)
    socket.on('tracking.destination',e=>{
      const row=fleet.get(e.missionId)
      if(row&&row.destinationVersion!==e.destinationVersion){
        fleet.set(e.missionId,{...row,destinationVersion:e.destinationVersion})
        log(row,'Destination','Destination updated');void reconcile()
      }
    })
    socket.on('tracking.ended',({missionId})=>{generation++;request?.abort();remove(missionId);void reconcile()})
    socket.on('access.revoked',revoke)
    socket.connect()
    return ()=>{
      disposed=true;generation++;request?.abort()
      socket.removeAllListeners();socket.disconnect()
      fleet.clear();subscribed.clear()
    }
  },[client,revoked,refresh,onRemove])
  const reload=useCallback(()=>{onRemove();set([]);feed([]);connect('Connecting');setSession(s=>s+1);setRefresh(v=>v+1)},[onRemove])
  return {rows,status,events,error,session,refresh:reload}
}
