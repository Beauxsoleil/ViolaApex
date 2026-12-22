"use strict";

const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
const cloneRow = row => typeof structuredClone==="function"?structuredClone(row):JSON.parse(JSON.stringify(row));
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => "&#"+c.charCodeAt(0)+";");
const fmt = n => n.toLocaleString("en-US",{maximumFractionDigits:1});
const today = () => {
  const d = new Date();
  return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
function safeURL(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return url.href;
  } catch {}
  return "";
}

const phases = {
  "Phase 1 — Stabilization Endurance": {sets:3,reps:"12–20",tempo:"4/2/1",rest:60,intensity:"50–70%"},
  "Phase 2 — Strength Endurance": {sets:3,reps:"8–12",tempo:"2/0/2",rest:60,intensity:"70–80%"},
  "Phase 3 — Muscular Development": {sets:4,reps:"6–12",tempo:"2/0/2",rest:60,intensity:"75–85%"},
  "Phase 4 — Maximal Strength": {sets:5,reps:"1–5",tempo:"X/X/X",rest:180,intensity:"85–100%"},
  "Phase 5 — Power": {sets:3,reps:"1–5",tempo:"Explosive",rest:180,intensity:"Strength / power pairing"},
  "Custom Programming": {sets:3,reps:"10",tempo:"2/0/2",rest:90,intensity:"Custom"},
  "Recovery / Deload": {sets:2,reps:"10",tempo:"Controlled",rest:90,intensity:"Reduced workload"}
};
const phaseNames = Object.keys(phases);
const days = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");
const sections = ["Warm-Up","Self-Myofascial Techniques","Flexibility","Activation","Core","Balance","Plyometrics","SAQ","Resistance","Conditioning","Client's Choice","Cool-Down"];
const groups = {
  Chest:"Barbell Bench Press|Dumbbell Bench Press|Incline Dumbbell Press|Cable Chest Fly|Push-Up|Stability Ball Push-Up|Machine Chest Press|Incline Barbell Press",
  Back:"Pull-Up|Chin-Up|Lat Pulldown|Seated Cable Row|Barbell Bent-Over Row|Single-Arm Dumbbell Row|Face Pull|Single-Leg Cable Row|Chest-Supported Row",
  Shoulders:"Barbell Overhead Press|Dumbbell Shoulder Press|Lateral Raise|Reverse Fly|Front Raise|Single-Leg Dumbbell Press|Arnold Press",
  Biceps:"Barbell Curl|Hammer Curl|Incline Dumbbell Curl|Cable Curl|Preacher Curl",
  Triceps:"Cable Triceps Pushdown|Skull Crusher|Overhead Triceps Extension|Close-Grip Bench Press|Assisted Dip",
  Quadriceps:"Barbell Back Squat|Front Squat|Goblet Squat|Leg Press|Leg Extension|Walking Lunge|Bulgarian Split Squat|Step-Up|Hack Squat",
  Hamstrings:"Romanian Deadlift|Single-Leg Romanian Deadlift|Seated Leg Curl|Lying Leg Curl|Nordic Hamstring Curl",
  Glutes:"Barbell Hip Thrust|Glute Bridge|Cable Pull-Through|Sumo Deadlift|Lateral Band Walk|Clamshell",
  Calves:"Standing Calf Raise|Seated Calf Raise|Single-Leg Calf Raise|Tibialis Raise",
  Core:"Plank|Side Plank|Dead Bug|Bird Dog|Pallof Press|Cable Wood Chop|Reverse Crunch|Hanging Knee Raise|Ab Wheel Rollout",
  Balance:"Single-Leg Balance|Single-Leg Reach|Single-Leg Squat to Box|Tandem Walk",
  Power:"Box Jump|Squat Jump|Broad Jump|Medicine Ball Chest Pass|Medicine Ball Slam|Skater Jump",
  Olympic:"Power Clean|Hang Clean|Push Jerk|Clean Pull|Power Snatch",
  Conditioning:"Treadmill Walk|Running|Stationary Cycling|Rowing Ergometer|Jump Rope|Stair Climber|Battle Ropes|Sled Push",
  Mobility:"Ankle Dorsiflexion Mobilization|Thoracic Rotation|90/90 Hip Switch|Cat-Cow|World's Greatest Stretch|Shoulder Wall Slide",
  Flexibility:"Standing Calf Stretch|Kneeling Hip Flexor Stretch|Doorway Pectoral Stretch|Lat Stretch|Hamstring Stretch|Figure Four Stretch",
  SMR:"Foam Roll Calves|Foam Roll Quadriceps|Foam Roll Lats|Foam Roll Thoracic Spine",
  Kettlebell:"Kettlebell Swing|Kettlebell Clean|Kettlebell Goblet Squat|Turkish Get-Up|Kettlebell Deadlift",
  Yoga:"Downward Dog|Child's Pose|Warrior I|Warrior II|Cobra Pose",
  SAQ:"Ladder In-In-Out-Out|Cone Shuffle|Acceleration Sprint|T-Drill|Pro Agility Shuttle"
};
const starter = Object.entries(groups).flatMap(([muscle,names]) =>
  names.split("|").map((name,i)=>({id:"starter-"+muscle+"-"+i,name,muscle})));

let state = {...coachDefaults(),version:1, programs:[], workouts:[], history:[], exercises:[], favorites:[],
  videos:{}, active:null, currentProgram:"", trainer:"", credential:"NASM CPT"};
