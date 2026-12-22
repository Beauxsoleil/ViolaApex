// Exercise the release scripts in browser order with deterministic adapters.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const read=p=>fs.readFileSync(p,"utf8");

function loadPage(file){
  const elements={};
  class FormData {
    constructor(values){this.values=values}
    get(key){return this.values[key]??null}
    getAll(key){return this.values[key]||[]}
    has(key){return Object.hasOwn(this.values,key)}
    [Symbol.iterator](){return Object.entries(this.values)[Symbol.iterator]()}
  }
  const sandbox=vm.createContext({
    FormData,assert,console,crypto,URL,structuredClone, navigator:{}, location:{pathname:"/"+file},
    setInterval(){},clearTimeout(){},setTimeout(){},window:{scrollTo(){},print(){}},
    confirm:()=>true,prompt:()=>"Template",alert:message=>{throw Error(message)},
    document:{body:{classList:{remove(){}}},querySelector:()=>({open:false}),getElementById(id){
      return elements[id]??={value:"",style:{},checkValidity:()=>true};
    }}
  });
  for(const [,path] of read(file).matchAll(/<script src=".\/(.*?)">/g)){
    vm.runInContext(read(path).replace(/\ninit\(\);\s*$/,""),sandbox,{filename:path});
  }
  vm.runInContext("save=async()=>{validateBackup(JSON.parse(JSON.stringify(state)));return true};",sandbox);
  return sandbox;
}
async function trainer(){
  assert(!athleteMode);
  const legacy={...state};
  for(const key of Object.keys(coachDefaults()))delete legacy[key];
  state=upgrade(legacy);
  validateBackup(state);
  const c={name:"Private Athlete",id:uid(),contact:"Secret Contact",limits:"Sensitive",notes:"Private Note",goals:"",experience:"",reviews:[],responses:[]};
  state.clients.push(c);
  newProgram();
  newWorkout();
  go("pick");
  addExercise("starter-Chest-1");
  addExercise("starter-Chest-5");
  go("builder");
  workout().exercises[0].group="A1";
  workout().exercises[1].group="A2";
  workout().exercises[1].notes="Private Cue";
  workout().notes="Private Coaching";
  setTarget(0,0,"weight",{type:"number",value:"120",checkValidity:()=>true});
  setTarget(0,0,"role",{type:"select",value:"Warm-up",checkValidity:()=>true});
  undoWorkout(true);
  assert.equal(targets(workout().exercises[0])[0].role,"Working");
  undoWorkout(false);
  assert.equal(targets(workout().exercises[0])[0].role,"Warm-up");
  saveTemplate();
  const source=program(), copy=copyPlan(source,c.id);
  openPlan(copy.id);
  assert.notEqual(plans()[0].id,state.workouts[0].id);
  plans()[0].exercises[0].weight=80;
  assert.equal(state.workouts[0].exercises[0].weight,"");
  $("fromWeek").value="1";$("toWeek").value="2";$("percent").value="10";$("setDelta").value="1";
  duplicateWeek();
  assert.equal(plans()[1].exercises[0].sets,4);
  assert.equal(plans()[1].exercises[0].targets[0].weight,132);
  viewClient(c.id);
  assert.match(profileView(),/Private Athlete/);
  const data=assignment(copy);
  assert.doesNotMatch(JSON.stringify(data),/Private|Secret|Sensitive/);
  const date="2026-12-22";
  const row={id:uid(),name:"Class",mode:"HIIT",date,time:"17:30",location:"Gym",repeat:[1,3],rounds:4,
    work:40,rest:20,recovery:90,stations:["Goblet Squat","Push-Up","Plank","A","B","C"],present:[],scores:{}};
  state.classes.push(row);
  assert.equal(scheduleOn("2026-12-24").length,1);
  assert.equal(scheduleOn("2026-12-23").length,0);
  assert.equal(scheduleOn("2026-12-17").length,0);
  assert.equal(duration(row),1630000);
  assert.equal(duration({...row,mode:"AMRAP",rounds:1,work:600}),600000);
  checkIn(row.id,date);
  beginClass({present:[c.id],date,rotate:"on"});
  const l=state.live;
  assert.match(liveView(),/Private Athlete/);
  tv=true;
  assert.doesNotMatch(liveView(),/Private Athlete/);
  tv=false;
  timerAction("pause");
  const remaining=l.paused;
  timerAction("extend");
  assert.equal(l.paused,remaining+10000);
  timerAction("skip");assert.equal(l.step,1);
  timerAction("pause");
  assert.equal(l.paused,null);
  advance(l,timeline(l),l.until+21000);
  assert.equal(l.step,3);
  advance(l,timeline(l),l.until+4000000);
  assert.equal(l.step,timeline(l).length);
  go("results");
  finishClass({present:[c.id],date,notes:"Well done",["score-"+c.id]:"10 rounds"});
  assert.equal(attendance(c.id).length,1);
  assert.equal(state.logs[0].scores[c.id],"10 rounds");
  for(const key of ["home","clients","classes","profile","assessment","data","settings","plans","library","train","builder","classForm"]){
    go(key);
    assert.ok($("app").innerHTML.length);
    for(const [,handler] of $("app").innerHTML.matchAll(/on\w+="([^"]*)"/g)){
      new Function("event",handler.replace(/&#(\d+);/g,(_,v)=>String.fromCharCode(v)));
    }
  }
  validateBackup(JSON.parse(JSON.stringify(state)));
  const invalid=structuredClone(state);
  invalid.clients[0].id="unsafe'";
  assert.throws(()=>validateBackup(invalid));
  const pkg=readTrainerPlan(JSON.parse(JSON.stringify(data)));
  assert.throws(()=>readTrainerPlan({...pkg,kind:"viola-results-1"}));
  assert.throws(()=>readTrainerPlan({...pkg,program:{...pkg.program,id:"wrong"}}));
  const original=state;
  const personal=addTrainerPlan(pkg,"",today());
  validateBackup(personal);
  assert.equal(personal.programs.length,original.programs.length+1);
  assert.equal(personal.programs.at(-1).clientId,"");
  assert.notEqual(personal.currentProgram,copy.id);
  assert.notEqual(personal.workouts.at(-1).id,pkg.workouts.at(-1).id);
  assert.equal(personal.history,original.history);
  const assignedCopy=addTrainerPlan(pkg,c.id,today());
  assert.equal(assignedCopy.programs.at(-1).clientId,c.id);
  validateBackup(assignedCopy);
  return JSON.stringify(data);
}
async function athlete(){
  assert(athleteMode);
  await receivePlan({text:async()=>transfer});
  assert.equal(plans().length,2);
  startWorkout(plans()[0].id);
  assert.equal(state.active.exercises[0].sets[0].weight,120);
  setResult(0,0,"reps","10");
  completeSet(0,0,true);
  assert.equal(nextSet(state.active).i,1);
  await finishWorkout();
  assert.equal(page,"home");
  let output;
  downloadJSON=(_,data)=>output=data;
  sendResults({feedback:"Good",confirmation:"Confirmed"});
  return JSON.stringify(output);
}
async function checkResults(){
  const file={text:async()=>transfer};
  viewClient(state.clients[0].id);
  await receiveResults(file);
  await receiveResults(file);
  assert.equal(forClient(personId).length,1);
  assert.equal(forClient("").length,0);
  assert.equal(volume(state.history[0]),1200);
  validateBackup(state);
  deleteClient();
  assert.equal(state.clients.length+state.history.length+state.logs[0].present.length,0);
  assert.equal(state.programs.length,1);
}
(async()=>{
  const coach=loadPage("index.html"), client=loadPage("client.html");
  const run=(ctx,f)=>vm.runInContext("("+f+")()",ctx);
  client.transfer=await run(coach,trainer);
  coach.transfer=await run(client,athlete);
  await run(coach,checkResults);
  console.log("Coaching, timer, migration, programming and client exchange passed");
})();
