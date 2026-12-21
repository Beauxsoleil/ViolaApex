"use strict";
const reviewFields={
  intake:"Readiness / PAR-Q+ completion status",
  posture:"Static posture", squat:"Overhead squat", single:"Single-leg squat",
  push:"Pushing", pull:"Pulling", cardio:"Cardio test & result",
  strength:"Strength & endurance tests", correction:"Corrective exercise plan", notes:"Follow-up notes"
};
const measurements={weight:"Weight (lb)",fat:"Body fat (%)",waist:"Waist (in)",hip:"Hips (in)",chest:"Chest (in)",arm:"Arm (in)",thigh:"Thigh (in)"};
const references=[
  ["Knees move inward","Review stance, foot pressure and control during a supported squat."],
  ["Heels rise","Review ankle motion and repeat with a shallower range."],
  ["Torso leans forward","Compare an unloaded box squat and observe trunk control."],
  ["Arms fall forward","Compare arm position with an unloaded wall slide."],
  ["Shoulders elevate","Review load and shoulder control on the push or pull."],
  ["Pelvis shifts","Compare sides and repeat with support."]
];
function assessmentView(){
  const c=client(personId);
  return heading(c.name,"New assessment")+`<form class="card" onsubmit="event.preventDefault();recordReview(this)">
    <div class="grid">${input("Assessment date","date",today(),"date","required")}
    ${input("Reassess on","due",datePlus(today(),28),"date")}</div>
    <p class="muted">Record completion of the official PAR-Q+ separately. These observations do not issue clearance or diagnose an injury.</p>
    <details open><summary>Intake & movement screen</summary>
    ${Object.entries(reviewFields).slice(0,6).map(([k,label])=>memo(label,k)).join("")}</details>
    <details><summary>Compensation reference</summary>
    ${references.map(([k,h])=>`<p><b>${k}</b><br>${h}</p>${btn("Add consideration",`this.form.elements.correction.value+='${h} '`,"secondary compact")}`).join("")}</details>
    <details><summary>Body composition & circumferences</summary><div class="grid">
    ${Object.entries(measurements).map(([k,label])=>input(label,k,"","number",'min="0" step="any" '+(k==="fat"?'max="100"':""))).join("")}</div>
    <label>Optional progress photo with permission<input type="file" id="progressPic" accept="image/jpeg,image/png,image/webp"></label></details>
    ${Object.entries(reviewFields).slice(6).map(([k,label])=>memo(label,k)).join("")}
    <button class="primary full">Save assessment</button>${btn("Cancel","go('profile')","secondary full")}</form>`;
}
async function recordReview(form){
  const row=formValues(form), c=client(personId);
  try{
    row.photo=await readPicture($("progressPic").files[0]);
    if(!form.isConnected)return;
    row.id=uid();
    c.reviews.push(row);
    c.reviews.sort((a,b)=>a.date.localeCompare(b.date));
    c.due=row.due;
    save();go("profile");
  }catch{alert("Choose a JPEG, PNG or WebP under 15 MB.")}
}
function comparison(c){
  const last=c.reviews[c.reviews.length-1],prev=c.reviews[c.reviews.length-2];
  if(!last)return "";
  const rows=Object.entries(measurements).filter(([k])=>last[k]||prev?.[k]);
  return rows.length?`<table><thead><tr><th>Measure</th><th>${esc(prev?.date||"Previous")}</th><th>${last.date}</th></tr></thead>
    <tbody>${rows.map(([k,label])=>`<tr><td>${label}</td><td>${esc(prev?.[k]||"—")}</td><td>${esc(last[k]||"—")}</td></tr>`).join("")}</tbody></table>`:"";
}
function reviewList(c){
  return comparison(c)+c.reviews.slice().reverse().map(r=>`<details class="card"><summary>${r.date} · Assessment</summary>
    ${Object.entries({...reviewFields,...measurements}).filter(([k])=>r[k]).map(([key,label])=>`<p><strong>${label}</strong><br>${esc(r[key])}</p>`).join("")}
    ${r.photo?`<img width="100%" src="${esc(r.photo)}" alt="Progress on ${r.date}">`:""}
    ${btn("Remove assessment",`if(confirm('Remove assessment?')){client(personId).reviews=client(personId).reviews.filter(x=>x.id!=='${r.id}');save();render()}`,"danger compact")}</details>`).join("");
}
function analytics(records){
  const prs=new Map();
  for(const h of records)for(const e of h.exercises)for(const s of e.sets){
    if(s.done&&s.weight>(prs.get(e.name)?.weight||0))prs.set(e.name,s);
  }
  const recent=records.slice(-8),max=Math.max(1,...recent.map(volume));
  if(!records.length)return '<p class="muted">Complete a workout to see load records and volume.</p>';
  return `<section class="card"><h2>Session volume</h2>
    ${recent.map(h=>`<div class="bar" title="${esc(h.name)}"><small>${shortDate(localDay(h.finished))}</small>
      <div class="progress"><div style="width:${100*volume(h)/max}%"></div></div><b>${fmt(volume(h))} lb</b></div>`).join("")}
    <h3>Best logged loads</h3>
    ${[...prs].map(([name,s])=>`<p>${esc(name)} · ${fmt(s.weight)} lb × ${s.reps}</p>`).join("")||"<small>No external loads logged</small>"}</section>`;
}
function historyCard(h){
  return `<details class="card"><summary>${shortDate(localDay(h.finished))} · ${esc(h.name)} · ${fmt(volume(h))} lb</summary>
  ${h.exercises.map(e=>`<h3>${esc(e.name)}</h3>${e.sets.map((s,i)=>s.done?`<p>Set ${i+1} · ${esc(s.weight||0)} lb × ${esc(s.reps)} · RPE ${esc(s.rpe||"—")}</p>`:"").join("")}`).join("")}
  <p>${esc(h.notes)}</p></details>`;
}
function printProgress(){
  const c=client(personId), records=forClient(c.id);
  $("print-area").innerHTML=`<h1>${esc(state.business)}</h1><h2>${esc(c.name)} · Progress report</h2>
    <p>${today()} · ${esc(state.trainer)} ${esc(state.credential)}</p><p>${esc(c.goals)}</p>
    <p>${records.length} workouts · ${attendance(c.id).length} classes</p>${comparison(c)}${analytics(records)}
    ${records.slice(-10).reverse().map(h=>`<p>${localDay(h.finished)} · ${esc(h.name)} · ${fmt(volume(h))} lb</p>`).join("")}`;
  window.print();
}
