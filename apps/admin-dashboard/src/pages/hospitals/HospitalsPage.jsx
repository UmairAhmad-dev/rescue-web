import { useEffect, useState } from "react";
import { Building2, RefreshCw, Plus, Send, AlertTriangle } from "lucide-react";
import { adminService } from "../../services/admin.service";

const empty = { name:"", code:"", address:"", phone:"", email:"", password:"" };

export default function HospitalsPage() {
  const [hospitals,setHospitals] = useState([]);
  const [form,setForm] = useState(empty);
  const [emergencyId,setEmergencyId] = useState("");
  const [hospitalId,setHospitalId] = useState("");
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try { const data = await adminService.getHospitals(); setHospitals(Array.isArray(data) ? data : []); }
    catch(e) { setError(e.message || "Unable to load hospitals."); }
    finally { setLoading(false); }
  };
  useEffect(()=>{load();},[]);

  const create = async event => {
    event.preventDefault(); setLoading(true); setError(""); setNotice("");
    try {
      const result = await adminService.createHospital(form);
      setNotice(`Created ${result.hospital?.name || form.name}. Initial staff login: ${result.staffAccount?.email || form.email}`);
      setForm(empty); await load();
    } catch(e) { setError(e.message || "Unable to create hospital."); }
    finally { setLoading(false); }
  };

  const assign = async event => {
    event.preventDefault(); setLoading(true); setError(""); setNotice("");
    try {
      await adminService.assignHospitalHandover(emergencyId.trim(),hospitalId);
      setNotice("Emergency handover assigned successfully.");
      setEmergencyId("");
    } catch(e) { setError(e.message || "Unable to assign emergency."); }
    finally { setLoading(false); }
  };

  const update=(key,value)=>setForm(old=>({...old,[key]:value}));
  return <div className="module-page">
    <div className="module-heading"><div><span className="eyebrow">HOSPITAL NETWORK</span><h2>Hospital management</h2><p>Create hospital staff access and assign emergency handovers.</p></div><button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button></div>
    {error && <div className="module-alert"><AlertTriangle size={16}/>{error}</div>}
    {notice && <div className="module-notice">{notice}</div>}
    <div className="article-grid">
      <section className="module-card" style={{padding:18}}>
        <h3 style={{marginTop:0}}>Register a hospital</h3>
        <p className="muted-copy">Creates the hospital profile and its first hospital administrator account. Share the password securely.</p>
        <form className="article-form" onSubmit={create}>
          <label>Hospital name<input required value={form.name} onChange={e=>update("name",e.target.value)}/></label>
          <label>Unique hospital code<input required value={form.code} onChange={e=>update("code",e.target.value)} placeholder="e.g. SWL-GH"/></label>
          <label>Address<input required value={form.address} onChange={e=>update("address",e.target.value)}/></label>
          <div className="form-row"><label>Contact phone<input required value={form.phone} onChange={e=>update("phone",e.target.value)}/></label><label>Contact email<input type="email" required value={form.email} onChange={e=>update("email",e.target.value)}/></label></div>
          <label>Initial staff password<input type="password" minLength="8" maxLength="72" required value={form.password} onChange={e=>update("password",e.target.value)}/></label>
          <button className="primary-button" disabled={loading}><Plus size={15}/> Create hospital and login</button>
        </form>
      </section>
      <section className="module-card" style={{padding:18}}>
        <h3 style={{marginTop:0}}>Assign emergency handover</h3>
        <p className="muted-copy">Use the emergency ID from the Emergency Management detail view. Each emergency can have one hospital handover.</p>
        <form className="article-form" onSubmit={assign}>
          <label>Emergency reference or ID<input required value={emergencyId} onChange={e=>setEmergencyId(e.target.value)} placeholder="e.g. RESCUE-2026-0001"/></label>
          <label>Receiving hospital<select required value={hospitalId} onChange={e=>setHospitalId(e.target.value)}><option value="">Select hospital</option>{hospitals.map(h=><option key={h.id} value={h.id}>{h.name} ({h.code})</option>)}</select></label>
          <button className="primary-button" disabled={loading || !hospitals.length}><Send size={15}/> Assign handover</button>
        </form>
      </section>
    </div>
    <section className="module-card table-card">
      <div className="card-heading" style={{padding:16,margin:0}}><div><h3>Registered hospitals</h3><p>{hospitals.length} active hospital(s)</p></div><Building2 size={19}/></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Hospital</th><th>Code</th><th>Address</th><th>Phone</th><th>Available beds</th></tr></thead><tbody>
        {loading && !hospitals.length ? <tr><td className="table-state" colSpan="5">Loading…</td></tr> : hospitals.length ? hospitals.map(h=><tr key={h.id}><td><strong>{h.name}</strong></td><td>{h.code}</td><td>{h.address}</td><td>{h.phone || "—"}</td><td>{h.availableBeds} / {h.totalBeds}</td></tr>) : <tr><td className="table-state" colSpan="5">No hospitals registered yet.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}
