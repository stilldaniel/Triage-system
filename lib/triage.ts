export type Recommendation='contact'|'nurture'|'disqualify';
export type Signal={label:string;detail:string;positive:boolean};
export type Lead={key:string;lead_id:string;name:string;email:string;company:string;employees:string;website:string;title:string;source:string;monthly_budget:string;notes:string;score:number;recommendation:Recommendation;reason:string;signals:Signal[]};
export type ProcessResult={leads:Lead[];summary:{processed:number;contact:number;nurture:number;disqualify:number;removed:number}};

const clean=(v:unknown)=>String(v??'').trim();
const lower=(v:string)=>v.toLowerCase();
function nums(s:string){return [...s.matchAll(/\d+(?:\.\d+)?/g)].map(m=>Number(m[0]));}
function budget(v:string){const s=lower(v).replace(/[$,]/g,'').trim(); if(!s||/tbd|depends|unknown|not sure|no budget/.test(s))return null; const n=nums(s); if(!n.length)return null; let x=n.slice(0,2).reduce((a,b)=>a+b,0)/Math.min(2,n.length); if(/k/.test(s))x*=1000; return x;}
function employees(v:string){const n=nums(v); if(!n.length)return null; return n.slice(0,2).reduce((a,b)=>a+b,0)/Math.min(2,n.length);}
function isBad(r:Record<string,string>){const all=Object.values(r).map(clean).join(' ').toLowerCase(); return !clean(r.lead_id)&&!clean(r.email)&&!clean(r.name) || /^(test|asdf)$/.test(clean(r.title).toLowerCase()) || /won \$1,000,000|click here to claim|spam/.test(all) || /^lead_id$/i.test(clean(r.lead_id));}
function emailKey(v:string){return lower(v).replace(/\s|\[at\]|\(at\)/g,'@').replace(/\[dot\]|\(dot\)/g,'.');}

