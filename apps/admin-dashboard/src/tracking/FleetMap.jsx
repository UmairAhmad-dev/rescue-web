import {prepareStyle,addBuildings} from './mapStyle'
import {useEffect,useRef,useState} from 'react'
import { Map as GLMap, LngLatBounds } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {Plus,Minus,Compass,Maximize,Scan,Layers,LocateFixed,Moon,Sun} from 'lucide-react'
import {vehicleMarker,drawLine,pin} from './layers'

const styles={
  light:import.meta.env.VITE_TRACKING_LIGHT_STYLE||'https://tiles.openfreemap.org/styles/positron',
  dark:import.meta.env.VITE_TRACKING_DARK_STYLE||'https://tiles.openfreemap.org/styles/dark'
}
const center=[73.106,30.67]
const fallback={version:8,sources:{},layers:[{id:'blank',type:'background',paint:{'background-color':'#e2e9ef'}}]}
function Tool({name,children,active,click,disabled}){
  return <button title={name} aria-label={name} aria-pressed={active} disabled={disabled} onClick={click}>{children}</button>
}
export default function FleetMap({rows,selected,select,focus,route,follow,setFollow,replay,children}){
  const box=useRef(null),container=useRef(null),markers=useRef(new Map())
  const [map,setMap]=useState(null),[ready,loaded]=useState(0),[dark,theme]=useState(false)
  const [tilt,pitch]=useState(true),[layers,panel]=useState(false),[error,warn]=useState('')
  const [visible,set]=useState({Vehicles:true,Route:true,Destination:true,Buildings:true})
  const [hasHeight,heights]=useState(false)
  const [retry,again]=useState(0)
  const coords=selected?.point?.coordinates
  const trail=replay?.points
  const historical=trail?.[replay.index]?.point.coordinates
  useEffect(()=>{
    let instance
    try{
      instance=new GLMap({container:container.current,style:fallback,center,zoom:15,pitch:54,maxPitch:65,
        attributionControl:{compact:true,customAttribution:'OSRM'}})
    }catch{queueMicrotask(()=>warn('WebGL unavailable. Use the vehicle list or enable hardware acceleration.'));return}
    const observer=new ResizeObserver(()=>instance.resize())
    observer.observe(container.current)
    const stop=()=>setFollow(false)
    instance.on('dragstart',stop)
    instance.on('pitchend',()=>pitch(instance.getPitch()>5))
    instance.once('load',()=>setMap(instance))
    const group=markers.current
    return ()=>{observer.disconnect();group.forEach(m=>m.remove());group.clear();instance.remove()}
  },[setFollow])

  useEffect(()=>{
    if(!map)return
    let active=true
    const controller=new AbortController()
    const slow=setTimeout(()=>controller.abort(),10000)
    queueMicrotask(()=>{if(active){warn('');heights(false)}})
    const onError=e=>{if(active)warn(e.sourceId?'Some map tiles are unavailable. Last GPS fixes remain in the list.':'Map rendering error. Retry loading the map.')}
    function onStyle(){
      if(!active)return
      addBuildings(map,dark)
      loaded(n=>n+1)
    }
    map.on('error',onError)
    map.on('style.load',onStyle)
    fetch(styles[dark?'dark':'light'],{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'})
      .then(async r=>{if(!r.ok)throw Error();return r.json()})
      .then(style=>{
        if(!active)return
        if(style.version!==8||!Array.isArray(style.layers))throw Error()
        const custom=dark?import.meta.env.VITE_TRACKING_DARK_STYLE:import.meta.env.VITE_TRACKING_LIGHT_STYLE
        map.setStyle(prepareStyle(style,dark,custom),{diff:false})
      }).catch(()=>{
        if(active){warn('Street map unavailable. GPS overlays only.');map.setStyle(fallback,{diff:false})}
      }).finally(()=>clearTimeout(slow))
    return ()=>{active=false;controller.abort();clearTimeout(slow);map.off('error',onError);map.off('style.load',onStyle)}
  },[map,dark,retry])

  useEffect(()=>{
    if(!map||!ready||!map.getLayer('trk-height'))return
    const enabled=tilt&&visible.Buildings
    map.setLayoutProperty('trk-height','visibility',enabled?'visible':'none')
    const inspect=()=>heights(enabled&&map.queryRenderedFeatures({layers:['trk-height']}).length>0)
    inspect()
    map.on('idle',inspect)
    return ()=>{map.off('idle',inspect)}
  },[map,ready,tilt,visible.Buildings])

  useEffect(()=>{
    if(!map)return
    const group=markers.current
    const active=new Set()
    function render(){
      if(visible.Vehicles&&!replay)for(const r of rows){
        if(!r.point)continue
        active.add(r.missionId)
        if(!group.has(r.missionId))group.set(r.missionId,vehicleMarker(map,r,select))
        group.get(r.missionId).update(r,r===selected,r.direction)
      }
      for(const [id,m] of group)if(!active.has(id)){m.remove();group.delete(id)}
    }
    render()
    map.on('rotate',render)
    return ()=>{map.off('rotate',render)}
  },[map,rows,selected,select,visible.Vehicles,replay])

  const path=route?.polyline?.coordinates
  useEffect(()=>{
    if(!map||!ready||!map.getStyle()?.layers?.length)return
    const hospital=route?.leg==='HOSPITAL'
    drawLine(map,'trk-road',!trail&&visible.Route?path:null,hospital?'#007d7b':'#1466ce')
    drawLine(map,'trk-trail',trail?.map(p=>p.point.coordinates),'#783ab0',true)
    const dest=!trail&&visible.Destination&&path?.length?pin(map,path.at(-1),hospital?'H · Hospital':'! Incident',hospital?'hospital':'incident'):null
    return ()=>dest?.remove()
  },[map,ready,path,visible,route?.leg,trail])
  useEffect(()=>{
    if(!map||!historical)return
    const mark=pin(map,historical,'Playback','replay')
    if(!map.getBounds().contains(historical))map.panTo(historical)
    return ()=>mark.remove()
  },[map,historical])
  const longitude=coords?.[0],latitude=coords?.[1]
  const focused=useRef(null)
  useEffect(()=>{
    if(!map||longitude==null||historical)return
    if(follow||focused.current!==focus){
      map.easeTo({center:[longitude,latitude],zoom:focused.current===focus?map.getZoom():Math.max(16,map.getZoom()),duration:550})
      focused.current=focus
    }
  },[map,longitude,latitude,focus,follow,historical])
  function fit(){
    setFollow(false)
    const points=replay?replay.points:rows
    const bounds=new LngLatBounds()
    for(const r of points)if(r.point)bounds.extend(r.point.coordinates)
    if(!bounds.isEmpty())map.fitBounds(bounds,{padding:70,maxZoom:15})
    else map.easeTo({center,zoom:13})
  }
  return <div className="trkMap" ref={box}>
    <div className="trkCanvas" ref={container} aria-label="Sahiwal tracking map"/>
    <div className="trkTools">
      <Tool name="Zoom in" click={()=>map?.zoomIn()}><Plus/></Tool>
      <Tool name="Zoom out" click={()=>map?.zoomOut()}><Minus/></Tool>
      <Tool name="Reset north and pitch" click={()=>map?.easeTo({pitch:0,bearing:0})}><Compass/></Tool>
      <Tool name="Tilt map" active={tilt} click={()=>map?.easeTo({pitch:tilt?0:55,zoom:tilt?map.getZoom():Math.max(map.getZoom(),16)})}>{tilt?'2D':'3D'}</Tool>
      <Tool name="Fit vehicles" click={fit}><Scan/></Tool>
    </div>
    <div className="trkTools trkOptions">
      <Tool name="Follow vehicle" disabled={!coords||!!replay} active={follow} click={()=>setFollow(!follow)}><LocateFixed/></Tool>
      <Tool name="Map layers" active={layers} click={()=>panel(!layers)}><Layers/></Tool>
      <Tool name="Dark map" active={dark} click={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</Tool>
    </div>
    <div className="trkTools trkFull">
      <Tool name="Fullscreen" click={()=>document.fullscreenElement?document.exitFullscreen():box.current.requestFullscreen()?.catch(()=>warn('Fullscreen unavailable'))}><Maximize/></Tool>
    </div>
    {layers&&<div className="trkLayers">{Object.keys(visible).map(key=><label key={key}><input type="checkbox" checked={visible[key]} onChange={()=>set({...visible,[key]:!visible[key]})}/>{key}</label>)}</div>}
    <div className="trkLegend">{replay?'HISTORY · Recorded samples':'LIVE VIEW · Marker motion interpolated'}{tilt&&(hasHeight?' · 3D · Approx. heights':' · Tilted streets')}</div>
    {error&&<div className="trkMapError" role="alert">{error} <button onClick={()=>again(n=>n+1)}>Retry</button></div>}
    {children}
  </div>
}
