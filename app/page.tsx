'use client';

import { useMemo, useState } from 'react';
import Papa, { ParseResult } from 'papaparse';
import { cleanAndScore, Lead, ProcessResult } from '../lib/triage';

const demo: Lead[] = [];

export default function Home() {
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [selected, setSelected] = useState<Lead | null>(null);
  const [filter, setFilter] = useState<'all'|'contact'|'nurture'|'disqualify'>('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  function handleFile(file?: File) {
    if (!file) return;
    setError('');
    Papa.parse<Record<string,string>>(file, { header:true, skipEmptyLines:true, complete: (results: ParseResult<Record<string, string>>) => {
      const { data } = results;
      try { const r = cleanAndScore(data); setResult(r); setSelected(null); }
      catch (e) { setError(e instanceof Error ? e.message : 'Could not process this file.'); }
    }, error: () => setError('Could not read this CSV file.') });
  }

  const visible = useMemo(() => {
    if (!result) return [];
    const q = query.toLowerCase().trim();
    return result.leads.filter(l => (filter==='all' || l.recommendation===filter) && (!q || `${l.name} ${l.company} ${l.email}`.toLowerCase().includes(q))).slice(0, 200);
  }, [result, filter, query]);

  function exportCsv() {
    if (!result) return;
    const rows = result.leads.map(l => ({lead_id:l.lead_id,name:l.name,email:l.email,company:l.company,title:l.title,score:l.score,recommendation:l.recommendation,reason:l.reason}));
    const csv = Papa.unparse(rows);
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download='qualified-leads.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  return <main className="shell">
    <header className="topbar"><div><div className="eyebrow">AI AUTOMATION · LEAD OPERATIONS</div><h1>Lead Triage</h1><p>Turn a messy lead export into an explainable, prioritized pipeline.</p></div>{result && <button className="secondary" onClick={exportCsv}>Export results</button>}</header>

    {!result ? <section className="heroCard">
      <div className="uploadIcon">↑</div><h2>Upload a lead export</h2><p>CSV files are cleaned, deduplicated, scored and ranked locally in your browser.</p>
      <label className="upload"><input type="file" accept=".csv,text/csv" onChange={e=>handleFile(e.target.files?.[0])}/><span>Choose CSV file</span></label>
      <div className="privacy"><b>Private by design</b><span>Your uploaded data stays in this browser. No external AI API is required.</span></div>
      {error && <div className="error">{error}</div>}
      <div className="method"><b>Qualification model</b><div className="chips"><span>Intent 30</span><span>Fit 25</span><span>Budget 20</span><span>Authority 15</span><span>Urgency 10</span></div><small>Contact now: 85+ or high-confidence 80+ · Nurture: 50–84 · Disqualify: &lt; 50</small></div>
    </section> : <>
      <section className="stats">
        <Stat label="Processed" value={result.summary.processed}/><Stat label="Contact now" value={result.summary.contact} tone="green"/><Stat label="Nurture" value={result.summary.nurture} tone="amber"/><Stat label="Disqualified" value={result.summary.disqualify} tone="red"/>
      </section>
      <section className="toolbar"><div className="tabs">{[['all','All'],['contact','Contact now'],['nurture','Nurture'],['disqualify','Disqualified']].map(([k,v])=><button key={k} className={filter===k?'active':''} onClick={()=>setFilter(k as typeof filter)}>{v}</button>)}</div><input className="search" placeholder="Search name, company or email…" value={query} onChange={e=>setQuery(e.target.value)}/><label className="replace"><input type="file" accept=".csv,text/csv" onChange={e=>handleFile(e.target.files?.[0])}/>Replace CSV</label></section>
      <section className="contentGrid"><div className="tableCard"><div className="tableHead"><div><h2>Prioritized leads</h2><span>{visible.length} shown · ranked by score</span></div></div><div className="tableWrap"><table><thead><tr><th>Lead</th><th>Company</th><th>Score</th><th>Recommendation</th></tr></thead><tbody>{visible.map(l=><tr key={l.key} onClick={()=>setSelected(l)}><td><b>{l.name || 'Unknown'}</b><small>{l.title || 'Title unknown'}</small></td><td>{l.company || 'Unknown'}</td><td><span className="score">{l.score}</span></td><td><Badge value={l.recommendation}/></td></tr>)}</tbody></table></div></div>
      {selected ? <aside className="detail"><button className="close" onClick={()=>setSelected(null)}>×</button><Badge value={selected.recommendation}/><div className="detailScore">{selected.score}<small>/ 100</small></div><h2>{selected.name || 'Unknown lead'}</h2><p className="muted">{selected.title || 'Unknown title'} · {selected.company || 'Unknown company'}</p><div className="reason"><h3>Why this score?</h3>{selected.signals.map((s,i)=><div className={s.positive?'signal positive':'signal negative'} key={i}><span>{s.positive?'✓':'−'}</span><div><b>{s.label}</b><small>{s.detail}</small></div></div>)}</div><div className="notes"><h3>Original notes</h3><p>{selected.notes || 'No notes provided.'}</p></div></aside> : <aside className="detail empty"><div className="emptyIcon">↗</div><h3>Select a lead</h3><p>See the score breakdown, decision signals and original notes.</p></aside>}
      </section>
    </>}
  </main>
}
function Stat({label,value,tone}:{label:string,value:number,tone?:string}){return <div className={`stat ${tone||''}`}><span>{label}</span><b>{value}</b></div>}
function Badge({value}:{value:string}){return <span className={`badge ${value}`}>{value==='contact'?'Contact now':value==='nurture'?'Nurture':'Disqualified'}</span>}
