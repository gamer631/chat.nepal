const test=require("node:test");
const assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const path=require("node:path");
const os=require("node:os");
const fs=require("node:fs");

const port=32170+(process.pid%1000);
const base="http://127.0.0.1:"+port;
const db=path.join(os.tmpdir(),"chat-nepal-test-"+process.pid+".sqlite");
let child;
async function waitForServer(){for(let i=0;i<60;i++){try{const r=await fetch(base+"/api/health");if(r.ok)return}catch{}await new Promise(r=>setTimeout(r,250))}throw new Error("Server did not start")}
test("guest join enforces adult age and issues a signed guest session",async t=>{
 child=spawn(process.execPath,[path.join(__dirname,"..","server.js")],{env:{...process.env,NODE_ENV:"test",PORT:String(port),DB_PATH:db,SESSION_SECRET:"test-session-secret",IP_HASH_SECRET:"test-ip-hash-secret",ADMIN_PASSWORD:"test-admin-password"} ,stdio:"ignore"});
 t.after(()=>{child?.kill("SIGTERM");for(const suffix of ["","-shm","-wal"])try{fs.unlinkSync(db+suffix)}catch{}});
 await waitForServer();
 const tooYoung=await fetch(base+"/api/guest",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({nickname:"Young",age:17,gender:"Prefer not to say",country:"Nepal",adultConfirmed:true,accepted:true})});
 assert.equal(tooYoung.status,403);
 const missingAge=await fetch(base+"/api/guest",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({nickname:"NoAge",gender:"Prefer not to say",country:"Nepal",adultConfirmed:true,accepted:true})});
 assert.equal(missingAge.status,403);
 const valid=await fetch(base+"/api/guest",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({nickname:"AdultGuest",age:18,gender:"Prefer not to say",country:"Nepal",adultConfirmed:true,accepted:true})});
 assert.equal(valid.status,200);
 const data=await valid.json();
 assert.ok(data.token);
 assert.equal(data.profile.nickname,"AdultGuest");
});
