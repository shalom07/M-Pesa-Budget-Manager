const $ = (id) => document.getElementById(id);
const STORE_KEY = "mpesaManager.v1";
const today = new Date().toISOString().slice(0,10);
let state = loadState();

function loadState(){
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {transactions:[], budget:0, goals:[]}; }
  catch { return {transactions:[], budget:0, goals:[]}; }
}
function save(){ localStorage.setItem(STORE_KEY, JSON.stringify(state)); render(); }
function money(n){ return "KSh " + Number(n||0).toLocaleString("en-KE",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function shortMoney(n){ return "KSh " + Number(n||0).toLocaleString("en-KE",{maximumFractionDigits:0}); }
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function monthKey(d){return String(d||"").slice(0,7);}
function thisMonth(){return today.slice(0,7);}
function showToast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300);}
function openModal(id){$(id).classList.add("show");}
function closeModals(){document.querySelectorAll(".modal-backdrop").forEach(m=>m.classList.remove("show"));}
function totals(list=state.transactions){const income=list.filter(t=>t.type==="income").reduce((a,t)=>a+Number(t.amount),0);const expense=list.filter(t=>t.type==="expense").reduce((a,t)=>a+Number(t.amount),0);return {income,expense,balance:income-expense,flow:income-expense};}
function currentMonthExpenses(){return state.transactions.filter(t=>t.type==="expense"&&monthKey(t.date)===thisMonth()).reduce((a,t)=>a+Number(t.amount),0);}
function setPage(name){document.querySelectorAll(".page").forEach(p=>p.classList.remove("active"));$(name+"Page").classList.add("active");document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===name));$("pageCrumb").textContent=name.charAt(0).toUpperCase()+name.slice(1).replace("savings","Savings");$("sidebar").classList.remove("open");render();}
function render(){
  const t=totals();$("balanceValue").textContent=money(t.balance);$("incomeValue").textContent=money(t.income);$("expenseValue").textContent=money(t.expense);$("flowValue").textContent=money(t.flow);
  renderRecent();renderTransactions();renderBudget();renderChart();renderGoals();renderAnalytics();populateCategoryFilter();
}
function renderRecent(){
 const rows=[...state.transactions].sort((a,b)=>b.date.localeCompare(a.date)||b.created-b.created).slice(0,5);
 $("recentRows").innerHTML=rows.length?rows.map(t=>`<tr><td>${esc(t.name)}</td><td>${esc(t.category)}</td><td>${esc(t.date)}</td><td class="${t.type==="income"?"amount-income":"amount-expense"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td></tr>`).join(""):`<tr><td colspan="4" class="empty-row">No transactions yet. Add your first one.</td></tr>`;
}
function renderTransactions(){
 const q=($("searchInput")?.value||"").toLowerCase(),type=$("typeFilter")?.value||"all",cat=$("categoryFilter")?.value||"all";
 const rows=[...state.transactions].filter(t=>(type==="all"||t.type===type)&&(cat==="all"||t.category===cat)&&(`${t.name} ${t.category} ${t.note||""}`).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);
 $("transactionRows").innerHTML=rows.length?rows.map(t=>`<tr><td>${esc(t.name)}${t.note?`<div class="muted">${esc(t.note)}</div>`:""}</td><td>${t.type}</td><td>${esc(t.category)}</td><td>${esc(t.date)}</td><td class="${t.type==="income"?"amount-income":"amount-expense"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td><td><button class="action-btn" data-edit="${t.id}">Edit</button><button class="action-btn delete" data-delete="${t.id}">Delete</button></td></tr>`).join(""):`<tr><td colspan="6" class="empty-row">No matching transactions.</td></tr>`;
}
function renderBudget(){
 const spent=currentMonthExpenses(),limit=Number(state.budget||0),pct=limit?Math.min(100,spent/limit*100):0;
 $("budgetSpent").textContent=shortMoney(spent);$("budgetLimit").textContent="of "+shortMoney(limit);$("budgetProgress").style.width=pct+"%";$("budgetProgress").style.background=pct>=100?"#e46b72":pct>=80?"#e4ad55":"var(--green)";
 $("budgetNote").textContent=!limit?"Set a monthly budget to start tracking.":spent>limit?`You've exceeded your budget by ${shortMoney(spent-limit)}.`:`${shortMoney(limit-spent)} remaining this month.`;
 $("budgetPageLimit").textContent=shortMoney(limit);$("budgetPageSpent").textContent=shortMoney(spent);
 $("budgetHealth").innerHTML=limit?`<div class="health-row"><strong>${shortMoney(spent)} spent</strong><span>${Math.round(pct)}% of budget</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${pct>=100?"#e46b72":"var(--green)"}"></div></div><p class="budget-note">${spent>limit?"You are over your monthly limit.":shortMoney(limit-spent)+" left to spend this month."}</p>`:`<p class="muted">Set a budget to see your progress.</p>`;
 const cats={};state.transactions.filter(t=>t.type==="expense"&&monthKey(t.date)===thisMonth()).forEach(t=>cats[t.category]=(cats[t.category]||0)+Number(t.amount));
 const entries=Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,4);
 $("budgetCategories").innerHTML=entries.length?entries.map(([c,v])=>`<div class="budget-cat"><span>${esc(c)}</span><strong>${shortMoney(v)}</strong></div>`).join(""):`<span class="muted">No spending recorded yet.</span>`;
}
function renderChart(){
 const months=[];for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);months.push({key:d.toISOString().slice(0,7),label:d.toLocaleString("en",{month:"short"})});}
 const values=months.map(m=>{const a=state.transactions.filter(t=>monthKey(t.date)===m.key);return {...m,income:a.filter(t=>t.type==="income").reduce((s,t)=>s+Number(t.amount),0),expense:a.filter(t=>t.type==="expense").reduce((s,t)=>s+Number(t.amount),0)};});
 const max=Math.max(1,...values.flatMap(v=>[v.income,v.expense]));
 $("cashFlowChart").innerHTML=values.some(v=>v.income||v.expense)?values.map(v=>`<div class="bar-group"><div class="bar" title="Income: ${money(v.income)}" style="height:${Math.max(v.income?3:0,v.income/max*100)}%"></div><div class="bar expense" title="Expenses: ${money(v.expense)}" style="height:${Math.max(v.expense?3:0,v.expense/max*100)}%"></div><span class="bar-month">${v.label}</span></div>`).join(""):`<div class="empty-chart">Add transactions to see your cash flow.</div>`;
}
function renderGoals(){
 $("goalGrid").innerHTML=state.goals.length?state.goals.map(g=>{const pct=Math.min(100,g.saved/g.target*100);return `<article class="goal-card"><div class="goal-icon">◎</div><h3>${esc(g.name)}</h3><div class="goal-numbers"><strong>${shortMoney(g.saved)}</strong><span>of ${shortMoney(g.target)}</span></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><div class="goal-meta"><span>${Math.round(pct)}% complete</span><span>${shortMoney(Math.max(0,g.target-g.saved))} to go</span></div><div class="goal-actions"><button class="action-btn" data-contribute="${g.id}">＋ Add savings</button><button class="action-btn delete" data-goaldelete="${g.id}">Delete</button></div></article>`}).join(""):`<div class="panel empty-goals">No savings goals yet. Create one and give it a name.</div>`;
}
function renderAnalytics(){
 const ex=state.transactions.filter(t=>t.type==="expense"),sum=ex.reduce((a,t)=>a+Number(t.amount),0),largest=[...ex].sort((a,b)=>b.amount-a.amount)[0];
 $("averageExpense").textContent=money(ex.length?sum/ex.length:0);$("largestExpense").textContent=money(largest?.amount||0);$("largestExpenseName").textContent=largest?largest.name:"No expenses recorded";
 const cats={};ex.forEach(t=>cats[t.category]=(cats[t.category]||0)+Number(t.amount));const entries=Object.entries(cats).sort((a,b)=>b[1]-a[1]),max=entries[0]?.[1]||1;
 $("categoryAnalytics").innerHTML=entries.length?entries.map(([c,v])=>`<div class="category-line"><span>${esc(c)}</span><div class="category-track"><i style="width:${v/max*100}%"></i></div><strong>${shortMoney(v)}</strong></div>`).join(""):`<p class="muted">Add expenses to see your category breakdown.</p>`;
}
function populateCategoryFilter(){const sel=$("categoryFilter");if(!sel)return;const current=sel.value;const cats=[...new Set(state.transactions.map(t=>t.category))].sort();sel.innerHTML='<option value="all">All categories</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join("");sel.value=cats.includes(current)?current:"all";}
function resetTransactionForm(){ $("transactionForm").reset();$("editId").value="";$("txDate").value=today;$("transactionModalTitle").textContent="Add transaction";}
function openTransaction(id=null){
 resetTransactionForm();
 if(id){const t=state.transactions.find(x=>x.id===id);if(!t)return;$("editId").value=id;$("txName").value=t.name;$("txType").value=t.type;$("txAmount").value=t.amount;$("txCategory").value=t.category;$("txDate").value=t.date;$("txNote").value=t.note||"";$("transactionModalTitle").textContent="Edit transaction";}
 openModal("transactionModal");
}
$("transactionForm").addEventListener("submit",e=>{e.preventDefault();const id=$("editId").value;const tx={id:id||crypto.randomUUID(),name:$("txName").value.trim(),type:$("txType").value,amount:Number($("txAmount").value),category:$("txCategory").value,date:$("txDate").value,note:$("txNote").value.trim(),created:Date.now()};if(!tx.name||!tx.amount||tx.amount<=0||!tx.date)return;if(id){const i=state.transactions.findIndex(t=>t.id===id);state.transactions[i]={...state.transactions[i],...tx};}else state.transactions.push(tx);save();closeModals();showToast(id?"Transaction updated":"Transaction saved");});
$("budgetForm").addEventListener("submit",e=>{e.preventDefault();state.budget=Number($("budgetAmount").value);save();closeModals();showToast("Monthly budget saved");});
$("goalForm").addEventListener("submit",e=>{e.preventDefault();const target=Number($("goalTarget").value),saved=Number($("goalSaved").value||0);if(target<=0||saved<0)return;state.goals.push({id:crypto.randomUUID(),name:$("goalName").value.trim(),target,saved});save();closeModals();$("goalForm").reset();showToast("Savings goal created");});
document.addEventListener("click",e=>{
 const close=e.target.closest("[data-close]");if(close)closeModals();
 const edit=e.target.closest("[data-edit]");if(edit)openTransaction(edit.dataset.edit);
 const del=e.target.closest("[data-delete]");if(del){if(confirm("Delete this transaction?")){state.transactions=state.transactions.filter(t=>t.id!==del.dataset.delete);save();showToast("Transaction deleted");}}
 const gd=e.target.closest("[data-goaldelete]");if(gd){if(confirm("Delete this savings goal?")){state.goals=state.goals.filter(g=>g.id!==gd.dataset.goaldelete);save();}}
 const contrib=e.target.closest("[data-contribute]");if(contrib){const g=state.goals.find(x=>x.id===contrib.dataset.contribute);const n=Number(prompt(`How much would you like to add to ${g.name}? (KSh)`));if(n>0){g.saved+=n;save();showToast("Savings progress updated");}}
 const go=e.target.closest("[data-goto]");if(go)setPage(go.dataset.goto);
 const nav=e.target.closest("[data-page]");if(nav)setPage(nav.dataset.page);
});
$("addTransactionBtn").onclick=()=>openTransaction();$("addTransactionBtn2").onclick=()=>openTransaction();$("setBudgetBtn").onclick=()=>{$("budgetAmount").value=state.budget||"";openModal("budgetModal");};$("addGoalBtn").onclick=()=>openModal("goalModal");
$("searchInput").addEventListener("input",renderTransactions);$("typeFilter").addEventListener("change",renderTransactions);$("categoryFilter").addEventListener("change",renderTransactions);
$("themeBtn").onclick=()=>{document.body.classList.toggle("light-mode");localStorage.setItem("mpesaTheme",document.body.classList.contains("light-mode")?"dark":"light");};
$("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
$("settingsBtn").onclick=()=>showToast("Settings and statement import are coming in the next build.");
document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModals();}));
$("todayLabel").textContent=new Date().toLocaleDateString("en-KE",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
if(localStorage.getItem("mpesaTheme")==="dark")document.body.classList.add("light-mode");
render();
