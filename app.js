{
const API="https://script.google.com/macros/s/AKfycbxyK9V2hS5vSg_SxDXlornlx87cGz132dbqmhzrD3fImkN6avYoQBTjoe_vWulJ4Alnxw/exec";
const AV={
 "2026-12-18":[["15:30","17:30"]],"2026-12-19":[["08:30","13:30"]],"2026-12-20":[["08:30","12:00"]],
 "2026-12-21":[["08:30","13:30"]],"2026-12-22":[["09:00","12:00"]],"2026-12-23":[["08:30","13:30"]],
 "2026-12-26":[["09:00","13:30"]],"2026-12-27":[["09:00","13:30"]],"2026-12-28":[["09:00","13:30"]],
 "2026-12-29":[["09:00","13:30"]],"2026-12-30":[["08:30","13:30"]],"2027-01-02":[["08:30","12:00"]]
};
const DOW=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],MON=["January","February","March","April","May","June","July","August","September","October","November","December"];
const SLOT=30;
const toMin=t=>{const[h,m]=t.split(":").map(Number);return h*60+m};
const fmt=m=>{let h=Math.floor(m/60),mm=m%60,ap=h>=12?"PM":"AM";h=h%12||12;return h+":"+String(mm).padStart(2,"0")+" "+ap};
const pd=n=>String(n).padStart(2,"0");
const parse=s=>{const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const key=dt=>dt.getFullYear()+"-"+pd(dt.getMonth()+1)+"-"+pd(dt.getDate());
const DAYS={},SLOTS={};
for(const[date,ranges]of Object.entries(AV)){
  const dt=parse(date),slots=[];
  for(const[a,b]of ranges)for(let m=toMin(a);m+SLOT<=toMin(b);m+=SLOT){const id=date+"T"+pd(Math.floor(m/60))+pd(m%60);slots.push(id);SLOTS[id]={id,date,start:m}}
  slots.forEach((id,i)=>SLOTS[id].next=slots[i+1]&&SLOTS[slots[i+1]].start===SLOTS[id].start+SLOT?slots[i+1]:null);
  DAYS[date]={date,dt,slots,name:DOW[dt.getDay()]+", "+MON[dt.getMonth()]+" "+dt.getDate(),short:DOW[dt.getDay()].slice(0,3)+" "+MON[dt.getMonth()].slice(0,3)+" "+dt.getDate()};
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=id=>document.getElementById(id);

let len=1,cur=Object.keys(DAYS)[0],picks=[],booked=new Set(),busy=false,ready=false;
let unlocked=false,pin="",admin={};

const picked=()=>new Set(picks.flatMap(p=>p.ids));
const idsFor=sid=>len===1?[sid]:(SLOTS[sid].next?[sid,SLOTS[sid].next]:null);
const freeStarts=date=>DAYS[date].slots.filter(s=>{const ids=idsFor(s);return ids&&ids.every(i=>!booked.has(i))});

async function getJSON(params){
  const r=await fetch(API+"?"+new URLSearchParams(params),{cache:"no-store"});
  return r.json();
}
async function postJSON(body){
  const r=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)});
  return r.json();
}

function renderCal(){
  const first=new Date(2026,11,13),last=new Date(2027,0,2);
  let h=DOW.map(d=>`<div class="dow">${d[0]}</div>`).join("");
  for(let dt=new Date(first);dt<=last;dt.setDate(dt.getDate()+1)){
    const k=key(dt),d=DAYS[k],mon=dt.getDate()===1?`<span class="mon">Jan</span>`:"";
    if(!d){h+=`<div class="cell">${mon}<b>${dt.getDate()}</b></div>`;continue}
    const n=freeStarts(k).length;
    h+=`<button class="cell ${n?"av":"full"}" data-d="${k}" aria-pressed="${k===cur}" aria-label="${esc(d.name)}, ${n?n+" open":"full"}">${mon}<b>${dt.getDate()}</b><small>${n?n+" open":"Full"}</small></button>`;
  }
  $("cal").innerHTML=h;
}