let db, editing, toastTimeout, importing = false, limit = 50, page = "home";
function toast(message) {
  $("toast").textContent=message;
  $("toast").style.display="block";
  clearTimeout(toastTimeout);
  toastTimeout=setTimeout(()=>$("toast").style.display="none",2500);
}
function load() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(athleteMode?"ViolaApexAthlete":"ViolaApex",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("records");
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      db=request.result;
      const get=db.transaction("records").objectStore("records").get("state");
      get.onerror=()=>reject(get.error);
      get.onsuccess=()=>{
        if(get.result) state=upgrade(get.result);
        resolve();
      };
    };
  });
}
// IndexedDB snapshots each put and serializes writes on the records store.
async function save(next=state) {
  try {
    if(page==="builder"&&next===state&&workout())workout().updated=Date.now();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("records","readwrite");
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
      tx.objectStore("records").put(next,"state");
    });
    return true;
  } catch {
    toast("Changes could not be saved. Export a backup.");
    return false;
  }
}
const program=()=>state.programs.find(p=>p.id===state.currentProgram);
const plans=()=>state.workouts.filter(w=>w.program===state.currentProgram)
  .sort((a,b)=>a.week-b.week||days.indexOf(a.day)-days.indexOf(b.day));
const workout=()=>state.workouts.find(w=>w.id===editing);
const volume=session=>session.exercises.reduce((sum,e)=>sum+
  e.sets.reduce((s,r)=>s+(r.done?r.weight*r.reps:0),0),0);
const options=(values,current)=>values.map(v=>
  `<option ${current===v?"selected":""}>${esc(v)}</option>`).join("");

const tabs=[
  ["home","Home","M3 10L12 3L21 10V21H15V14H9V21H3Z"],
  ["plans","Plans","M5 3H19V21H5ZM8 8H16M8 12H16M8 16H13"],
  ["train","Train","M2 12h20M5 6v12M8 4v16M16 4v16M19 6v12"],
  ["library","Library","M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z"],
  ["clients","Clients","M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2Z"]
];
function go(next) {
  if(athleteMode&&next!=="train")next="home";
  if(next!=="live"){releaseScreen();tv=false;document.body.classList?.remove("tv")}
  if(next==="home"&&page!=="classForm")focusDate="";
  if(next==="builder")replacing=null;
  if(next==="live"&&state.live){
    if(state.live.audio&&(!sound||sound.state!=="running"))enableAudio();
  }
  page=next;
  if(page==="live"&&state.live)keepAwake();
  limit=50;
  render();
  window.scrollTo(0,0);
}
function render() {
  const views={home:athleteMode?athleteView:dashboard,clients:clientsView,editClient:clientForm,profile:profileView,
    classes:classesView,classForm,checkin:checkinView,live:liveView,results:resultsView,log:resultsView,assessment:assessmentView,plans:plansView,builder:builderView,train:trainView,
    library:libraryView,pick:libraryView,data:dataView,settings:settingsView};
  const active=["pick","builder"].includes(page)?"plans":page;
  $("navigation").innerHTML=(athleteMode?tabs.slice(0,1):tabs).map(([key,label,path])=>
    `<button class="${key===active?"active":""}" onclick="go('${key}')">
    <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" fill="none"
      stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>${label}</button>`).join("");
  $("app").innerHTML=views[page]();
  if(page==="pick"||page==="library") results();
  if(page==="live")tickClass();
  updateTimers();
}

function homeView() {
  const p=program(), list=plans();
  const monday=new Date();
  monday.setHours(0,0,0,0);
  monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  const recent=forClient(p?.clientId||"").filter(h=>h.finished>=monday);
  const completed=new Set(state.history.map(h=>h.workoutId));
  const pending=list.filter(w=>!completed.has(w.id));
  const done=list.length-pending.length;
  const next=pending.find(w=>w.exercises.length);
  const stats=[[recent.length,"Sessions"],[recent.reduce((s,h)=>s+volume(h),0),"Volume (lb)"],
    [Math.round(recent.reduce((s,h)=>s+h.duration,0)/60000),"Training minutes"],[library().length,"Library exercises"]];
  return `<div class="label">${new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</div>
    <h1>Ready to train?</h1>
    ${state.active?`<section class="card"><div class="label">Workout in progress</div>
      <h2>${esc(state.active.name)}</h2><button class="primary full" onclick="go('train')">Resume Workout</button></section>`:""}
    <section class="card hero summit"><div class="label">${p?"Active program":"Get started"}</div>
      <h2>${esc(p?.name||"Build your first program")}</h2>
      ${p?`<p>${p.weeks} weeks · ${done} of ${list.length} sessions completed</p>
        <div class="progress"><div style="width:${100*done/(list.length||1)}%"></div></div>`:
        '<p class="muted">Choose your phases, plan workouts and track every set.</p>'}
      <button class="primary full" onclick="${p?"go('plans')":"newProgram()"}">${p?"Manage Program":"+ Create Program"}</button>
    </section>
    ${next&&!state.active?`<div class="section-title">Next planned session</div><section class="card">
      <div class="label">Week ${next.week} · ${next.day}</div><h2>${esc(next.name)}</h2>
      <p class="muted">${esc(next.phase)}</p>${next.exercises.length} exercises · ${next.exercises.reduce((s,e)=>s+e.sets,0)} sets
      <button class="primary full" onclick="startWorkout('${next.id}')">Start Workout</button></section>`:""}
    <div class="section-title">This week</div><div class="grid stats">
    ${stats.map(([n,t])=>`<div class="card"><div class="stat">${fmt(n)}</div><small>${t}</small></div>`).join("")}</div>
    <div class="section-title">Quick actions</div><div class="grid">
      <button class="secondary" onclick="go('library')">Exercise Library</button>
      <button class="secondary" onclick="go('data')">Calculators</button>
      <button class="secondary" onclick="exportPDF()" ${list.length?"":"disabled"}>Export PDF</button>
      <button class="secondary" onclick="backup()">Backup Data</button>
    </div>`;
}

