"use strict";
let classId="", classDate="", sound, lock, tv=false;
const findClass=id=>state.classes.find(c=>c.id===id);
const modes=["HIIT","Circuit","Tabata","EMOM","AMRAP","Appointment"];
function classCard(c,date){
  const done=classDone(c,date);
  return `<section class="card hero summit">
    <div class="label">${esc(c.time)} · ${c.mode} ${done?"· Completed":""}</div>
    <h2>${esc(c.name)}</h2><p>${c.stations.length} stations · ${c.rounds} rounds · ${clock(duration(c))}</p>
    <p class="muted">${c.work}s work / ${c.rest}s rest · ${esc(c.location)}</p>
    <div class="row">${btn(done?"Repeat":"Check in & start",`checkIn('${c.id}','${date}')`,"primary")}
    ${btn("Edit",`editClass('${c.id}')`,"secondary")}</div></section>`;
}
function classesView(){
  return heading("Coaching","Classes & appointments")+
    (state.live?btn("Resume "+state.live.name,"go('live')","primary full"):"")+
    btn("+ Schedule session","editClass()","primary full")+
    state.classes.map(c=>`<div class="section-title">${c.date} ${c.repeat.map(i=>days[i].slice(0,3)).join(" / ")}</div>
      ${classCard(c,scheduleOn(today()).includes(c)?today():c.date)}`).join("")+
    '<div class="section-title">Session history</div>'+
    state.logs.slice().reverse().map(l=>`<details class="card"><summary>${l.date} · ${esc(l.name)} · ${l.present.length} present</summary>
      <p>${l.completed?"Completed":"Ended early"} · ${esc(l.notes)}</p>
      ${l.present.map(id=>`<p>${esc(clientName(id))} · ${esc(l.scores[id]||"Checked in")}</p>`).join("")}
      ${btn("Edit results",`editLog('${l.id}')`)}</details>`).join("");
}
function editClass(id="",date=today()){
  classId=id;classDate=date;
  go("classForm");
}
function classForm(){
  const c=findClass(classId)||{name:"Full Body HIIT",date:classDate,time:"",location:"IT83 Gym",mode:"HIIT",
    repeat:[],rounds:4,work:40,rest:20,recovery:90,
    stations:["Goblet Squat","Push-Up","Seated Cable Row","Step-Up","Battle Ropes","Plank"]};
  return heading("Schedule",classId?"Edit session":"New session")+`<form class="card" onsubmit="event.preventDefault();storeClass(this)">
    ${input("Session name","name",c.name,"text","required")}
    <div class="grid">${input("First date","date",c.date,"date","required")}${input("Start time","time",c.time,"time","required")}</div>
    ${input("Location","location",c.location)}
    <p>Repeat weekly</p><div class="repeat">${days.map((day,i)=>`<label><input type="checkbox" name="repeat" value="${i}" ${c.repeat.includes(i)?"checked":""}>${day.slice(0,3)}</label>`).join("")}</div>
    ${btn("Tue + Thu","presetDays(this.form)","secondary compact")}
    <label>Format<select name="mode" onchange="presetClock(this.form)">${options(modes,c.mode)}</select></label>
    <div class="grid">${[["Rounds","rounds",1,100],["Work (s)","work",1,7200],["Between stations (s)","rest",0,1800],["Between rounds (s)","recovery",0,1800]]
      .map(([label,key,min,max])=>input(label,key,c[key],"number",`required min="${min}" max="${max}"`)).join("")}</div>
    <label>Use a workout as stations<select onchange="useStations(this.form,this.value)"><option value="">Select workout</option>
      ${selectRows(state.workouts.map(w=>({id:w.id,name:w.name+" · W"+w.week})))}</select></label>
    ${memo("Stations, one per line","stations",c.stations.join("\n"))}
    <p class="muted">AMRAP uses one continuous work interval per round. EMOM advances one station each minute. Round recovery replaces the last station’s rest.</p>
    <button class="primary full">Save session</button>
    ${btn("Cancel","go('classes')","secondary full")}
    ${classId?btn("Delete schedule","removeClass()","danger full"):""}</form>`;
}
function presetDays(form){
  for(const box of form.querySelectorAll('[name=repeat]'))box.checked=["1","3"].includes(box.value);
  const start=form.elements.date.value||today();
  form.elements.date.value=datePlus(start,[1,0,1,0,4,3,2][weekday(start)]);
}
function presetClock(form){
  const [work,rest,recovery,rounds]={
    HIIT:[40,20,90,4],Circuit:[45,15,60,3],Tabata:[20,10,10,8],
    EMOM:[60,0,0,3],AMRAP:[600,0,60,1],Appointment:[3600,0,0,1]
  }[form.elements.mode.value];
  for(const [key,value] of Object.entries({work,rest,recovery,rounds}))form.elements[key].value=value;
  if(form.elements.mode.value==="Appointment")form.elements.stations.value="Coaching session";
  if(form.elements.mode.value==="Tabata")form.elements.stations.value=form.elements.stations.value.split("\n")[0];
}
function useStations(form,id){
  const w=state.workouts.find(w=>w.id===id);
  if(w)form.elements.stations.value=w.exercises.map(e=>e.name).join("\n");
}
function storeClass(form){
  const d=formValues(form);
  d.repeat=new FormData(form).getAll("repeat").map(Number);
  d.stations=d.stations.split("\n").map(x=>x.trim()).filter(Boolean);
  if(!d.name.trim()||!d.stations.length||d.stations.length>50)return alert("Enter a title and 1–50 stations.");
  for(const key of ["rounds","work","rest","recovery"])d[key]=Number(d[key]);
  if(d.mode==="EMOM")Object.assign(d,{work:60,rest:0,recovery:0});
  const row=findClass(classId)||{id:uid(),present:[],scores:{}};
  Object.assign(row,d);
  if(!classId)state.classes.push(row);
  focusDate=d.date;
  save();go("home");
}
function removeClass(){
  if(confirm("Remove this schedule? Past check-ins and results will stay.")){
    state.classes=state.classes.filter(c=>c.id!==classId);
    save();go("classes");
  }
}
function checkIn(id,date){
  if(state.live)return go("live");
  classId=id;
  classDate=date;
  go("checkin");
}
function rosterInputs(present,scores={}){
  return state.clients.map(c=>`<div class="entry">
    <label class="row"><input type="checkbox" name="present" value="${c.id}" ${present.includes(c.id)?"checked":""}>${esc(c.name)}</label>
    ${scores===null?"":input("Performance / modifications","score-"+c.id,scores[c.id])}</div>`).join("")||
    '<p class="muted">Add clients from the roster to track attendance, or start without names.</p>';
}
function checkinView(){
  const c=findClass(classId);
  return heading(shortDate(classDate)+" · "+c.time,c.name)+`<section class="card">
    <h2>${c.mode} · ${clock(duration(c))}</h2>
    <ol>${c.stations.map(n=>`<li>${esc(n)}</li>`).join("")}</ol>
    <form onsubmit="event.preventDefault();beginClass(this)">
      ${input("Session date","date",classDate,"date","required")}
      <h2>Attendance</h2>${rosterInputs(c.present,null)}
      <small>Last roster preselected. Confirm who is present today. TV slots follow check-in list order.</small><label class="row"><input type="checkbox" name="rotate" checked> Rotate starting stations</label>
      <label class="row"><input type="checkbox" name="audio" checked> Audible cues</label>
      <button class="primary full">Start · 5s countdown</button>
      ${btn("Cancel","go('classes')","secondary full")}
    </form></section>`;
}
// Intervals use absolute deadlines. Background throttling never adds extra rest.
function timeline(c){
  const steps=[{kind:"Get ready",round:1,index:0,seconds:5}];
  const n=c.mode==="AMRAP"?1:c.stations.length;
  for(let r=1;r<=c.rounds;r++){
    for(let i=0;i<n;i++){
      steps.push({kind:"Work",round:r,index:i,seconds:c.work});
      if(i<n-1&&c.rest)steps.push({kind:"Rotate",round:r,index:i+1,seconds:c.rest});
    }
    if(r<c.rounds&&c.recovery)steps.push({kind:"Recover",round:r+1,index:0,seconds:c.recovery});
  }
  return steps;
}
const duration=c=>timeline(c).slice(1).reduce((s,x)=>s+1000*x.seconds,0);
function beginClass(form){
  if(state.live)return go("live");
  const c=findClass(classId), data=new FormData(form);
  c.present=data.getAll("present");
  state.live={...cloneRow(c),id:uid(),classId:c.id,date:data.get("date"),scores:{},notes:"",
    rotate:data.has("rotate"),audio:data.has("audio"),started:Date.now(),step:0,until:Date.now()+5000,paused:null};
  if(state.live.audio)enableAudio();
  save();go("live");
}
function enableAudio(){
  try{
    if(!sound)sound=new (window.AudioContext||window.webkitAudioContext)();
    sound.resume().catch(()=>toast("Audio unavailable"));
    beep(550);
  }catch{toast("Audio unavailable")}
}
function beep(frequency){
  if(!sound||!state.live?.audio)return;
  const o=sound.createOscillator(),g=sound.createGain();
  o.frequency.value=frequency;
  g.gain.value=.12;
  o.connect(g);g.connect(sound.destination);o.start();o.stop(sound.currentTime+.16);
}
async function keepAwake(){
  if(!navigator.wakeLock||lock||page!=="live"||!state.live||state.live.paused!==null||!sequence(state.live)[state.live.step])return;
  try{
    const token=await navigator.wakeLock.request("screen");
    if(page!=="live"||!state.live||state.live.paused!==null||!sequence(state.live)[state.live.step]){token.release();return}
    lock=token;
    token.addEventListener("release",()=>{if(lock===token)lock=null});
  }catch{}
}
function releaseScreen(){
  lock?.release();
  lock=null;
}
function advance(l,steps,now){
  while(l.step<steps.length&&l.paused===null&&now>=l.until){
    l.step++;
    if(steps[l.step])l.until+=steps[l.step].seconds*1000;
  }
}
let lastCue="", cachedClass, steps;
function sequence(l){
  if(cachedClass!==l){cachedClass=l;steps=timeline(l)}
  return steps;
}
function tickClass(){
  const l=state.live;
  if(!l)return;
  const seq=sequence(l), before=l.step, now=Date.now();
  advance(l,seq,now);
  if(before!==l.step){
    save();
    beep(seq[l.step]?.kind==="Work"?1100:480);
    if(!seq[l.step])releaseScreen();
    if(page==="live")render();
  }
  if(page!=="live"||!$("countdown"))return;
  const remaining=l.paused??Math.max(0,l.until-now);
  $("countdown").textContent=seq[l.step]?clock(remaining+999):"00:00";
  const sec=Math.ceil(remaining/1000), cue=l.id+"-"+l.step+"-"+sec;
  if(seq[l.step]&&l.paused===null&&sec<=3&&cue!==lastCue){lastCue=cue;beep(740)}
}
function timerAction(action){
  tickClass();
  const l=state.live, seq=sequence(l);
  if(!seq[l.step])return;
  if(action==="pause"){
    if(l.paused===null){l.paused=Math.max(0,l.until-Date.now());releaseScreen()}
    else{l.until=Date.now()+l.paused;l.paused=null;keepAwake();if(l.audio)enableAudio()}
  }else if(action==="extend"){
    if(l.paused===null)l.until+=10000;
    else l.paused+=10000;
  }else{
    const paused=l.paused!==null;
    l.step++;
    const ms=(seq[l.step]?.seconds||0)*1000;
    l.until=Date.now()+ms;
    l.paused=paused?ms:null;
    if(!ms)releaseScreen();
    beep(800);
  }
  save();render();
}
function displayMode(){
  tv=!tv;
  document.body.classList.toggle("tv",tv);
  if(tv)document.documentElement.requestFullscreen?.().catch(()=>{});
  else if(document.fullscreenElement)document.exitFullscreen?.();
  render();
}
function liveView(){
  const l=state.live;
  if(!l)return classesView();
  const seq=sequence(l), s=seq[l.step], n=l.stations.length;
  const title=i=>l.mode==="AMRAP"?l.stations.join(" • "):l.stations[i];
  const next=s&&seq.slice(l.step+1).find(x=>x.kind==="Work"&&(x.round!==s.round||x.index!==s.index));
  const pool=tv?[]:library();
  const movement=s&&pool.find(e=>normalize(e.name)===normalize(title(s.index)));
  const stations=s&&l.rotate&&l.mode!=="AMRAP"?l.present.map((id,i)=>`<div class="tile"><b>${tv?"Slot "+(i+1):esc(clientName(id))}</b>
    <span>${esc(title((s.index+i)%n))}</span></div>`).join(""):"";
  return `<section class="timer ${s?.kind==="Work"?"work":""}">
    <div class="row between"><strong>${tv?esc(l.mode):esc(l.name)}</strong>
    ${btn(tv?"Exit display":"TV display","displayMode()","secondary compact")}</div>
    <div class="label">${s?`${l.paused!==null?"Paused · ":""}${s.kind} · Round ${s.round}/${l.rounds} · Station ${s.index+1}/${l.mode==="AMRAP"?1:n}`:"Complete"}</div>
    <div id="countdown">00:00</div>
    <h1>${s?esc(title(s.index)):"Session complete"}</h1>
    <p>${next?"Next · "+esc(title(next.index)):""}</p>
    ${s?`<div class="controls">${btn(l.paused===null?"Pause":"Resume","timerAction('pause')","primary")}
    ${btn("+10 sec","timerAction('extend')")}${btn("Skip","timerAction('skip')")}</div>`:""}
    </section><div class="assignments">${stations}</div>
    ${tv?"":`${movement?`<section class="card">${videoLink(movement)}${movementInfo(movement)}</section>`:""}
    <div class="row">${btn(l.audio?"Mute":"Enable cues","state.live.audio=!state.live.audio;if(state.live.audio)enableAudio();save();render()")}
    ${btn("Record results","go('results')")}</div>
    <details><summary>All station demonstrations & alternatives</summary>
    ${l.stations.map(name=>{
      const e=pool.find(x=>normalize(x.name)===normalize(name));
      return `<article class="card"><h3>${esc(name)}</h3>${videoLink(e||{name})}${e?movementInfo(e):""}</article>`;
    }).join("")}</details>
    <p class="muted">Keep this screen open for cues. The clock catches up after backgrounding. TV mode hides client names. Only mirror this screen.</p>
    ${btn("Finish & review","go('results')","primary full")}
    ${btn("Discard session","discardClass()","danger full")}`}`;
}
let logId="";
function editLog(id){logId=id;go("log")}
function resultsView(){
  const l=page==="log"?state.logs.find(x=>x.id===logId):state.live;
  return heading("Attendance & results",l.name)+`<form class="card" onsubmit="event.preventDefault();finishClass(this)">
    ${rosterInputs(l.present,l.scores)}${memo("Private class notes","notes",l.notes)}
    <button class="primary full">${page==="log"?"Save changes":"Save & end session"}</button>
    ${page==="log"?btn("Cancel","go('classes')","secondary full"):btn("Save draft & return to timer","finishClass(this.form,true)","secondary full")}</form>`;
}
function finishClass(form,draft=false){
  const editingLog=page==="log";
  const l=editingLog?state.logs.find(x=>x.id===logId):state.live, data=new FormData(form);
  if(!editingLog&&!draft&&l.step<sequence(l).length&&!confirm("End the session early?"))return;
  l.present=data.getAll("present");
  l.scores=Object.fromEntries(l.present.map(id=>[id,data.get("score-"+id)]));
  l.notes=data.get("notes");
  if(!editingLog&&!draft){
    l.completed=l.step>=sequence(l).length;
    l.finished=Date.now();
    state.logs.push(l);
    state.live=null;
    cachedClass=null;
    releaseScreen();
  }
  save();go(draft?"live":"classes");
}
function discardClass(){
  if(!confirm("Discard this session and check-ins?"))return;
  state.live=null;cachedClass=null;releaseScreen();save();go("classes");
}
setInterval(tickClass,250);

