"use strict";

// Local dates are calendar labels. Use UTC for arithmetic across DST boundaries.
function datePlus(date,offset){
  const d=new Date(date+"T00:00:00Z");
  if(!Number.isFinite(+d))return "";
  d.setUTCDate(d.getUTCDate()+offset);
  return d.toISOString().slice(0,10);
}
const weekday=date=>(new Date(date+"T00:00:00Z").getUTCDay()+6)%7;
const shortDate=date=>new Date(date+"T12:00:00").toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"});
const validKey=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,150}$/.test(v);
const client=id=>state.clients.find(c=>c.id===id);
const clientName=id=>client(id)?.name||(id?"Archived client":"Personal");
const assigned=id=>state.programs.filter(p=>p.clientId===id);
const forClient=id=>state.history.filter(h=>(h.clientId||"")===id);
const avatar=c=>c.photo?`<img class="avatar" src="${esc(c.photo)}" alt="">`:
  `<span class="avatar">${esc(c.name.trim().slice(0,2).toUpperCase())}</span>`;
const heading=(tag,title)=>`<div class="label">${esc(tag)}</div><h1>${esc(title)}</h1>`;
const btn=(label,action,style="secondary")=>`<button type="button" class="${style}" onclick="${esc(action)}">${esc(label)}</button>`;
const input=(title,key,value="",type="text",attrs="")=>`<label>${title}<input type="${type}" name="${key}" value="${esc(value)}" ${attrs}></label>`;
const memo=(title,key,value="")=>`<label>${title}<textarea name="${key}">${esc(value)}</textarea></label>`;
const formValues=form=>Object.fromEntries(new FormData(form));
const selectRows=(rows,current)=>rows.map(x=>`<option value="${esc(x.id)}" ${current===x.id?"selected":""}>${esc(x.name)}</option>`).join("");
const scheduleOn=date=>state.classes.filter(c=>c.date===date||(date>c.date&&c.repeat.includes(weekday(date))))
  .sort((a,b)=>a.time.localeCompare(b.time));
