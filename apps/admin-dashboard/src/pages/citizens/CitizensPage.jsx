import { useCallback,useEffect,useState } from "react";
import { Search,RefreshCw,Eye,ChevronLeft,ChevronRight,X,AlertTriangle,Users,ShieldCheck } from "lucide-react";
import { adminService } from "../../services/admin.service";
const date=v=>v?new Date(v).toLocaleDateString("en-PK",{dateStyle:"medium"}):"â€”";
const label=s=>(s||"").toLowerCase().replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());
export default function CitizensPage(){
 const [rows,setRows]=useState([]),[pagination,setPagination]=useState({page:1,total:0,totalPages:1}),[search,setSearch]=useState(""),[page,setPage]=useState(1),[loading,setLoading]=useState(true),[error,setError]=useState(""),[citizen,setCitizen]=useState(null),[detailLoading,setDetailLoading]=useState(false);
 const load=useCallback(async()=>{setLoading(true);setError("");try{const d=await adminService.getCitizens({page,limit:10,search});setRows(d.citizens||[]);setPagination(d.pagination||{page,total:0,totalPages:1});}catch(e){setError(e.message);}finally{setLoading(false);}},[page,search]);
 useEffect(()=>{load();},[load]);
 const view=async id=>{setDetailLoading(true);setCitizen(null);try{setCitizen(await adminService.getCitizen(id));}catch(e){setError(e.message);}finally{setDetailLoading(false);}};
 return <div className="module-page">
  <div className="module-heading"><div><span className="eyebrow">COMMUNITY RECORDS</span><h2>Citizen management</h2><p>Search registered citizens and review their account, emergency contacts and incident history.</p></div><button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={16}/> Refresh</button></div>
  <div className="module-toolbar"><div className="search-field"><Search size={17}/><input value={search} onChange={e=>{setPage(1);setSearch(e.target.value);}} placeholder="Search name, phone, email or address"/></div><span className="result-count">{pagination.total||0} registered citizens</span></div>
  {error&&<div className="module-alert"><AlertTriangle size={17}/>{error}<button onClick={()=>setError("")}>Dismiss</button></div>}
  <section className="module-card table-card"><div className="table-scroll"><table className="data-table"><thead><tr><th>Citizen</th><th>Contact</th><th>Address</th><th>Emergencies</th><th>Registered</th><th>Account</th><th></th></tr></thead><tbody>
   {loading?<tr><td colSpan="7" className="table-state">Loading citizen recordsâ€¦</td></tr>:!rows.length?<tr><td colSpan="7" className="table-state">No citizen records found.</td></tr>:rows.map(c=><tr key={c.id}><td><strong>{c.fullName}</strong><small>{c.id}</small></td><td><strong>{c.user?.phone||"â€”"}</strong><small>{c.user?.email||"â€”"}</small></td><td>{c.address||"â€”"}</td><td><strong>{c.totalEmergencies??0}</strong><small>{c.totalEmergencyContacts??0} emergency contacts</small></td><td>{date(c.createdAt)}</td><td><span className={`status-pill ${c.user?.isActive?"status-completed":"status-cancelled"}`}>{c.user?.isActive?"Active":"Inactive"}</span></td><td><button className="icon-button" onClick={()=>view(c.id)} title="View citizen"><Eye size={17}/></button></td></tr>)}
  </tbody></table></div><div className="table-pagination"><span>Page {pagination.page||page} of {Math.max(1,pagination.totalPages||1)}</span><div><button disabled={page<=1||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={17}/></button><button disabled={page>=(pagination.totalPages||1)||loading} onClick={()=>setPage(p=>p+1)}><ChevronRight size={17}/></button></div></div></section>
  {(citizen||detailLoading)&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setCitizen(null);}}><section className="detail-modal"><header><div><span className="eyebrow">CITIZEN PROFILE</span><h3>{citizen?.fullName||"Citizen details"}</h3></div><button className="icon-button" onClick={()=>setCitizen(null)}><X size={20}/></button></header>{detailLoading?<div className="table-state">Loading citizen detailsâ€¦</div>:citizen&&<>
   <div className="detail-grid"><div><small>Phone</small><strong>{citizen.user?.phone||"â€”"}</strong></div><div><small>Email</small><strong>{citizen.user?.email||"â€”"}</strong></div><div><small>Account status</small><strong>{citizen.user?.isActive?"Active":"Inactive"}</strong></div><div><small>Total emergencies</small><strong>{citizen.totalEmergencies??0}</strong></div></div>
   <div className="detail-section"><h4>Profile information</h4><p>{citizen.address||"Address not provided"}</p><p>Emergency contact number: {citizen.emergencyContactNumber||"â€”"}</p><p>Registered: {date(citizen.createdAt)}</p></div>
   <div className="detail-section">
    <h4>Medical Profile</h4>
    {citizen.medicalProfile ? <>
      <p><strong>Blood group:</strong> {citizen.medicalProfile.bloodGroup || "Not provided"}</p>
      <p><strong>Medical conditions:</strong> {citizen.medicalProfile.conditions?.length ? citizen.medicalProfile.conditions.join(", ") : "None recorded"}</p>
      <p><strong>Allergies:</strong> {citizen.medicalProfile.allergies?.length ? citizen.medicalProfile.allergies.join(", ") : "None recorded"}</p>
      <p><strong>Medications:</strong> {citizen.medicalProfile.medications?.length ? citizen.medicalProfile.medications.join(", ") : "None recorded"}</p>
      <p><strong>Medical notes:</strong> {citizen.medicalProfile.medicalNotes || "None recorded"}</p>
    </> : <p>No medical profile recorded.</p>}
</div><div className="detail-section"><h4><Users size={15}/> Emergency contacts ({citizen.emergencyContacts?.length||0})</h4>{citizen.emergencyContacts?.length?citizen.emergencyContacts.map((c,i)=><p key={c.id||i}><strong>{c.name}</strong> Â· {c.phone} Â· {c.relationship||"Relationship not specified"}</p>):<p>No emergency contacts recorded.</p>}</div>
   <div className="detail-section"><h4><ShieldCheck size={15}/> Recent emergencies</h4>{citizen.recentEmergencies?.length?citizen.recentEmergencies.map(e=><div className="history-row" key={e.id}><div><strong>{e.referenceNumber}</strong><small>{label(e.type)} Â· {date(e.createdAt)}</small></div><span className={`status-pill status-${e.status?.toLowerCase()}`}>{label(e.status)}</span></div>):<p>No emergency history.</p>}</div>
   <p className="muted-copy">This backend currently provides read-only citizen administration. Edit, delete and account-disable actions are not available.</p>
  </>}</section></div>}
 </div>;
}

