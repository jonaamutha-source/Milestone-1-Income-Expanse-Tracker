
const $ = id => document.getElementById(id);
let data = JSON.parse(localStorage.getItem("transactions")) || [];
let budgets = JSON.parse(localStorage.getItem("budgets")) || {};
let editing = null;

const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const month = () => $("month-filter").value;
const money = n => Number(n).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const safe = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const save = () => localStorage.setItem("transactions",JSON.stringify(data));

function render() {
    const list = data.filter(t=>t.date.startsWith(month()));
    const inc = list.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
    const exp = list.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
    $("income").textContent=money(inc);
    $("expense").textContent=money(exp);
    $("balance").textContent=money(inc-exp);
    $("transaction-count").textContent=`${list.length} transactions this month`;

    const budget=Number(budgets[month()])||0;
    $("budget-input").value=budget||"";
    $("budget-spent").textContent=`Spent: ${money(exp)}`;
    const pct=budget?exp/budget*100:0;
    $("budget-progress").style.width=Math.min(pct,100)+"%";
    $("budget-progress").style.background=pct>100?"var(--red)":"var(--green)";
    $("budget-status").textContent=!budget?"Set a budget to begin.":pct>100?`Over budget by ${money(exp-budget)}.`:`${pct.toFixed(1)}% of budget used.`;

    const cats={};
    list.filter(t=>t.type==="expense").forEach(t=>cats[t.category]=(cats[t.category]||0)+t.amount);
    const entries=Object.entries(cats).sort((a,b)=>b[1]-a[1]);
    const max=Math.max(1,...entries.map(e=>e[1]));
    $("category-chart").innerHTML=entries.length?entries.map(([name,value])=>`
        <div class="category-row"><div class="category-label"><span>${safe(name)}</span><b>${money(value)}</b></div>
        <div class="bar-track"><div class="bar" style="width:${value/max*100}%"></div></div></div>`).join(""):"No expenses this month.";

    let shown=list.filter(t=>( $("filter").value==="all" || t.type===$("filter").value ) &&
        (t.description+" "+t.category).toLowerCase().includes($("search-input").value.toLowerCase()));
    shown.sort((a,b)=>b.date.localeCompare(a.date));
    $("transaction-list").innerHTML=shown.map(t=>`
        <tr><td>${safe(t.description)}</td><td>${safe(t.category)}</td><td>${safe(t.date)}</td>
        <td><span class="tag">${t.type}</span></td>
        <td class="${t.type}">${t.type==="income"?"+":"-"}${money(t.amount)}</td>
        <td><button class="action" data-edit="${t.id}">✏️</button><button class="action" data-delete="${t.id}">🗑️</button></td></tr>`).join("");
    $("empty-state").style.display=shown.length?"none":"block";
}

function reset() {
    $("transaction-form").reset();
    $("date").value=today();
    editing=null;
    $("submit-btn").textContent="Add Transaction";
    $("cancel-btn").classList.add("hidden");
    $("form-heading").textContent="＋ Add Transaction";
}

$("transaction-form").addEventListener("submit",e=>{
    e.preventDefault();
    const description=$("description").value.trim();
    const amount=Number($("amount").value);
    if(!description||!Number.isFinite(amount)||amount<=0||!$("date").value) {
        $("form-message").textContent="Enter valid details.";
        return;
    }
    const item={id:editing??Date.now(),description,amount,type:$("type").value,category:$("category").value,date:$("date").value};
    if(editing!==null) data=data.map(t=>t.id===editing?item:t);
    else data.push(item);
    save();
    $("month-filter").value=item.date.slice(0,7);
    $("form-message").textContent="Transaction saved successfully!";
    reset();
    render();
});

$("transaction-list").addEventListener("click",e=>{
    const edit=e.target.dataset.edit, del=e.target.dataset.delete;
    if(edit) {
        const t=data.find(x=>x.id===Number(edit));
        if(!t)return;
        editing=t.id;
        ["description","amount","type","category","date"].forEach(k=>$(k).value=t[k]);
        $("submit-btn").textContent="Update Transaction";
        $("cancel-btn").classList.remove("hidden");
        $("form-heading").textContent="✏️ Edit Transaction";
        $("transaction-form").scrollIntoView({behavior:"smooth"});
    }
    if(del&&confirm("Delete this transaction?")) {
        data=data.filter(t=>t.id!==Number(del));
        save(); render();
    }
});

$("cancel-btn").addEventListener("click",reset);
["filter","search-input"].forEach(id=>$(id).addEventListener("input",render));
$("month-filter").addEventListener("change",render);

$("save-budget").addEventListener("click",()=>{
    const n=Number($("budget-input").value);
    if(!Number.isFinite(n)||n<=0)return alert("Enter a valid budget.");
    budgets[month()]=n;
    localStorage.setItem("budgets",JSON.stringify(budgets));
    render();
});

$("theme-btn").addEventListener("click",()=>{
    document.body.classList.toggle("dark");
    const dark=document.body.classList.contains("dark");
    localStorage.setItem("theme",dark?"dark":"light");
    $("theme-btn").textContent=dark?"☀️":"🌙";
});

$("export-btn").addEventListener("click",()=>{
    if(!data.length)return alert("No transactions to export.");
    const rows=[["Description","Amount","Type","Category","Date"],...data.map(t=>[t.description,t.amount,t.type,t.category,t.date])];
    const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv"}));
    const a=document.createElement("a");
    a.href=url;a.download="MoneyMate.csv";a.click();
    URL.revokeObjectURL(url);
});

$("month-filter").value=today().slice(0,7);
$("date").value=today();
if(localStorage.getItem("theme")==="dark") {
    document.body.classList.add("dark");
    $("theme-btn").textContent="☀️";
}
render();
