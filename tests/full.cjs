'use strict';
const assert=require('node:assert/strict');
const {searchLineups,allHeroes,learnable,lineup} = require('../tools/model.cjs').loadModel();
async function checkPool(overrides){
 let s={heroes:allHeroes,skills:learnable,enemy:lineup(1),current:lineup(0),lvl:50,max:10000,rounds:8,seed:37001,mode:'standard',front:'auto',...overrides}
 const r=await searchLineups(s)
 assert(r.rows.length>0)
 console.log('tested',s.heroes.length,s.skills.length,s.mode,r.rows.length,'entries',r.candidates,'candidates',r.total,'battles',r.covered,'covered',r.used,'skills',r.limited,'limited',r.exhaustive)
 for(const v of r.rows){
  const cards=v.team.flatMap(u=>u.skills.filter(Boolean))
  assert.equal(cards.length,Math.min(s.skills.length,6));assert.equal(cards.length,new Set(cards).size)
  assert(v.team.every(u=>s.heroes.includes(u.name)));assert(cards.every(x=>s.skills.includes(x)))
  assert(!s.required||s.required.every(k=>v.team.some(u=>u.name===k)))
  assert.equal(v.n,v.win+v.draw+v.loss)
 }
 return r
}
(async()=>{
 for(let k=0;k<=6;k++){
  const r=await checkPool({heroes:allHeroes.slice(0,3),skills:learnable.slice(0,k),mode:'quick',required:allHeroes.slice(0,3),rounds:2})
  assert.equal(r.candidates,Math.min(r.space,180))
 }
 const sample=await checkPool({heroes:[...lineup(0),...lineup(3),...lineup(4)].map(u=>u.name),skills:[...lineup(0),...lineup(3),...lineup(4)].flatMap(u=>u.skills)})
 console.log('example',sample.rows[0].team.map(u=>u.name+u.skills.join('/')),sample.rows[0].win,sample.rows[0].draw,sample.rows[0].loss)
 const r=await checkPool({});assert(r.covered===116&&r.used===135);assert(r.candidates===600)
 const d=await checkPool({mode:'deep',rounds:2});assert(d.covered===116&&d.used===135);assert(d.candidates===1920)
})().catch((e)=>{console.error(e);process.exitCode=1})
