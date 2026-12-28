export const favicon = `<svg xmlns='http://www.w3.org/2000/svg' width='2048' height='2048' viewBox='23 -46 1248 1248'>
<title>Clere logo</title>
<path fill='#f1fae8' d='M587.5 54 1032 313V839L587.5 1100 143 839V313Z'/>
<polygon points='587.5,303.8 819.9,439.0 819.9,713.4 587.5,850.3 355.4,713.4 355.4,439.0' fill='#31934a'/>
<g id='outline' fill='#073f23'>
<path d='M 587.5,20 L 1062,295.5 L 1062,614 L 1002.5,649 L 1002.5,331 L 587.5,89.5 L 173,331 L 173,821 L 447,982 L 387.5,1017 L 113.5,856 L 113.5,295.5 Z'/>
<path d='M 1062,722 L 1062,856 L 587.5,1135 L 459,1059.5 L 518.5,1024.5 L 587.5,1065.5 L 1002.5,821 L 1002.5,756.5 Z'/>
<path id='diagonal-bar' d='M 278.5,1103.5 L 1180.5,564.5 L 1180.5,629.5 L 333.5,1136 Z'/>
</g>
</svg>`;

export const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jasmine Dragon · Clere</title><link rel="icon" type="image/svg+xml" href="/leaf.svg"><link rel="stylesheet" href="/app.css"><script defer src="/app.js"></script></head>
<body>
<header><a class="brand" href="/" aria-label="Clere guild raids">
Clere</a>
<nav><a href="/#activity">Activity</a><a href="/#players">Players</a><a href="/#types">Raid types</a><a href="/#recent">History</a></nav>
<a id="admin-link" class="solid" href="/admin"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></svg>Admin</a></header>
<main>
<section class="hero"><div><div class="eyebrow">WYNNCRAFT &nbsp; / &nbsp; LEAF</div>
<h1 id="guild">Jasmine Dragon</h1><p id="stamp" aria-live="polite">Loading guild raids…</p></div>
<dl id="summary" hidden></dl>
<form id="unlock" hidden><label id="key-label" for="key">Viewer key</label>
<div class="row"><input required type="password" id="key" autocomplete="current-password"><button class="solid">Unlock</button></div></form></section>
<div id="error" role="alert" hidden></div>
<div id="dashboard" hidden>
<section id="activity"><div class="row"><h2>Raid activity</h2>
<div class="periods" role="group" aria-label="Statistics period"><button data-period="7d">7 days</button><button data-period="30d">30 days</button><button data-period="all">All time</button></div></div>
<div id="plot"></div>
<div class="row muted"><span id="range"></span><span id="peak"></span></div></section>
<div class="pair"><section id="players"><h2>Top raiders</h2><div id="ranking"></div></section>
<section id="types"><h2>Raid types</h2><div id="breakdown"></div></section></div>
<section id="recent"><h2>Recent raids</h2><div id="history"></div></section>
</div>
<div id="admin" hidden><section><h2>Reporting accounts</h2><p>Only these Minecraft accounts can submit raids.</p><div id="roster"></div></section>
</div>
</main>
<footer><a href="/">Clere / Guild raids</a><button id="refresh">Refresh</button><button id="lock" hidden>Lock</button></footer>
<dialog id="detail" aria-labelledby="name"><form method="dialog"><button>Close</button></form><h2 id="name"></h2><p id="count"></p><div id="personal"></div><h3>Recent raids</h3><div id="personal-history"></div></dialog>
</body></html>`;

export const css = `
@font-face{font-family:Geist;src:url(/geist.woff2);font-display:swap}
@font-face{font-family:Pixel;src:url(/pixel.woff2);font-display:swap}
*{box-sizing:border-box}
[hidden]{display:none!important}
:root{font:14px Geist,system-ui,sans-serif;color:#0c2015;--ink:#10592f;--muted:#506457;--line:#e5efe5;--shadow:0 10px 28px #113e200d,0 3px 7px #113e2009;scroll-padding-top:88px;font-variant-numeric:tabular-nums}
body{margin:0;padding:16px 24px 0}
body:before{content:"";position:absolute;z-index:-1;inset:0 0 auto;height:clamp(430px,56vh,590px);background:linear-gradient(transparent 20%,white 99%),radial-gradient(#184a2e26 1px,transparent 1px) 0 0/24px 24px,linear-gradient(100deg,#edf9dfce 20%,#e3f3dc52 85%),url(/leaf-village.webp) center/cover}
a{color:inherit;text-decoration:none}
nav,footer,.row,.periods,.brand,.item{display:flex;align-items:center}
header{max-width:1024px;margin:auto;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:8px 20px 8px 24px;border-radius:16px;background:#ffffffd9;box-shadow:0 8px 32px #122b1916;backdrop-filter:blur(18px);position:sticky;top:16px;z-index:5}
.brand{font:700 21px Pixel,monospace;justify-self:start;gap:8px}
nav{gap:28px;font-weight:550;color:var(--muted);font-size:13px}
nav a:first-child{color:#123f24}
nav a:hover,.player:hover,footer a:hover{color:var(--ink);text-decoration:underline;text-underline-offset:4px}
#admin-link{justify-self:end;display:flex;align-items:center;gap:8px}
button,input,.solid{font:600 13px Geist,sans-serif;cursor:pointer;border:none;padding:10px 16px;border-radius:12px;background:#eff5ee;color:inherit;min-height:38px}
button:hover{background:#deeddf}
button:disabled{opacity:.5}
.solid{color:white;background:#11562e;box-shadow:0 5px 12px #124b2938;min-height:40px;padding-inline:19px}
.solid:hover{background:#093f22}
:focus-visible{outline:3px solid #267643;outline-offset:3px}
main,footer{max-width:928px;margin:auto}
.hero{padding:clamp(36px,6vh,78px) 0 18px}
h1,h2,h3,dd,p,dl{margin:0}
h1{color:#083d20;font:700 clamp(42px,5.7vw,78px)/1.06 Pixel,monospace;letter-spacing:-.025em;margin:4px 0 10px}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.1em;color:#195631}
#stamp{color:#294834;font-size:14px}
dl{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:28px}
dl div,#activity,.pair section,#recent,#admin section,dialog,#unlock{border-radius:16px;background:#fff;box-shadow:var(--shadow)}
dl div{padding:16px 20px;background:#ffffffeb}
dt,.muted,footer,p{color:var(--muted);font-size:13px}
dd{font-size:clamp(18px,2vw,26px);font-weight:650;letter-spacing:-.03em;margin-top:4px}
dl div:first-child dd{color:var(--ink)}
#activity,.pair section,#recent,#admin section,dialog,#unlock{padding:20px 24px}
h2{font-size:20px;letter-spacing:-.03em;font-weight:650}
h3{margin-top:20px}
.row,footer{justify-content:space-between;gap:10px}
.periods{background:#eff5ee;border-radius:12px;padding:3px}
.periods button{font-size:12px;min-height:30px;padding:6px 12px;border-radius:9px}
[aria-pressed=true]{background:white;color:var(--ink);box-shadow:0 2px 6px #113e2017}
#plot{margin:16px 0 6px}
#plot svg{display:block;width:100%;overflow:visible}
#plot text{font:12px Geist;fill:#4a6253}
#plot rect:hover,#plot rect:focus{fill:#073e21}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:18px 0}
.pair section{min-width:0}
#ranking,#breakdown,#history{margin-top:12px;max-height:240px;overflow:auto;scrollbar-width:thin}
#history{max-height:164px}
.item{gap:12px;padding:10px 0;font-size:13px;min-height:41px}
.item+.item{border-top:1px solid var(--line)}
.item>:last-child{margin-left:auto;text-align:right}
.player,.item b{font-weight:600}
.bar{flex:1;min-width:0}
progress{display:block;appearance:none;width:100%;height:6px;margin-top:5px;border:none;border-radius:6px;overflow:hidden;background:#e9f3e8}
progress::-webkit-progress-bar{background:#e9f3e8}
progress::-webkit-progress-value{background:linear-gradient(90deg,#125631,#75b945);border-radius:6px}
#breakdown progress::-webkit-progress-value{background:linear-gradient(90deg,#336327,#aaca59)}
progress::-moz-progress-bar{background:#257038}
.empty{color:var(--muted);padding:34px 8px;text-align:center;font-size:13px}
#plot .empty{background:linear-gradient(180deg,#fff,#f1f8ee);border-radius:12px;padding:48px 8px}
#unlock{max-width:440px;margin-top:20px}
#unlock label{display:block;margin-bottom:8px}
input{font-weight:400;min-width:0;flex:1;cursor:text}
#error{padding:15px;color:#962538;background:#fff5f5;border-radius:12px}
footer{padding:20px 0}
footer a{margin-right:auto}
dialog{width:min(92vw,560px);border:0;max-height:80vh}
dialog::backdrop{background:#0b2d1950;backdrop-filter:blur(4px)}
dialog form{float:right}
#roster{line-height:2;margin-top:16px}
#admin p,dialog p{margin-top:6px}
@media(min-width:761px) and (max-height:720px){
.hero{padding-top:28px}h1{font-size:52px}dl{margin-top:14px}dl div{padding:10px 14px}
#ranking,#breakdown{max-height:180px}#history{max-height:122px}
#activity,.pair section,#recent{padding:14px 18px}
}
@media(max-width:760px){
body{padding:12px}
.hero>div:first-child{text-shadow:0 0 12px #f3ffe6,0 0 5px #f3ffe6}
body:before{background-position:center,0 0,center,32% center}
header{top:8px;padding:8px 12px;grid-template-columns:1fr auto;gap:10px}
nav{grid-row:2;grid-column:1/-1;justify-content:space-between;gap:6px;font-size:12px;padding:0 3px 6px}
.hero{padding:36px 0 14px}
dl{grid-template-columns:1fr 1fr;gap:10px;margin-top:20px}dl div{padding:12px}
.pair{grid-template-columns:1fr;gap:14px;margin:14px 0}
#activity,.pair section,#recent,dialog{padding:16px}
#activity>.row:first-child{align-items:flex-start;flex-direction:column}
#history .item{display:grid;gap:4px}#history .item>:last-child{margin-left:0;text-align:left}
#history{max-height:270px}
.muted{font-size:12px}
}
`;

function dashboard() {
  const $ = id => document.getElementById(id);
  const make = (tag,text,cls) => {
    const node=document.createElement(tag);
    if(text!=null) node.textContent=text;
    if(cls) node.className=cls;
    return node;
  };
  const fmt = n => n.toLocaleString("en-US");
  const date = stamp => new Date(stamp).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"});
  const admin=location.pathname==="/admin";
  let config, key="", period="all", stats;
  function error(e) {
    $("error").textContent=e.message;
    $("error").hidden=false;
  }
  async function api(path,payload) {
    const headers={};
    if(key) headers.Authorization="Bearer "+key;
    const opts={headers};
    if(payload){
      headers["Content-Type"]="application/json";
      opts.method="POST";
      opts.body=JSON.stringify(payload);
    }
    const res=await fetch("/api/"+path,opts);
    const data=await res.json();
    if(!res.ok) throw Object.assign(new Error(data.error),{status:res.status});
    return data;
  }
  function empty(target,message){
    $(target).replaceChildren(make("div",message,"empty"));
  }
  function item(target,...nodes){
    const row=make("div",null,"item");
    row.append(...nodes);
    $(target).append(row);
  }
  function bars(target,rows,people=false) {
    $(target).replaceChildren();
    if(!rows.length) return empty(target,people?"No players recorded in this period.":"No raids recorded in this period.");
    for(const [index,row] of rows.entries()){
      const block=make("div",null,"bar");
      if(people){
        const link=make("a",row.username,"player");
        link.href="/player/"+encodeURIComponent(row.username)+"?period="+period;
        block.append(link);
      } else block.append(row.raid_type);
      const bar=make("progress");
      bar.max=rows[0].raids;
      bar.value=row.raids;
      bar.setAttribute("aria-label",row.username||row.raid_type);
      block.append(bar);
      item(target,make("span",String(index+1).padStart(2,"0"),"muted"),block,make("b",fmt(row.raids)));
    }
  }
  function chart(){
    const plot=$("plot");
    const day=86400000;
    const end=Math.max(Math.floor(Date.now()/day),Date.parse(stats.days.at(-1)?.day||"1970-01-01")/day);
    const first=stats.days.length?Date.parse(stats.days[0].day)/day:end;
    const start=period==="all"?first:Math.min(first,end-Number(period.slice(0,-1))+1);
    const span=end-start+1;
    const step=Math.ceil(span/Math.max(30,Math.floor(plot.clientWidth/10)));
    const values=Array(Math.ceil(span/step)).fill(0);
    for(const row of stats.days) values[Math.floor((Date.parse(row.day)/day-start)/step)]+=row.raids;
    const label=d=>new Date(d*day).toLocaleDateString("en-US",{timeZone:"UTC",month:"short",day:"numeric",year:span>365?"numeric":undefined});
    $("range").textContent=stats.total.raids ? "Dates in UTC" : "";
    $("peak").textContent=!stats.total.raids?"":step===1?"Daily raids":step+"-day totals";
    if(!stats.total.raids) return empty("plot","No guild raids recorded in this period.");
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const width=plot.clientWidth, height=174;
    svg.setAttribute("viewBox","0 0 "+width+" 215");
    svg.setAttribute("aria-label","Guild raid completions by date in UTC");
    function draw(tag,attrs,text){
      const n=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
      if(text!=null)n.textContent=text;
      svg.append(n);
      return n;
    }
    const gradient=draw("linearGradient",{id:"leaf",x1:"0%",x2:"0%",y1:"0%",y2:"100%"});
    gradient.append(draw("stop",{offset:"0%","stop-color":"#0e582b"}),draw("stop",{offset:"100%","stop-color":"#9acb69"}));
    const peak=Math.max(...values),tick=Math.ceil(peak/4);
    const left=42, stride=(width-left)/values.length;
    for(let i=0;i<=4;i++){
      const y=height*(1-i/4)+8;
      draw("line",{x1:left,y1:y,x2:width,y2:y,stroke:"#dfeadd","stroke-dasharray":"4 4"});
      draw("text",{x:0,y:y+4},fmt(i*tick));
    }
    values.forEach((n,i)=>{
      if(!n)return;
      const h=n*height/(4*tick),w=Math.min(54,stride*.76);
      const from=start+i*step,to=Math.min(end,from+step-1);
      const title=label(from)+(from===to?"":" – "+label(to))+" · "+fmt(n)+(n===1?" raid":" raids");
      const rect=draw("rect",{x:left+(i+.5)*stride-w/2,y:height+8-h,width:w,height:h,rx:Math.min(6,w/3),fill:"url(#leaf)",tabindex:0,"aria-label":title});
      rect.append(draw("title",{},title));
      const initial=$("peak").textContent;
      rect.onfocus=rect.onmouseenter=()=>{$("peak").textContent=title;};
      rect.onblur=rect.onmouseleave=()=>{$("peak").textContent=initial;};
    });
    const ticks=Math.min(values.length,width<500?2:6);
    if(ticks>1)for(let i=0;i<ticks;i++){
      const idx=Math.round(i*(values.length-1)/(ticks-1));
      draw("text",{x:left+(idx+.5)*stride,y:206,"text-anchor":i===0?"start":i===ticks-1?"end":"middle"},label(start+step*idx));
    }
    plot.replaceChildren(svg);
  }
  async function player(name){
    const p=await api("players/"+encodeURIComponent(name)+"?period="+period);
    $("name").textContent=p.username;
    $("count").textContent=fmt(p.raids)+" raids · "+(period==="all"?"All time":period.slice(0,-1)+" days");
    bars("personal",p.raid_types);
    $("personal-history").replaceChildren();
    for(const r of p.recent)item("personal-history",r.raid_type,make("span",date(r.received_at),"muted"));
    $("detail").onclose=()=>history.replaceState(null,"","/?period="+period+"#players");
    $("detail").showModal();
  }
  function render(){
    $("dashboard").hidden=$("summary").hidden=false;
    $("summary").replaceChildren();
    const t=stats.total;
    for(const [label,value] of [["Guild raids",t.raids],["Guild XP",t.guild_xp],["Emeralds",t.emeralds],["Seasonal rating",t.seasonal_rating]]){
      const cell=make("div");
      cell.append(make("dt",label),make("dd",fmt(value)));
      $("summary").append(cell);
    }
    $("stamp").textContent=(period==="all"?"All time":"Last "+period.slice(0,-1)+" days")+" · "+fmt(t.participations)+" LEAF participations · "+fmt(t.aspects)+" aspects";
    document.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.period===period));
    chart();
    bars("ranking",stats.players,true);
    bars("breakdown",stats.raid_types);
    $("history").replaceChildren();
    if(!stats.recent.length) empty("history","No completions to show.");
    for(const r of stats.recent){
      item("history",make("b",r.raid_type),make("span",r.players.join(", ")||"No named players","muted"),
           make("span",r.party_size+" LEAF"+" · "+date(r.received_at),"muted"));
    }
  }
  async function manage(){
    const reports=await api("admin/reporters");
    $("roster").textContent=reports.reporters.join(" · ");
    $("stamp").textContent="Administration · Discord "+(config.webhook_configured?"configured":"not configured");
    $("admin").hidden=false;
  }
  async function load(){
    $("error").hidden=true;
    const controls=document.querySelectorAll(".periods button,#refresh,#unlock button");
    controls.forEach(b=>b.disabled=true);
    try{
      config=await api("config");
      $("guild").textContent=config.guild;
      if(admin && !key) {
        $("stamp").textContent="Administration";
        $("key-label").textContent="Administrator key";
        $("unlock").hidden=false;
        return;
      }
      if(admin) await manage();
      else {
        stats=await api("stats?period="+period);
        render();
      }
      $("unlock").hidden=true;
      $("lock").hidden=!key;
      if(location.pathname.startsWith("/player/")) await player(decodeURIComponent(location.pathname.slice(8)));
      else if(location.hash) $(location.hash.slice(1))?.scrollIntoView();
    }catch(e){
      if(e.status===401){
        if(key)error(e);
        key="";
        $("stamp").textContent=admin?"Administration":"Private guild statistics";
        $("key-label").textContent=admin?"Administrator key":"Viewer key";
        $("unlock").hidden=false;
        $("dashboard").hidden=$("summary").hidden=$("admin").hidden=$("lock").hidden=true;
      }else{
        if(!stats)$("stamp").textContent="Could not load data. Try Refresh.";
        error(e);
      }
    }finally{controls.forEach(b=>b.disabled=false);}
  }
  const selected=new URLSearchParams(location.search).get("period");
  if(["7d","30d","all"].includes(selected))period=selected;
  $("unlock").onsubmit=e=>{e.preventDefault();key=$("key").value.trim();$("key").value="";load();};
  $("refresh").onclick=load;
  $("lock").onclick=()=>location.reload();
  document.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{
    period=b.dataset.period;
    history.replaceState(null,"","/?period="+period);
    load();
  });
  $("ranking").onclick=e=>{
    const a=e.target.closest("a");
    if(!a || e.ctrlKey || e.metaKey)return;
    e.preventDefault();
    history.pushState(null,"",a.href);
    player(a.textContent).catch(error);
  };
  window.onpopstate=()=>{if($("detail").open)$("detail").close();else load();};
  new ResizeObserver(()=>{if(stats&&!$("dashboard").hidden)chart();}).observe($("plot"));
  load();
}
export const script="("+dashboard.toString()+")();";
