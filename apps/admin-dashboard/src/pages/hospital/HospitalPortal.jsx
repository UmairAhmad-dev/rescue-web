import { useCallback, useEffect, useState } from "react";
import { Activity, Building2, LogOut, RefreshCw, CheckCircle2, XCircle, Clock3, BedDouble } from "lucide-react";
import { API_BASE_URL } from "../../services/api";

const TOKEN_KEY = "rescue_hospital_token";
const USER_KEY = "rescue_hospital_user";

async function request(path, token, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || "GET",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.success === false) throw new Error(result?.error?.message || result?.message || `Request failed (${response.status})`);
  return result?.data ?? result;
}

const pretty = value => String(value || "—").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
const date = value => value ? new Date(value).toLocaleString() : "—";

export default function HospitalPortal() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; } });
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState(null);
  const [handovers, setHandovers] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [totalBeds, setTotalBeds] = useState("0");
  const [availableBeds, setAvailableBeds] = useState("0");

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY);
    setToken(null); setUser(null); setProfile(null); setHandovers([]);
  };

  const load = useCallback(async currentToken => {
    setLoading(true); setError("");
    try {
      const [p, h] = await Promise.all([
        request("/hospital/profile", currentToken),
        request("/hospital/handovers", currentToken),
      ]);
      setProfile(p); setTotalBeds(String(p.totalBeds ?? 0)); setAvailableBeds(String(p.availableBeds ?? 0)); setHandovers(Array.isArray(h) ? h : []);
    } catch (e) {
      setError(e.message);
      if (/token|session|authentication/i.test(e.message)) logout();
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (token) load(token); }, [token, load]);

  const login = async event => {
    event.preventDefault(); setLoading(true); setError("");
    try {
      const result = await request("/auth/hospital/login", null, { method: "POST", body: { identifier, password } });
      if (!result?.token || result?.user?.role !== "HOSPITAL" || !result?.user?.hospitalMembership) throw new Error("This account is not linked to a hospital.");
      localStorage.setItem(TOKEN_KEY, result.token); localStorage.setItem(USER_KEY, JSON.stringify(result.user));
      setToken(result.token); setUser(result.user); setPassword("");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const saveCapacity = async event => {
    event.preventDefault(); setError(""); setNotice("");
    try {
      await request("/hospital/capacity", token, { method: "PATCH", body: { totalBeds: Number(totalBeds), availableBeds: Number(availableBeds) } });
      setNotice("Bed capacity updated."); await load(token);
    } catch (e) { setError(e.message); }
  };

  const update = async (id, status) => {
    setError(""); setNotice("");
    try {
      await request(`/hospital/handovers/${id}/status`, token, { method: "PATCH", body: { status } });
      setNotice(`Handover marked ${pretty(status).toLowerCase()}.`);
      await load(token);
    } catch (e) { setError(e.message); }
  };

  if (!token) return <div style={{minHeight:"100vh",display:"grid",placeItems:"center",background:"#f3f6fa",padding:20,fontFamily:"Inter,Arial,sans-serif"}}>
    <form onSubmit={login} style={{width:"min(430px,100%)",background:"#fff",padding:32,borderRadius:18,boxShadow:"0 12px 45px #17233512",display:"grid",gap:16}}>
      <div style={{display:"flex",alignItems:"center",gap:12,color:"#c63e49"}}><Activity size={30}/><div><strong style={{display:"block",color:"#172335",fontSize:18}}>RESCUE-IQ</strong><small style={{color:"#7b8796",letterSpacing:1}}>HOSPITAL PORTAL</small></div></div>
      <div><h1 style={{fontSize:24,margin:"12px 0 5px",color:"#172335"}}>Hospital staff sign in</h1><p style={{margin:0,color:"#7b8796",fontSize:13}}>Use the hospital account provided by your system administrator.</p></div>
      {error && <p role="alert" style={{margin:0,padding:11,background:"#fff0f0",color:"#b8323b",borderRadius:8,fontSize:13}}>{error}</p>}
      <label style={{display:"grid",gap:7,fontSize:12,fontWeight:700,color:"#526174"}}>Email or phone<input required value={identifier} onChange={e=>setIdentifier(e.target.value)} autoComplete="username" style={fieldStyle}/></label>
      <label style={{display:"grid",gap:7,fontSize:12,fontWeight:700,color:"#526174"}}>Password<input required type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" style={fieldStyle}/></label>
      <button disabled={loading} style={primaryStyle}>{loading ? "Signing in…" : "Sign in to hospital portal"}</button>
      <small style={{color:"#8994a2",textAlign:"center"}}>Hospital staff access is separate from the Rescue-IQ Admin Panel.</small>
    </form>
  </div>;

  const shown = filter === "ALL" ? handovers : handovers.filter(item => item.status === filter);
  return <div style={{minHeight:"100vh",background:"#f4f6f9",fontFamily:"Inter,Arial,sans-serif",color:"#243247"}}>
    <header style={{background:"#fff",borderBottom:"1px solid #e5eaf0",padding:"16px clamp(16px,4vw,48px)",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
      <div style={{display:"flex",alignItems:"center",gap:11}}><div style={{background:"#fff0f0",padding:10,borderRadius:10,color:"#c63e49"}}><Building2/></div><div><strong style={{display:"block"}}>RESCUE-IQ Hospital Portal</strong><small style={{color:"#8793a2"}}>{profile?.name || "Hospital workspace"}</small></div></div>
      <button onClick={logout} style={secondaryStyle}><LogOut size={15}/> Sign out</button>
    </header>
    <main style={{maxWidth:1200,margin:"0 auto",padding:"28px clamp(16px,4vw,36px)",display:"grid",gap:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><div><small style={{color:"#c63e49",fontWeight:800,letterSpacing:1}}>HOSPITAL WORKSPACE</small><h1 style={{margin:"5px 0",fontSize:27}}>Emergency handovers</h1><p style={{margin:0,color:"#8793a2",fontSize:13}}>Review and respond to emergencies assigned to your hospital.</p></div><button onClick={()=>load(token)} disabled={loading} style={secondaryStyle}><RefreshCw size={15}/> Refresh</button></div>
      {error && <div role="alert" style={{padding:13,background:"#fff0f0",color:"#b8323b",borderRadius:9}}>{error}</div>}
      {notice && <div style={{padding:13,background:"#edf9f1",color:"#247447",borderRadius:9}}>{notice}</div>}
      <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
        <Stat icon={<Building2/>} label="Hospital" value={profile?.name || "—"}/>
        <Stat icon={<BedDouble/>} label="Available beds" value={profile ? `${profile.availableBeds} / ${profile.totalBeds}` : "—"}/>
        <Stat icon={<Clock3/>} label="Total handovers" value={profile?.handoverCount ?? handovers.length}/>
      </section>
      <form onSubmit={saveCapacity} style={{background:"#fff",border:"1px solid #e8edf2",borderRadius:12,padding:16,display:"flex",alignItems:"end",gap:12,flexWrap:"wrap"}}>
        <div style={{flex:"1 1 150px"}}><label style={{display:"grid",gap:6,fontSize:12,color:"#687589"}}>Total beds<input type="number" min="0" max="100000" required value={totalBeds} onChange={e=>setTotalBeds(e.target.value)} style={fieldStyle}/></label></div>
        <div style={{flex:"1 1 150px"}}><label style={{display:"grid",gap:6,fontSize:12,color:"#687589"}}>Available beds<input type="number" min="0" max="100000" required value={availableBeds} onChange={e=>setAvailableBeds(e.target.value)} style={fieldStyle}/></label></div>
        <button style={primaryStyle} disabled={loading}>Update bed capacity</button>
      </form>
      <section style={{background:"#fff",border:"1px solid #e8edf2",borderRadius:13,overflow:"hidden"}}>
        <div style={{padding:15,display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap",borderBottom:"1px solid #edf0f4"}}><strong>Assigned emergencies</strong><select value={filter} onChange={e=>setFilter(e.target.value)} style={{...fieldStyle,width:180}}><option value="ALL">All handovers</option><option value="PENDING">Pending</option><option value="ACCEPTED">Accepted</option><option value="REJECTED">Rejected</option><option value="COMPLETED">Completed</option></select></div>
        {loading ? <p style={{padding:30,textAlign:"center",color:"#8793a2"}}>Loading hospital records…</p> : shown.length === 0 ? <p style={{padding:35,textAlign:"center",color:"#8793a2"}}>No assigned handovers found.</p> : <div style={{display:"grid",gap:0}}>
          {shown.map(item => <article key={item.id} style={{padding:18,borderBottom:"1px solid #edf0f4",display:"grid",gap:12}}>
            <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}><div><strong>{item.emergency?.referenceNumber}</strong><span style={{marginLeft:9,fontSize:12,color:"#6f7c8e"}}>{pretty(item.emergency?.type)}</span></div><span style={{fontSize:11,fontWeight:800,color:item.status==="PENDING"?"#a96b18":"#526174"}}>{pretty(item.status)}</span></div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,fontSize:12}}><Info label="Patient" value={item.emergency?.patient?.name}/><Info label="Age" value={item.emergency?.patient?.age}/><Info label="Phone" value={item.emergency?.patient?.phone}/><Info label="Affected count" value={item.emergency?.affectedCount}/><Info label="Assigned" value={date(item.assignedAt)}/><Info label="Location" value={item.emergency?.location?.address || (item.emergency?.location ? `${item.emergency.location.latitude}, ${item.emergency.location.longitude}` : "Not provided")}/></div>
            {item.emergency?.assessment && <div style={{background:"#f8fafc",padding:12,borderRadius:8,fontSize:12}}><strong>Reported assessment</strong><p style={{margin:"7px 0 0",color:"#687589"}}>Conscious: {item.emergency.assessment.patientConscious == null ? "Unknown" : item.emergency.assessment.patientConscious ? "Yes" : "No"} · Breathing normally: {item.emergency.assessment.breathingNormally == null ? "Unknown" : item.emergency.assessment.breathingNormally ? "Yes" : "No"} · Severe bleeding: {item.emergency.assessment.severeBleeding == null ? "Unknown" : item.emergency.assessment.severeBleeding ? "Yes" : "No"} · Immediate danger: {item.emergency.assessment.immediateDanger == null ? "Unknown" : item.emergency.assessment.immediateDanger ? "Yes" : "No"}</p></div>}
            {item.emergency?.medicalInfoConsent && item.emergency?.medicalSnapshot && <div style={{fontSize:12,background:"#f8fafc",padding:12,borderRadius:8}}><strong>Medical information (consent recorded)</strong><pre style={{whiteSpace:"pre-wrap",fontFamily:"inherit",color:"#687589"}}>{JSON.stringify(item.emergency.medicalSnapshot,null,2)}</pre></div>}
            {item.hospitalNote && <p style={{margin:0,fontSize:12,color:"#687589"}}>Hospital note: {item.hospitalNote}</p>}
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>{item.status==="PENDING" && <><button onClick={()=>update(item.id,"ACCEPTED")} style={primaryStyle}><CheckCircle2 size={15}/> Accept</button><button onClick={()=>update(item.id,"REJECTED")} style={secondaryStyle}><XCircle size={15}/> Reject</button></>}{item.status==="ACCEPTED" && <button onClick={()=>update(item.id,"COMPLETED")} style={primaryStyle}><CheckCircle2 size={15}/> Mark completed</button>}</div>
          </article>)}
        </div>}
      </section>
    </main>
  </div>;
}

function Stat({icon,label,value}) { return <div style={{background:"#fff",border:"1px solid #e8edf2",borderRadius:12,padding:16,display:"grid",gap:9}}><span style={{color:"#c63e49"}}>{icon}</span><small style={{color:"#8793a2"}}>{label}</small><strong style={{fontSize:18}}>{value}</strong></div>; }
function Info({label,value}) { return <div><small style={{display:"block",color:"#8793a2",marginBottom:4}}>{label}</small><strong style={{fontWeight:600}}>{value ?? "—"}</strong></div>; }
const fieldStyle={height:42,border:"1px solid #dfe5ec",borderRadius:8,padding:"0 11px",fontSize:13,background:"#fff",width:"100%",boxSizing:"border-box"};
const primaryStyle={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,minHeight:38,padding:"0 13px",border:0,borderRadius:8,background:"#c63e49",color:"#fff",fontWeight:700,cursor:"pointer"};
const secondaryStyle={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,minHeight:38,padding:"0 13px",border:"1px solid #dfe5ec",borderRadius:8,background:"#fff",color:"#526174",fontWeight:700,cursor:"pointer"};
