'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { root, read, source, loadModel } = require('./tools/model.cjs');

const core = source();
const model = loadModel(core);
const ui = file => read('src/ui/' + file);
const css = [ui('main.css'), ui('match.css')].join('\n');
// 工作线程从这条分界线之前读取模拟引擎，DOM 相关代码必须放在后面。
const js = [
  core, '/*AUTO_UI*/', ui('app.js'), ui('match.js'),
  "go(location.hash==='#auto'?'auto':'home',false);",
].join('\n');
new Function('"use strict";\n' + js); // 只验证完整脚本的语法。
const doc = ui('index.html')
  .replace('@@CSS@@', () => css)
  .replace('@@JS@@', () => js);
if (doc.includes('@@') || doc.split('\n/*AUTO_UI*/\n').length !== 2 || core.includes('/*AUTO_UI*/') ||
    (doc.match(/<\/script\s*>/gi) || []).length !== 1) {
  throw Error('请检查网页模板、脚本分隔符与嵌入内容');
}
const dest = path.join(root, 'dist', '三谋演武场.html');
fs.mkdirSync(path.dirname(dest), {recursive:true});
fs.writeFileSync(dest, doc.replace(/\n/g, '\r\n'), 'utf8');
console.log('构建完成', path.relative(root, dest), model.allHeroes.length, '名武将',
            Object.keys(model.RULES).length, '个战法', model.learnable.length, '个可学');
