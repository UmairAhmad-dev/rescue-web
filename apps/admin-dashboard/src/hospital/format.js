export const time=value=>value?new Date(value).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Karachi'})+' PKT':'Not recorded'
export function nameOf(value){
  return value?.replace('Simulated HOSPITAL_ADMIN','Simulation admin').replace('Simulated HOSPITAL_STAFF','Simulation staff')||'—'
}
