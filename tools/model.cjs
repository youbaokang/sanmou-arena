'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n?/g, '\n');
const modelFiles = [
  'src/engine.js',
  'src/skills/active.js',
  'src/skills/passive.js',
  'src/skills/command.js',
  'src/setup.js',
  'src/auto/affinity.js',
  'src/auto/search.js',
];

function table(name) {
  const raw = read('data/' + name + '.json');
  const obj = JSON.parse(raw);
  for (const [key, row] of Object.entries(obj)) {
    assert.equal(row.name, key, name + ' 名称与键不一致 ' + key);
    assert(!['__proto__', 'constructor', 'prototype'].includes(key));
    for (const field of ['source_url', 'patch_url']) {
      if (row[field]) assert(/^https:\/\/[^\s"'<>]+$/.test(row[field]), key + ' 的来源链接无效');
    }
  }
  // 保留数字的文本精度（例如 50.0）以及字符串内的空格，便于逐字节核对旧版。
  const packed = raw.replace(/"(?:[^"\\]|\\.)*"|\s+/g, token => token.startsWith('"') ? token : '')
    .replaceAll('<', '\\u003c');
  assert.deepEqual(obj, JSON.parse(packed));
  return packed;
}

function source() {
  const data = 'const H=' + table('heroes') + ', S=' + table('skills') + ';';
  return [data, ...modelFiles.map(read)].join('\n');
}

function loadModel(js = source()) {
  // 仅运行工程内的模型代码，不加载浏览器 UI。
  const api = '{H,S,RULES,simulate,example,validate,presets,lineup,newMember,panel,'
    + 'chanceOf,allHeroes,learnable,searchLineups,searchModes,affinity}';
  const model = new Function('"use strict";\n' + js + '\nreturn ' + api)();
  const { H, S, RULES, panel, presets, lineup, validate } = model;
  assert.deepEqual(Object.keys(S).sort(), Object.keys(RULES).sort(), '战法数据与规则名称不一致');
  const natives = new Set();
  for (const h of Object.values(H)) {
    assert.equal(S[h.skill]?.kind, '自带', h.name + ' 缺少自带战法');
    assert(!natives.has(h.skill), '重复自带战法 ' + h.skill);
    natives.add(h.skill);
    assert(panel(h.name, 50).every(Number.isFinite), h.name + ' 属性无效');
  }
  for (const sk of Object.values(S)) {
    assert(['主动', '追击', '被动', '指挥'].includes(sk.type), sk.name + ' 战法类型无效');
    assert(['可学', '自带'].includes(sk.kind), sk.name + ' 战法归属无效');
    if (sk.kind === '自带') assert(natives.has(sk.name), sk.name + ' 未关联武将');
    for (const p of [sk.rate_max, sk.rate_base]) {
      assert(p === null || (Number.isFinite(p) && p >= 0 && p <= 100), sk.name + ' 发动率越界');
    }
  }
  for (let i = 0; i < presets.length; i++) {
    validate({teams:[lineup(i), lineup(0)], rounds:8, seed:1});
  }
  return model;
}

module.exports = { root, read, source, loadModel };
