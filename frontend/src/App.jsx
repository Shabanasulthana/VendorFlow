import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Building2, CalendarDays,
  Check, CheckCircle2, ChevronDown, CircleDollarSign, Clock3, Download,
  Filter, LayoutDashboard, LifeBuoy, MoreHorizontal, Plus, Search,
  Settings2, ShieldCheck, Trash2, Users, X, Pencil, RefreshCw
} from 'lucide-react';

const url = import.meta.env.VITE_SUPABASE_URL;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && anon ? createClient(url, anon) : null;
const money = (value, currency='INR') => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency, maximumFractionDigits: 0
}).format(Number(value || 0));
const dateLabel = (value) => value ? new Date(value + 'T00:00:00').toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : 'Not set';
const blank = { name:'', category:'Software', email:'', contract_value:'', currency:'INR', renewal_date:'', status:'pending', notes:'' };

function App() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  async function load() {
    if (!supabase) { setError('Add your Supabase URL and anon key to frontend environment variables.'); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase.from('vendors').select('*').order('created_at', { ascending:false });
    if (error) setError(error.message); else { setVendors(data || []); setError(''); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);
  function notify(message) { setToast(message); setTimeout(() => setToast(''), 2800); }
  function openAdd() { setEditing(null); setForm(blank); setModal(true); }
  function openEdit(v) { setEditing(v); setForm({ ...v, contract_value:String(v.contract_value ?? '') }); setModal(true); }

  async function save(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(), category: form.category || 'Other',
      email: form.email || null, contract_value: Number(form.contract_value || 0),
      currency: form.currency || 'INR', renewal_date: form.renewal_date || null,
      status: form.status, notes: form.notes || null, updated_at: new Date().toISOString()
    };
    const result = editing
      ? await supabase.from('vendors').update(payload).eq('id', editing.id)
      : await supabase.from('vendors').insert(payload);
    setSaving(false);
    if (result.error) { notify(result.error.message); return; }
    setModal(false); notify(editing ? 'Vendor updated successfully' : 'Vendor added successfully'); load();
  }
  async function remove(v) {
    if (!confirm(`Delete ${v.name}? This cannot be undone.`)) return;
    const { error } = await supabase.from('vendors').delete().eq('id', v.id);
    if (error) notify(error.message); else { notify('Vendor deleted'); load(); }
  }
  async function changeStatus(v, status) {
    const { error } = await supabase.from('vendors').update({ status, updated_at:new Date().toISOString() }).eq('id', v.id);
    if (error) notify(error.message); else { notify(`Vendor marked ${status}`); load(); }
  }

  const filtered = useMemo(() => vendors.filter(v => {
    const matchesSearch = `${v.name} ${v.category} ${v.email || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (filter === 'all' || v.status === filter);
  }), [vendors, search, filter]);
  const pending = vendors.filter(v => v.status === 'pending').length;
  const approved = vendors.filter(v => v.status === 'approved').length;
  const totalValue = vendors.reduce((sum,v) => sum + Number(v.contract_value || 0), 0);
  const today = new Date().toISOString().slice(0,10);
  const soon = new Date(Date.now() + 30*86400000).toISOString().slice(0,10);
  const upcoming = vendors.filter(v => v.renewal_date && v.renewal_date >= today && v.renewal_date <= soon).length;
  const overdue = vendors.filter(v => v.renewal_date && v.renewal_date < today).length;

  function exportCsv() {
    const cols = ['name','category','email','contract_value','currency','renewal_date','status','notes'];
    const csv = [cols.join(','), ...filtered.map(v => cols.map(c => `"${String(v[c] ?? '').replaceAll('"','""')}"`).join(','))].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv'})); a.download='vendorflow-vendors.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">V</div><span>vendorflow</span></div>
      <div className="workspace"><div className="workspace-icon">AC</div><div><b>Acme Corporation</b><small>Workspace</small></div><ChevronDown size={15}/></div>
      <div className="nav-label">WORKSPACE</div>
      <nav><a className="active"><LayoutDashboard size={18}/> Overview</a><a onClick={()=>{setFilter('all');document.getElementById('vendors')?.scrollIntoView({behavior:'smooth'});}}><Building2 size={18}/> Vendors <span>{vendors.length}</span></a><a onClick={()=>setFilter('pending')}><ShieldCheck size={18}/> Approvals <span>{pending}</span></a><a onClick={()=>{setSearch('');setFilter('all');}}><CalendarDays size={18}/> Renewals</a></nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><LifeBuoy size={17}/></div><b>Need a hand?</b><p>Visit our help center for tips and guidance.</p><a href="mailto:support@vendorflow.example">Get support ↗</a></div><a className="settings"><Settings2 size={18}/> Settings</a><div className="profile"><div className="avatar">AS</div><div><b>Alex Smith</b><small>Workspace admin</small></div><MoreHorizontal size={18}/></div></div>
    </aside>

    <main className="main">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <b>Overview</b></div><div className="top-actions"><span className="live-dot">● Live workspace</span><button className="icon-btn" title="Notifications"><Bell size={18}/></button><div className="avatar small">AS</div></div></header>
      <section className="page-heading"><div><div className="eyebrow">SUNDAY, {new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'long',year:'numeric'}).toUpperCase()}</div><h1>Good morning, Alex <span>✦</span></h1><p>Here's what's happening with your vendors today.</p></div><button className="primary" onClick={openAdd}><Plus size={17}/> Add vendor</button></section>

      {error && <div className="error-banner">{error}</div>}
      <section className="stats">
        <Stat icon={<Building2/>} label="Total vendors" value={vendors.length} foot="Across all categories" color="blue"/>
        <Stat icon={<Clock3/>} label="Pending approvals" value={pending} foot="Awaiting your review" color="amber"/>
        <Stat icon={<CalendarDays/>} label="Renewals in 30 days" value={upcoming} foot={overdue ? `${overdue} overdue renewal(s)` : 'No overdue renewals'} color="purple"/>
        <Stat icon={<CircleDollarSign/>} label="Total contract value" value={money(totalValue)} foot={`${approved} approved vendors`} color="green"/>
      </section>

      <section className="insight-row">
        <div className="insight-card"><div className="insight-icon purple-bg"><CalendarDays size={18}/></div><div><b>Renewal watch</b><p>{upcoming ? `${upcoming} contract(s) renew within the next 30 days.` : 'No contracts renew in the next 30 days.'}</p></div><span className="insight-link" onClick={()=>setSearch('')}>View dates →</span></div>
        <div className="insight-card"><div className="insight-icon green-bg"><Activity size={18}/></div><div><b>Vendor health</b><p>{approved} of {vendors.length} vendors are approved and active.</p></div><span className="health-pill">{vendors.length ? Math.round(approved/vendors.length*100) : 0}% approved</span></div>
      </section>

      <section className="vendor-section" id="vendors">
        <div className="section-head"><div><h2>Vendor directory</h2><p>Manage your vendor relationships in one place.</p></div><button className="outline" onClick={exportCsv}><Download size={16}/> Export</button></div>
        <div className="toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search vendors, categories..."/></div><div className="filters"><Filter size={16}/>{['all','pending','approved','rejected'].map(x=><button key={x} className={filter===x?'selected':''} onClick={()=>setFilter(x)}>{x==='all'?'All':x[0].toUpperCase()+x.slice(1)}</button>)}</div><button className="icon-btn refresh" onClick={load} title="Refresh"><RefreshCw size={17}/></button></div>
        <div className="table-wrap"><table><thead><tr><th>VENDOR</th><th>CATEGORY</th><th>CONTRACT VALUE</th><th>RENEWAL DATE</th><th>STATUS</th><th></th></tr></thead><tbody>
          {loading ? <tr><td colSpan="6" className="empty">Loading vendor records...</td></tr> : filtered.length===0 ? <tr><td colSpan="6" className="empty">No vendors found. Add your first vendor to get started.</td></tr> : filtered.map(v=><tr key={v.id}>
            <td><div className="vendor-cell"><div className="vendor-logo">{v.name.slice(0,1).toUpperCase()}</div><div><b>{v.name}</b><small>{v.email || 'No email provided'}</small></div></div></td>
            <td><span className="category">{v.category}</span></td><td className="amount">{money(v.contract_value,v.currency)}</td>
            <td><div className="date-cell">{dateLabel(v.renewal_date)}{v.renewal_date && v.renewal_date < today && <small className="overdue">Overdue</small>}</div></td>
            <td><Status status={v.status}/></td>
            <td><div className="row-actions"><button title="Edit vendor" onClick={()=>openEdit(v)}><Pencil size={15}/></button><select aria-label={`Change ${v.name} status`} value={v.status} onChange={e=>changeStatus(v,e.target.value)}><option value="pending">Pending</option><option value="approved">Approve</option><option value="rejected">Reject</option></select><button title="Delete vendor" onClick={()=>remove(v)}><Trash2 size={15}/></button></div></td>
          </tr>)}
        </tbody></table></div>
        <div className="table-footer"><span>Showing <b>{filtered.length}</b> of <b>{vendors.length}</b> vendors</span><span>Synced with database <CheckCircle2 size={14}/></span></div>
      </section>
      <footer className="footer"><span>© 2026 VendorFlow</span><span>Built for better vendor operations</span><span className="footer-status"><i/> All systems operational</span></footer>
    </main>

    {modal && <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false);}}><form className="modal" onSubmit={save}><div className="modal-head"><div><h2>{editing?'Edit vendor':'Add a vendor'}</h2><p>Enter the vendor's business and contract details.</p></div><button type="button" className="icon-btn" onClick={()=>setModal(false)}><X size={19}/></button></div>
      <label>Vendor name *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Acme Technologies"/></label>
      <div className="form-grid"><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{['Software','Professional Services','Office Supplies','IT & Infrastructure','Marketing','Logistics','Other'].map(x=><option>{x}</option>)}</select></label><label>Contact email<input type="email" value={form.email||''} onChange={e=>setForm({...form,email:e.target.value})} placeholder="name@company.com"/></label></div>
      <div className="form-grid"><label>Contract value<input type="number" min="0" value={form.contract_value} onChange={e=>setForm({...form,contract_value:e.target.value})} placeholder="240000"/></label><label>Currency<select value={form.currency} onChange={e=>setForm({...form,currency:e.target.value})}><option>INR</option><option>USD</option><option>EUR</option><option>GBP</option></select></label></div>
      <div className="form-grid"><label>Renewal date<input type="date" value={form.renewal_date||''} onChange={e=>setForm({...form,renewal_date:e.target.value})}/></label><label>Approval status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></label></div>
      <label>Notes<textarea rows="3" value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})} placeholder="Additional details..."/></label>
      <div className="modal-actions"><button type="button" className="outline" onClick={()=>setModal(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?'Saving...':editing?'Save changes':'Create vendor'}</button></div>
    </form></div>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>;
}

function Stat({icon,label,value,foot,color}) {
  return <div className="stat-card"><div className={`stat-icon ${color}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-foot">{foot}</div></div>;
}
function Status({status}) {
  const config = {approved:['Approved','approved'],pending:['Pending','pending'],rejected:['Rejected','rejected']}[status] || ['Unknown','pending'];
  return <span className={`status ${config[1]}`}><i/>{config[0]}</span>;
}

export default App;