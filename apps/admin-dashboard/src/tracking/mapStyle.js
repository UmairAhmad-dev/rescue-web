// OpenMapTiles also supplies transliterations. Never substitute those for a missing name.
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 -.,'()/&:+#’–"
function latin(field,fallback) {
  // MapLibre expressions have no regex operator. Reject the entire label on any
  // unsupported character (including mixed scripts) or an unchecked suffix.
  const name = ['var','candidate']
  const checks = Array.from({length:80},(_,i)=>
    ['in',['slice',name,i,i+1],alphabet])
  return ['let','candidate',['to-string',['get',field]],
    ['case',['all',['>',['length',name],0],['<=',['length',name],80],...checks],name,fallback]]
}
const english = latin('name:en',latin('name_en',latin('name','')))
const fills = {
  water:'#124a69',building:'#35475c',landuse_residential:'#223246',
  landcover_wood:'#23483f',landuse_park:'#285447','aeroway-area':'#39485c'
}
const roads = {
  highway_path:'#526477',highway_minor:'#64778d',highway_major_casing:'#182535',
  highway_major_inner:'#98acbf',highway_motorway_casing:'#182535',highway_motorway_inner:'#e1b981',
  highway_major_subtle:'#849aad',highway_motorway_subtle:'#c49d73',waterway:'#25759b'
}

export function prepareStyle(style,dark,custom){
  for(const layer of style.layers){
    const paint=layer.paint??={}
    if(layer.layout?.['text-field']){
      layer.layout['text-field']=english
      if(!custom)layer.layout['text-pitch-alignment']='viewport'
      if(dark&&!custom)Object.assign(paint,{
        'text-color':'#f2f6fd','text-halo-color':'#142135','text-halo-width':1.5,'text-opacity':1
      })
    }
    if(custom)continue
    if(layer.type==='background')paint['background-color']=dark?'#1c2a3b':'#f5f2e8'
    if(layer.type==='fill'){
      const tint=dark?fills[layer.id]:{water:'#8fcdf7',building:'#e1ddcf',park:'#d7eabf'}[layer['source-layer']]
      if(tint)paint['fill-color']=tint
      if(paint['fill-pattern']==='wood-pattern')delete paint['fill-pattern']
    }
    if(dark&&layer.type==='line'&&roads[layer.id])paint['line-color']=roads[layer.id]
    if(dark&&layer.id==='highway_minor')paint['line-width']=['interpolate',['exponential',1.45],['zoom'],13,2.4,20,22]
  }
  return style
}

export function addBuildings(map,dark){
  const layers=map.getStyle().layers
  const building=layers.find(l=>l['source-layer']==='building'&&l.type==='fill')
  if(!building||map.getLayer('trk-height'))return
  const height=['to-number',['get','render_height'],['get','height'],
    ['*',3,['to-number',['get','building:levels'],['get','levels'],0]],0]
  const above=layers.slice(layers.indexOf(building)+1).find(l=>['line','symbol'].includes(l.type))
  map.addLayer({id:'trk-height',type:'fill-extrusion',source:building.source,'source-layer':'building',
    minzoom:14,filter:['all',['>',height,0],['!=',['get','hide_3d'],true]],
    paint:{'fill-extrusion-color':dark?'#526a82':'#d4cfc1','fill-extrusion-opacity':0.93,
      'fill-extrusion-base':['to-number',['get','render_min_height'],0],
      'fill-extrusion-height':height}},above?.id)
}