function render(){
  renderCal();
  document.querySelectorAll("#len button").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.len===len)));
  const d=DAYS[cur],pk=picked();
  $("dayTitle").textContent=d.name;
  $("lenTag").textContent=len===1?"30-minute lessons":"1-hour lessons";
  $("slots").innerHTML=d.slots.map(sid=>{
    const s=SLOTS[sid];
    if(booked.has(sid))return`<button class="slot taken" disabled>${fmt(s.start)}<small>Booked</small></button>`;
    const ids=idsFor(sid),own=picks.find(p=>p.start===sid);
    if(own)return`<button class="slot sel" data-s="${sid}" aria-pressed="true">${fmt(s.start)} – ${fmt(s.start+SLOT*own.len)}<small>Selected</small></button>`;
    if(pk.has(sid))return`<button class="slot sel" data-s="${sid}" aria-pressed="true">${fmt(s.start)}<small>Part of your pick</small></button>`;
    if(!ids||ids.some(i=>booked.has(i)))return`<button class="slot taken" disabled>${fmt(s.start)}<small>Too short for 1 hr</small></button>`;
    return`<button class="slot" data-s="${sid}" aria-pressed="false">${fmt(s.start)} – ${fmt(s.start+SLOT*len)}<small>${len===1?"30 min":"1 hour"} · Open</small></button>`;
  }).join("");
  const open=freeStarts(cur).length;
  $("daySub").textContent=open?`Available ${fmt(SLOTS[d.slots[0]].start)} – ${fmt(SLOTS[d.slots.at(-1)].start+SLOT)} Pacific time. Tap a start time.`:"This day is all booked. Try another day.";

  if(unlocked){
    const groups={};
    for(const[sid,r]of Object.entries(admin)){if(!SLOTS[sid])continue;(groups[r.group]=groups[r.group]||{r,ids:[]}).ids.push(sid)}
    const list=Object.values(groups).sort((a,b)=>a.r.group<b.r.group?-1:1);
    $("allList").innerHTML=list.map(x=>{const s=SLOTS[x.r.group]||SLOTS[x.ids[0]],mins=x.r.len||x.ids.length*SLOT;
      return`<li><div><div class="when">${esc(DAYS[s.date].short)} · ${fmt(s.start)} – ${fmt(s.start+mins)}<span class="pill">${mins===60?"1 hour":mins+" min"}</span></div>
      <div class="who">${esc(x.r.dancer)} · parent: ${esc(x.r.parent)}</div>
      <div class="who">${esc(x.r.email)} · ${esc(x.r.phone)}</div>${x.r.note?`<div class="who">Note: ${esc(x.r.note)}</div>`:""}</div>
      <button class="cancel" data-g="${esc(x.r.group)}">Cancel</button></li>`}).join("");
    $("allEmpty").textContent=list.length?"":"No bookings yet.";
  }else{$("allList").innerHTML="";$("allEmpty").textContent=""}

  const n=picks.length;
  $("bar").classList.toggle("on",n>0);
  const mins=picks.reduce((a,p)=>a+p.len*SLOT,0);
  $("count").textContent=n+(n===1?" lesson":" lessons")+" selected · "+(mins%60?mins+" min":mins/60+(mins===60?" hour":" hours"))+" total";
}

