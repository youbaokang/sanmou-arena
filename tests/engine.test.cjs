'use strict';
const assert=require('node:assert/strict');
const {S,H,RULES,simulate,example,validate,presets,lineup,newMember} = require('../tools/model.cjs').loadModel();
let keys=Object.keys(S)
console.log('rules',Object.keys(RULES).length,'missing',keys.filter(k=>!RULES[k]))
assert.equal(keys.length,Object.keys(RULES).length)
console.log([...new Set(Object.values(RULES).flatMap(r=>Object.keys(r.hooks)))])
let cfg=example()
function check(out){
 let sum=0,healing=0
 for(const u of out.roster){
   assert(u.hp>=0&&u.hp<=u.max&&Number.isInteger(u.hp)&&Number.isInteger(u.taken)&&Number.isInteger(u.dmg))
   assert.equal(u.initial-u.taken+u.received,u.hp,'unbalanced '+u.name)
   sum+=u.dmg-u.taken;healing+=u.rec-u.received
 }
 assert.equal(sum,0);assert.equal(healing,0)
 if(out.events.length)assert(!/NaN|undefined|Infinity|\[object Object\]/.test(JSON.stringify(out.events)))
}
const out=simulate(cfg,cfg.seed)
console.log(out.outcome,out.hp,out.events.length,out.limited,out.roster.map(u=>[u.name,u.dmg,u.rec]))
check(out);assert.deepStrictEqual(out,simulate(cfg,cfg.seed))
for(let i=0;i<presets.length;i++){
 const cf=example()
 cf.teams[0]=lineup(i);cf.teams[1]=lineup((i+1)%presets.length);
 validate(cf);let r=simulate(cf,42);check(r)
}
const names=Object.keys(H),sk=keys.filter(k=>S[k].kind==='可学')
let x=1234,rand=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
function random(a){return [...a].map(i=>[i,rand()]).sort((a,b)=>a[1]-b[1]).map(z=>z[0])}
let seen=new Set(),capped=0,high=0
const loops=Number(process.argv[2]||100)
console.time('stress')
for(let i=0;i<loops;i++){
 const t=()=>{let h=random(names),s=random(sk);return h.slice(0,3).map((v,j)=>{let a=[v,s[2*j],s[2*j+1]];seen.add(H[v].skill);seen.add(a[1]);seen.add(a[2]);return newMember(a,j)})}
 let st={...cfg,teams:[t(),t()]};if(i%3===0){for(const u of st.teams.flat()){u.hp=Math.floor(rand()*10000)+1;u.max=11000}}
 try{validate(st);const o=simulate(st,i,i<100);check(o);if(i<100){const small=simulate(st,i,false);assert.deepStrictEqual(small.roster,o.roster)}if(o.limited)capped++;high=Math.max(high,o.events.length)}
 catch(e){console.error('failed',i,JSON.stringify(st));throw e}
}
console.timeEnd('stress')
console.log('maxevents',high,'seen',seen.size,'triggerLimit',capped)

// Isolate the base model for deterministic formula checks.
const controlled=example()
controlled.rounds=1
for(const line of controlled.teams)for(const hero of line){hero.skills=['',''];hero.stats=[300,300,250,100]; RULES[H[hero.name].skill].hooks={}}
const first=simulate(controlled,100,true)
const src=first.events.find(e=>e[1]==='伤害')
assert(src[5].includes('兵刃 410'),src)
for(const line of controlled.teams)for(const hero of line)hero.hp=8000
const reduced=simulate(controlled,100,true).events.find(e=>e[1]==='伤害')
assert(reduced[5].includes('兵刃 369'),reduced)
let p=controlled.teams[0][0];p.hp=10000
RULES[H[p.name].skill].hooks={init(c){c.dmg(c.foes[0],'谋略',200)}}
const spell=simulate(controlled,100,true).events.find(e=>e[1]==='伤害')
assert(spell[5].includes('谋略 770'),spell)
console.log('Known-value checks passed for full and reduced troops and strategy damage')
