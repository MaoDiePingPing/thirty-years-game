/* bundle.js — 把 index.html 的本地脚本全部内联成单文件 standalone.html，并拷到桌面
   用法：node tools/bundle.js */
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(__dirname, '..');

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

html = html.replace(/<script src="([^"]+)"><\/script>/g, function(m, src){
  const code = fs.readFileSync(path.join(ROOT, src), 'utf8');
  return '<script>/* ===== '+src+' ===== */\n' + code + '\n</script>';
});

const out = path.join(ROOT, 'standalone.html');
fs.writeFileSync(out, html, 'utf8');

// 桌面可能被 OneDrive 重定向，依次试 OneDrive\Desktop、裸 Desktop，取真实存在的那个
const home = os.homedir();
const candidates = [
  path.join(home, 'OneDrive', 'Desktop'),
  path.join(home, 'Desktop'),
];
const desktop = candidates.find(d => fs.existsSync(d)) || candidates[1];
const dest = path.join(desktop, '三十年-国家推演.html');
fs.copyFileSync(out, dest);
// 若裸 Desktop 也存在（双桌面），两边都放一份
if (desktop !== candidates[1] && fs.existsSync(candidates[1])) {
  fs.copyFileSync(out, path.join(candidates[1], '三十年-国家推演.html'));
}

console.log('已放置到桌面，双击即可游玩');
console.log(dest);
