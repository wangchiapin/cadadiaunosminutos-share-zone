// 下載明細實測：後台點「下載」欄數字跳出明細。Firebase 全部用假的。
// 用法：node tests/test_downloads.js　（需要 playwright）
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), H = 'http://site.test/';
const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
const STUB = {
  app: `export const initializeApp = () => ({});`,
  auth: `export const getAuth = () => ({ get currentUser(){ return window.__user || null; } });
    export class GoogleAuthProvider {}; export const signInWithPopup = async () => {}, signOut = async () => {};
    export const onAuthStateChanged = (a, f) => { f(window.__user || null); return () => {}; };`,
  firestore: `export const initializeFirestore = () => ({}), getFirestore = () => ({});
    export const collection = (db, c) => ({ c }), doc = (db, ...p) => ({ p: p.join('/') });
    export const query = (col, ...w) => ({ ...col, w }), where = (...a) => a, documentId = () => 'id', orderBy = () => [], limit = () => [];
    export const increment = n => n, serverTimestamp = () => 'NOW', Timestamp = {};
    export const setDoc = async (r, d) => { (window.__log ||= []).push(['set', r.p]); }, addDoc = async (c, d) => { (window.__log ||= []).push(['add', c.c, d]); };
    export const getDoc = async () => ({ exists: () => false, data: () => ({}) }), deleteDoc = async () => {}, updateDoc = async () => {};
    export const writeBatch = () => ({ set(){}, delete(){}, commit: async () => {} }), getCountFromServer = async () => ({ data: () => ({ count: 0 }) }), startAfter = () => [], deleteField = () => null;
    const snap = rows => ({ size: rows.length, empty: !rows.length, docs: rows, forEach: f => rows.forEach(f) });
    export const getDocs = async q => {
      if (q.c === 'portalStats' && String(q.w[0][2]).startsWith('d_')) return snap([['download_wenkai', 2], ['download_ppt0', 1], ['download_buyform', 4], ['views', 9]].map(([f, n]) => ({ id: 'd_${day}__' + f, data: () => ({ n }) })));
      return snap([]);
    };
    export const onSnapshot = () => () => {};`
};
let bad = 0; const ok = (c, n, x) => { if (!c) bad++; console.log(c ? '✓' : '✗', n, c ? '' : JSON.stringify(x)); };
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Mexico_City' });
  await c.route('**/*', r => {
    const u = new URL(r.request().url()), m = /firebase-(app|auth|firestore)\.js/.exec(u.pathname);
    if (m) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: STUB[m[1]] });
    if (u.href.startsWith(H)) { const f = path.join(ROOT, u.pathname.slice(1) || 'index.html');
      return fs.existsSync(f) ? r.fulfill({ contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' }); }
    return r.abort();
  });
  const p = await c.newPage(), er = []; p.on('pageerror', e => er.push(e.message));

  await p.goto(H + 'stats.html'); await p.waitForSelector('.dl-more');
  ok(await p.textContent('.dl-more') === '3', '下載欄數字不含購買按鈕');
  await p.click('.dl-more'); const t = await p.textContent('#dlBody');
  ok(t === '文楷拼音字體2 次PowerPoint 簡易版小工具1 次', '明細依次數排列、不含購買按鈕', t);
  await p.screenshot({ path: '/tmp/dl.png' }); await p.click('#dlClose');
  ok(!(await p.evaluate(() => document.getElementById('dlDm').open)), '可以關閉');
  ok(!er.length, '沒有頁面錯誤', er);
  await b.close(); process.exit(bad ? 1 : 0);
})();