function newProgram(clientId=""){
  const name=prompt("Program name","My Training Program")?.trim();
  if(!name)return;
  const p={id:uid(),clientId,name,goal:"",start:today(),notes:"",weeks:12,phases:Array(12).fill(phaseNames[0])};
  state.programs.push(p);
  state.currentProgram=p.id;
  save();
  go("plans");
}
function plansView(){
  const p=program();
  return `<div class="label">Programming studio</div><h1>Training Plans</h1>
    <section class="card">
      <label>Active program<select onchange="state.currentProgram=this.value;save();render()">
        <option value="">Select a program</option>
        ${state.programs.map(x=>`<option value="${x.id}" ${p===x?"selected":""}>${esc(x.name)} · ${esc(clientName(x.clientId))}</option>`).join("")}
      </select></label>
      <button class="secondary full" onclick="newProgram()">+ New Program</button>
      <button class="primary full" onclick="$('planFile').click()">Import Plan</button>
      <input hidden id="planFile" type="file" accept=".json,application/json" onchange="previewTrainerPlan(this)">
      <div id="planPreview"></div>
    </section>
    ${p?`<section class="card">
      <div class="label">${esc(clientName(p.clientId))}</div><label>Program name<input value="${esc(p.name)}" onchange="program().name=this.value.trim()||'My Program';save();render()"></label>
      <label>Goal<input value="${esc(p.goal)}" onchange="program().goal=this.value;save()"></label>
      <div class="grid">
        <label>Duration (weeks)<input type="number" min="1" max="104" value="${p.weeks}" onchange="resizeProgram(this)"></label>
        <label>Start date<input type="date" value="${esc(p.start)}" onchange="program().start=this.value||today();save();render()"></label>
      </div>
      <label>Program notes<textarea onchange="program().notes=this.value;save()">${esc(p.notes)}</textarea></label>
      <button class="primary full" onclick="newWorkout()">+ Create Workout</button>
      <button class="secondary full" onclick="exportPDF()">Export Program PDF</button>
    </section>
    ${periodTools(p)}
    <details id="periodization" class="card"><summary>Periodization · ${p.weeks} weeks</summary>
      <p class="muted">Changing a week updates its workout phases. Existing exercise prescriptions stay intact.</p>
      ${p.phases.map((phase,i)=>`<label>Week ${i+1}<select onchange="setPhase(${i},this.value)">${options(phaseNames,phase)}</select></label>`).join("")}
    </details>
    <div class="section-title">Program workouts</div>
    ${plans().map(w=>`<section class="card">
      <div class="label">Week ${w.week} · ${w.day}</div>
      <h2>${esc(w.name)}</h2><p class="muted">${esc(w.phase)} · ${w.exercises.length} exercises</p>
      <div class="row">
        <button class="primary compact" onclick="startWorkout('${w.id}')">Start</button>
        <button class="secondary compact" onclick="editWorkout('${w.id}')">Edit</button>
        <button class="secondary compact" onclick="newWorkout('${w.id}')">Copy</button>
        <button class="danger compact" onclick="removePlan('${w.id}')">Delete</button>
      </div>
    </section>`).join("")}
    <button class="danger full" onclick="removePlan()">Delete Program</button>`:
    '<p class="empty">Create a program to begin building workouts.</p>'}`;
}
function resizeProgram(input){
  const p=program(), weeks=Number(input.value);
  if(!weeks||!input.checkValidity()||plans().some(w=>w.week>weeks)){
    input.value=p.weeks;
    return alert("Use 1–104 weeks and keep all scheduled workouts within the program.");
  }
  p.weeks=weeks;
  p.phases=Array.from({length:weeks},(_,i)=>p.phases[i]||phaseNames[0]);
  save();
  render();
}
function setPhase(i,value){
  program().phases[i]=value;
  for(const w of plans())if(w.week===i+1)w.phase=value;
  save();
  const panel=document.querySelector("#periodization");
  const top=window.scrollY;
  render();
  if(panel.open){
    document.querySelector("#periodization").open=true;
    window.scrollTo(0,top);
  }
}
function removePlan(id){
  if(!confirm(id?"Delete this workout?":"Delete program and workouts? Completed history stays on this device."))return;
  state.workouts=state.workouts.filter(w=>id?w.id!==id:w.program!==state.currentProgram);
  if(!id){
    state.programs=state.programs.filter(p=>p!==program());
    state.currentProgram=state.programs[0]?.id||"";
  }
  save();
  render();
}
function newWorkout(source){
  const w=source?cloneRow(plans().find(w=>w.id===source)):
    {program:program().id,name:"New Workout",week:1,day:days[0],phase:program().phases[0],notes:"",exercises:[]};
  w.id=uid();
  w.updated=Date.now();
  if(source)w.name+=" — Copy";
  w.exercises.forEach(e=>e.id=uid());
  state.workouts.push(w);
  save();
  editWorkout(w.id);
}
function editWorkout(id){
  resetUndo();
  editing=id;
  go("builder");
}
function changeWeek(value){
  checkpoint();
  workout().week=Number(value);
  workout().phase=program().phases[value-1];
  save();
  render();
}
const fields=[
  ["group","Group (A1)"],["sets","Sets",1,50],["reps","Reps / Time"],
  ["weight","Load (lb)",0],["tempo","Tempo"],["rest","Rest (sec)",0],
  ["rpe","RPE",0,10],["rir","RIR",0],["intensity","Intensity"]
];
function builderView(){
  const w=workout();
  return `<button class="secondary compact" onclick="go('plans')">← All Plans</button>
    <h1>Workout Builder</h1>${toolsPanel(w)}
    <section class="card">
      <label>Workout name<input value="${esc(w.name)}" onchange="checkpoint();workout().name=this.value;save()"></label>
      <div class="grid">
      <label>Week<select onchange="changeWeek(this.value)">${options(program().phases.map((_,i)=>i+1),w.week)}</select></label>
      <label>Day<select onchange="checkpoint();workout().day=this.value;save()">${options(days,w.day)}</select></label>
      </div>
      <label>Training phase<select onchange="checkpoint();workout().phase=this.value;save()">${options(phaseNames,w.phase)}</select></label>
      <label>Workout notes<textarea onchange="checkpoint();workout().notes=this.value;save()">${esc(w.notes)}</textarea></label>
    </section>
    <div class="row between"><h2>Exercises (${w.exercises.length})</h2>
      <button class="primary compact" onclick="go('pick')">+ Add</button></div>
    ${w.exercises.map((e,i)=>`<section class="card" ondragover="event.preventDefault()" ondrop="event.preventDefault();dropExercise(${i})">
      <div class="row between"><span class="badge" draggable="true" ondragstart="dragged=${i};event.dataTransfer.setData('text/plain','${i}')" ondragend="dragged=null">⠿ #${i+1}</span><div class="row">
        ${["Move up","Move down","Remove"].map((title,j)=>`<button aria-label="${title}" class="${j===2?"danger":"secondary"} compact"
          onclick="moveExercise(${i},${[-1,1,0][j]})">${["↑","↓","×"][j]}</button>`).join("")}
      </div></div>
      <h2>${esc(e.name)}</h2>
      <label>Section<select onchange="checkpoint();workout().exercises[${i}].section=this.value;save()">${options(sections,e.section)}</select></label>
      <div class="grid3">${fields.map(([key,label,min,max])=>`<label>${label}
        <input value="${esc(e[key])}" ${min===undefined?"":`type="number" min="${min}" step="${min?1:"any"}" max="${max??""}" ${min?"required":""}`}
          onchange="editExercise(${i},'${key}',this)"></label>`).join("")}</div>
      <label>Coaching / progression notes<textarea onchange="checkpoint();workout().exercises[${i}].notes=this.value;save()">${esc(e.notes)}</textarea></label>
      <div class="row between">${videoLink(e)}${btn("Substitute",`replacing=${i};go('pick')`,"secondary compact")}</div>
      ${setEditor(e,i)}
    </section>`).join("")}
    <button class="secondary full" onclick="go('pick')">+ Add Exercise</button>
    <button class="primary full" onclick="go('plans')">Save &amp; Return</button>
    <button class="secondary full" onclick="exportPDF('${w.id}')">Export Workout PDF</button>`;
}
function editExercise(i,key,input){
  const e=workout().exercises[i];
  if(!input.checkValidity()){
    toast(input.validationMessage);
    input.value=e[key];
    return;
  }
  checkpoint();
  e[key]=input.type==="number"&&input.value!==""?input.valueAsNumber:input.value;
  if(key==="sets"){if(e.targets)e.targets.length=Math.min(e.targets.length,e.sets);render()}
  save();
}
function moveExercise(i,delta){
  const list=workout().exercises;
  if(!list[i+delta])return;
  checkpoint();
  if(delta) [list[i],list[i+delta]]=[list[i+delta],list[i]];
  else list.splice(i,1);
  save();
  render();
}
function addExercise(id){
  const e=library().find(x=>x.id===id);
  const w=workout();
  checkpoint();
  if(replacing!==null){
    Object.assign(w.exercises[replacing],{exerciseId:id,name:e.name});
    save();go("builder");return;
  }
  w.exercises.push({id:uid(),exerciseId:id,name:e.name,section:"Resistance",group:"",
    ...phases[w.phase],weight:"",rpe:"",rir:"",notes:""});
  save();
  toast(e.name+" added");
  $("return").textContent="Return to Workout ("+w.exercises.length+")";
}


