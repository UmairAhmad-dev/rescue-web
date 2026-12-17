export function bearing(row){
  if(row.speedMps===0)return null
  if(Number.isFinite(row.heading)&&row.heading>=0&&row.heading<360)return row.heading
  if(!row.previous||!row.point)return null
  const [x,y]=row.previous.coordinates,[a,b]=row.point.coordinates
  const east=(a-x)*Math.cos(y*Math.PI/180),north=b-y
  if(Math.hypot(east,north)*111320<3)return null
  return Math.atan2(east,north)*180/Math.PI
}
