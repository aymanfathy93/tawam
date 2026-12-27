import { Sim, experiment, rng } from './src/engine.js';
let ok=0, bad=0; const rows=[];
const chk=(name,got,exp,tol)=>{ const e=Math.abs(got-exp)/(Math.abs(exp)||1), p=e<=tol; p?ok++:bad++; rows.push({name,got:+got.toFixed(4),exp:+exp.toFixed(4),err:(e*100).toFixed(2)+'%',p}); console.log(p?'OK ':'BAD',name,'got',got.toFixed(4),'expected',exp.toFixed(4),(e*100).toFixed(2)+'%'); };
const S24={hours:24,breaks:[]};
const N=(id,k,p={})=>({id,k,name:id,x:0,z:0,p}); const Lk=(a,b,o={})=>({id:a+'>'+b,a,b,...o});
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
const rep=(m,o,f)=>avg([1,2,3,4,5,6,7,8].map(s=>{const r=experiment(m,{...o,reps:1,seed:s*977});return f(r)}));
const G=process.argv[2]||'';
// 1) M/M/1  rho=.8 : Lq=3.2 , Wq = 320 s
if(G!=='b'){ const m={settings:S24,nodes:[N('s','source',{mode:'rate',every:{d:'exp',m:100}}),N('q','queue',{}),N('m','station',{time:{d:'exp',m:80}}),N('k','sink')],links:[Lk('s','q'),Lk('q','m'),Lk('m','k')]};
  const o={warm:10,days:200}; chk('M/M/1 average queue length',rep(m,o,r=>r.nodes.q.avg),3.2,.05); chk('M/M/1 utilisation',rep(m,o,r=>r.nodes.m.s.work),.8,.01); chk('M/M/1 waiting time (s)',rep(m,o,r=>r.nodes.q.wait),320,.05); }
// 2) M/D/1 : Lq = rho^2/(2(1-rho)) =1.6
if(G!=='b'){ const m={settings:S24,nodes:[N('s','source',{mode:'rate',every:{d:'exp',m:100}}),N('q','queue',{}),N('m','station',{time:80}),N('k','sink')],links:[Lk('s','q'),Lk('q','m'),Lk('m','k')]};
  chk('M/D/1 average queue length',rep(m,{warm:10,days:200},r=>r.nodes.q.avg),1.6,.05); }
// 3) M/M/3 rho=.8 , Erlang C: Lq=2.5888
if(G!=='b'){ const m={settings:S24,nodes:[N('s','source',{mode:'rate',every:{d:'exp',m:100}}),N('q','queue',{}),N('m','station',{time:{d:'exp',m:240},servers:3}),N('k','sink')],links:[Lk('s','q'),Lk('q','m'),Lk('m','k')]};
  chk('M/M/3 average queue length',rep(m,{warm:10,days:200},r=>r.nodes.q.avg),2.5888,.05); }
