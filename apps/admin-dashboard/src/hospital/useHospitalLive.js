import {useState,useEffect} from 'react'
import {io} from 'socket.io-client'
export function useHospitalLive(h, refresh, revoked) {
  const [connection, setConnection] = useState('Reconnecting')
  useEffect(()=>{
    if(!h)return
    const api=new URL(import.meta.env.VITE_API_BASE_URL||'/api/v1/', location.origin)
    const socket=io(api.origin,{
      path:api.pathname.replace(/\/$/,'')+'/socket.io',
      auth:{hospitalId:h}, withCredentials:true, transports:['websocket','polling'],
      reconnectionDelayMax:5000,
    })
    const online=()=>{ setConnection('Reconnecting'); socket.connect() }
    const offline=()=>setConnection('Offline')
    socket.on('connect',()=>{setConnection('Live');refresh()})
    socket.on('disconnect',()=>setConnection(navigator.onLine?'Reconnecting':'Offline'))
    socket.io.on('reconnect_attempt',()=>setConnection(navigator.onLine?'Reconnecting':'Offline'))
    socket.on('connect_error',()=>{
      setConnection('Offline')
      if(!socket.active) revoked()
    })
    socket.on('access.revoked',revoked)
    for(const event of ['handover.sent','alert.created','alert.major','handover.acknowledged',
      'alert.acknowledged','handover.arrived','handover.completed','capacity.updated','capacity.reminder',
      'advisory.updated','staff.updated','hospital.updated'])socket.on(event,refresh)
    window.addEventListener('online',online)
    window.addEventListener('offline',offline)
    return ()=>{
      window.removeEventListener('online',online)
      window.removeEventListener('offline',offline)
      socket.removeAllListeners()
      socket.disconnect()
    }
  },[h,refresh,revoked])
  return connection
}

