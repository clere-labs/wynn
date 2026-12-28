import test from "node:test";
import assert from "node:assert/strict";
import worker,{discordMessage} from "../src/index.js";
import {html,css,script} from "../src/dashboard.js";
import {LocalD1} from "./d1-local.mjs";
const ADMIN="a".repeat(64), VIEWER="b".repeat(64);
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
const report=()=>({report_id:crypto.randomUUID(),raid_type:"The Nameless Anomaly",players:["ExampleOne"],party_size:4,aspects:4,emeralds:12000,guild_xp:2500000,seasonal_rating:10});
test("secure report lifecycle, database dedup and privacy",async()=>{
  const {req,env}=fixture();
  assert.equal((await req("/api/stats"))[0],401);
  assert.equal((await req("/api/admin/reporters","GET",VIEWER))[0],401);
  assert.equal((await req("/api/raids","POST","fake".repeat(12),report()))[0],401);
  const [created,first]=await req("/api/admin/reporters","POST",ADMIN,{label:"Reporter 1"});
  assert.equal(created,201);assert.equal(first.reporter_token.length,64);
  const [,second]=await req("/api/admin/reporters","POST",ADMIN,{label:"Reporter 2"});
  assert.equal((await req("/api/admin/members","POST",ADMIN,{username:"ExampleOne",consent:true}))[0],200);
  const [,config]=await req("/api/reporters/config","GET",first.reporter_token);
  assert.deepEqual(config.approved_players,["ExampleOne"]);
  const bad={...report(),players:["NonConsenting"]};
  assert.equal((await req("/api/raids","POST",first.reporter_token,bad))[0],403);
  const event=report();
  const [status,accepted]=await req("/api/raids","POST",first.reporter_token,event);
  assert.equal(status,201);assert.equal(accepted.status,"accepted");
  assert.equal((await req("/api/raids","POST",second.reporter_token,{...event,report_id:crypto.randomUUID()}))[1].status,"duplicate");
  assert.equal((await req("/api/raids","POST",first.reporter_token,event))[1].status,"duplicate");
  const [,stats]=await req("/api/stats?period=30d","GET",VIEWER);
  assert.equal(stats.total.raids,1);assert.equal(stats.total.participations,4);assert.equal(stats.players[0].username,"ExampleOne");assert.equal(stats.players[0].raids,1);
  assert.equal(stats.recent[0].players.length,1);assert.equal(stats.total.guild_xp,2500000);
  const [,p]=await req("/api/players/ExampleOne","GET",VIEWER);
  assert.equal(p.raids,1);assert.equal(p.username,"ExampleOne");
  assert.equal((await req("/api/players/NonConsenting","GET",VIEWER))[0],404);
  assert.equal((await req("/api/admin/members","POST",ADMIN,{username:"ExampleOne",consent:false}))[0],200);
  assert.equal((await req("/api/players/ExampleOne","GET",VIEWER))[0],404);
  const [,after]=await req("/api/stats","GET",VIEWER);
  assert.deepEqual(after.players,[]);assert.deepEqual(after.recent[0].players,[]);assert.equal(after.total.raids,1);
  assert.equal(env.DB.db.prepare("SELECT webhook_state FROM raids").get().webhook_state,"not_configured");
  assert.equal((await req("/api/admin/reporters/"+first.id,"DELETE",ADMIN))[0],200);
  assert.equal((await req("/api/reporters/config","GET",first.reporter_token))[0],401);
});
test("validation, reporter rate limits and public stats switch",async()=>{
  const {req,env}=fixture();
  const [,r]=await req("/api/admin/reporters","POST",ADMIN,{label:"Reporter"});
  assert.equal((await req("/api/raids","POST",r.reporter_token,{...report(),party_size:5}))[0],400);
  for(let i=0;i<12;i++)assert.ok([200,201].includes((await req("/api/raids","POST",r.reporter_token,{...report(),players:[]}))[0]));
  assert.equal((await req("/api/raids","POST",r.reporter_token,{...report(),players:[]}))[0],429);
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
