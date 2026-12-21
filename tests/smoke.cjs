// Run from the repository root with Node 22+. No package install required.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const read = path => fs.readFileSync(path, "utf8");
const elements = {};
const context = vm.createContext({
  assert, crypto, URL, structuredClone, console, setInterval(){}, setTimeout(){}, clearTimeout(){},
  window:{scrollTo(){}, print(){}}, prompt:()=>"Test plan", confirm:()=>true,
  alert:message=>{throw Error(message)},
  document:{body:{},querySelector:()=>({open:true}),getElementById(id){
    return elements[id]??={style:{},value:""};
  }},
  fetch:async()=>({ok:true,json:async()=>[
    {id:"db",name:"Dumbbell Bench Press",instructions:["press"]},
    ...Array.from({length:1000},(_,i)=>({id:i+1,name:"Movement "+i}))
  ]})
});
const app=["storage","studio","classes","reviews","coach","portal","app"].map(x=>read(x+".js")).join("\n");
new vm.Script(app);
vm.runInContext(app.slice(0,app.lastIndexOf("init();")),context);
async function workflow(){
  let snapshot;
  save=async(next=state)=>{snapshot=structuredClone(next);return true};
  render();
  assert.match($("app").innerHTML,/Coach dashboard/);
  console.log(starter.length,"starter exercises");
  newProgram();
  resizeProgram({value:16,checkValidity:()=>true});
  setPhase(3,phaseNames[1]);
  newWorkout();
  changeWeek(4);
  go("pick");
  const id="starter-Chest-1";
  favorite(id);
  state.videos[id]="https://example.org/video";
  await importExercises();
  assert.equal(library().length,starter.length+1000);
  assert.match(videoLink(library().find(e=>e.name==="Dumbbell Bench Press")),/Demonstration/);
  $("show").value="Favorites";
  results();
  assert.match($("results").innerHTML,/Dumbbell Bench Press/);
  addExercise(id);
  addExercise("starter-Chest-5");
  moveExercise(0,1);
  moveExercise(0,-1);
  go("builder");
  const w=workout();
  assert.equal(w.exercises[0].reps,"8–12");
  setPhase(3,phaseNames[3]);
  assert.equal(w.exercises[0].reps,"8–12");
  newWorkout(w.id);
  changeWeek(5);
  assert.notEqual(workout().exercises[0].id,w.exercises[0].id);
  exportPDF();
  assert.match($("print-area").innerHTML,/https:\/\/example.org\/video/);
  assert.match($("print-area").innerHTML,/85–100%/);
  startWorkout(w.id);
  setResult(0,0,"weight","185");
  setResult(0,0,"reps","8");
  completeSet(0,0,true);
  assert.equal(volume(state.active),1480);
  assert.ok(state.active.restUntil>Date.now());
  validateBackup(snapshot);
  const backupText=JSON.stringify(snapshot);
  skipRest();
  go("settings");
  await restore({text:async()=>backupText});
  assert.equal(volume(state.active),1480);
  await finishWorkout();
  validateBackup(snapshot);
  assert.match(dataView(),/1,480/);
  const bad=structuredClone(snapshot);
  bad.history[0].exercises[0].targetSets="<invalid>";
  assert.throws(()=>validateBackup(bad));
  $("rmWeight").value=300;
  $("rmReps").value=3;
  calculateRM();
  assert.match($("rmResult").innerHTML,/330 lb/);
  $("plateTarget").value=315;
  $("plateBar").value=45;
  plates();
  assert.match($("plateResult").innerHTML,/45 lb × 3/);
  removePlan();
  assert.equal(state.history.length,1);
  assert.equal(state.workouts.length,0);
}
async function cacheTest(){
  const listeners={}, scope="https://example.org/ViolaApex/";
  const cache=new Map();
  const url=x=>new URL(x.url||x,scope).href;
  vm.runInNewContext(read("sw.js"),{
    self:{registration:{scope},addEventListener:(key,fn)=>listeners[key]=fn},
    Request:class{constructor(path){this.url=url(path)}},
    caches:{open:async()=>({
      addAll:entries=>entries.forEach(r=>cache.set(url(r),fs.readFileSync(url(r).slice(scope.length)||"index.html"))),
      match:r=>cache.get(url(r))
    })},fetch:async()=>{throw Error("offline")}
  });
  let result;
  listeners.install({waitUntil:p=>result=p});
  await result;
  for(const path of ["./","app.js","manifest.webmanifest","apple-touch-icon.png",...JSON.parse(read("manifest.webmanifest")).icons.map(x=>x.src)]){
    result=null;
    listeners.fetch({request:{url:url(path),method:"GET"},respondWith:p=>result=p});
    assert.ok((await result).length);
  }
}
Promise.all([vm.runInContext("("+workflow+")()",context),cacheTest()])
  .then(()=>console.log("Workflow and simulated offline cache passed"));
