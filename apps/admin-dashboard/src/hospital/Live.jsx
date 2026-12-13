import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, Radio } from 'lucide-react'

function tone(context){
  if(context.state!=='running')return
  for(const delay of [0,0.28]){
    const wave=context.createOscillator(), gain=context.createGain()
    const start=context.currentTime+delay
    wave.frequency.value=740
    gain.gain.setValueAtTime(0,start)
    gain.gain.linearRampToValueAtTime(0.14,start+0.016)
    gain.gain.exponentialRampToValueAtTime(0.001,start+0.21)
    wave.connect(gain).connect(context.destination)
    wave.start(start);wave.stop(start+0.22)
  }
}

export function LiveTools({connection,critical}){
  const ctx=useRef(null)
  const [enabled,setEnabled]=useState(false)
  const [blocked,setBlocked]=useState(false)
  useEffect(()=>()=>{ctx.current?.close();ctx.current=null},[])
  useEffect(()=>{
    if(!enabled||!critical)return
    const play=()=>{if(ctx.current?.state==='running')tone(ctx.current);else setBlocked(true)}
    play()
    const timer=setInterval(play,6000)
    return ()=>clearInterval(timer)
  },[enabled,critical])
  async function enable(){
    try{
      ctx.current??=new AudioContext()
      await ctx.current.resume()
      if(ctx.current.state!=='running')throw Error()
      setBlocked(false)
      if(!critical || enabled)tone(ctx.current)
      setEnabled(true)
    }catch{setBlocked(true)}
  }
  function mute(){
    setEnabled(false);setBlocked(false)
    ctx.current?.close();ctx.current=null
  }
  return <div className="liveTools">
    <span className={'signal '+(connection==='Live'?'good':'warn')} role="status"><Radio size={15}/>{connection}</span>
    <button onClick={enable} title="Play a short sound and enable repeating P1 alerts"><Volume2 size={15}/>{blocked?'Retry audio':enabled?'Test audio':'Enable audio'}</button>
    {enabled&&<button onClick={mute} aria-label="Mute audio" title="Mute without acknowledging"><VolumeX size={15}/></button>}
  </div>
}
