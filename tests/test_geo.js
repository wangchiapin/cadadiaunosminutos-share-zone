// 分享區所有遊戲的「國外免費次數」實測：把 https://wangchiapin.github.io/* 換成本機檔案，後台開關、國家、老師資料都是假的
// 用法：node tests/test_geo.js [遊戲代號,…]　（各遊戲 repo 要放在同一層資料夾；需要 playwright）
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = process.env.GAMES_ROOT || path.join(__dirname, '..', '..'), H = 'https://wangchiapin.github.io/';
const DIRS = { 'Cuidado-con-el-rayo': 'cuidado-con-el-rayo', '-come-caracteres': 'come-caracteres' };
const G = { memorama: 'Memorama/', numeros: 'numeros/', colores: 'pop-colores-numeros/', compara: 'compara-y-adivina/', 'taiwan-life': 'taiwan-life/games/noodle/', 'corre-hanzi': 'corre/', armario: 'Ordena-el-Armario/', compras: 'irdecompras/', perrito: 'El-Perrito-Busca-el-Tesoro/', jigsaw: 'chinesejigsaw/', dragon: 'el-dragon-de-tinta/', topo: 'atrapa-al-topo/', ba: 'practica-de-ba-oracion/', bei: 'practica-de-bei-oracion/', agarrar: 'que-voy-a-agarrar/mi-casa/', perdido: 'Me-he-perdido/', hora: 'timegame/', rayo: 'cuidado-con-el-rayo/', come: '-come-caracteres/', dron: 'dron-clasificadores/', tonos: 'detective-de-tonos/', fangwei: 'dondeestayquehay/', pumpum: 'pum-pum-pinyin/', ordenahanzi: 'ordena-los-hanzi/', secreto: 'numero-secreto/' };
const TY = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2' };
let bad = 0; const ok = (c, n, x) => { if (!c) bad++; if (!c || process.env.V) console.log(c ? '✓' : '✗', n, c ? '' : JSON.stringify(x)); };
const J = (r, status, o) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(o) });
async function open(b, S, url) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'es-MX', timezoneId: 'America/Mexico_City' }), p = await c.newPage(), er = [];
  p.on('pageerror', e => { if (!/^(pinyinPro|THREE) is not defined/.test(e.message)) er.push(String(e.message).slice(0, 160)); });   // 外部程式庫在測試裡連不到，不算
  await c.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url());
    if (q.method() === 'OPTIONS') return J(r, 200, {});
    if (u.href.startsWith(H)) {
      let f = decodeURIComponent(u.pathname).slice(1).split('/'); f[0] = DIRS[f[0]] || f[0]; f = path.join(ROOT, ...f);
      try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); return await r.fulfill({ contentType: TY[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); } catch (e) { return r.fulfill({ status: 404, body: '' }); }
    }
    if (u.host === 'get.geojs.io' || u.host === 'api.country.is') { S.geo = (S.geo || 0) + 1; return J(r, 200, { country: S.cc || 'MX' }); }
    if (u.host === 'identitytoolkit.googleapis.com') { S.tok = (S.tok || 0) + 1; return J(r, 200, { idToken: 'TOK' }); }
    const m = /documents\/([^/?]+)\/([^/?]+)$/.exec(u.pathname);
    if (u.host === 'firestore.googleapis.com' && m) {
      if (S.delay) await new Promise(t => setTimeout(t, S.delay));
      if (S.down) return r.abort();
      if (m[1] === 'portalStatus') return m[2] in S.sw ? J(r, 200, { fields: S.sw[m[2]] }) : J(r, 404, {});
      if (m[1] === 'abroad_ok') return J(r, m[2] === 'paidT' ? 404 : 403, {});
      const o = q.headers().authorization === 'Bearer TOK' && S.docs && S.docs[m[1] + '/' + m[2]]; return o ? J(r, 200, { fields: { owner: { stringValue: o } } }) : J(r, 404, {});
    }
    return r.abort();
  });
  const go = async (x, t = 1300) => { try { await p.goto(H + x, { waitUntil: 'load', timeout: 25000 }); } catch (e) { er.push('goto ' + e.message.slice(0, 80)); } await p.waitForTimeout(t); };
  await go(url);
  return { p, er, go, close: () => c.close(), used: k => p.evaluate(k => +localStorage.getItem('hg.free.' + k) || 0, k), start: () => p.evaluate(() => { try { HGPlays.start('test'); } catch (e) {} }), locked: () => p.evaluate(() => !!(document.getElementById('hgLock') || document.getElementById('geoDm'))), wait: t => p.waitForTimeout(t) };
}
const sw = (id, free, on = true) => ({ ['geo-' + id]: { on: { booleanValue: on }, free: { integerValue: String(free) } } });
module.exports = { open, sw, G, H, ok, bad: () => bad };
if (require.main === module) (async () => {
  const b = await chromium.launch(), only = process.argv[2] && process.argv[2].split(',');
  const one = async id => {
    const u = G[id]; let x;
    const S = { sw: sw(id, 2) }; x = await open(b, S, u);
    ok(await x.p.evaluate(() => typeof HGPlays.start === 'function') , id + ' 有 HGPlays');
    if (id === 'dragon') { ok(!(await x.locked()), 'dragon 國外還有次數：沒鎖'); await x.close(); x = await open(b, { sw: sw(id, 0) }, u); ok(await x.locked(), 'dragon 0 次：直接鎖'); return x.close(); }
    ok(await x.p.evaluate(() => !!window.HGGeo), id + ' 有載入 geo.js'); ok(!(await x.locked()), id + ' 國外、還有次數：沒鎖');
    const u0 = await x.used(id); // 有的遊戲一開頁就算一局
    for (let i = u0; i < 2; i++) await x.start();
    ok(await x.used(id) === 2 && !(await x.locked()), id + ' 玩到第 2 次：沒鎖、記 2 次', await x.used(id));
    await x.start(); await x.wait(2200);
    ok(await x.locked() && await x.used(id) === 2, id + ' 第 3 次：鎖住', await x.used(id));
    S.sw = sw(id, 5); await x.go(u); ok(!(await x.locked()) , id + ' 後台調高次數：解鎖');
    ok(!x.er.length, id + ' 沒有頁面錯誤', x.er); await x.close();
    x = await open(b, { sw: sw(id, 0) }, u); ok(await x.locked() && /solo está disponible en Taiwán/.test(await x.p.textContent('#hgLock')), id + ' 0 次：開頁就鎖'); await x.close();
    x = await open(b, { sw: sw(id, 0), cc: 'TW' }, u); for (let i = 0; i < 4; i++) await x.start(); await x.wait(300); ok(!(await x.locked()) && await x.used(id) === 0, id + ' 台灣：不限'); await x.close();
    x = await open(b, { sw: sw(id, 0, false) }, u); for (let i = 0; i < 4; i++) await x.start(); await x.wait(300); ok(!(await x.locked()) && await x.used(id) === 0, id + ' 開關關著：不限'); await x.close();
    x = await open(b, { sw: sw(id, 0) }, u + '?o=paidT'); ok(!(await x.locked()), id + ' 付費老師的連結：不限'); await x.close();
    x = await open(b, { sw: sw(id, 0) }, u + '?o=freeT'); ok(await x.locked(), id + ' 免費老師的連結：照樣鎖'); await x.close();
    console.log('做完', id);
  };
  const q = Object.keys(G).filter(k => !only || only.includes(k));
  await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) { const k = q.shift(); try { await one(k); } catch (e) { ok(false, k + ' 測試中斷', String(e).slice(0, 200)); } } }));
  await b.close(); console.log('bad', bad); process.exit(bad ? 1 : 0);
})();
