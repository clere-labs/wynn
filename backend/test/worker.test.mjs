import {roster} from "../src/roster.js";
import test from "node:test";
import assert from "node:assert/strict";
import worker,{discordMessage} from "../src/index.js";
import {html,css,script} from "../src/dashboard.js";
import {LocalD1} from "./d1-local.mjs";
const ADMIN="a".repeat(25), VIEWER="b".repeat(64);
async function login(req,index=0) {
  const [account,username]=[...roster][index];
  const [status,{proof,server_id}]=await req("/api/auth/start","POST","",{account,username});
  assert.equal(status,200);
  const original=globalThis.fetch;
  let called=false;
  globalThis.fetch=async url=>{
    assert.equal(url.origin,"https://sessionserver.mojang.com");
    assert.equal(url.searchParams.get("serverId"),server_id);
    assert.equal(url.searchParams.get("username"),username);
    called=true;
    return Response.json({id:account.replaceAll("-",""),name:username});
  };
  try {
    const [verified,{token}]=await req("/api/auth/verify","POST","",{proof});
    assert.equal(verified,200);
    assert.ok(called && token);
    assert.equal((await req("/api/auth/verify","POST","",{proof}))[0],401);
    return token;
  } finally { globalThis.fetch=original; }
}

function fixture(){
  const env={DB:new LocalD1(),ADMIN_TOKEN:ADMIN,VIEWER_TOKEN:VIEWER,STATS_PUBLIC:"false",GUILD_LABEL:"Test guild"};
  const queue=[];
  const ctx={waitUntil(p){queue.push(p)}};
  async function req(path,method="GET",token="",payload){
    const headers={};if(token)headers.Authorization="Bearer "+token;if(payload!==undefined)headers["Content-Type"]="application/json";
    const response=await worker.fetch(new Request("https://wynn.clere.org"+path,{method,headers,body:payload===undefined?undefined:JSON.stringify(payload)}),env,ctx);
    const data=await response.json();await Promise.all(queue.splice(0));return [response.status,data];
  }
  return {env,req};
}
const report=()=>({report_id:crypto.randomUUID(),raid_type:"The Nameless Anomaly",players:["ExampleOne","RecruitTwo","RecruitThree","RecruitFour"],party_size:4,aspects:4,emeralds:12000,guild_xp:2500000,seasonal_rating:10});
test("souwuk reports four unlisted recruits and multiple observers count once",async()=>{
  const {req,env}=fixture();
  assert.equal((await req("/api/stats"))[0],401);
  assert.equal((await req("/api/admin/reporters","GET",VIEWER))[0],401);
  assert.equal((await req("/api/raids","POST","fake".repeat(12),report()))[0],401);
  const first=await login(req,1), second=await login(req);
  assert.equal((await req("/api/raids","POST",first,{...report(),players:["One"]}))[0],400);
  const event=report();
  const [status,accepted]=await req("/api/raids","POST",first,event);
  assert.equal(status,201);assert.equal(accepted.status,"accepted");
  assert.equal((await req("/api/raids","POST",second,{...event,report_id:crypto.randomUUID()}))[1].status,"duplicate");
  assert.equal((await req("/api/raids","POST",first,event))[1].status,"duplicate");
  const [,stats]=await req("/api/stats?period=30d","GET",VIEWER);
  assert.equal(stats.total.raids,1);assert.equal(stats.total.participations,4);assert.equal(stats.players[0].username,"ExampleOne");assert.equal(stats.players[0].raids,1);
  assert.deepEqual(stats.recent[0].players.sort(),event.players.sort());assert.equal(stats.total.guild_xp,2500000);
  const [,p]=await req("/api/players/ExampleOne","GET",VIEWER);
  assert.equal(p.raids,1);assert.equal(p.username,"ExampleOne");
  assert.equal(stats.players.length,4);
  for(const player of event.players){
    const [code,detail]=await req("/api/players/"+player,"GET",VIEWER);
    assert.equal(code,200);
    assert.equal(detail.raids,1);
  }
  assert.equal(env.DB.db.prepare("SELECT webhook_state FROM raids").get().webhook_state,"not_configured");
  env.DB.db.exec("UPDATE minecraft_sessions SET expires_at=0");
  assert.equal((await req("/api/raids","POST",first,report()))[0],401);
});
test("validation, reporter rate limits and public stats switch",async()=>{
  const {req,env}=fixture();
  const r=await login(req);
  assert.equal((await req("/api/raids","POST",r,{...report(),party_size:5}))[0],400);
  for(let i=0;i<12;i++)assert.ok([200,201].includes((await req("/api/raids","POST",r,report()))[0]));
  assert.equal((await req("/api/raids","POST",r,report()))[0],429);
  env.STATS_PUBLIC="true";
  assert.equal((await req("/api/stats"))[0],200);
  assert.equal((await req("/api/admin/reporters"))[0],401);
  const {allowed_mentions,embeds}=discordMessage({...report(),received_at:Date.now()},["ExampleOne"]);
  assert.deepEqual(allowed_mentions,{parse:[]});assert.equal(embeds[0].title,"Guild raid completed");
});
test("dashboard asset syntax and headers",async()=>{
  const env={DB:new LocalD1()};
  assert.ok(html.includes("Clere"));assert.ok(css.includes("@media"));
  assert.doesNotThrow(()=>new Function(script));
  const res=await worker.fetch(new Request("https://wynn.clere.org/"),env,{waitUntil(){}});
  assert.equal(res.status,200);assert.ok(res.headers.get("content-security-policy").includes("script-src 'self'"));assert.equal(res.headers.get("cache-control"),"no-store");
});
test("only verified roster UUIDs may report",async t=>{
  const {req,env}=fixture();
  assert.deepEqual([...roster.values()],["AncientIroh","souwuk","S11my","Raiprohm","Naipawa","Stealth321","molony","Kariyot","TwilightPyro","toqether"]);
  const username="AncientIroh", account=[...roster.keys()][0];
  assert.equal((await req("/api/admin/reporters","GET",ADMIN))[1].reporters.length,10);
  assert.equal((await req("/api/admin/reporters","POST",ADMIN,{label:"extra"}))[0],404);
  assert.equal((await req("/api/auth/start","POST","",{account:crypto.randomUUID(),username}))[0],403);
  const [,challenge]=await req("/api/auth/start","POST","",{account,username});
  t.mock.method(globalThis,"fetch",async()=>Response.json({id:"0".repeat(32),name:username}));
  assert.equal((await req("/api/auth/verify","POST","",challenge))[0],403);
  const [,expired]=await req("/api/auth/start","POST","",{account,username});
  env.DB.db.exec("UPDATE minecraft_challenges SET expires_at=0");
  assert.equal((await req("/api/auth/verify","POST","",expired))[0],401);
  const legacy="x".repeat(64);
  const {digest}=await import("../src/index.js");
  env.DB.db.prepare("INSERT INTO reporters VALUES(?,?,?,?,NULL)").run(crypto.randomUUID(),"legacy",await digest(legacy),0);
  assert.equal((await req("/api/raids","POST",legacy,report()))[0],401);
});
test("alliance raid credits only the visible LEAF name",async()=>{
  const {req,env}=fixture();
  env.STATS_PUBLIC="true";
  const token=await login(req,1);
  const raid={...report(),players:["LeafOne"],party_size:1};
  assert.equal((await req("/api/raids","POST",token,raid))[0],201);
  const [,stats]=await req("/api/stats");
  assert.equal(stats.total.raids,1);
  assert.equal(stats.total.participations,1);
  assert.deepEqual(stats.recent[0].players,["LeafOne"]);
  assert.deepEqual(stats.players.map(p=>p.username),["LeafOne"]);
});