async function refresh(){
  try{
    const r=await getJSON({action:"list"});
    if(!r.ok)throw 0;
    booked=new Set(r.booked||[]);
    picks=picks.filter(p=>p.ids.every(i=>!booked.has(i)));
    ready=true;
    if(/Loading|Couldn't load/.test($("status").textContent))$("status").textContent="";
    if(unlocked)await loadAdmin();
    render();
  }catch(_){if(!ready)$("status").textContent="Couldn't load open times. Check your connection and reopen the link."}
}
async function loadAdmin(){
  const r=await getJSON({action:"admin",pin});
  if(r.ok)admin=r.bookings||{};
  return r.ok;
}

$("len").addEventListener("click",e=>{const b=e.target.closest("[data-len]");if(!b)return;len=+b.dataset.len;render()});
$("cal").addEventListener("click",e=>{const b=e.target.closest("[data-d]");if(!b)return;cur=b.dataset.d;render();$("dayTitle").scrollIntoView({behavior:"smooth",block:"start"})});
$("slots").addEventListener("click",e=>{
  const b=e.target.closest("[data-s]");if(!b)return;
  const sid=b.dataset.s,i=picks.findIndex(p=>p.ids.includes(sid));
  if(i>=0){picks.splice(i,1);render();return}
  const ids=idsFor(sid),pk=picked();
  if(!ids||ids.some(x=>booked.has(x)||pk.has(x)))return;
  picks.push({start:sid,ids,len});render();
});
$("clear").addEventListener("click",()=>{picks=[];render()});

$("ownerBtn").addEventListener("click",()=>{
  if(unlocked){unlocked=false;pin="";admin={};$("allPanel").hidden=true;$("ownerBtn").textContent="Owner view";render();return}
  const p=$("pinPanel");p.hidden=!p.hidden;$("pinMsg").textContent="";$("pinInput").value="";
  if(p.hidden)return;
  $("pinTitle").textContent="Owner login";$("pinHelp").textContent="Enter your PIN.";$("pinGo").textContent="Open";
  p.scrollIntoView({behavior:"smooth",block:"start"});$("pinInput").focus();
});
$("pinForm").addEventListener("submit",async e=>{
  e.preventDefault();const v=$("pinInput").value.trim();
  if(!/^[0-9]{4,8}$/.test(v)){$("pinMsg").textContent="Use 4 to 8 numbers.";return}
  $("pinMsg").textContent="Checking…";pin=v;
  try{
    if(!await loadAdmin()){pin="";$("pinMsg").textContent="Wrong PIN.";$("pinInput").value="";return}
  }catch(_){pin="";$("pinMsg").textContent="Couldn't connect. Try again.";return}
  unlocked=true;$("pinPanel").hidden=true;$("allPanel").hidden=false;$("ownerBtn").textContent="Close owner view";render();$("allPanel").scrollIntoView({behavior:"smooth",block:"start"});
});

$("form").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const f={dancer:$("dancer").value.trim(),parent:$("parent").value.trim(),email:$("email").value.trim(),phone:$("phone").value.trim(),note:$("note").value.trim().slice(0,500)};
  if(!f.dancer||!f.parent||!f.email||!f.phone||!picks.length)return;
  const want=picks.slice();
  busy=true;$("book").disabled=true;$("book").textContent="Booking…";
  try{
    const r=await postJSON({action:"book",lessons:want.map(p=>({start:p.start,len:p.len*SLOT})),...f});
    if(!r.ok&&r.error==="taken"){
      await refresh();
      $("status").textContent="Someone just booked "+(r.taken||[]).map(s=>DAYS[SLOTS[s].date].short+" "+fmt(SLOTS[s].start)).join(", ")+". Those were removed, so check your picks and tap Book again.";
      $("status").scrollIntoView({behavior:"smooth",block:"start"});
      return;
    }
    if(!r.ok)throw new Error(r.error||"error");
    want.forEach(p=>p.ids.forEach(i=>booked.add(i)));picks=[];
    showDone(want,f);$("status").textContent="";$("form").reset();
  }catch(err){
    $("status").textContent="That booking didn't go through. Please try again, or text Miss Sophia at 909-667-6162.";
    $("status").scrollIntoView({behavior:"smooth",block:"start"});
  }finally{busy=false;$("book").disabled=false;$("book").textContent="Book";render()}
});

document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-g]");if(!b||!unlocked)return;
  if(b.dataset.armed!=="1"){b.dataset.armed="1";b.textContent="Tap to confirm";setTimeout(()=>{if(b.isConnected){b.dataset.armed="";b.textContent="Cancel"}},4000);return}
  b.disabled=true;b.textContent="Cancelling…";
  try{
    const r=await postJSON({action:"cancel",pin,group:b.dataset.g});
    if(!r.ok)throw 0;
    const s=SLOTS[b.dataset.g];
    await refresh();
    $("ownerMsg").textContent="Cancelled "+DAYS[s.date].short+" at "+fmt(s.start)+". The parent was emailed and that time is open again.";
  }catch(_){$("ownerMsg").textContent="Couldn't cancel that one. Try again.";b.disabled=false;b.textContent="Cancel"}
});

function showDone(want,f){
  const lines=want.map(p=>{const s=SLOTS[p.start];return DAYS[s.date].name+", "+fmt(s.start)+" – "+fmt(s.start+p.len*SLOT)+" ("+(p.len===2?"1 hour":"30 min")+")"});
  $("doneText").textContent=f.dancer+" is booked for: "+lines.join("; ")+".";
  const gd=(date,m)=>date.replace(/-/g,"")+"T"+pd(Math.floor(m/60))+pd(m%60)+"00";
  $("calLinks").innerHTML=want.map((p,i)=>{const s=SLOTS[p.start];const url="https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent("Solo lesson with Miss Sophia - "+f.dancer)+"&dates="+gd(s.date,s.start)+"/"+gd(s.date,s.start+p.len*SLOT)+"&ctz=America/Los_Angeles&details="+encodeURIComponent("Questions: sjurbina11@gmail.com, 909-667-6162");return`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(lines[i])}</a>`}).join("");
  $("done").hidden=false;$("done").scrollIntoView({behavior:"smooth",block:"start"});
}

render();
refresh();
setInterval(()=>{if(!busy&&document.visibilityState==="visible")refresh()},20000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")refresh()});
}