const scheduledDate=(w,p)=>datePlus(p.start,(w.week-1)*7+(7+days.indexOf(w.day)-weekday(p.start))%7);
const sessionsOn=date=>state.workouts.filter(w=>{
  const p=state.programs.find(p=>p.id===w.program);
  return p&&p.start&&scheduledDate(w,p)===date;
});
const attendance=id=>state.logs.filter(l=>l.present.includes(id));
const classDone=(c,date)=>state.logs.some(l=>l.classId===c.id&&l.date===date&&l.completed);
let focusDate="", personId="";
function openPlan(id){
  state.currentProgram=id;
  save();
  go("plans");
}
function dashboard(){
  const now=today(), date=focusDate||now, start=datePlus(date,-weekday(date));
  const week=Array.from({length:7},(_,i)=>datePlus(start,i));
  const logs=state.logs.filter(l=>week.includes(l.date));
  const count=state.history.filter(h=>week.includes(localDay(h.finished))).length;
  const missed=state.workouts.filter(w=>{
    const p=state.programs.find(p=>p.id===w.program);
    return p?.clientId&&p.start&&scheduledDate(w,p)<now&&
      !state.history.some(h=>h.workoutId===w.id)&&state.active?.workoutId!==w.id;
  });
  const due=state.clients.filter(c=>c.due&&c.due<=now);
  const classes=scheduleOn(date), workouts=sessionsOn(date);
  const live=state.live, active=state.active;
  const recent=state.workouts.slice().sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,3);
  return `<div class="row between">${heading(state.business,"Coach dashboard")}
    ${btn("Today","focusDate='';render()","secondary compact")}</div>
    <div class="row between"><button class="icon-btn" aria-label="Previous week" onclick="focusDate=datePlus('${date}',-7);render()">‹</button>
    <strong>${shortDate(date)} · ${date.slice(0,4)}</strong>
    <button class="icon-btn" aria-label="Next week" onclick="focusDate=datePlus('${date}',7);render()">›</button></div>
    <div class="week">${week.map((d,i)=>`<button onclick="focusDate='${d}';render()" aria-label="${shortDate(d)}" aria-pressed="${date===d}">
      <small>${days[i][0]}</small>${Number(d.slice(-2))}<i class="${scheduleOn(d).length+sessionsOn(d).length?"dot":""}"></i></button>`).join("")}</div>
    ${live?btn("Resume class · "+live.name,"go('live')","primary full"):""}
    ${active?btn("Resume · "+active.name+" · "+clientName(active.clientId),"go('train')","primary full"):""}
    <div class="workspace"><div>
    <div class="section-title">${now===date?"Today’s schedule":shortDate(date)}</div>
    ${classes.map(c=>classCard(c,date)).join("")}
    ${workouts.map(w=>{
      const p=state.programs.find(p=>p.id===w.program);
      const done=state.history.some(h=>h.workoutId===w.id);
      return `<section class="card"><div class="label">${esc(clientName(p.clientId))} · Week ${w.week}</div>
      <h2>${esc(w.name)}</h2><p class="muted">${esc(p.name)} · ${w.exercises.length} exercises</p>
      <div class="row">${btn(done?"Repeat":"Start workout",`startWorkout('${w.id}')`,"primary")}
      ${btn("Edit",`openWorkout('${w.id}')`)}${done?"✓ Logged":""}</div></section>`;
    }).join("")}
    ${classes.length+workouts.length?"":`<section class="card hero summit"><div class="label">Open schedule</div>
      <h2>Plan a session</h2><p class="muted">Schedule HIIT, a circuit or a one-on-one appointment.</p>
      ${btn("+ Schedule session",`editClass('','${date}')`,"primary full")}</section>`}
    <div class="grid">${btn("+ Client","editClient()")}${btn("+ Class",`editClass('','${date}')`)}
    ${btn("+ Workout","program()?newWorkout():newProgram()")}${btn("All classes","go('classes')")}</div>
    <div class="section-title">Recent workouts</div>
    ${recent.map(w=>`<button class="tile" onclick="openWorkout('${w.id}')">${esc(w.name)}<small>${esc(clientName(state.programs.find(p=>p.id===w.program)?.clientId))} ›</small></button>`).join("")||btn("+ Create Program","newProgram()","secondary full")}
    </div><div>
    <div class="section-title">Week of ${shortDate(start)}</div>
    <div class="grid">${[[state.clients.length,"Clients","clients"],[logs.length,"Classes","classes"],[logs.reduce((n,l)=>n+l.present.length,0),"Check-ins","classes"],[count,"Workouts","data"]].map(([v,k,to])=>
      `<button class="card metric" onclick="go('${to}')"><span class="stat">${v}</span><small>${k} ↗</small></button>`).join("")}</div>
    <div class="section-title">Needs attention</div>
    ${due.map(c=>btn(c.name+" · Review due "+c.due,`viewClient('${c.id}')`,"tile")).join("")}
    ${missed.map(w=>btn(clientName(state.programs.find(p=>p.id===w.program).clientId)+" · Missed "+w.name,`openWorkout('${w.id}')`,"tile")).join("")}
    ${active||live?'<p class="muted">Unfinished session above</p>':due.length+missed.length?"":'<p class="muted">No overdue assessments or open sessions.</p>'}
    <div class="section-title">Tools</div><div class="grid">
    ${btn("Progress","go('data')")}${btn("Exercise Library","go('library')")}
    ${btn("Calculators","go('data');$('rmWeight').scrollIntoView()")}${btn("Backup Data","backup()")}</div>
    <details><summary>Active program dashboard</summary>${homeView()}</details></div></div>`;
}
function localDay(ms){
  const d=new Date(ms);
  return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function openWorkout(id){
  state.currentProgram=state.workouts.find(w=>w.id===id).program;
  save();
  editWorkout(id);
}
function clientsView(){
  return heading("Roster","Clients")+btn("+ New client","editClient()","primary full")+`
  <label>Find a client<input type="search" oninput="filterClients(this.value)"></label>
  <div id="roster">${roster("")}</div>`;
}
function filterClients(q){$("roster").innerHTML=roster(q)}
function roster(q){
  return state.clients.filter(c=>normalize(c.name).includes(normalize(q))).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>
    `<button class="tile" onclick="viewClient('${c.id}')">${avatar(c)}<span>${esc(c.name)}
    <small>${assigned(c.id).length} programs · ${attendance(c.id).length} check-ins</small></span>›</button>`).join("")||'<p class="empty">No clients found.</p>';
}
function editClient(id=""){personId=id;go("editClient")}
function viewClient(id){personId=id;go("profile")}
function clientForm(){
  const c=client(personId)||{};
  return heading("Client profile",c.name||"New client")+`<form class="card" onsubmit="event.preventDefault();saveClient(this)">
    ${input("Name or alias","name",c.name,"text",'required maxlength="100"')}
    ${input("Contact (optional)","contact",c.contact)}
    ${input("Training experience","experience",c.experience)}
    ${memo("Goals","goals",c.goals)}${memo("Limitations and modifications","limits",c.limits)}
    ${input("Next assessment","due",c.due,"date")}
    ${memo("Private coaching notes","notes",c.notes)}
    <label>Profile picture<input type="file" accept="image/jpeg,image/png,image/webp" id="photo"></label>
    ${c.photo?'<label class="row"><input type="checkbox" name="remove"> Remove picture</label>':""}
    <p class="muted">Use with permission. Profiles and photos stay in this browser and unencrypted backups. Use a private, locked device.</p>
    <button class="primary full">Save client</button>
    ${btn("Cancel",c.id?"go('profile')":"go('clients')","secondary full")}</form>`;
}
async function readPicture(file){
  if(!file)return "";
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15000000)throw Error();
  const img=new Image(), url=URL.createObjectURL(file);
  try{
    img.src=url;
    await img.decode();
    const canvas=document.createElement("canvas"),scale=Math.min(1,900/Math.max(img.width,img.height));
    canvas.width=Math.round(img.width*scale);
    canvas.height=Math.round(img.height*scale);
    canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",0.78);
  }finally{URL.revokeObjectURL(url)}
}
async function saveClient(form){
  const d=formValues(form), c=client(personId);
  if(!d.name.trim())return alert("Enter a name.");
  try{
    const photo=await readPicture($("photo").files[0]);
    if(!form.isConnected)return;
    const row=c||{id:uid(),reviews:[],responses:[]};
    Object.assign(row,d,{name:d.name.trim(),photo:d.remove?"":photo||row.photo||""});
    if(!c)state.clients.push(row);
    save();viewClient(row.id);
  }catch{alert("Choose a JPEG, PNG or WebP under 15 MB.")}
}
function copyPlan(source,id){
  const p={...cloneRow(source),id:uid(),clientId:id,start:today()};
  state.programs.push(p);
  for(const w of state.workouts.filter(w=>w.program===source.id)){
    state.workouts.push(copySession(w,p.id,w.week));
  }
  return p;
}
function copySession(w,programId,week){
  const row={...cloneRow(w),id:uid(),program:programId,week,updated:Date.now()};
  row.exercises.forEach(e=>e.id=uid());
  return row;
}
function assignProgram(){
  const p=state.programs.find(p=>p.id===$("assign").value&&!p.clientId);
  if(!p)return alert("Create a personal program to use as a template first.");
  const copy=copyPlan(p,personId);
  openPlan(copy.id);
}
function currentPhase(p){
  const index=Math.floor((Date.parse(today())-Date.parse(p.start))/604800000);
  return p.phases[index]||"Outside scheduled weeks";
}
function profileView(){
  const c=client(personId);
  if(!c)return clientsView();
  const records=forClient(c.id), visits=attendance(c.id);
  return `<div class="row between">${btn("← Clients","go('clients')","secondary compact")}
    ${btn("Edit profile","editClient(personId)","secondary compact")}</div>
    <div class="row">${avatar(c)}<h1>${esc(c.name)}</h1></div>
    <div class="card"><p>${esc(c.goals)}</p><p class="muted">${esc(c.experience)}</p>
    <p>${esc(c.limits)}</p><details><summary>Contact & private notes</summary><p>${esc(c.contact)}</p><p>${esc(c.notes)}</p></details></div>
    <div class="section-title">Assigned programs</div>
    ${assigned(c.id).map(p=>`<button class="tile" onclick="openPlan('${p.id}')"><span>${esc(p.name)}<small>${esc(currentPhase(p))}</small></span>›</button>`).join("")}
    <div class="card"><label>Copy a personal program<select id="assign">${selectRows(state.programs.filter(p=>!p.clientId))}</select></label>
    ${btn("Assign independent copy","assignProgram()","primary full")}
    ${btn("Build for this client","newProgram(personId)","secondary full")}</div>
    ${sharePanel(c)}
    <div class="section-title">Assessment · ${c.due?"Next "+esc(c.due):"No review scheduled"}</div>
    ${btn("+ Record assessment","go('assessment')","secondary full")}
    ${reviewList(c)}
    <div class="section-title">Progress · ${records.length} workouts · ${visits.length} classes</div>
    ${analytics(records)}${btn("Print progress report","printProgress()","secondary full")}
    ${visits.slice().reverse().map(l=>`<article class="card"><b>${esc(l.name)} · ${l.date}</b><p>${esc(l.scores[c.id])}</p></article>`).join("")}
    ${records.slice().reverse().map(historyCard).join("")}
    ${btn("Delete client and associated records","deleteClient()","danger full")}`;
}
function deleteClient(){
  const id=personId;
  if(state.active?.clientId===id||state.live?.present.includes(id))return alert("Close the active session first.");
  if(!confirm("Permanently remove this client, their programs, history, assessments and attendance from this device?"))return;
  const ids=assigned(id).map(p=>p.id);
  state.programs=state.programs.filter(p=>!ids.includes(p.id));
  if(ids.includes(state.currentProgram))state.currentProgram="";
  state.workouts=state.workouts.filter(w=>!ids.includes(w.program));
  state.history=state.history.filter(h=>h.clientId!==id);
  for(const l of [...state.classes,...state.logs]){
    l.present=l.present.filter(x=>x!==id);
    delete l.scores[id];
  }
  state.clients=state.clients.filter(c=>c.id!==id);
  resetUndo();cachedClass=null;$("print-area").innerHTML="";
  save();go("clients");
}

