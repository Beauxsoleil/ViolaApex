"use strict";
let past=[], future=[], dragged=null, replacing=null;
const roles=["Working","Warm-up","Back-off"];
function resetUndo(){
  past=[];future=[];replacing=null;
}
function checkpoint(){
  if(!workout())return;
  workout().updated=Date.now();
  past.push(cloneRow(workout()));
  if(past.length>40)past.shift();
  future=[];
}
function undoWorkout(back){
  const source=back?past:future, dest=back?future:past;
  if(!source.length)return toast(back?"Nothing to undo":"Nothing to redo");
  dest.push(cloneRow(workout()));
  state.workouts[state.workouts.indexOf(workout())]=source.pop();
  save();render();
}
function dropExercise(i){
  if(dragged===null||dragged===i)return;
  checkpoint();
  const list=workout().exercises;
  list.splice(i,0,list.splice(dragged,1)[0]);
  dragged=null;
  save();render();
}
function toolsPanel(w){
  return `<div class="row">${btn("Undo","undoWorkout(true)","secondary compact")}
  ${btn("Redo","undoWorkout(false)","secondary compact")}
  ${btn("Save template","saveTemplate()","secondary compact")}
  ${btn("Run circuit",`editClass();useStations(document.querySelector('#app form'),'${w.id}')`,"secondary compact")}</div>`;
}
function saveTemplate(){
  const w=workout();
  if(!w.exercises.length)return toast("Add exercises first");
  const name=prompt("Template name. Check coaching notes for private details.",w.name)?.trim();
  if(!name)return;
  state.templates.push({...copySession(w,"",1),name,notes:""});
  save();toast("Saved to Plans");
}
function applyTemplate(){
  const row=state.templates.find(t=>t.id===$("template").value);
  if(!row)return;
  const w=copySession(row,program().id,1);
  state.workouts.push(w);
  save();editWorkout(w.id);
}
function periodTools(p){
  const weeks=p.phases.map((_,i)=>i+1);
  return `<section class="card">
    <div class="label">${esc(clientName(p.clientId))} · Training calendar</div>
    <div class="cycle">${p.phases.map((phase,i)=>`<button class="phase p${phaseNames.indexOf(phase)}" onclick="showWeek(${i+1})">
      W${i+1}<small>${p.start?shortDate(datePlus(p.start,i*7)).split(", ").pop():""}</small>
      ${phaseNames.indexOf(phase)<5?"P"+(phaseNames.indexOf(phase)+1):phaseNames.indexOf(phase)===5?"Custom":"Deload"}</button>`).join("")}</div>
    <div id="weekDetail"></div>
    <details><summary>Duplicate week & adjust load</summary>
      <div class="grid"><label>From<select id="fromWeek">${options(weeks,1)}</select></label>
      <label>To<select id="toWeek">${options(weeks,2)}</select></label>
      ${input("Load change (%)","percent",0,"number",'id="percent" min="-100" max="100" step="any"')}
      ${input("Add / remove sets","setDelta",0,"number",'id="setDelta" min="-49" max="49"')}</div>
      <small>Applies to copies only. Existing sessions stay in place. Target week phase applies to new exercises.</small>
      ${btn("Duplicate week","duplicateWeek()","secondary full")}</details>
    ${state.templates.length?`<details><summary>Workout templates</summary><select id="template">${selectRows(state.templates)}</select>
    ${btn("Add template","applyTemplate()","secondary full")}
    ${btn("Delete template","if(confirm('Delete template?')){state.templates=state.templates.filter(t=>t.id!==$('template').value);save();render()}","danger full")}</details>`:""}
    <details><summary>Generate a weekly draft</summary>
    <label>Week<select id="draftWeek" onchange="$('preview').innerHTML=''">${options(weeks,1)}</select></label>
    <label>Split<select id="split" onchange="$('preview').innerHTML=''"><option>Full body</option><option>Upper / Lower</option><option>Push / Pull / Legs</option></select></label>
    <p class="muted">Uses editable exercise templates and the selected phase. Review loads, ability, pairings and any assessment findings before training.</p>
    ${btn("Preview sessions","draftWeekPlan(false)","secondary full")}<div id="preview"></div></details></section>`;
}
function showWeek(i){
  $("weekDetail").innerHTML=`<h3>${esc(program().phases[i-1])}</h3>`+
    (plans().filter(w=>w.week===i).map(w=>btn(w.day+" · "+w.name,`editWorkout('${w.id}')`,"tile")).join("")||
    btn("+ Schedule workout",`newWorkout();changeWeek(${i})`,"secondary full"));
}
function duplicateWeek(){
  const from=+$("fromWeek").value,to=+$("toWeek").value, pct=+$("percent").value, delta=+$("setDelta").value;
  const list=plans().filter(w=>w.week===from);
  if(!list.length||from===to||!$("percent").checkValidity()||!$("setDelta").checkValidity())return alert("Choose a populated week, a different destination and valid adjustments.");
  if(!confirm("Add "+list.length+" workouts to week "+to+"?"))return;
  const adjust=x=>x===""?"":Math.round(x*(100+pct))/100;
  for(const w of list){
    const row=copySession(w,w.program,to);
    row.phase=program().phases[to-1];
    for(const e of row.exercises){
      e.sets=Math.max(1,Math.min(50,e.sets+delta));
      e.weight=adjust(e.weight);
      if(e.targets)e.targets=e.targets.slice(0,e.sets).map(t=>({...t,weight:adjust(t.weight)}));
    }
    state.workouts.push(row);
  }
  save();render();showWeek(to);
}
function draftWeekPlan(commit){
  const week=+$("draftWeek").value, phase=program().phases[week-1];
  const splits=[
    [["Goblet Squat","Dumbbell Bench Press","Seated Cable Row","Glute Bridge","Dead Bug"]],
    [["Dumbbell Bench Press","Seated Cable Row","Dumbbell Shoulder Press","Lat Pulldown"],["Goblet Squat","Romanian Deadlift","Step-Up","Standing Calf Raise"]],
    [["Dumbbell Bench Press","Dumbbell Shoulder Press","Cable Triceps Pushdown"],["Lat Pulldown","Seated Cable Row","Hammer Curl"],["Goblet Squat","Romanian Deadlift","Walking Lunge"]]
  ];
  const split=$("split"), movements=splits[split.selectedIndex], names=split.value.split(" / ");
  if(!commit){
    $("preview").innerHTML=movements.map((list,i)=>`<h3>${days[i*2]} · ${names[i]}</h3><p>${list.join(", ")}</p>`).join("")+btn("Add draft to program","draftWeekPlan(true)","primary full");
    return;
  }
  movements.forEach((list,i)=>state.workouts.push({id:uid(),program:program().id,week,phase,day:days[i*2],name:names[i],notes:"",updated:Date.now(),
    exercises:list.map(name=>({id:uid(),name,exerciseId:starter.find(e=>e.name===name).id,section:"Resistance",group:"",weight:"",rir:"",rpe:"",notes:"",...phases[phase]}))}));
  save();render();showWeek(week);
}
function targets(e){
  return Array.from({length:e.sets},(_,i)=>({role:"Working",weight:e.weight,reps:e.reps,rpe:e.rpe,...e.targets?.[i]}));
}
function setEditor(e,i){
  return `<details><summary>Individual sets · ${e.targets?.length?"custom":"defaults"}</summary>
    <p class="muted">Overrides replace the exercise defaults for that set.</p>
    ${targets(e).map((t,j)=>`<div class="entry"><label>Set ${j+1}
      <select onchange="setTarget(${i},${j},'role',this)">${options(roles,t.role)}</select></label><div class="grid3">
      ${["reps","weight","rpe"].map((key,k)=>`<label>${["Reps / time","Load (lb)","RPE"][k]}<input value="${esc(t[key])}" ${k?`type="number" min="0" step="any" ${k===2?'max="10"':""}`:""} onchange="setTarget(${i},${j},'${key}',this)"></label>`).join("")}</div></div>`).join("")}
    ${btn("Reset overrides",`checkpoint();delete workout().exercises[${i}].targets;save();render()`,"secondary compact")}</details>`;
}
function setTarget(i,j,key,el){
  if(!el.checkValidity()){el.reportValidity();el.value=targets(workout().exercises[i])[j][key];return}
  checkpoint();
  const e=workout().exercises[i];
  if(!e.targets)e.targets=[];
  while(e.targets.length<=j)e.targets.push({});
  e.targets[j][key]=el.type==="number"&&el.value!==""?Number(el.value):el.value;
  save();
}
function targetText(t,j){
  return `${j+1} · ${esc(t.role)} · ${esc(t.reps)} × ${esc(t.weight===""?"—":t.weight)} lb · RPE ${esc(t.rpe||"—")}`;
}
function nextSet(session){
  const blocks=new Map();
  session.exercises.forEach((e,i)=>{
    const key=e.group.trim().match(/^([a-z]+)\d*$/i)?.[1].toUpperCase()||i;
    if(!blocks.has(key))blocks.set(key,[]);
    blocks.get(key).push(i);
  });
  for(const list of blocks.values()){
    for(let j=0;j<Math.max(...list.map(i=>session.exercises[i].sets.length));j++){
      for(const i of list)if(session.exercises[i].sets[j]?.done===false)return {i,j};
    }
  }
}
function nextSetButton(a){
  const next=nextSet(a);
  if(!next)return '<p class="badge">All sets logged</p>';
  const e=a.exercises[next.i];
  return btn("Next · "+e.name+" · Set "+(next.j+1),`$('set-${next.i}-${next.j}').scrollIntoView({block:'center'})`,"secondary full");
}

