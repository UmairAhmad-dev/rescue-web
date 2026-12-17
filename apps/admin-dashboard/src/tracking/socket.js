import { io } from 'socket.io-client'

export function trackingSocket(){
  const base=new URL(import.meta.env.VITE_API_BASE_URL||'/api/v1/',location.origin)
  return io(base.origin+'/tracking',{
    path:base.pathname.replace(/\/$/,'')+'/socket.io',
    autoConnect:false,withCredentials:true,transports:['websocket','polling'],reconnectionDelayMax:5000
  })
}
