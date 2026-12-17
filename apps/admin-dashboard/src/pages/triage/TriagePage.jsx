import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, Search, HeartPulse, ShieldAlert } from "lucide-react";
import { adminService } from "../../services/admin.service";

const classify = (assessment) => {
  if (!assessment) return { level: "REVIEW", label: "Manual review", reason: "No structured assessment is available." };
  const urgent = assessment.immediateDanger === true || assessment.severeBleeding === true || assessment.breathingNormally === false || assessment.patientConscious === false;
  if (urgent) return { level: "P1", label: "Immediate review", reason: "One or more urgent warning signs were reported." };
  const known = [assessment.patientConscious, assessment.breathingNormally, assessment.severeBleeding, assessment.immediateDanger].some(v => v !== null && v !== undefined);
  if (!known) return { level: "REVIEW", label: "Manual review", reason: "Assessment answers are incomplete." };
  return { level: "P2", label: "Dispatcher review", reason: "No listed urgent warning sign was reported; dispatcher must assess priority." };
};

const nice = (value) => String(value || "Not recorded").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const date = value => value ? new Date(value).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function TriagePage() {
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const result = await adminService.getEmergencies({ page: 1, limit: 100 });
      setRows(result.emergencies || []);
    } catch (e) { setError(e.message || "Unable to load triage queue."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = async (id) => {
    setError("");
    try {
      const result = await adminService.getEmergency(id);
      setSelected(result.emergency || result);
    } catch (e) { setError(e.message || "Unable to load emergency details."); }
  };

  const filtered = rows.filter(row => [row.referenceNumber, row.type, row.status, row.patient?.name, row.citizen?.fullName].join(" ").toLowerCase().includes(search.toLowerCase()));
  const detail = selected?.emergency || selected;
  const assessment = detail?.assessment;
  const priority = classify(assessment);

  return <div className="module-page">
    <div className="module-heading">
      <div><span className="eyebrow">DISPATCH SUPPORT</span><h2>Smart triage</h2><p>Rule-based warning-sign review using the assessment already submitted with each SOS.</p></div>
      <button className="secondary-button" onClick={load} disabled={loading}><RefreshCw size={15}/> Refresh</button>
    </div>
    <div className="module-notice"><ShieldAlert size={16}/> Advisory only. This is not a diagnosis or clinically validated prediction. A dispatcher must make every final decision.</div>
    {error && <div className="module-alert"><AlertTriangle size={16}/>{error}</div>}
    <div className="module-toolbar">
      <div className="search-field"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search reference, patient or emergency type"/></div>
      <span className="result-count">{filtered.length} emergencies</span>
    </div>
    <section className="module-card table-card"><div className="table-scroll"><table className="data-table">
      <thead><tr><th>Reference</th><th>Emergency</th><th>Patient</th><th>Status</th><th>Advisory</th><th>Reported</th><th></th></tr></thead>
      <tbody>{loading ? <tr><td className="table-state" colSpan="7">Loading triage queue…</td></tr> : filtered.length ? filtered.map(row => {
        const result = classify(row.assessment);
        return <tr key={row.id}><td><strong>{row.referenceNumber}</strong></td><td>{nice(row.type)}</td><td>{row.patient?.name || row.citizen?.fullName || "Not recorded"}</td><td>{nice(row.status)}</td><td><span className={`status-pill ${result.level === "P1" ? "status-cancelled" : result.level === "P2" ? "status-under_review" : "status-submitted"}`}>{result.label}</span></td><td>{date(row.createdAt)}</td><td><button className="secondary-button" onClick={()=>open(row.id)}>Review</button></td></tr>;
      }) : <tr><td className="table-state" colSpan="7">No emergency records found.</td></tr>}</tbody>
    </table></div></section>
    {detail && <section className="module-card detail-modal" style={{position:"relative",width:"100%",maxHeight:"none"}}>
      <header><div><span className="eyebrow">EMERGENCY REVIEW</span><h3>{detail.referenceNumber || "Emergency details"}</h3></div><button className="secondary-button" onClick={()=>setSelected(null)}>Close</button></header>
      <div className="detail-grid"><div><small>Type</small><strong>{nice(detail.type)}</strong></div><div><small>Current status</small><strong>{nice(detail.status)}</strong></div><div><small>Patient</small><strong>{detail.patient?.name || detail.citizen?.fullName || "Not recorded"}</strong></div><div><small>Received</small><strong>{date(detail.createdAt)}</strong></div></div>
      <div className="detail-section"><h4><HeartPulse size={16}/> Assessment answers</h4>
        {assessment ? <div className="detail-grid">
          <div><small>Patient conscious</small><strong>{assessment.patientConscious == null ? "Not answered" : assessment.patientConscious ? "Yes" : "No"}</strong></div>
          <div><small>Breathing normally</small><strong>{assessment.breathingNormally == null ? "Not answered" : assessment.breathingNormally ? "Yes" : "No"}</strong></div>
          <div><small>Severe bleeding</small><strong>{assessment.severeBleeding == null ? "Not answered" : assessment.severeBleeding ? "Yes" : "No"}</strong></div>
          <div><small>Immediate danger</small><strong>{assessment.immediateDanger == null ? "Not answered" : assessment.immediateDanger ? "Yes" : "No"}</strong></div>
        </div> : <p className="muted-copy">No structured assessment was submitted.</p>}
        {assessment?.additionalDetails && <p>{assessment.additionalDetails}</p>}
      </div>
      <div className="detail-section"><h4><AlertTriangle size={16}/> Rule advisory · {priority.label}</h4><p>{priority.reason}</p><p className="muted-copy">No priority is automatically saved or assigned. Dispatcher review and the existing emergency workflow remain authoritative.</p></div>
    </section>}
  </div>;
}
