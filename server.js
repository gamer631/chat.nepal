require("dotenv").config();
const express=require("express");
const http=require("http");
const helmet=require("helmet");
const crypto=require("crypto");
const path=require("path");
const Database=require("better-sqlite3");
const {Server}=require("socket.io");

const app=express();
const server=http.createServer(app);
const io=new Server(server,{cors:{origin:false},maxHttpBufferSize:16_000,allowRequest:(req,cb)=>{const origin=req.headers.origin;let allowed=!origin;if(origin){try{allowed=process.env.SITE_URL?new URL(origin).origin===new URL(process.env.SITE_URL).origin:new URL(origin).host===req.headers.host}catch{allowed=false}}cb(allowed?null:"Origin not allowed",allowed)}});
const PORT=Number(process.env.PORT||3000);
const SECRET=process.env.SESSION_SECRET||"";
const IP_SECRET=process.env.IP_HASH_SECRET||"";
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||"";
if(process.env.NODE_ENV==="production"&&(!SECRET||SECRET.length<32||!IP_SECRET||IP_SECRET.length<32||!ADMIN_PASSWORD||ADMIN_PASSWORD.length<16)){throw new Error("Production requires SESSION_SECRET and IP_HASH_SECRET (32+ chars) and ADMIN_PASSWORD (16+ chars).");}
const defaultRooms=["Lobby","Friendship","Music","Movies","Gaming","Travel"];
let rooms=[];
const dbPath=process.env.DB_PATH||path.join(__dirname,"data","chat.sqlite");
require("fs").mkdirSync(path.dirname(dbPath),{recursive:true});
const db=new Database(dbPath);
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS bans(id INTEGER PRIMARY KEY, ip_hash TEXT NOT NULL, reason TEXT, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, reporter TEXT, reported TEXT, room TEXT, message TEXT, reason TEXT, created_at INTEGER NOT NULL, status TEXT DEFAULT 'open');
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, room TEXT, sender TEXT, body TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS blocks(owner TEXT, blocked TEXT, PRIMARY KEY(owner,blocked));
CREATE TABLE IF NOT EXISTS filtered_words(word TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS admin_events(id INTEGER PRIMARY KEY, action TEXT, target TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rooms(name TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
`);
if(db.prepare("SELECT COUNT(*) AS n FROM rooms").get().n===0)for(const name of defaultRooms)db.prepare("INSERT INTO rooms(name,created_at) VALUES(?,?)").run(name,Date.now());
const refreshRooms=()=>{rooms=db.prepare("SELECT name FROM rooms ORDER BY rowid").all().map(x=>x.name)};
refreshRooms();
const q={
 ban:db.prepare("SELECT 1 FROM bans WHERE ip_hash=? AND expires_at>?"),
 addBan:db.prepare("INSERT INTO bans(ip_hash,reason,expires_at,created_at) VALUES(?,?,?,?)"),
 report:db.prepare("INSERT INTO reports(reporter,reported,room,message,reason,created_at) VALUES(?,?,?,?,?,?)"),
 msg:db.prepare("INSERT INTO messages(room,sender,body,created_at) VALUES(?,?,?,?)"),
 words:db.prepare("SELECT word FROM filtered_words"),
 block:db.prepare("INSERT OR IGNORE INTO blocks(owner,blocked) VALUES(?,?)"),
 isBlocked:db.prepare("SELECT 1 FROM blocks WHERE owner=? AND blocked=?"),
};
const TRUST_PROXY_HOPS=Math.max(0,Math.min(3,Number(process.env.TRUST_PROXY||0)));
app.set("trust proxy",TRUST_PROXY_HOPS);
app.use(helmet({contentSecurityPolicy:{directives:{"default-src":["'self'"],"script-src":["'self'","https://cdn.socket.io"],"style-src":["'self'","'unsafe-inline'"],"img-src":["'self'","data:"],"connect-src":["'self'","ws:","wss:"],"object-src":["'none'"]}}}));
app.use(express.json({limit:"12kb"}));
app.use(express.static(path.join(__dirname,"public"),{extensions:["html"]}));
const now=()=>Date.now();
const clientIp=req=>{const remote=req.socket?.remoteAddress||"unknown";if(!TRUST_PROXY_HOPS)return remote;const forwarded=String(req.headers?.["x-forwarded-for"]||"").split(",").map(x=>x.trim()).filter(Boolean);const chain=[...forwarded,remote];return chain[Math.max(0,chain.length-1-TRUST_PROXY_HOPS)]||remote};
const ipHash=req=>crypto.createHmac("sha256",IP_SECRET||SECRET||"development-only").update(clientIp(req)).digest("hex");
const sign=data=>crypto.createHmac("sha256",SECRET||"development-only").update(data).digest("hex");
const safe=s=>String(s||"").replace(/[<>\u0000-\u001f]/g,"").trim();
const tokenFor=(nick,age,gender,country)=>{const payload=Buffer.from(JSON.stringify({nick,age,gender,country,exp:now()+12*60*60*1000})).toString("base64url");return payload+"."+sign(payload)};
function verifyToken(token){try{const [p,s]=String(token||"").split(".");if(!p||!s||Buffer.byteLength(s)!==Buffer.byteLength(sign(p))||!crypto.timingSafeEqual(Buffer.from(s),Buffer.from(sign(p))))return null;const x=JSON.parse(Buffer.from(p,"base64url").toString());return x.exp>now()?x:null}catch{return null}}
function rate(limit,windowMs){const hits=new Map();return(req,res,next)=>{const k=req.ip,t=now(),a=(hits.get(k)||[]).filter(v=>t-v<windowMs);if(a.length>=limit)return res.status(429).json({error:"Too many requests. Please wait."});a.push(t);hits.set(k,a);if(hits.size>10000){for(const [key,times] of hits){if(!times.length||t-times[times.length-1]>windowMs)hits.delete(key);if(hits.size<=8000)break}}next()}}
app.get("/api/rooms",(req,res)=>res.json({rooms}));
app.post("/api/guest",rate(12,60000),(req,res)=>{
 const nick=safe(req.body.nickname),age=Number(req.body.age),gender=safe(req.body.gender),country=safe(req.body.country);
 if(!Number.isInteger(age)||age<18||age>110)return res.status(403).json({error:"This community is for adults aged 18 and over."});
 if(nick.length<2||nick.length>20||!/^[\p{L}\p{N}_ -]+$/u.test(nick))return res.status(400).json({error:"Choose a nickname of 2–20 letters, numbers, spaces, _ or -."});
 if(!["Woman","Man","Non-binary","Prefer not to say"].includes(gender)||country.length<2||country.length>60)return res.status(400).json({error:"Please complete the profile fields."});
 if(!req.body.accepted||!req.body.adultConfirmed)return res.status(400).json({error:"Confirm the adult requirement and accept the rules."});
 if(socketsByNick.has(nick))return res.status(409).json({error:"That nickname is already online. Please choose another."});
 if(q.ban.get(ipHash(req),now()))return res.status(403).json({error:"Access is temporarily restricted. Contact support if you believe this is a mistake."});
 const token=tokenFor(nick,age,gender,country);
 res.json({token,profile:{nickname:nick,age,gender,country}});
});
app.post("/api/report",rate(8,60000),(req,res)=>{const u=verifyToken(req.body.token);if(!u)return res.status(401).json({error:"Please rejoin."});const target=safe(req.body.reported).slice(0,20),reason=safe(req.body.reason).slice(0,200),message=safe(req.body.message).slice(0,500);if(!target||!reason)return res.status(400).json({error:"Missing report details."});q.report.run(u.nick,target,safe(req.body.room),message,reason,now());res.json({ok:true});});
app.post("/api/block",rate(20,60000),(req,res)=>{const u=verifyToken(req.body.token),target=safe(req.body.blocked).slice(0,20);if(!u)return res.status(401).json({error:"Please rejoin."});if(target&&target!==u.nick)q.block.run(u.nick,target);res.json({ok:true});});
app.post("/api/admin/login",rate(6,60000),(req,res)=>{if(!ADMIN_PASSWORD||typeof req.body.password!=="string"||Buffer.byteLength(req.body.password)!==Buffer.byteLength(ADMIN_PASSWORD)||!crypto.timingSafeEqual(Buffer.from(req.body.password),Buffer.from(ADMIN_PASSWORD)))return res.status(401).json({error:"Invalid admin password."});const token=crypto.randomBytes(32).toString("hex");adminTokens.set(token,now()+2*60*60*1000);res.json({token});});
const adminTokens=new Map();
function admin(req,res,next){const t=(req.headers.authorization||"").replace(/^Bearer /,"");if(!adminTokens.has(t)||adminTokens.get(t)<now())return res.status(401).json({error:"Admin login required."});next()}
app.get("/api/admin/rooms",admin,(req,res)=>res.json({rooms}));
app.post("/api/admin/rooms",admin,(req,res)=>{const name=safe(req.body.name).slice(0,24);if(name.length<2||!/^[\p{L}\p{N} _-]+$/u.test(name))return res.status(400).json({error:"Room names must be 2–24 letters, numbers, spaces, _ or -."});try{db.prepare("INSERT INTO rooms(name,created_at) VALUES(?,?)").run(name,now());db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('create-room',?,?)").run(name,now());refreshRooms();res.json({ok:true,rooms})}catch{res.status(409).json({error:"That room already exists."})}});
app.delete("/api/admin/rooms/:name",admin,(req,res)=>{const name=safe(req.params.name);if(name==="Lobby"||rooms.length<=1)return res.status(400).json({error:"Keep Lobby and at least one room."});db.prepare("DELETE FROM rooms WHERE name=?").run(name);db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('delete-room',?,?)").run(name,now());refreshRooms();res.json({ok:true,rooms})});
app.get("/api/admin/messages",admin,(req,res)=>res.json({messages:db.prepare("SELECT id,room,sender,body,created_at FROM messages ORDER BY id DESC LIMIT 100").all()}));
app.delete("/api/admin/messages/:id",admin,(req,res)=>{db.prepare("DELETE FROM messages WHERE id=?").run(Number(req.params.id));db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('delete-message',?,?)").run(String(req.params.id),now());res.json({ok:true})});
app.get("/api/admin/reports",admin,(req,res)=>res.json({reports:db.prepare("SELECT * FROM reports ORDER BY created_at DESC LIMIT 200").all()}));
app.post("/api/admin/reports/:id/close",admin,(req,res)=>{db.prepare("UPDATE reports SET status='closed' WHERE id=?").run(Number(req.params.id));db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('close-report',?,?)").run(String(req.params.id),now());res.json({ok:true})});
app.post("/api/admin/kick",admin,(req,res)=>{const nick=safe(req.body.nickname).slice(0,20),s=socketsByNick.get(nick);if(!s)return res.status(404).json({error:"User is not online."});s.socket.disconnect(true);db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('kick',?,?)").run(nick,now());res.json({ok:true})});
app.post("/api/admin/ban",admin,(req,res)=>{const nick=safe(req.body.nickname).slice(0,20),minutes=Math.max(1,Math.min(10080,Number(req.body.minutes)||60));const s=socketsByNick.get(nick);if(!s)return res.status(404).json({error:"User is not online; no IP is available to ban."});q.addBan.run(s.ipHash,safe(req.body.reason).slice(0,200),now()+minutes*60000,now());s.socket.disconnect(true);db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('temporary-ban',?,?)").run(nick,now());res.json({ok:true})});
app.get("/api/admin/filter",admin,(req,res)=>res.json({words:q.words.all().map(x=>x.word)}));
app.post("/api/admin/filter",admin,(req,res)=>{const word=safe(req.body.word).toLowerCase().slice(0,50);if(word.length<2)return res.status(400).json({error:"Word must be at least 2 characters."});db.prepare("INSERT OR IGNORE INTO filtered_words(word) VALUES(?)").run(word);db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('add-filter-word',?,?)").run(word,now());res.json({ok:true})});
app.delete("/api/admin/filter/:word",admin,(req,res)=>{const word=safe(req.params.word).toLowerCase();db.prepare("DELETE FROM filtered_words WHERE word=?").run(word);db.prepare("INSERT INTO admin_events(action,target,created_at) VALUES('remove-filter-word',?,?)").run(word,now());res.json({ok:true})});
app.get("/api/admin/events",admin,(req,res)=>res.json({events:db.prepare("SELECT id,action,target,created_at FROM admin_events ORDER BY id DESC LIMIT 100").all()}));
app.get("/api/health",(req,res)=>{try{db.prepare("SELECT 1").get();res.json({ok:true,service:"chat-nepal"})}catch{res.status(503).json({ok:false})}});
app.use((req,res)=>res.status(404).sendFile(path.join(__dirname,"public","404.html")));
const online=new Map(),socketsByNick=new Map();
function broadcastUsers(){io.emit("users",Array.from(online.values()).map(({nickname,room,gender,country})=>({nickname,room,gender,country})))}
io.use((socket,next)=>{const u=verifyToken(socket.handshake.auth?.token);if(!u)return next(new Error("Please join again."));const hash=crypto.createHmac("sha256",IP_SECRET||SECRET||"development-only").update(clientIp(socket.request)).digest("hex");if(q.ban.get(hash,now()))return next(new Error("Temporarily banned."));socket.user=u;socket.ipHash=hash;next()});
io.on("connection",socket=>{
 const u=socket.user;socket.nickname=u.nick;socket.join("Lobby");online.set(socket.id,{nickname:u.nick,room:"Lobby",gender:u.gender,country:u.country});socketsByNick.set(u.nick,{socket,ipHash:socket.ipHash});broadcastUsers();
 socket.emit("history",{room:"Lobby",messages:db.prepare("SELECT id,sender,body,created_at FROM messages WHERE room='Lobby' AND NOT EXISTS (SELECT 1 FROM blocks WHERE owner=? AND blocked=messages.sender) ORDER BY id DESC LIMIT 50").all(u.nick).reverse()});
 socket.on("join-room",room=>{if(!rooms.includes(room))return;for(const r of rooms)socket.leave(r);socket.join(room);const p=online.get(socket.id);if(p){p.room=room;broadcastUsers()}socket.emit("history",{room,messages:db.prepare("SELECT id,sender,body,created_at FROM messages WHERE room=? AND NOT EXISTS (SELECT 1 FROM blocks WHERE owner=? AND blocked=messages.sender) ORDER BY id DESC LIMIT 50").all(room,u.nick).reverse()})});
 let messageTimes=[],lastTyping=0;socket.on("message",data=>{const t=now();messageTimes=messageTimes.filter(x=>t-x<10000);if(messageTimes.length>=8)return socket.emit("notice","You are sending messages too quickly.");messageTimes.push(t);const room=safe(data?.room),body=safe(data?.body);if(!rooms.includes(room)||!socket.rooms.has(room)||!body||body.length>1000)return;const blocked=q.isBlocked.get(u.nick,safe(data?.to||""));if(blocked)return;const words=q.words.all().map(x=>x.word);if(words.some(w=>new RegExp("\\b"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i").test(body)))return socket.emit("notice","Your message contains a filtered word.");if(/https?:\/\/|www\./i.test(body))return socket.emit("notice","Links are not allowed in chat.");const at=now();const payload={room,sender:u.nick,body,created_at:at};if(data.to){const target=safe(data.to);if(target===u.nick||q.isBlocked.get(u.nick,target)||q.isBlocked.get(target,u.nick))return;const recipient=socketsByNick.get(target);if(recipient){recipient.socket.emit("private-message",payload);socket.emit("private-message",payload)}}else{q.msg.run(room,u.nick,body,at);for(const sid of io.sockets.adapter.rooms.get(room)||[]){const peer=io.sockets.sockets.get(sid);if(peer&&!q.isBlocked.get(peer.user.nick,u.nick))peer.emit("message",payload)}}});
 socket.on("typing",room=>{const t=now();if(t-lastTyping<700||typeof room!=="string"||!rooms.includes(room)||!socket.rooms.has(room))return;lastTyping=t;socket.to(room).emit("typing",{nickname:u.nick,room})});
 socket.on("disconnect",()=>{online.delete(socket.id);if(socketsByNick.get(u.nick)?.socket.id===socket.id)socketsByNick.delete(u.nick);broadcastUsers()});
});
setInterval(()=>{const days=Math.max(1,Math.min(90,Number(process.env.MESSAGE_RETENTION_DAYS)||7));db.prepare("DELETE FROM messages WHERE created_at<?").run(now()-days*86400000);db.prepare("DELETE FROM bans WHERE expires_at<?").run(now());for(const [k,v] of adminTokens)if(v<now())adminTokens.delete(k)},60*60*1000).unref();
function shutdown(){const force=setTimeout(()=>process.exit(1),10000);force.unref();io.close(()=>{try{db.close()}catch{}clearTimeout(force);process.exit(0)})}
process.once("SIGTERM",shutdown);
process.once("SIGINT",shutdown);
server.listen(PORT,()=>console.log("Chat.Nepal listening on "+PORT));
