"use strict";

// The athlete workspace has its own database. Share only allowlisted training fields.
const athleteMode=typeof location!=="undefined"&&location.pathname.endsWith("/client.html");
function downloadJSON(name,data){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  a.download=name+".json";
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function sharePanel(c){
  return `<details class="card"><summary>Client portal & feedback</summary>
    <p>Send only the selected plan file privately. Clients open <a href="./client.html" target="_blank" rel="noopener">the client portal</a> on their own device and import it. They can return their results as a file.</p>
    <p class="muted">No account or automatic sync. Check exercise and session names and links before sharing. Files are unencrypted.</p>
    <select aria-label="Plan to share" id="sharePlan">${selectRows(assigned(c.id))}</select>
    ${btn("Export client plan","exportAssignment()","secondary full")}
    <label>Import returned results<input type="file" accept=".json" onchange="receiveResults(this.files[0])"></label>
    ${c.responses.map(x=>`<p>${esc(x.date)} · ${esc(x.confirmation)} · ${esc(x.feedback)}</p>`).join("")}</details>`;
}
function assignment(p){
  const {id,name,start,weeks,phases}=p, videos={};
  const workouts=state.workouts.filter(w=>w.program===id).map(w=>({
    id:w.id,name:w.name,program:id,week:w.week,day:w.day,phase:w.phase,notes:"",
    exercises:w.exercises.map(e=>{
      const url=safeURL(state.videos[e.exerciseId]);
      if(url)videos[e.exerciseId]=url;
      const row={id:e.id,exerciseId:e.exerciseId,name:e.name,section:e.section,notes:""};
      for(const [key] of fields)row[key]=e[key];
      row.targets=targets(e).map(({role,weight,reps,rpe})=>({role,weight,reps,rpe}));
      return row;
    })
  }));
  return {kind:"viola-plan-1",program:{id,name,start,weeks,phases,notes:"",goal:""},workouts,videos};
}
function exportAssignment(){
  const p=assigned(personId).find(p=>p.id===$("sharePlan").value);
  if(!p)return toast("Assign a program first");
  downloadJSON("ViolaApex-plan-"+today(),assignment(p));
}
function athleteView(){
  const p=program();
  return heading("ViolaApex","My training")+`<section class="card">
    <label>Import assigned plan<input type="file" accept=".json" onchange="receivePlan(this.files[0])"></label>
    <p class="muted">Use a private device. Data stays in this browser. Send your coach a results file after training.</p></section>
    ${state.active?btn("Resume workout","go('train')","primary full"):""}
    ${p?`<h2>${esc(p.name)}</h2>
    ${plans().map(w=>`<section class="card"><div class="label">Week ${w.week} · ${esc(w.day)} · ${esc(scheduledDate(w,p))}</div><h2>${esc(w.name)}</h2>
      ${w.exercises.map(e=>`<p>${esc(e.name)} · ${e.sets} × ${esc(e.reps)} · ${videoLink(e)}</p>`).join("")}
      ${btn("Start workout",`startWorkout('${w.id}')`,"primary full")}</section>`).join("")}
    <form class="card" onsubmit="event.preventDefault();sendResults(this)">
      <h2>Update coach</h2>
      <label>Schedule<select name="confirmation"><option>Confirmed</option><option>Need to reschedule</option><option>Unable to attend</option></select></label>
      ${memo("Feedback","feedback")}
      <small>Includes completed sets and session notes for this program.</small>
      <button class="primary full">Export results & feedback</button></form>`:""}
    ${analytics(state.history)}${state.history.slice().reverse().map(historyCard).join("")}`;
}
async function receivePlan(file){
  if(!file)return;
  if(state.active)return alert("Finish your current workout before switching plans.");
  try{
    const data=JSON.parse(await file.text());
    if(data.kind!=="viola-plan-1"||data.workouts.some(w=>w.program!==data.program.id))throw Error();
    const next={...state,currentProgram:data.program.id,programs:[data.program],workouts:data.workouts,videos:data.videos};
    validateBackup(next);
    if(program()&&!confirm("Replace the assigned plan? Export previous results first. Local history stays."))return;
    if(await save(next)){state=next;go("home")}
  }catch{alert("Invalid plan file.")}
}
function sendResults(form){
  const id=state.currentProgram;
  downloadJSON("ViolaApex-results-"+today(),{kind:"viola-results-1",program:id,id:uid(),date:today(),...formValues(form),
    history:state.history.filter(h=>h.program===id)});
}
async function receiveResults(file){
  if(!file)return;
  const c=client(personId);
  try{
    const d=JSON.parse(await file.text());
    const p=assigned(c.id).find(x=>x.id===d.program);
    if(!p||d.kind!=="viola-results-1"||!validKey(d.id)||!strings([d.date,d.confirmation,d.feedback]))throw Error();
    if(c.responses.some(r=>r.id===d.id))return toast("Already imported");
    const history=d.history.filter(h=>!state.history.some(x=>x.id===h.id)).map(h=>{
      if(h.program!==p.id||!state.workouts.some(w=>w.program===p.id&&w.id===h.workoutId))throw Error();
      return {...h,clientId:c.id};
    });
    const next={...state,history:[...state.history,...history].sort((a,b)=>a.finished-b.finished)};
    validateBackup(next);
    if(!confirm("Import "+history.length+" new sessions and feedback for "+c.name+"? Verify the sender first."))return;
    c.responses.push({id:d.id,date:d.date,confirmation:d.confirmation,feedback:d.feedback});
    state.history=next.history;
    save();render();
  }catch{alert("Invalid results or mismatched assignment. No sessions imported.")}
}
