"use strict";

function coachDefaults(){
  return {clients:[],classes:[],logs:[],templates:[],live:null,cues:{},business:"Viola Training LLC"};
}
function upgrade(data){
  return {...coachDefaults(),...data};
}
function validateCoach(d,check,number){
  const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&datePlus(x,0)===x;
  const photo=x=>!x||typeof x==="string"&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(x);
  const rowList=list=>Array.isArray(list)&&list.every(x=>validKey(x?.id))&&new Set(list.map(x=>x.id)).size===list.length;
  const plain=x=>x&&typeof x==="object"&&!Array.isArray(x);
  const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
  const text=x=>typeof x==="string";
  check(text(d.business)&&plain(d.cues)&&Object.values(d.cues).every(x=>plain(x)&&strings(Object.values(x))));
  check(rowList(d.clients)&&rowList(d.classes)&&rowList(d.logs)&&rowList(d.templates));
  for(const c of d.clients){
    check(strings([c.name,c.contact,c.notes,c.goals,c.experience,c.limits])&&photo(c.photo)&&(!c.due||date(c.due)));
    check(rowList(c.reviews)&&rowList(c.responses));
    for(const r of c.reviews)check(date(r.date)&&photo(r.photo)&&strings(Object.values(r)));
    for(const r of c.responses)check(strings([r.date,r.confirmation,r.feedback]));
  }
  const linked=id=>!id||d.clients.some(c=>c.id===id);
  for(const p of d.programs)check(linked(p.clientId));
  for(const w of [...d.workouts,...d.templates]){
    check(text(w.name)&&Array.isArray(w.exercises)&&days.includes(w.day)&&phaseNames.includes(w.phase)&&text(w.notes));
    for(const e of w.exercises){
      check(validKey(e.id)&&validKey(e.exerciseId)&&text(e.name)&&integer(e.sets,1,50));
      check(strings([e.group,e.reps,e.section,e.notes,e.tempo,e.intensity])&&[e.rest,e.weight,e.rpe,e.rir].every(number));
      if(e.targets!==undefined){
        check(Array.isArray(e.targets)&&e.targets.length<=e.sets);
        for(const t of e.targets)check(plain(t)&&(!Object.prototype.hasOwnProperty.call(t,"role")||roles.includes(t.role))&&
          (!Object.prototype.hasOwnProperty.call(t,"reps")||text(t.reps))&&["weight","rpe"].every(k=>!Object.prototype.hasOwnProperty.call(t,k)||number(t[k])));
      }
    }
  }
  for(const h of [...d.history,...(d.active?[d.active]:[])]){
    check(linked(h.clientId)&&validKey(h.program)&&validKey(h.workoutId));
    for(const e of h.exercises)for(const s of e.sets)if(s.target)check(plain(s.target)&&roles.includes(s.target.role)&&text(s.target.reps)&&number(s.target.weight)&&number(s.target.rpe));
  }
  check(d.live===null||plain(d.live));
  for(const c of [...d.classes,...d.logs,...(d.live?[d.live]:[])]){
    check(validKey(c.id)&&date(c.date)&&strings([c.name,c.location,c.time])&&modes.includes(c.mode));
    check(integer(c.rounds,1,100)&&integer(c.work,1,7200)&&integer(c.rest,0,1800)&&integer(c.recovery,0,1800));
    check(strings(c.stations)&&integer(c.stations.length,1,50)&&Array.isArray(c.repeat)&&c.repeat.every(i=>integer(i,0,6)));
    check(strings(c.present)&&c.present.every(id=>validKey(id)&&linked(id))&&plain(c.scores)&&strings(Object.values(c.scores)));
    if(!d.classes.includes(c))check(validKey(c.classId)&&text(c.notes)&&Number.isFinite(c.started)&&Number.isFinite(c.until)&&
      integer(c.step,0,timeline(c).length)&&(c.paused===null||Number.isFinite(c.paused)&&c.paused>=0));
  }
}