export function cleanAndScore(rows:Record<string,string>[]):ProcessResult{
  const cleaned=rows.filter(r=>!isBad(r));
  const seen=new Set<string>(); const unique:Record<string,string>[]=[];
  // Duplicate submissions are identified by normalized email + company. Keep the earliest row when dates are available.
  for(const r of cleaned){const email=emailKey(clean(r.email)); const company=lower(clean(r.company)); const key=email?`${email}|${company}`:''; if(key&&seen.has(key))continue; if(key)seen.add(key); unique.push(r);}
  const leads=unique.map(toLead).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  return {leads,summary:{processed:leads.length,contact:leads.filter(x=>x.recommendation==='contact').length,nurture:leads.filter(x=>x.recommendation==='nurture').length,disqualify:leads.filter(x=>x.recommendation==='disqualify').length,removed:rows.length-leads.length}};
}
function toLead(r:Record<string,string>):Lead{
 const notes=clean(r.notes), n=lower(notes), title=clean(r.title), t=lower(title), emp=employees(clean(r.employees)), bud=budget(clean(r.monthly_budget));
 const signals:Signal[]=[]; let intent=0,fit=0,authority=0,budgetScore=0,urgency=0;
 const pain=/(automating|automation|automate|manual|workflow|lead routing|follow-up|follow ups|qualif|crm|copy-pasting|summariz|ai service)/.test(n);
 const strongIntent=/(comparing|evaluating|pilot|ready to|want it automated|approved|decision in|shortlist)/.test(n);
 if(pain){intent+=18;signals.push({label:'Clear automation pain',detail:'The notes describe a concrete workflow or repetitive problem.',positive:true});}
 if(strongIntent){intent+=12;signals.push({label:'Active buying intent',detail:'The lead is comparing options, planning a pilot, or moving toward a decision.',positive:true});}
 if(!pain&&!strongIntent){signals.push({label:'Weak buying signal',detail:'Notes do not contain a clear, active automation need.',positive:false});}
 if(/agency|marketing|growth|revops|revenue ops/.test(n)){fit+=25;signals.push({label:'Strong business fit',detail:'The lead operates in a marketing/growth/agency-oriented context.',positive:true});}
 else if(emp!==null&&emp>=10){fit+=15;signals.push({label:'Potential business fit',detail:'Company size suggests a meaningful operational use case.',positive:true});}
 else {fit+=8;signals.push({label:'Limited fit evidence',detail:'The available company information does not strongly match the target profile.',positive:false});}
 if(/ceo|founder|owner|coo|head|vp |director|managing|partner/.test(t)){authority=15;signals.push({label:'Decision authority',detail:'Title indicates senior ownership or operational decision-making responsibility.',positive:true});}
 else if(/manager|cto|marketing/.test(t)){authority=9;signals.push({label:'Relevant operator',detail:'Title suggests involvement but not necessarily final authority.',positive:true});}
 else {authority=4;signals.push({label:'Authority unclear',detail:'The title does not clearly indicate buying authority.',positive:false});}
 if(bud!==null){if(bud>=8000)budgetScore=20; else if(bud>=5000)budgetScore=16; else if(bud>0)budgetScore=8; else budgetScore=0; if(budgetScore>=16)signals.push({label:'Meaningful budget',detail:`Parsed monthly budget is approximately $${Math.round(bud).toLocaleString()}.`,positive:true}); else if(bud>0)signals.push({label:'Limited budget',detail:`Parsed monthly budget is approximately $${Math.round(bud).toLocaleString()}.`,positive:false});}
 else {budgetScore=7;signals.push({label:'Budget not confirmed',detail:'No reliable numeric monthly budget was available.',positive:false});}
 if(/asap|immediately|this month|next 2 weeks|next two weeks|urgent|ready to pilot/.test(n)){urgency=10;signals.push({label:'Near-term timing',detail:'The lead indicates an immediate or near-term start.',positive:true});}
 else if(/about a month|next month|decision in/.test(n)){urgency=6;signals.push({label:'Defined timeline',detail:'The lead has a stated future decision window.',positive:true});}
 else urgency=2;
 const explicitNo=/(not looking to buy|not a direct buyer|not buying|not looking to purchase|just learning|free template|looking for a role|student)/.test(n);
 const spam=/won \$1,000,000|click here to claim/.test(n);
 if(explicitNo){signals.push({label:'Explicit non-buyer signal',detail:'The notes indicate the person is not currently a buyer.',positive:false}); return make(r,0,'disqualify','Explicit non-buyer signal',signals);}
 if(spam)return make(r,0,'disqualify','Spam or promotional submission',signals);
 const score=Math.min(100,intent+fit+authority+budgetScore+urgency);
 const highConfidence = score >= 85 || (score >= 80 && /budget approved/.test(n) && (/asap|immediately|this month|next 2 weeks|next two weeks|urgent|ready to pilot/.test(n) || /i make the call|decision is mine/.test(n)));
 let recommendation:Recommendation=highConfidence?'contact':score>=50?'nurture':'disqualify';
 const reason=recommendation==='contact'?'Strong fit with active intent and enough commercial evidence to justify immediate outreach.':recommendation==='nurture'?'Relevant potential, but intent, budget, authority or timing needs further development.':'Insufficient fit or buying evidence for active sales follow-up.';
 return make(r,score,recommendation,reason,signals);
}
function make(r:Record<string,string>,score:number,recommendation:Recommendation,reason:string,signals:Signal[]):Lead{return {key:`${clean(r.lead_id)}|${clean(r.email)}|${clean(r.company)}`,lead_id:clean(r.lead_id),name:clean(r.name),email:clean(r.email),company:clean(r.company),employees:clean(r.employees),website:clean(r.website),title:clean(r.title),source:clean(r.source),monthly_budget:clean(r.monthly_budget),notes:clean(r.notes),score,recommendation,reason,signals};}
