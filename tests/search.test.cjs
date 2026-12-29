'use strict';
const assert=require('node:assert/strict');
const {searchLineups,lineup,simulate,validate,S} = require('../tools/model.cjs').loadModel();
const maxSeed = 0xffffffff;
const nextSeed = (start, offset) => 1 + ((start - 1 + offset) % maxSeed);
const outcomeField = { '甲胜': 'win', '乙胜': 'loss', '平局': 'draw' };
const ranking = (a, b) => b.win - a.win || a.loss - b.loss ||
  (b.own - b.opp) - (a.own - a.opp);
const copy = x => JSON.parse(JSON.stringify(x));

function specFor(overrides = {}) {
  return {
    heroes: ['刘备', '关羽', '张飞', '赵云', '马超'],
    skills: ['折冲御侮', '如有神助', '战八方', '势如破竹', '锐不可当', '骁勇之姿', '横扫千军', '攻其不备'],
    enemy: lineup(1), current: lineup(0), lvl: 50, max: 10000,
    rounds: 8, seed: 37001, mode: 'quick', front: 'auto', ...overrides
  };
}

function verifyTeam(spec, team) {
  assert.equal(team.length, 3, '参战武将数量');
  validate({teams: [team, spec.enemy], rounds: spec.rounds, seed: spec.seed});
  const used = new Set();
  const learned = new Set();
  for (const hero of team) {
    assert(spec.heroes.includes(hero.name), '使用了池外武将 ' + hero.name);
    assert(!used.has(hero.name), '重复武将 ' + hero.name);
    used.add(hero.name);
    for (const skill of hero.skills.filter(Boolean)) {
      assert(spec.skills.includes(skill), '使用了池外战法 ' + skill);
      assert.equal(S[skill].kind, '可学', '学习栏误用了自带战法 ' + skill);
      assert(!learned.has(skill), '同队重复战法 ' + skill);
      learned.add(skill);
    }
  }
  const count = team.filter(u => u.front).length;
  if (spec.front === 'auto') assert([1, 2].includes(count), '前排应为 1 或 2 人');
  else assert.equal(count, Number(spec.front), '未尊重指定前排人数');
  return JSON.stringify(team.map(u => [u.name, u.front, ...u.skills])
    .sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

// 不复用搜索器内部的计分、种子或排序逻辑。用公开对战入口逐一重放。
function verifyScores(spec, row) {
  assert(Number.isSafeInteger(row.n) && row.n > 0, '终选样本数无效');
  const total = { win: 0, loss: 0, draw: 0 }, first = {};
  let own = 0, opp = 0;
  const teams = [copy(row.team), copy(spec.enemy)];
  for (let j = 0; j < row.n; ++j) {
    const seed = nextSeed(spec.seed, j);
    const result = simulate({teams, rounds: spec.rounds, seed}, seed, false);
    const field = outcomeField[result.outcome];
    assert(field, '未知对战结果 ' + result.outcome);
    ++total[field];
    first[field] ??= seed;
    own += result.hp[0];
    opp += result.hp[1];
  }
  for (const key of ['win', 'loss', 'draw']) {
    assert.equal(row[key], total[key], '逐种子复算场次不符 ' + key);
    if (total[key]) assert.equal(row.first?.[key], first[key], '首场种子不符 ' + key);
  }
  assert.equal(row.win + row.loss + row.draw, row.n);
  assert(Math.abs(row.own - own / row.n) < 1e-8, '甲方平均余兵不符');
  assert(Math.abs(row.opp - opp / row.n) < 1e-8, '乙方平均余兵不符');
}

async function search(spec) {
  const before = copy(spec.enemy);
  const result = await searchLineups(spec, () => {}, () => false);
  assert.deepEqual(spec.enemy, before, '对手阵容被修改');
  assert(Array.isArray(result.rows) && result.rows.length, '搜索结果为空');
  return result.rows;
}

function snapshot(rows) {
  return rows.map(({team, win, loss, draw, n, own, opp, first}) =>
    ({team, win, loss, draw, n, own, opp, first}));
}

async function run(label, spec, repeat = false) {
  const rows = await search(copy(spec));
  const unique = new Set();
  for (const [i, row] of rows.entries()) {
    const key = verifyTeam(spec, row.team);
    assert(!unique.has(key), '重复阵容 ' + key);
    unique.add(key);
    assert.equal(row.n, rows[0].n, '各候选的终选样本数不一致');
    if (i > 0) assert(ranking(rows[i - 1], row) <= 0, '排名不符，检查胜场、败场和平均余兵差');
    verifyScores(spec, row);
  }
  if (spec.heroes.length === 3 && spec.skills.length === 0) {
    const masks = rows.map(row => spec.heroes.map(h =>
      Number(row.team.find(u => u.name === h).front)).join('')).sort();
    const expected = ['001', '010', '011', '100', '101', '110'].filter(mask =>
      spec.front === 'auto' || mask.split('1').length - 1 === Number(spec.front));
    assert.deepEqual(masks, expected, '固定三人空战法池，前后排组合缺失或重复');
  }
  if (repeat) {
    const second = await search(copy(spec));
    assert.deepEqual(snapshot(rows), snapshot(second), '同一种子的搜索结果不一致');
  }
  console.log(label, rows.length, '组，逐组独立复算', rows[0].n, '场，第一名胜/平/负',
              [rows[0].win, rows[0].draw, rows[0].loss].join('/'));
  return rows;
}

async function main() {
  await run('可学战法与可复现性', specFor(), true);
  const small = {heroes: ['刘备', '关羽', '张飞'], skills: []};
  const wrap = await run('三将六种站位与种子回绕',
                         specFor({...small, seed: maxSeed}));
  assert(wrap[0].n > 1, '未覆盖种子回绕');
  for (const front of ['1', '2']) {
    await run('固定前排 ' + front + ' 人', specFor({...small, front}));
  }
  console.log('自动配将回归测试通过');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
