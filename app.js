import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const SUPABASE_URL = "https://boroytbohktoelzsaefh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJvcm95dGJvaGt0b2VsenNhZWZoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY0MjI0NTIsImV4cCI6MjExMTk5ODQ1Mn0.qHpdilygVCoOmXaRyAk61sK9JGjlRofgsfJL2xQGpFg";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const root = document.querySelector("#app");
let dashboardData = null;
let withdrawals = [];
let currentPage = "overview";
let currentFilter = "all";

const money = n => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(n||0));
const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date = v => v ? new Date(v).toLocaleString("en-NG",{dateStyle:"medium",timeStyle:"short"}) : "—";
const methodName = m => m === "binance_bep20" ? "USDT · BEP20" : "Nigerian bank transfer";
const statusName = s => String(s||"pending").replaceAll("_"," ");

async function api(action, extra={}) {
  const {data,error}=await supabase.functions.invoke("admin-portal-api",{body:{action,...extra}});
  if(error) throw new Error(data?.error || error.message || "Request failed.");
  if(!data?.ok) throw new Error(data?.error || "The request could not be completed.");
  return data;
}
function loginView(message="") {
  root.innerHTML=`<main class="auth-wrap"><section class="auth-card"><div class="brand-mark">M</div><p class="eyebrow">MRLEO DIGITAL</p><h1>Admin Portal</h1><p class="muted">Sign in with the administrator account assigned by the owner.</p><form id="login-form"><label for="email">Email address</label><input id="email" type="email" autocomplete="username" placeholder="admin@example.com" required><label for="password">Password</label><input id="password" type="password" autocomplete="current-password" placeholder="Enter your password" required><button class="primary" type="submit">Sign in <span>→</span></button><p id="login-error" class="error" role="alert">${esc(message)}</p></form><p class="footnote">Access is invitation-only. Public registration is disabled.</p></section></main>`;
  document.querySelector("#login-form").addEventListener("submit",async e=>{
    e.preventDefault();const btn=e.currentTarget.querySelector("button"),error=document.querySelector("#login-error");
    btn.disabled=true;btn.textContent="Signing in…";error.textContent="";
    const {error:err}=await supabase.auth.signInWithPassword({email:document.querySelector("#email").value.trim(),password:document.querySelector("#password").value});
    if(err){error.textContent=err.message;btn.disabled=false;btn.innerHTML='Sign in <span>→</span>';return;}
    await loadDashboard();
  });
}
async function loadDashboard() {
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){loginView();return;}
  root.innerHTML='<div class="loading">Loading secure admin dashboard…</div>';
  try { dashboardData=await api("overview"); renderShell(); renderOverview(); }
  catch(e){await supabase.auth.signOut();loginView(e.message);}
}
function renderShell(){
  const admin=dashboardData.admin||{};
  root.innerHTML=`<div class="shell"><div class="menu-backdrop" id="menu-backdrop"></div><aside class="sidebar" id="admin-sidebar"><div class="side-brand"><button class="drawer-close" id="drawer-close" aria-label="Close menu">×</button><div class="brand-mark">M</div>MRLEO DIGITAL</div><div class="nav-label">WORKSPACE</div><button class="nav-item active" data-page="overview">▦ &nbsp; Overview</button><button class="nav-item" data-page="withdrawals">↗ &nbsp; Withdrawals</button><div class="side-bottom"><div class="user-mini">${esc(admin.name||"Administrator")}<br>${esc(admin.email||"")}<br><span class="role-mini">${esc(admin.role||"subadmin")}</span></div><button class="logout" id="logout">↪ &nbsp; Sign out</button></div></aside><main class="main"><header class="topbar"><div class="topbar-left"><button class="menu-toggle" id="menu-toggle" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button><div><h1 id="page-title">Admin overview</h1><p id="page-subtitle">Operational summary for MRLEO DIGITAL</p></div></div><span class="admin-pill">● ${esc(admin.role==="owner"?"Owner access":"Admin access")}</span></header><div id="page-content"></div></main></div>`;
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));
  document.querySelector("#logout").addEventListener("click",async()=>{await supabase.auth.signOut();loginView();});
  const sidebar=document.querySelector("#admin-sidebar"),backdrop=document.querySelector("#menu-backdrop"),toggle=document.querySelector("#menu-toggle");
  const close=()=>{sidebar.classList.remove("open");backdrop.classList.remove("show");toggle.setAttribute("aria-expanded","false");};
  toggle.addEventListener("click",()=>{sidebar.classList.toggle("open");backdrop.classList.toggle("show");toggle.setAttribute("aria-expanded",String(sidebar.classList.contains("open")));});
  backdrop.addEventListener("click",close);document.querySelector("#drawer-close").addEventListener("click",close);
}
function navigate(page){
  currentPage=page;
  document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  document.querySelector("#page-title").textContent=page==="withdrawals"?"Withdrawals":"Admin overview";
  document.querySelector("#page-subtitle").textContent=page==="withdrawals"?"Review customer payout requests":"Operational summary for MRLEO DIGITAL";
  if(page==="withdrawals") loadWithdrawals(); else renderOverview();
  document.querySelector("#admin-sidebar").classList.remove("open");document.querySelector("#menu-backdrop").classList.remove("show");
}
function renderOverview(){
  const s=dashboardData.stats||{};
  document.querySelector("#page-content").innerHTML=`<section class="stats"><article class="stat"><span>Registered users</span><strong>${Number(s.users||0).toLocaleString()}</strong></article><article class="stat"><span>Pending withdrawals</span><strong>${Number(s.pending||0).toLocaleString()}</strong></article><article class="stat"><span>Paid withdrawals</span><strong>${Number(s.paid||0).toLocaleString()}</strong></article><article class="stat"><span>Rejected withdrawals</span><strong>${Number(s.rejected||0).toLocaleString()}</strong></article></section><section class="panel"><div class="panel-head"><h2>Recent withdrawal activity</h2><button class="secondary compact" id="view-withdrawals">View all requests →</button></div><div class="table-wrap"><table><thead><tr><th>Customer</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr></thead><tbody>${(dashboardData.requests||[]).map(r=>`<tr><td>${esc(r.username)}</td><td>${money(r.amount)}</td><td>${esc(methodName(r.method))}</td><td><span class="status ${esc(r.status)}">${esc(statusName(r.status))}</span></td><td>${date(r.created_at)}</td></tr>`).join("")||'<tr><td colspan="5" class="empty">No withdrawal requests yet.</td></tr>'}</tbody></table></div><p class="notice">Admin access is limited to withdrawal operations. Owner-only controls remain protected in the Owner Portal.</p></section>`;
  document.querySelector("#view-withdrawals").addEventListener("click",()=>navigate("withdrawals"));
}
async function loadWithdrawals(){
  const panel=document.querySelector("#page-content");panel.innerHTML='<div class="loading">Loading withdrawal requests…</div>';
  try{const data=await api("listWithdrawals");withdrawals=data.withdrawals||[];renderWithdrawals();}
  catch(e){panel.innerHTML=`<section class="panel"><p class="error">${esc(e.message)}</p><button class="secondary" id="retry">Try again</button></section>`;document.querySelector("#retry").addEventListener("click",loadWithdrawals);}
}
function renderWithdrawals(){
  const filtered=currentFilter==="all"?withdrawals:withdrawals.filter(w=>w.status===currentFilter);
  document.querySelector("#page-content").innerHTML=`<section class="panel"><div class="panel-head"><div><h2>Withdrawal requests</h2><p class="muted panel-subtitle">Review payout details and update request status.</p></div><button class="secondary compact" id="refresh-withdrawals">↻ Refresh</button></div><div class="filter-row">${["all","pending","approved","paid","rejected"].map(f=>`<button class="filter-chip ${currentFilter===f?"selected":""}" data-filter="${f}">${f==="all"?"All":statusName(f)} <span>${f==="all"?withdrawals.length:withdrawals.filter(w=>w.status===f).length}</span></button>`).join("")}</div><div class="withdrawal-list">${filtered.map(w=>withdrawalCard(w)).join("")||'<div class="empty">No requests in this category.</div>'}</div></section>`;
  document.querySelector("#refresh-withdrawals").addEventListener("click",loadWithdrawals);
  document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{currentFilter=b.dataset.filter;renderWithdrawals();}));
  document.querySelectorAll("[data-review]").forEach(b=>b.addEventListener("click",()=>reviewRequest(b.dataset.review,b.dataset.status)));
}
function payoutDetails(w){
  const d=w.payout_details||{};
  const items=w.method==="binance_bep20"
    ? [["Network","BEP20"],["Wallet address",d.address||d.wallet_address||d.binance_address||"Not provided"]]
    : [["Bank",d.bank_name||d.bank||"Not provided"],["Account name",d.account_name||d.name||"Not provided"],["Account number",d.account_number||d.account_no||"Not provided"]];
  return items.map(([k,v])=>`<div class="detail-item"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("");
}
function withdrawalCard(w){
  const c=w.customer||{};
  const canReview=w.status==="pending",canPay=w.status==="approved";
  return `<article class="withdraw-card"><div class="withdraw-head"><div><strong>${esc(c.username||c.full_name||"Customer")}</strong><p>${esc(c.email||"")} · ${date(w.created_at)}</p></div><span class="status ${esc(w.status)}">${esc(statusName(w.status))}</span></div><div class="withdraw-summary"><strong>${money(w.amount)}</strong><span>${esc(methodName(w.method))}</span></div><div class="payout-details">${payoutDetails(w)}</div>${w.admin_note?`<p class="admin-note">Previous note: ${esc(w.admin_note)}</p>`:""}<div class="withdraw-actions">${canReview?`<button class="approve" data-review="${w.id}" data-status="approved">Approve</button><button class="reject" data-review="${w.id}" data-status="rejected">Reject</button>`:""}${canPay?`<button class="approve" data-review="${w.id}" data-status="paid">Mark as paid</button>`:""}${!canReview&&!canPay?'<span class="muted">No further action available</span>':""}</div></article>`;
}
async function reviewRequest(id,status){
  const label=status==="paid"?"mark this withdrawal as paid":status==="approved"?"approve this withdrawal":"reject this withdrawal";
  if(!confirm(`Are you sure you want to ${label}?`))return;
  const note=prompt("Add an optional staff note (leave blank if none):")||"";
  try{await api("reviewWithdrawal",{withdrawal_id:id,status,admin_note:note});await loadWithdrawals();}
  catch(e){alert(e.message);}
}
supabase.auth.onAuthStateChange((_event,session)=>{if(!session)loginView();});
loadDashboard();
