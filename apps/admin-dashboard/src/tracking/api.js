export function trackingApi(api){
  const mission=id=>'missions/'+id+'/'
  const simulations='dev/tracking/simulations'
  const post=(path,body)=>api(path,{method:'POST',body})
  async function pages(path,signal){
    const rows=[]
    let cursor
    do{
      const query=new URLSearchParams({limit:'100'})
      if(cursor)query.set('cursor',cursor)
      const page=await api(path+'?'+query,{signal})
      rows.push(...page.items)
      cursor=page.nextCursor
    }while(cursor)
    return rows
  }
  return {
    fleet:signal=>pages('tracking/vehicles',signal),
    details:(row,signal)=>api('tracking/vehicles/'+row.vehicleId+'?missionId='+row.missionId,{signal}),
    snapshot:(id,signal)=>api(mission(id)+'tracking',{signal}),
    route:(id,signal)=>api(mission(id)+'route',{signal}),
    history:(id,signal)=>pages(mission(id)+'positions',signal),
    // Only the assigned crew client may call this. Dispatch uses the routed endpoint.
    destination:(id,signal)=>api(mission(id)+'destination',{signal}),
    runs:signal=>api(simulations,{signal}),
    start:(fixtureId,speedMps)=>post(simulations,{scenario:'scene',fixtureId,speedMps}),
    action:(run,action)=>post(simulations+'/'+run.missionId+'/actions',{action,version:run.version}),
    close:id=>post(simulations+'/'+id+'/close',{})
  }
}
