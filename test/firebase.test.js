const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
test("Firebase hosting and database rules are configured",()=>{
 const cfg=JSON.parse(fs.readFileSync(path.join(root,"firebase.json"),"utf8"));
 const rules=JSON.parse(fs.readFileSync(path.join(root,"database.rules.json"),"utf8"));
 assert.equal(cfg.hosting.public,"public");
 assert.equal(cfg.database.rules,"database.rules.json");
 assert.equal(rules.rules.roomMessages.$room[".read"].includes("query.limitToLast <= 50"),true);
 assert.ok(rules.rules.privateMessages);
 assert.ok(rules.rules.privateChats["$chatId"][".read"].includes("data.child('members').child(auth.uid)"), "private chat reads must require membership at each chat");
});
test("Firebase web app contains authentication and chat entry points",()=>{
 const html=fs.readFileSync(path.join(root,"public","index.html"),"utf8");
 const app=fs.readFileSync(path.join(root,"public","app.js"),"utf8");
 assert.match(html,/id="authForm"/);
 assert.match(html,/id="messageForm"/);
 assert.match(app,/createUserWithEmailAndPassword/);
 assert.match(app,/signInWithPopup/);
 assert.match(app,/privateMessages/);
 assert.match(app,/limitToLast\(50\)/);
});
test("Firebase config does not contain service account secrets",()=>{
 const config=fs.readFileSync(path.join(root,"public","firebase-config.js"),"utf8");
 assert.doesNotMatch(config,/private_key|client_email|BEGIN PRIVATE KEY/i);
});
