import { Marker } from 'maplibre-gl'

export function drawLine(map,id,coordinates,color,history=false){
  const data={type:'FeatureCollection',features:coordinates?.length>1?[{
    type:'Feature',properties:{},geometry:{type:'LineString',coordinates}
  }]:[]}
  const source=map.getSource(id)
  if(source){source.setData(data);return}
  map.addSource(id,{type:'geojson',data})
  map.addLayer({id:id+'-edge',type:'line',source:id,paint:{'line-width':7,'line-color':'white','line-opacity':0.8}})
  map.addLayer({id,type:'line',source:id,layout:{'line-join':'round'},paint:{
    'line-width':4,'line-color':color,...(history?{'line-dasharray':[2,1]}:{})
  }})
}

export function vehicleMarker(map,row,select){
  const element=document.createElement('button')
  element.className='trkUnit'
  const icon=document.createElement('b'),name=document.createElement('span')
  if(row.kind==='RESCUE_BIKE')icon.textContent='B'
  else icon.innerHTML=`<svg viewBox="0 0 24 42" width="23" height="40" aria-hidden="true">
    <rect x="1" y="6" width="22" height="29" rx="4" fill="#101e2a"/>
    <path d="M3 39V9Q3 1 9 1H15Q21 1 21 9V39Q21 41 19 41H5Q3 41 3 39Z" fill="white" stroke="#17344b" stroke-width="1.4"/>
    <path d="M5 7Q12 4 19 7L18 13H6Z" fill="#274461"/>
    <path d="M5 15H12" stroke="#0b89ef" stroke-width="3"/><path d="M12 15H19" stroke="#ed233c" stroke-width="3"/>
    <path d="M4 19V36M20 19V36M6 38H18" stroke="#d41b2d" stroke-width="2"/>
    <path d="M12 22V33M7 27.5H17" stroke="#d41b2d" stroke-width="3.5"/>
  </svg>`
  element.append(icon,name)
  element.onclick=()=>select(row.missionId)
  const marker=new Marker({element,anchor:'center'}).setLngLat(row.point.coordinates).addTo(map)
  let frame,version
  return {
    update(r,selected,heading){
      element.dataset.status=r.display
      element.setAttribute('aria-pressed',String(selected))
      name.textContent=r.call
      element.title=r.call+' · '+r.display+' · Motion interpolated between GPS fixes'
      if(heading!=null)icon.style.transform='rotate('+(heading-map.getBearing())+'deg)'
      if(version===r.version)return
      version=r.version
      cancelAnimationFrame(frame)
      const [x,y]=marker.getLngLat().toArray(),[a,b]=r.point.coordinates
      const start=performance.now()
      function move(now){
        const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-start)/850))
        marker.setLngLat([x+(a-x)*t,y+(b-y)*t])
        if(t<1)frame=requestAnimationFrame(move)
      }
      frame=requestAnimationFrame(move)
    },
    remove(){cancelAnimationFrame(frame);marker.remove()}
  }
}

export function pin(map,point,label,kind){
  const el=document.createElement('div')
  el.className='trkPin '+kind
  el.textContent=label
  el.title=kind==='replay'?'Recorded GPS sample':'OSRM route endpoint · approximate'
  return new Marker({element:el,anchor:kind==='replay'?'bottom':'left'}).setLngLat(point).addTo(map)
}