const normalize=name=>name.trim().toLowerCase();
const strings=a=>Array.isArray(a)&&a.every(v=>typeof v==="string");
const mediaRoot="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/";
function library(){
  const map=new Map(starter.map(e=>[normalize(e.name),e]));
  for(const e of state.exercises){
    const key=normalize(e.name);
    const old=map.get(key);
    map.set(key,old?{...e,id:old.id}:e);
  }
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
function libraryView(){
  const items=library();
  const muscles=[...new Set(items.map(e=>e.muscle))].sort();
  return `<div class="label">Movement database</div><h1>Exercise Library</h1>
    ${page==="pick"?`<button class="primary full" id="return" onclick="go('builder')">Return to Workout (${workout().exercises.length})</button>`:""}
    <section class="card">
      <label>Search<input id="search" type="search" placeholder="Exercise or equipment" oninput="results()"></label>
      <div class="grid">
        <label>Muscle group<select id="muscle" onchange="results()"><option value="">All groups</option>${options(muscles)}</select></label>
        <label>Show<select id="show" onchange="results()"><option value="">All exercises</option><option>Favorites</option></select></label>
      </div>
      ${muscleMap()}
      <button class="secondary full" onclick="customExercise()">+ Custom Exercise</button>
      <button class="primary full" id="importBtn" onclick="importExercises()" ${importing?"disabled":""}>${importing?"Importing…":"Import Expanded Exercise Library"}</button>
      <small>Import and online media require internet. Source: <a target="_blank" rel="noopener noreferrer" href="https://github.com/yuhonas/free-exercise-db">Free Exercise DB</a></small>
    </section><div class="section-title" id="count"></div>
    <div class="library-grid" id="results"></div>
    <button class="secondary full" id="more" onclick="results(limit+50)">Show More Exercises</button>`;
}
function results(size=50){
  limit=size;
  const q=normalize($("search").value), muscle=$("muscle").value;
  const favorites=new Set(state.favorites);
  const matches=library().filter(e=>(!muscle||muscle===e.muscle)&&(!$("show").value||favorites.has(e.id))&&
    (!$("plane").value||classification(e).plane===$("plane").value)&&
    (!$("pattern").value||classification(e).pattern===$("pattern").value)&&
    normalize([e.name,e.muscle,classification(e).equipment,classification(e).secondary].join(" ")).includes(q));
  $("count").textContent=matches.length+" matching exercises";
  $("more").hidden=matches.length<=limit;
  $("results").innerHTML=matches.slice(0,limit).map(e=>`<article class="exercise">
    <div class="row between"><h3>${esc(e.name)}</h3>
      <button class="icon-btn compact" aria-label="Favorite ${esc(e.name)}" aria-pressed="${favorites.has(e.id)}"
        onclick="favorite('${e.id}')">${favorites.has(e.id)?"★":"☆"}</button></div>
    <small>${esc([e.muscle,e.equipment,e.level].filter(Boolean).join(" · "))}</small>
    <div class="row actions">
      ${page==="pick"?`<button class="primary compact" onclick="addExercise('${e.id}')">${replacing===null?"+ Add":"Swap"}</button>`:""}
      ${videoLink(e)}<button class="secondary compact" onclick="setVideo('${e.id}')">Video URL</button>
    </div>
    <details><summary>Exercise information</summary>${movementInfo(e)}
      ${e.instructions?.length?`<ol>${e.instructions.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>`:"<small>No instructions available.</small>"}
      ${(e.images||[]).filter(path=>/^[\w -]+\/[\w -]+\.(jpe?g|png|webp)$/i.test(path))
        .map(path=>`<img loading="lazy" src="${mediaRoot}exercises/${esc(path)}" alt="${esc(e.name)} demonstration">`).join("")}
    </details></article>`).join("")||'<p class="empty">No exercises found.</p>';
}
function favorite(id){
  state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];
  save();
  results(limit);
}
function customExercise(){
  const name=prompt("Exercise name")?.trim();
  if(!name)return;
  if(library().some(e=>normalize(e.name)===normalize(name)))return alert("That exercise already exists.");
  const muscle=prompt("Primary muscle group","Custom")?.trim()||"Custom";
  const equipment=prompt("Equipment")||"";
  const notes=prompt("Execution instructions");
  state.exercises.push({id:uid(),name,muscle,equipment,instructions:notes?[notes]:[],images:[]});
  save();
  render();
  $("search").value=name;
  results();
}
function videoLink(e){
  const direct=safeURL(state.videos[e.exerciseId||e.id]);
  const url=direct||"https://www.youtube.com/results?search_query="+encodeURIComponent(e.name+" exercise proper technique");
  return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">▶ ${direct?"Demonstration":"Find Video"}</a>`;
}
function setVideo(id){
  const url=prompt("HTTPS demonstration link (clear to remove)",state.videos[id]||"")?.trim();
  if(url===undefined)return;
  if(url&&!safeURL(url))return alert("Please enter an HTTPS link.");
  if(url)state.videos[id]=safeURL(url);
  else delete state.videos[id];
  save();
  results(limit);
}
async function importExercises(){
  if(importing)return;
  importing=true;
  $("importBtn").disabled=true;
  $("importBtn").textContent="Importing…";
  try{
    const response=await fetch(mediaRoot+"dist/exercises.json");
    if(!response.ok)throw Error();
    const data=await response.json();
    const imported=new Map();
    for(const e of data){
      if(typeof e?.name!=="string"||!e.name.trim())continue;
      const id="external-"+String(e.id||imported.size).replace(/[^\w-]/g,"_");
      imported.set(id,{id,name:e.name.trim(),muscle:String(e.primaryMuscles?.[0]||"Other"),
        equipment:String(e.equipment||""),level:String(e.level||""),
        instructions:strings(e.instructions)?e.instructions:[],images:strings(e.images)?e.images:[]});
    }
    if(!imported.size)throw Error();
    const custom=state.exercises.filter(e=>!e.id.startsWith("external-"));
    const names=new Set(custom.map(e=>normalize(e.name)));
    const previous=state.exercises;
    state.exercises=[...custom,...[...imported.values()].filter(e=>!names.has(normalize(e.name)))];
    if(!await save()){
      state.exercises=previous;
      throw Error();
    }
    toast(library().length+" exercises available");
  }catch{
    alert("Import failed. Your existing library is still available.");
  }finally{
    importing=false;
    if($("search"))render();
  }
}
function previousSets(e){
  for(let i=state.history.length-1;i>=0;i--){
    if((state.history[i].clientId||"")!==(state.active.clientId||""))continue;
    const match=state.history[i].exercises.find(x=>x.exerciseId===e.exerciseId&&x.sets.some(s=>s.done));
    if(match)return '<p class="muted">Previous: '+match.sets.filter(s=>s.done).map(s=>esc(s.weight||0)+" × "+esc(s.reps)).join(", ")+"</p>";
  }
  return "";
}

function startWorkout(id) {
  if (state.active) {
    alert('Finish or discard the active workout first.');
    go('train');
    return;
  }
  const w = state.workouts.find(x => x.id === id);
  if (!w?.exercises.length) {
    alert('Add exercises to this workout first.');
    return;
  }
  state.active = {
    id: uid(),
    workoutId: w.id,
    clientId:state.programs.find(p=>p.id===w.program)?.clientId||"",
    program: w.program,
    name: w.name,
    phase: w.phase,
    planNotes: w.notes,
    started: Date.now(),
    restUntil: 0,
    notes: '',
    exercises: w.exercises.map(e => ({
      ...cloneRow(e),
      targetSets: e.sets,
      sets: targets(e).map(target => ({
        target,weight: target.weight,
        reps: '',
        rpe: '',
        done: false
      }))
    }))
  };
  save();
  go('train');
}
function trainView() {
  const a = state.active;
  if (!a&&athleteMode)return athleteView();
  if (!a) return `${btn("Group coaching & classes","go('classes')","primary full")}
    ${state.live?btn("Resume "+state.live.name,"go('live')","primary full"):""}
    <div class="label">Training · ${esc(clientName(program()?.clientId))}</div>
    <h1>Start a Workout</h1>${plans().map(w => `<div class="card">
    <h2>${esc(w.name)}</h2>
    <p class="muted">Week ${w.week} · ${esc(w.day)}</p>
    <p>${w.exercises.length} exercises</p>
    <button class="primary full" onclick="startWorkout('${w.id}')">Start Workout</button></div>`).join('') || '<div class="card empty">No workouts available.<button class="primary full" onclick="go(\'plans\')">Create a Workout</button></div>'}`;
  const all = a.exercises.flatMap(e => e.sets),
    done = all.filter(s => s.done).length;
  return `<div class="label">Live Training · ${esc(clientName(a.clientId))}</div>
    <h1>${esc(a.name)}</h1>
    <p class="muted">${esc(a.phase)}</p>
    <p>${esc(a.planNotes)}</p>
    <div class="card hero">
    <div class="row between">
    <div>
    <div class="stat" id="elapsed">00:00</div>
    <small>Duration</small></div>
    <div>
    <div class="stat">${done}/${all.length}</div>
    <small>Completed sets</small></div></div>
    <div class="progress">
    <div style="width:${all.length ? done / all.length * 100 : 0}%"></div></div><span id="volume">${fmt(volume(a))}</span> lb recorded volume${nextSetButton(a)}</div>
    <div class="rest" id="restBar">
    <div class="row between"><strong>Rest: <span id="restTime">0:00</span></strong>
    <button class="secondary compact" onclick="skipRest()">Skip</button></div></div>${a.exercises.map((e, i) => `<div class="card">
    <div class="label">${esc(e.section)} · ${esc(e.group || i + 1)}</div>
    <h2>${esc(e.name)}</h2>
    <p>${e.targetSets} × ${esc(e.reps)} · ${esc(e.weight || '—')} lb</p>
    <p class="muted">Tempo ${esc(e.tempo)} · Rest ${esc(e.rest)}s · RPE ${esc(e.rpe || '—')}</p>${e.notes ? `<p>${esc(e.notes)}</p>` : ''}${previousSets(e)}${videoLink(e)}<table>
    <thead>
    <tr><th>Set</th><th>LB</th><th>Reps*</th><th>RPE</th><th>✓</th></tr></thead>
    <tbody>${e.sets.map((s, j) => `${s.target&&e.targets?.length?`<tr><td colspan="5"><small>${targetText(s.target,j)}</small></td></tr>`:""}<tr id="set-${i}-${j}"><td>${j + 1}</td>${['weight', 'reps', 'rpe'].map(k => `<td><input type="number" min="0" step="any" inputmode="decimal" style="padding:8px 5px;min-width:43px" value="${esc(s[k])}" aria-label="${k} set ${j + 1}" onchange="setResult(${i},${j},'${k}',this.value)"></td>`).join('')}<td><input type="checkbox" aria-label="Complete set ${j + 1}" ${s.done ? 'checked' : ''} onchange="completeSet(${i},${j},this.checked)"></td></tr>`).join('')}</tbody></table>
    <small>*For timed exercises, enter seconds and leave load blank.</small>
    <button class="secondary full" onclick="extraSet(${i})">+ Add Set</button></div>`).join('')}<div class="card">
    <label>Session notes<textarea onchange="state.active.notes=this.value;save()">${esc(a.notes)}</textarea></label>
    <button class="primary full" onclick="finishWorkout()">Finish Workout</button>
    <button class="danger full" onclick="discardWorkout()">Discard Workout</button></div>`;
}
function setResult(i, j, k, v) {
  const s = state.active.exercises[i].sets[j];
  const value = v === '' ? '' : Math.max(0, Number(v) || 0);
  if (k === 'rpe' && value > 10) {
    alert("RPE must be between 0 and 10.");
    render();
    return;
  }
  s[k] = value;
  if (k === "reps" && !value && s.done) return completeSet(i,j,false);
  save();
  $('volume').textContent = fmt(volume(state.active));
}
function completeSet(i, j, v) {
  const s = state.active.exercises[i].sets[j],
    e = state.active.exercises[i];
  if (v && !(s.reps > 0)) {
    alert('Enter repetitions or seconds first.');
    render();
    return;
  }
  s.done = v;
  state.active.restUntil = v ? Date.now() + Number(e.rest || 0) * 1000 : 0;
  save();
  render();
  const next=nextSet(state.active);
  if(v&&e.group&&next)document.getElementById("set-"+next.i+"-"+next.j)?.scrollIntoView?.({block:"center"});
}
function extraSet(i) {
  state.active.exercises[i].sets.push({
    weight: state.active.exercises[i].weight,
    reps: '',
    rpe: '',
    done: false
  });
  save();
  render();
}
function skipRest() {
  state.active.restUntil = 0;
  save();
  updateTimers();
}
function clock(ms) {
  const n = Math.max(0, Math.floor(ms / 1000));
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
}
function updateTimers() {
  if (!state.active || !$('elapsed')) return;
  $('elapsed').textContent = clock(Date.now() - state.active.started);
  const left = state.active.restUntil - Date.now();
  $('restBar').style.display = left > 0 ? 'block' : 'none';
  if ($('restTime')) $('restTime').textContent = clock(left + 999);
}
setInterval(updateTimers, 500);
async function finishWorkout() {
  const a = state.active;
  if (!a.exercises.some(e => e.sets.some(s => s.done))) return alert('Complete at least one set first.');
  if (!confirm('Save this completed workout?')) return;
  a.finished = Date.now();
  a.duration = a.finished - a.started;
  state.history.push(a);
  state.active = null;
  if(!athleteMode&&a.clientId&&client(a.clientId))viewClient(a.clientId);
  else go('data');
  if (await save()) toast('Workout saved');
}
function discardWorkout() {
  if (!confirm('Discard this workout and its sets?')) return;
  state.active = null;
  save();
  render();
}
function dataView() {
  const hist = forClient("").slice().reverse();
  return `<div class="label">Performance</div>
    <h1>Personal progress</h1>${analytics(hist.slice().reverse())}${btn("View client progress","go('clients')","secondary full")}
    <div class="grid">
    <div class="card">
    <div class="stat">${hist.length}</div>
    <small>Completed sessions</small></div>
    <div class="card">
    <div class="stat">${fmt(hist.reduce((s, x) => s + volume(x), 0))}</div>
    <small>Total volume (lb)</small></div></div>
    <div class="section-title">Training Calculators</div>
    <div class="card">
    <h2>Estimated 1RM</h2>
    <div class="grid">
    <label>Weight (lb)<input id="rmWeight" type="number" min="1" value="185"></label>
    <label>Repetitions<input id="rmReps" type="number" min="1" max="15" value="8"></label></div>
    <button class="primary full" onclick="calculateRM()">Calculate</button>
    <div id="rmResult"></div></div>
    <div class="card">
    <h2>Plate Calculator</h2>
    <div class="grid">
    <label>Target (lb)<input id="plateTarget" type="number" value="315"></label>
    <label>Bar (lb)<input id="plateBar" type="number" value="45"></label></div>
    <button class="primary full" onclick="plates()">Calculate Plates</button>
    <div id="plateResult"></div></div>
    <div class="section-title">Workout History</div>${hist.map(h => `<div class="card">
    <h2>${esc(h.name)}</h2>
    <p class="muted">${new Date(h.finished).toLocaleDateString()} · ${Math.round(h.duration / 60000)} minutes</p>
    <p>${fmt(volume(h))} lb volume</p>
    <details><summary>View Results</summary>${h.exercises.map(e => `<h3 style="margin-top:15px">${esc(e.name)}</h3>${e.sets.map((s, i) => !s.done ? "" : `<p>Set ${i + 1}: ${esc(s.weight || 0)} lb × ${esc(s.reps)} · RPE ${esc(s.rpe || '—')}</p>`).join('')}`).join('')}<p>${esc(h.notes)}</p></details></div>`).join('') || '<div class="card empty">Completed workouts will appear here.</div>'}`;
}
function calculateRM() {
  const w = Number($('rmWeight').value),
    r = Number($('rmReps').value);
  if (w <= 0 || r < 1 || r > 15 || !Number.isInteger(r)) return alert('Enter a positive weight and 1–15 repetitions.');
  const rm = r === 1 ? w : w * (1 + r / 30);
  $('rmResult').innerHTML = `<hr>
    <div class="label">Epley Estimate</div>
    <div class="stat">${fmt(rm)} lb</div>
    <table>${[50, 60, 65, 70, 75, 80, 85, 90, 95].map(p => `<tr><td>${p}%</td><td>${fmt(rm * p / 100)} lb</td></tr>`).join('')}</table>
    <small>Estimate only; higher-repetition sets are less precise.</small>`;
}
function plates() {
  const target = Number($('plateTarget').value),
    bar = Number($('plateBar').value);
  if (target < bar || bar < 0 || target <= 0) return alert('Check target and bar weight.');
  let rem = (target - bar) / 2;
  const a = [];
  for (const x of [45, 35, 25, 10, 5, 2.5]) {
    const n = Math.floor(rem / x);
    if (n) {
      a.push(`${x} lb × ${n}`);
      rem -= n * x;
    }
  }
  $('plateResult').innerHTML = `<hr>
    <div class="label">Plates per side</div>${a.map(x => `<h3>${x}</h3>`).join('') || '<p>Bar only</p>'}<p>Actual loaded weight: ${fmt(target - rem * 2)} lb</p>
    <small>Assumes standard US plates.</small>`;
}
function exportPDF(id) {
  const p = program();
  if (!p) return alert('Create or select a program first.');
  const list = plans().filter(w => !id || w.id === id).sort((a, b) => a.week - b.week);
  if (!list.length) return alert('Add a workout first.');
  const athlete = prompt('Prepared for (optional)', client(p.clientId)?.name||'');
  if (athlete === null) return;
  $('print-area').innerHTML = `<h1>VIOLA<span style="color:#ff6500">APEX</span></h1>
    <p>${esc(state.business)}</p><h2>${esc(p.name)}</h2>
    <p><b>Prepared for:</b> ${esc(athlete || '—')}</p>
    <p><b>Trainer:</b> ${esc(state.trainer || '—')} ${esc(state.credential)}</p>
    <p><b>Goal:</b> ${esc(p.goal || '—')}</p>
    <p><b>Start:</b> ${esc(p.start)} · <b>Duration:</b> ${p.weeks} weeks</p>
    <p>${esc(p.notes)}</p>${!id ? `<h2>Periodization</h2>
    <table>
    <thead>
    <tr><th>Week</th><th>Phase</th><th>Default intensity</th><th>Sessions</th></tr></thead>
    <tbody>${p.phases.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x)}</td><td>${esc(phases[x].intensity)}</td><td>${list.filter(w => w.week === i + 1).length}</td></tr>`).join('')}</tbody></table>` : ''}${list.map(w => `<h2>Week ${w.week} · ${esc(w.day)} — ${esc(w.name)}</h2>
    <p>${esc(w.phase)} · ${esc(w.notes)}</p>
    <table>
    <thead>
    <tr><th>#</th><th>Exercise</th><th>Sets</th><th>Reps</th><th>Load</th><th>Tempo</th><th>Rest</th><th>RPE/RIR</th></tr></thead>
    <tbody>${w.exercises.map((e, i) => `<tr><td>${esc(e.group || i + 1)}</td><td><b>${esc(e.name)}</b><br>${esc(e.section)}<br>${esc(e.intensity)}${e.targets?.length?"<br>"+targets(e).map(targetText).join("<br>"):""}${safeURL(state.videos[e.exerciseId]) ? "<br>" + videoLink(e) : ""}${e.notes ? '<br>' + esc(e.notes) : ''}</td><td>${esc(e.sets)}</td><td>${esc(e.reps)}</td><td>${esc(e.weight ? e.weight + ' lb' : '—')}</td><td>${esc(e.tempo)}</td><td>${esc(e.rest)}s</td><td>${esc(e.rpe || '—')} / ${esc(e.rir === '' ? '—' : e.rir)}</td></tr>`).join('')}</tbody></table>`).join('')}<p>Tempo: eccentric / isometric / concentric. X = explosive intent. Matching letters indicate grouped exercises. RPE = perceived exertion. RIR = reps in reserve. Generated by ViolaApex · ${today()}</p>`;
  window.print();
}
function settingsView() {
  return `<div class="label">ViolaApex 0.3.1</div>
    <h1>Settings</h1>
    <div class="card">
    <h2>Trainer Information</h2>
    <label>Business name<input value="${esc(state.business)}" onchange="state.business=this.value;save()"></label>
    <label>Trainer name<input value="${esc(state.trainer)}" onchange="state.trainer=this.value;save()"></label>
    <label>Credentials<input value="${esc(state.credential)}" onchange="state.credential=this.value;save()"></label>
    <p class="muted">Measurements: US customary · lb</p></div>
    <div class="card">
    <h2>Data Management</h2>
    <p>Backups include client profiles, assessments, photos and private notes. Store them privately. Never send a full backup to a client.</p>
    <p class="muted">Your training data is stored on this device. Export regular backups.</p>
    <button class="primary full" onclick="backup()">Export Full Backup</button>
    <button class="secondary full" onclick="$('restoreFile').click()">Restore Backup</button><input id="restoreFile" type="file" accept=".json,application/json" style="display:none" onchange="restore(this.files[0])"></div>
    <div class="card">
    <h2>Database</h2>
    <p>${library().length} exercises</p>
    <p>${state.programs.length} programs · ${state.workouts.length} workouts · ${state.history.length} sessions</p></div>
    <div class="card">
    <h2>About</h2>
    <p>Local-first workout programming and tracking.</p>
    <p class="muted">OPT-oriented templates are editable programming aids. ViolaApex is not affiliated with or endorsed by NASM.</p>
    <button class="secondary full" onclick="location.reload()">Reload Application</button></div>`;
}
function backup() {
  const b = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json'
    }),
    url = URL.createObjectURL(b),
    a = document.createElement('a');
  a.href = url;
  a.download = `ViolaApex-Backup-${today()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function validateBackup(d){
  const check=condition=>{if(!condition)throw Error("Invalid backup");};
  const id=v=>typeof v==="string"&&/^[\w-]+$/.test(v);
  const rows=a=>Array.isArray(a)&&a.every(x=>id(x?.id)&&typeof x.name==="string")&&new Set(a.map(x=>x.id)).size===a.length;
  const number=v=>v===""||(Number.isFinite(v)&&v>=0);
  validateCoach(d,check,number);
  check(d.version===1&&rows(d.programs)&&rows(d.workouts)&&rows(d.exercises)&&rows(d.history));
  check(strings([d.trainer,d.credential,d.currentProgram])&&strings(d.favorites)&&d.videos&&
    typeof d.videos==="object"&&!Array.isArray(d.videos)&&Object.values(d.videos).every(safeURL));
  check(!d.currentProgram||d.programs.some(p=>p.id===d.currentProgram));
  for(const p of d.programs){
    check(Number.isInteger(p.weeks)&&p.weeks>0&&p.weeks<=104&&Array.isArray(p.phases)&&
      p.phases.length===p.weeks&&p.phases.every(x=>phaseNames.includes(x))&&strings([p.notes,p.goal,p.start]));
  }
  for(const e of d.exercises)check(strings([e.muscle,e.equipment??"",e.level??""])&&strings(e.instructions)&&strings(e.images));
  for(const w of d.workouts){
    const p=d.programs.find(p=>p.id===w.program);
    check(p&&Number.isInteger(w.week)&&w.week>=1&&w.week<=p.weeks&&days.includes(w.day)&&
      phaseNames.includes(w.phase)&&rows(w.exercises)&&typeof w.notes==="string");
    for(const e of w.exercises){
      check(id(e.exerciseId)&&Number.isInteger(e.sets)&&e.sets>=1&&e.sets<=50&&
        [e.rest,e.weight,e.rpe,e.rir].every(number)&&strings([e.section,e.group,e.notes,e.tempo,e.reps,e.intensity]));
    }
  }
  check(d.active===null||rows([d.active]));
  for(const h of [...d.history,...(d.active?[d.active]:[])]){
    check(rows(h.exercises)&&Number.isFinite(h.started)&&Number.isFinite(h.restUntil)&&
      (h===d.active||(Number.isFinite(h.finished)&&Number.isFinite(h.duration)))&&strings([h.phase,h.notes,h.planNotes??""]));
    for(const e of h.exercises){
      check(id(e.exerciseId)&&Number.isInteger(e.targetSets)&&number(e.rest)&&number(e.weight)&&number(e.rpe)&&
        strings([e.reps,e.notes,e.section,e.group,e.tempo])&&Array.isArray(e.sets));
      for(const s of e.sets)check(typeof s.done==="boolean"&&[s.reps,s.weight,s.rpe].every(number)&&(!s.done||s.reps>0));
    }
  }
}
async function restore(file){
  if(!file)return;
  $("restoreFile").value="";
  try{
    const data=upgrade(JSON.parse(await file.text()));
    validateBackup(data);
    if(importing)return alert("Wait for exercise import to finish.");
    if(!confirm("Replace all current training data with this backup?"))return;
    document.body.inert=true;
    if(await save(data)){
      resetUndo();cachedClass=null;state=data;
      go("home");
      toast("Backup restored");
    }
  }catch{
    alert("This backup could not be restored.");
  }finally{
    document.body.inert=false;
  }
}
async function init(){
  try{
    await load();
    document.addEventListener("visibilitychange",()=>{
      if(!document.hidden){tickClass();if(page==="live")keepAwake()}
    });
    render();
  }catch(error){
    console.error(error);
    $("app").textContent="Unable to open training data. Check device storage and reopen in Safari.";
    return;
  }
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("./sw.js").catch(()=>toast("Offline files unavailable. Reopen online."));
  }
}
init();