const movementPairs={
  "Bulgarian Split Squat":["Supported split squat","Loaded split squat","Keep the front foot planted."],
  "Push-Up":["Incline push-up","Feet-elevated push-up","Keep shoulders and hips moving together."],
  "Goblet Squat":["Box squat","Front squat","Track the knees in line with the toes."],
  "Plank":["Incline plank","Long-lever plank","Keep ribs and pelvis aligned."],
  "Seated Cable Row":["Light band row","Single-arm row","Avoid rocking the torso."],
  "Step-Up":["Lower step","Loaded step-up","Place the whole foot on the step."],
  "Battle Ropes":["Shorter waves","Alternating power waves","Keep a steady stance."]
};
function classification(e){
  const n=e.name.toLowerCase();
  const pattern=[["Squat",/squat|leg press/],["Lunge",/lunge|step-up/],["Hinge",/deadlift|swing|hip thrust/],["Pull",/row|pulldown|pull-up|chin-up/],["Push",/press|push-up|dip/],["Rotation",/rotation|wood chop/],["Core",/plank|dead bug|bird dog/]].find(([,re])=>re.test(n))?.[0]||"Other";
  const equipment=e.equipment||n.match(/dumbbell|barbell|cable|kettlebell|machine|band|medicine ball|stability ball|battle ropes/)?.[0]||(/push-up|plank|dead bug/.test(n)?"bodyweight":"");
  const plane=/rotation|wood chop|bench press|chest press|push-up|chest fly/.test(n)?"Transverse":
    /lateral|side plank|skater|jumping jack/.test(n)?"Frontal":/Squat|Lunge|Hinge/.test(pattern)?"Sagittal":"";
  return {pattern,equipment,plane,...state.cues[e.id]};
}
function movementInfo(e){
  const m=classification(e),[down,up,cue]=movementPairs[e.name]||[];
  return `<p class="muted">${esc([m.pattern,m.plane,m.equipment,m.secondary,m.level||e.level].filter(Boolean).join(" · "))}</p>
    <p>${esc(m.cue||cue)}</p><p>Regression · ${esc(m.down||down||"—")}<br>Progression · ${esc(m.up||up||"—")}</p>
    ${page==="live"?"":btn("Edit movement details",`editMovement('${e.id}')`,"secondary compact")}`;
}
function editMovement(id){
  const e=library().find(e=>e.id===id),m=classification(e),[down,up,cue]=movementPairs[e.name]||[];
  const dialog=$("movementDialog");
  dialog.innerHTML=`<form onsubmit="event.preventDefault();state.cues['${id}']=formValues(this);save();$('movementDialog').close();results(limit)">
    <h2>${esc(e.name)}</h2>${input("Secondary muscles","secondary",m.secondary)}
    ${input("Equipment","equipment",m.equipment)}${input("Difficulty","level",m.level||e.level)}
    ${input("Movement pattern","pattern",m.pattern)}${input("Plane","plane",m.plane)}
    ${input("Regression","down",m.down||down)}${input("Progression","up",m.up||up)}
    ${memo("Coaching cues","cue",m.cue||cue)}
    <button class="primary">Save details</button>${btn("Cancel","$('movementDialog').close()")}</form>`;
  dialog.showModal();
}
function muscleMap(){
  const areas=[
    ["Shoulders","M26 27Q10 27 10 46L24 43ZM54 27Q70 27 70 46L56 43Z"],
    ["Chest","M26 28L40 32L54 28L55 46L40 50L25 46Z"],
    ["Biceps","M10 47L23 44L18 67L6 65ZM57 44L70 47L74 65L62 67Z"],
    ["Core","M26 49L40 53L54 49L51 83H29Z"],
    ["Quadriceps","M26 85H54L60 101L54 130H43L40 99L37 130H26L20 101Z"],
    ["Back","M113 27L130 32L147 27L151 44L142 76H118L109 44Z"],
    ["Triceps","M108 39L114 52L107 70H96ZM152 39L146 52L153 70H164Z"],
    ["Glutes","M118 78H142L150 98H110Z"],
    ["Hamstrings","M110 100H128L126 130H116ZM132 100H150L144 130H134Z"],
    ["Calves","M116 132H126L127 147L123 170H117L113 147ZM134 132H144L147 147L143 170H137L133 147Z"]
  ];
  return `<details><summary>Muscle map & movement filters</summary>
    <svg class="bodymap" viewBox="0 0 170 185"><circle cx="40" cy="14" r="11"/><circle cx="130" cy="14" r="11"/>
    ${areas.map(([name,d])=>`<path tabindex="0" role="button" aria-label="${name}" onclick="chooseMuscle('${name}')" onkeydown="if(event.key==='Enter')this.click()" d="${d}"><title>${name}</title></path>`).join("")}</svg>
    <p class="muted">Select a region to filter. Suggested classifications are editable.</p>
    <div class="grid"><label>Pattern<select id="pattern" onchange="results()"><option value="">All</option>${options([...new Set(library().map(e=>classification(e).pattern))])}</select></label>
    <label>Plane<select id="plane" onchange="results()"><option value="">All</option>${options(["Sagittal","Frontal","Transverse"])}</select></label></div></details>`;
}
function chooseMuscle(name){
  $("muscle").value=name;
  results();
  toast(name+" · "+$("count").textContent);
}