if(G!=='a'){
// 4) two exponential stations, no buffer, saturated: throughput = 2/3 mu
{ const m={settings:S24,nodes:[N('s','source',{}),N('a','station',{time:{d:'exp',m:60}}),N('b','station',{time:{d:'exp',m:60}}),N('k','sink')],links:[Lk('s','a'),Lk('a','b'),Lk('b','k')]};
  chk('Blocking pair throughput per hour (2/3 mu)',rep(m,{warm:1,days:60},r=>r.perDay/24),40,.01);
  m.nodes.splice(2,0,N('q','queue',{cap:2})); m.links=[Lk('s','a'),Lk('a','q'),Lk('q','b'),Lk('b','k')];
  chk('Blocking pair, buffer 2: (B+2)/(B+3) mu',rep(m,{warm:1,days:60},r=>r.perDay/24),60*4/5,.01); }
// 5) deterministic line, by hand: 40/65/50 s => 3600/65 per hour; lead= 40+65+50 + waits
{ const m={settings:S24,nodes:[N('s','source',{}),N('a','station',{time:40}),N('b','station',{time:65}),N('c','station',{time:50}),N('k','sink')],links:[Lk('s','a'),Lk('a','b'),Lk('b','c'),Lk('c','k')]};
  const r=experiment(m,{warm:.1,days:1,reps:1}); chk('Fixed line output per day',r.perDay,86400/65,.002); chk('Fixed line: first station blocked share',r.nodes.a.s.block,25/65,.01); chk('Fixed line: last station starved share',r.nodes.c.s.starve,15/65,.01); }
// 6) availability MTBF 60 min operating , MTTR 15 => output factor .8
{ const m={settings:S24,nodes:[N('s','source',{}),N('a','station',{time:60,mtbf:60,mttr:15}),N('k','sink')],links:[Lk('s','a'),Lk('a','k')]};
  chk('Breakdowns 60/15 min: output per hour',rep(m,{warm:1,days:150},r=>r.perDay/24),48,.01); }
// 7) conveyor: 12 m at .1 m/s, pitch 1 → transit 120 s; feed every 20 s ; in-system 6
{ const m={settings:S24,nodes:[N('s','source',{mode:'rate',every:20}),N('c','conveyor',{L:12,v:.1,pitch:1}),N('k','sink')],links:[Lk('s','c'),Lk('c','k')]};
  const r=experiment(m,{warm:.1,days:.5,reps:1}); chk('Conveyor transit time (s)',r.lead.avg,120,.001); chk('Conveyor items on belt',r.nodes.c.avg,6,.01);
  m.nodes[0].p={}; const r2=experiment(m,{warm:.1,days:.5,reps:1}); chk('Conveyor max rate per hour = v/pitch',r2.perDay/24,360,.005);
  m.nodes.splice(2,0,N('w','station',{time:30})); m.links=[Lk('s','c'),Lk('c','w'),Lk('w','k')]; const r3=experiment(m,{warm:.1,days:.5,reps:1}); chk('Accumulating belt fills up (items)',r3.nodes.c.avg,12,.09); chk('Accumulating belt output per hour',r3.perDay/24,120,.003); }
// 8) assembly: 1 body + 4 wheels, wheels every 10 s => one unit each 40 s ; body each 30
{ const m={settings:S24,nodes:[N('s','source',{mode:'rate',every:30}),N('w','source',{mode:'rate',every:10}),N('a','station',{time:20}),N('k','sink')],links:[Lk('s','a',{main:true}),Lk('w','a',{qty:4}),Lk('a','k')]};
  const r=experiment(m,{warm:.05,days:1,reps:1}); chk('Assembly limited by parts: units per hour',r.perDay/24,90,.02); }
// 9) shift 8 h with 30 min break: 60 s station => 450 a day
{ const m={settings:{hours:8,breaks:[{at:4,min:30}]},nodes:[N('s','source',{}),N('a','station',{time:60}),N('k','sink')],links:[Lk('s','a'),Lk('a','k')]};
  const r=experiment(m,{warm:1,days:3,reps:1}); chk('Shift with break: output per day',r.perDay,450,.003); }
// 10) forklift: 100 m each way, 1 m/s, load+unload 20+20 , cap 1 => cycle 240 s
{ const m={settings:S24,nodes:[N('s','source',{}),N('q','queue',{cap:50}),{...N('k','queue',{cap:1e6}),x:60,z:40},{...N('f','fleet',{count:1,v:1,load:20,unload:20,cap:1})}],links:[Lk('s','q'),{...Lk('q','k'),via:'f'}]};
  const r=experiment(m,{warm:.1,days:1,reps:1}); chk('Forklift trips per hour',r.fleets.f.trips/24,15,.01); chk('Forklift loaded km = empty km',r.fleets.f.km1,r.fleets.f.km0,.02);
  m.nodes[3].p.cap=5; const r2=experiment(m,{warm:.1,days:1,reps:1}); chk('Forklift with 5 per trip: units per hour',r2.fleets.f.moved/24,75,.01); m.nodes[3].p.count=2; const r3=experiment(m,{warm:.1,days:1,reps:1}); chk('Two forklifts',r3.fleets.f.moved/24,150,.08); }
// 11) injection jobs with changeover: A 100 pcs@36 s , B 50@72 s, setup 3600 => 7200+7200... cycle
{ const m={settings:{plasticHours:24},nodes:[{...N('a','station',{cal:'plastic',jobs:[{type:'A',qty:100,ct:36,out:1,setup:3600,scrap:0},{type:'B',qty:50,ct:144,out:2,setup:3600,scrap:0}]})},N('k','sink')],links:[Lk('a','k')]};
  m.nodes[0].p.cal='plastic'; const r=experiment(m,{warm:0,days:40,reps:1}); chk('Injection with mold change: parts per day',r.perDay,150/(3600+3600+3600+3600)*86400,.02); }
// 12) line with stations on it
{ const m={settings:S24,nodes:[N('s','source',{}),N('l','line',{L:30,v:.05,pitch:1,stations:[{name:'1',pos:5,time:40},{name:'2',pos:12,time:60},{name:'3',pos:20,time:50}]}),N('k','sink')],links:[Lk('s','l'),Lk('l','k')]};
  const r=experiment(m,{warm:.2,days:1,reps:1}); chk('Assembly line output per hour',r.perDay/24,60,.004); }
// 13) shared operator: two machines 60 s each, one operator => 60/h total
{ const m={settings:S24,nodes:[N('s','source',{}),N('a','station',{time:60,crew:'c'}),N('b','station',{time:60,crew:'c'}),N('c','crew',{count:1}),N('k','sink')],links:[Lk('s','a'),Lk('s','b'),Lk('a','k'),Lk('b','k')]};
  const r=experiment(m,{warm:.1,days:1,reps:1}); chk('One operator on two machines: units per hour',r.perDay/24,60,.01); }
// 14) scrap 10%
{ const m={settings:S24,nodes:[N('s','source',{}),N('a','station',{time:60,scrap:10}),N('k','sink')],links:[Lk('s','a'),Lk('a','k')]};
  chk('Scrap 10 percent: good units per hour',rep(m,{warm:.1,days:40},r=>r.perDay/24),54,.01); }
}
console.log(ok,'passed',bad,'failed'); import fs from 'fs'; fs.writeFileSync('checks'+G+'.json',JSON.stringify(rows)); process.exit(bad?1:0);
