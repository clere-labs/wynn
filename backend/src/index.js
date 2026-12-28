import { html, css, script } from "./dashboard.js";

const USERNAME = /^[A-Za-z0-9_]{3,16}$/;
const RAID = /^[A-Za-z0-9][A-Za-z0-9 .:'’-]{1,79}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder();
const MS_DAY = 86400000;
const H = {
  "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer", "Cache-Control": "no-store",
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const json = (value, status = 200, headers = {}) => Response.json(value, { status, headers: {...H, ...headers} });
const asset = (value, type) => new Response(value, {headers: {...H, "Content-Type": type}});
const lower = s => s.toLowerCase();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,"0")).join("");
export async function digest(s) { return hex(await crypto.subtle.digest("SHA-256", encoder.encode(s))); }
function newToken() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
function bearer(request) {
  const match = /^Bearer ([a-zA-Z0-9_-]{32,200})$/.exec(request.headers.get("Authorization") || "");
  return match ? match[1] : "";
}
async function secretEqual(provided, expected) {
  if (!provided || typeof expected !== "string" || expected.length < 32) return false;
  const a = await crypto.subtle.digest("SHA-256", encoder.encode(provided));
  const b = await crypto.subtle.digest("SHA-256", encoder.encode(expected));
  if (typeof crypto.subtle.timingSafeEqual === "function") return crypto.subtle.timingSafeEqual(a,b);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0; for (let i=0; i<x.length; i++) diff |= x[i]^y[i];
  return diff === 0;
}
async function requireAdmin(request, env) {
  if (!await secretEqual(bearer(request), env.ADMIN_TOKEN)) throw new HttpError(401, "Administrator access required");
}
async function requireViewer(request, env) {
  if (String(env.STATS_PUBLIC) === "true") return;
  const token = bearer(request);
  if (!await secretEqual(token, env.VIEWER_TOKEN) && !await secretEqual(token, env.ADMIN_TOKEN))
    throw new HttpError(401, "Viewer access required");
}
async function requireReporter(request, env) {
  const token = bearer(request);
  if (!token) throw new HttpError(401, "Valid reporter token required");
  const row = await env.DB.prepare("SELECT id,label FROM reporters WHERE token_hash=? AND revoked_at IS NULL").bind(await digest(token)).first();
  if (!row) throw new HttpError(401, "Valid reporter token required");
  return row;
}
async function body(request) {
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) throw new HttpError(415,"Expected JSON");
  if (Number(request.headers.get("Content-Length") || 0) > 8192) throw new HttpError(413,"Body too large");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400,"Missing body");
  let bytes = 0, text = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) { await reader.cancel(); throw new HttpError(413,"Body too large"); }
      text += decoder.decode(value,{stream:true});
    }
    text += decoder.decode();
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400,"Invalid JSON");
  } finally { reader.releaseLock(); }
}
function number(v, min, max, field) {
  if (!Number.isSafeInteger(v) || v < min || v > max) throw new HttpError(400, "Invalid " + field);
  return v;
}
export function validateRaid(value) {
  if (typeof value.report_id !== "string" || !UUID.test(value.report_id)) throw new HttpError(400,"Invalid report ID");
  if (typeof value.raid_type !== "string" || !RAID.test(value.raid_type)) throw new HttpError(400,"Invalid raid name");
  if (!Array.isArray(value.players) || value.players.length > 4 || value.players.some(p => typeof p !== "string" || !USERNAME.test(p)))
    throw new HttpError(400,"Invalid participants");
  const players = [...new Set(value.players.map(lower))].sort();
  const party_size = number(value.party_size,1,4,"party size");
  if (players.length !== value.players.length || players.length > party_size) throw new HttpError(400,"Invalid participant count");
  return {report_id:lower(value.report_id),raid_type:value.raid_type.trim(),players,party_size,
    aspects:number(value.aspects,0,1000,"aspects"),emeralds:number(value.emeralds,0,100000000,"emeralds"),
    guild_xp:number(value.guild_xp,0,100000000000,"guild experience"),seasonal_rating:number(value.seasonal_rating,0,10000000,"seasonal rating")};
}
async function rateLimit(db, id, now) {
  const row = await db.prepare("INSERT INTO rate_limits(reporter_id,minute,count) VALUES(?,?,1) ON CONFLICT(reporter_id,minute) DO UPDATE SET count=count+1 RETURNING count").bind(id,Math.floor(now/60000)).first();
  if (row.count > 12) throw new HttpError(429,"Too many reports");
}
async function allowedNames(db) {
  const {results} = await db.prepare("SELECT username,name_key FROM members WHERE consent=1 ORDER BY name_key LIMIT 1000").all();
  return results;
}
async function acceptRaid(request, env, ctx) {
  const reporter = await requireReporter(request,env);
  const now = Date.now();
  const raid = validateRaid(await body(request));
  await rateLimit(env.DB,reporter.id,now);
  const members = new Set((await allowedNames(env.DB)).map(p=>p.name_key));
  if (raid.players.some(p=>!members.has(p))) throw new HttpError(403,"Participant consent changed; refresh configuration");
  // Deliberately exclude raw names of non-consenting participants. Use the server's receipt time.
  const fingerprint = await digest(JSON.stringify([lower(raid.raid_type),raid.players,raid.party_size,raid.aspects,raid.emeralds,raid.guild_xp,raid.seasonal_rating]));
  const id = crypto.randomUUID();
  const sql = "INSERT OR IGNORE INTO raids(id,report_id,reporter_id,raid_type,fingerprint,received_at,party_size,aspects,emeralds,guild_xp,seasonal_rating) SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM raids WHERE fingerprint=? AND received_at>=?)";
  const batch = [env.DB.prepare(sql).bind(id,raid.report_id,reporter.id,raid.raid_type,fingerprint,now,raid.party_size,raid.aspects,raid.emeralds,raid.guild_xp,raid.seasonal_rating,fingerprint,now-90000)];
  for (const name of raid.players) batch.push(env.DB.prepare("INSERT OR IGNORE INTO raid_players(raid_id,name_key) SELECT ?,name_key FROM members WHERE name_key=? AND consent=1 AND EXISTS(SELECT 1 FROM raids WHERE id=?)").bind(id,name,id));
  const result = await env.DB.batch(batch);
  if (!result[0].meta.changes) return json({status:"duplicate"});
  console.log(JSON.stringify({event:"raid_accepted",id}));
  ctx.waitUntil(notify(env,id).catch(()=>console.error(JSON.stringify({event:"notification_failed",id}))));
  return json({status:"accepted",id},201);
}
function since(period) { return period === "7d" ? Date.now()-7*MS_DAY : period === "30d" ? Date.now()-30*MS_DAY : 0; }
const queryAll = async (db,sql,...params) => {
  const statement=db.prepare(sql);
  return (await (params.length?statement.bind(...params):statement).all()).results;
};
async function stats(env, period) {
  const from = since(period), db = env.DB;
  const statements = [
    db.prepare("SELECT COUNT(*) AS raids,COALESCE(SUM(party_size),0) AS participations,COALESCE(SUM(guild_xp),0) AS guild_xp,COALESCE(SUM(emeralds),0) AS emeralds,COALESCE(SUM(aspects),0) AS aspects,COALESCE(SUM(seasonal_rating),0) AS seasonal_rating FROM raids WHERE received_at>=?").bind(from),
    db.prepare("SELECT raid_type,COUNT(*) AS raids FROM raids WHERE received_at>=? GROUP BY raid_type ORDER BY raids DESC,raid_type LIMIT 30").bind(from),
    db.prepare("SELECT m.username,COUNT(*) AS raids,MAX(r.received_at) AS last_raid FROM raid_players p JOIN members m ON m.name_key=p.name_key AND m.consent=1 JOIN raids r ON p.raid_id=r.id WHERE r.received_at>=? GROUP BY m.name_key,m.username ORDER BY raids DESC,m.username COLLATE NOCASE LIMIT 100").bind(from),
    db.prepare("SELECT strftime('%Y-%m-%d',received_at/1000,'unixepoch') AS day,COUNT(*) AS raids FROM raids WHERE received_at>=? GROUP BY day ORDER BY day DESC LIMIT 90").bind(from),
    db.prepare("SELECT r.id,r.raid_type,r.received_at,r.party_size,r.aspects,r.emeralds,r.guild_xp,r.seasonal_rating, COALESCE((SELECT group_concat(m.username,',') FROM raid_players p JOIN members m ON p.name_key=m.name_key AND m.consent=1 WHERE p.raid_id=r.id),'') AS names FROM raids r WHERE r.received_at>=? ORDER BY r.received_at DESC LIMIT 30").bind(from)
  ];
  const [total,types,players,days,recent] = await db.batch(statements);
  return {guild:env.GUILD_LABEL || "Guild",period,total:total.results[0],raid_types:types.results,players:players.results,days:days.results.reverse(),
    recent:recent.results.map(({names,...r})=>({...r,players:names?names.split(","):[]}))};
}
async function playerStats(request,env,name,period) {
  await requireViewer(request,env);
  if (!USERNAME.test(name)) throw new HttpError(404,"Player not found");
  const key=lower(name), from=since(period), db=env.DB;
  const member=await db.prepare("SELECT username FROM members WHERE name_key=? AND consent=1").bind(key).first();
  if (!member) throw new HttpError(404,"Player not found");
  const [summary,types,history]=await db.batch([
    db.prepare("SELECT COUNT(*) AS raids,MAX(r.received_at) AS last_raid FROM raid_players p JOIN raids r ON p.raid_id=r.id WHERE p.name_key=? AND r.received_at>=?").bind(key,from),
    db.prepare("SELECT r.raid_type,COUNT(*) AS raids FROM raid_players p JOIN raids r ON p.raid_id=r.id WHERE p.name_key=? AND r.received_at>=? GROUP BY r.raid_type ORDER BY raids DESC").bind(key,from),
    db.prepare("SELECT r.raid_type,r.received_at FROM raid_players p JOIN raids r ON p.raid_id=r.id WHERE p.name_key=? AND r.received_at>=? ORDER BY r.received_at DESC LIMIT 30").bind(key,from)
  ]);
  return json({username:member.username,period,...summary.results[0],raid_types:types.results,recent:history.results});
}
function webhookUrl(value) {
  try { const u=new URL(value); return u.origin==="https://discord.com" && /^\/api\/webhooks\/\d+\/[\w-]+$/.test(u.pathname) && !u.search && !u.hash ? u.href : null; } catch { return null; }
}
export function discordMessage(raid,players) {
  return {allowed_mentions:{parse:[]},embeds:[{title:"Guild raid completed",description:raid.raid_type,color:0x50c9aa,
    fields:[{name:"Players (opted in)",value:players.length?players.join(", "):"No named participants",inline:false},
      {name:"Party size",value:String(raid.party_size),inline:true},{name:"Seasonal rating",value:String(raid.seasonal_rating),inline:true},
      {name:"Guild XP",value:Number(raid.guild_xp).toLocaleString("en-US"),inline:true},{name:"Emeralds",value:Number(raid.emeralds).toLocaleString("en-US"),inline:true},
      {name:"Aspects",value:String(raid.aspects),inline:true}],timestamp:new Date(raid.received_at).toISOString(),footer:{text:"Clere · Client-reported"}}]};
}
async function notify(env,id) {
  const url=webhookUrl(env.DISCORD_WEBHOOK_URL), now=Date.now(), db=env.DB;
  if (!url) { await db.prepare("UPDATE raids SET webhook_state='not_configured' WHERE id=? AND webhook_state='pending'").bind(id).run(); return; }
  const claim=await db.prepare("UPDATE raids SET webhook_state='sending',webhook_attempts=webhook_attempts+1,webhook_updated_at=? WHERE id=? AND webhook_attempts<3 AND (webhook_state IN ('pending','failed') OR (webhook_state='sending' AND webhook_updated_at<?)) RETURNING *").bind(now,id,now-180000).first();
  if (!claim) return;
  const players=await queryAll(db,"SELECT m.username FROM raid_players p JOIN members m ON m.name_key=p.name_key AND m.consent=1 WHERE p.raid_id=?",id);
  let state="failed";
  try {
    const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(discordMessage(claim,players.map(p=>p.username))),redirect:"error",signal:AbortSignal.timeout(8000)});
    if (res.ok) state="sent";
  } catch { /* keep pending for a bounded retry */ }
  await db.prepare("UPDATE raids SET webhook_state=?,webhook_updated_at=? WHERE id=?").bind(state,Date.now(),id).run();
}
async function admin(request,env,url) {
  await requireAdmin(request,env);
  const db=env.DB, path=url.pathname, method=request.method;
  if (path==="/api/admin/reporters" && method==="GET") return json({reporters:await queryAll(db,"SELECT id,label,created_at,revoked_at FROM reporters ORDER BY created_at DESC")});
  if (path==="/api/admin/reporters" && method==="POST") {
    const data=await body(request), label=typeof data.label==="string"?data.label.trim():"";
    if (!label || label.length>60 || !/^[A-Za-z0-9_ .-]+$/.test(label)) throw new HttpError(400,"Invalid reporter label");
    const token=newToken(), id=crypto.randomUUID();
    await db.prepare("INSERT INTO reporters(id,label,token_hash,created_at) VALUES(?,?,?,?)").bind(id,label,await digest(token),Date.now()).run();
    return json({id,label,reporter_token:token},201);
  }
  if (path.startsWith("/api/admin/reporters/") && method==="DELETE") {
    const id=path.split("/").pop(); if(!UUID.test(id)) throw new HttpError(400,"Invalid reporter ID");
    await db.prepare("UPDATE reporters SET revoked_at=? WHERE id=? AND revoked_at IS NULL").bind(Date.now(),id).run();
    return json({status:"revoked"});
  }
  if (path==="/api/admin/members" && method==="GET") return json({members:await allowedNames(db)});
  if (path==="/api/admin/members" && method==="POST") {
    const data=await body(request);
    if(typeof data.username!=="string" || !USERNAME.test(data.username) || typeof data.consent!=="boolean") throw new HttpError(400,"Expected valid username and consent boolean");
    const key=lower(data.username);
    if(data.consent) await db.prepare("INSERT INTO members(name_key,username,consent,updated_at) VALUES(?,?,1,?) ON CONFLICT(name_key) DO UPDATE SET username=excluded.username,consent=1,updated_at=excluded.updated_at").bind(key,data.username,Date.now()).run();
    else await db.batch([db.prepare("DELETE FROM raid_players WHERE name_key=?").bind(key),db.prepare("DELETE FROM members WHERE name_key=?").bind(key)]);
    return json({status:data.consent?"approved":"removed"});
  }
  throw new HttpError(404,"Not found");
}
export default {
  async fetch(request,env,ctx) {
    try {
      const url=new URL(request.url), path=url.pathname, method=request.method;
      if (method==="GET" && (path==="/" || path==="/admin" || path.startsWith("/player/"))) return asset(html,"text/html; charset=utf-8");
      if (method==="GET" && path==="/app.css") return asset(css,"text/css; charset=utf-8");
      if (method==="GET" && path==="/app.js") return asset(script,"text/javascript; charset=utf-8");
      if (method==="GET" && path==="/health") return json({status:"ok",service:"clere",version:"1.0.0"});
      if (method==="GET" && path==="/api/config") return json({guild:env.GUILD_LABEL || "Guild",public_stats:String(env.STATS_PUBLIC)==="true",webhook_configured:!!webhookUrl(env.DISCORD_WEBHOOK_URL)});
      if (method==="GET" && path==="/api/reporters/config") { await requireReporter(request,env); return json({approved_players:(await allowedNames(env.DB)).map(p=>p.username)}); }
      if (method==="POST" && path==="/api/raids") return await acceptRaid(request,env,ctx);
      if (method==="GET" && path==="/api/stats") { await requireViewer(request,env); return json(await stats(env,url.searchParams.get("period")||"30d")); }
      if (method==="GET" && path.startsWith("/api/players/")) return await playerStats(request,env,decodeURIComponent(path.slice(13)),url.searchParams.get("period")||"30d");
      if (path.startsWith("/api/admin/")) return await admin(request,env,url);
      throw new HttpError(404,"Not found");
    } catch (error) {
      if (error instanceof HttpError) return json({error:error.message},error.status,error.status===429?{"Retry-After":"60"}:{});
      console.error(JSON.stringify({event:"request_error",message:"Operation failed"}));
      return json({error:"Service unavailable"},503);
    }
  },
  async scheduled(_event,env,ctx) {
    ctx.waitUntil((async()=>{
      await env.DB.prepare("DELETE FROM rate_limits WHERE minute<?").bind(Math.floor(Date.now()/60000)-60).run();
      if(!webhookUrl(env.DISCORD_WEBHOOK_URL)) return;
      const stale=Date.now()-180000;
      const rows=await queryAll(env.DB,"SELECT id FROM raids WHERE webhook_attempts<3 AND webhook_state IN ('pending','failed','sending') AND webhook_updated_at<? ORDER BY received_at LIMIT 12",stale);
      for(const row of rows) await notify(env,row.id);
    })());
  }
};
