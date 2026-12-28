/* 國外免費次數（限台灣）：分享區所有遊戲共用這一份（墨龍飛天除外，它的程式在自己的 index.html，用同一個開關、同一種次數紀錄）。
   每個遊戲在 </body> 前貼一小段載入它，data-game＝分享區卡片代號去掉 game-。
   後台：stats.html「管理 → 限台灣」，存在 subscription-48d3c 的 portalStatus/geo-<代號> = {on:true|false, free:次數}；沒有文件或讀不到＝不限制，沒有 free＝3。
   不限制的人：在台灣、付費期間的老師建的連結（?o=老師uid，或從 ?class= 班級、?bank= 等老師題庫查出是哪位老師）。
   次數：遊戲每次呼叫 HGPlays.start 算一次（中途離開也算），累計存在這台裝置的 localStorage hg.free.<代號>；後台 10 改 20，玩滿 10 次的就能再玩 10 次。
   用完：最後一局可以玩完、看結算；下一次按開始才鎖（重新整理成鎖定畫面，聲音和計時才會停）。
   任何網路錯誤都放行，不影響遊戲。擋不了 VPN、清除瀏覽資料、換裝置，這是刻意接受的。 */
(function () {
  var me = document.currentScript, GAME = me && me.dataset.game;
  if (!GAME || window.HGGeo) return;
  var DM = 'https://ig.me/m/cadadiaunosminutos_ben_chino', FREE = 3;
  var API = 'AIzaSyCHZz8Hh7m45bJfZC9aK_f_NvUD-aUeuzU', DOCS = 'https://firestore.googleapis.com/v1/projects/subscription-48d3c/databases/(default)/documents/';
  var QS = new URLSearchParams(location.search), KEY = 'hg.free.' + GAME, FLAG = 'hg.lock.' + GAME + (QS.get('room') ? '.' + QS.get('room') : '');
  var BANKS = { corre: ['bank', 'shared_banks'], colores: ['c', 'shared_configs'], compara: ['r', 'shared_bbk'], ba: ['bank', 'shared_babanks'], bei: ['bank', 'shared_babanks'], rayo: ['b', 'shared_rayo'] };
  var id = GAME === 'corre-hanzi' ? 'corre' : GAME;
  var lim, cls = '', early = 0, mem = 0, base, box = null;   // lim：undefined＝還在查、Infinity＝不限制、數字＝可玩幾次

  function ls(s, k, v) { try { if (v === undefined) return s().getItem(k); if (v === null) s().removeItem(k); else s().setItem(k, v); } catch (e) {} return null; }
  var L = function () { return localStorage; }, SS = function () { return sessionStorage; };
  function used() { return Math.max(mem, parseInt(ls(L, KEY), 10) || 0); }
  function use(n) { mem = used() + n; ls(L, KEY, mem); }

  function get(url, opt) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 5000);
    return fetch(url, Object.assign({ signal: c.signal, cache: 'no-store', credentials: 'omit' }, opt)).then(function (r) {
      return r.text().then(function (s) { var j = null; try { j = JSON.parse(s); } catch (e) {} return { status: r.status, body: j }; });
    }).finally(function () { clearTimeout(t); });
  }
  async function setting() {   // null＝沒打開
    try {
      var r = await get(DOCS + 'portalStatus/geo-' + GAME + '?key=' + API), f = r.status === 200 && r.body && r.body.fields;
      if (!(f && f.on && f.on.booleanValue === true)) return null;
      var n = f.free ? Number(f.free.integerValue !== undefined ? f.free.integerValue : f.free.doubleValue) : NaN;
      return n >= 0 ? Math.floor(n) : FREE;
    } catch (e) { return null; }
  }
  async function inTaiwan() {
    var S = ['https://get.geojs.io/v1/ip/country.json', 'https://api.country.is/'];
    for (var i = 0; i < S.length; i++) {
      try {
        var r = await get(S[i]), cc = r.status === 200 && r.body && r.body.country;
        if (/^[A-Za-z]{2}$/.test(cc || '')) return cc.toUpperCase() === 'TW';
      } catch (e) {}
    }
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Taipei'; } catch (e) { return true; }
  }
  // 老師付費中嗎：規則只在付費期間放行（404＝付費中、403＝沒有）；連不上就放行，不要誤擋付費老師的學生
  async function paid(uid) {
    if (!/^[A-Za-z0-9]{1,128}$/.test(uid || '')) return false;
    try { return (await get(DOCS + 'abroad_ok/' + uid + '?key=' + API)).status !== 403; } catch (e) { return true; }
  }
  var tokP = null;
  function token() {   // 班級和部分題庫要登入才讀得到：匿名登入一次，這個分頁共用
    var t = ls(SS, 'hg.geo.tok');
    if (t) return Promise.resolve(t);
    return tokP = tokP || get('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"returnSecureToken":true}' }).then(function (r) {
      if (!(r.body && r.body.idToken)) throw new Error('token');
      ls(SS, 'hg.geo.tok', r.body.idToken); return r.body.idToken;
    });
  }
  async function paidBy(col, doc) {   // 這個班級／題庫的老師有沒有付費
    if (!/^[a-z0-9]{8,32}$/.test(doc || '')) return false;
    var k = 'hg.owner.' + doc, own = ls(L, k);
    try {
      if (!own) {
        var url = DOCS + col + '/' + doc + '?key=' + API, r = null;
        for (var i = 0; i < 2; i++) {
          r = await get(url, { headers: { Authorization: 'Bearer ' + await token() } });
          if (r.status !== 401) break;
          ls(SS, 'hg.geo.tok', null); tokP = null;   // 登入過期，換新的再試一次
        }
        if (r.status === 403 || r.status === 404) return false;
        own = r.body.fields.owner.stringValue; ls(L, k, own);
      }
      return await paid(own);
    } catch (e) { return true; }
  }
  async function linkPaid() {
    if (await paid(QS.get('o'))) return true;
    var cid = String(QS.get('class') || '').toLowerCase(), b = BANKS[id];
    if (cid && await paidBy('classes', cid)) return true;
    return !!(b && QS.get(b[0]) && await paidBy(b[1], String(QS.get(b[0])).toLowerCase()));
  }

  function lock() {
    if (box) return;
    if (base !== undefined) ls(SS, FLAG, base ? '1' : '0');   // 重新整理後要知道鎖的是「用完」還是「直接鎖」
    var T = (base === undefined ? flag !== '0' : base > 0) ? ['Se acabaron tus partidas gratis', 'You\'ve used all your free plays', '¿Quieres seguir jugando? Escríbeme', 'Want to keep playing? Message me']
      : ['Por ahora este juego solo está disponible en Taiwán', 'This game is only available in Taiwan for now', '¿Quieres jugar desde otro país? Escríbeme', 'Want to play from another country? Message me'];
    box = document.createElement('div'); box.id = 'hgLock'; box.lang = 'es'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;background:#f2ece0;color:#1c1b19;font-family:Georgia,"Times New Roman",serif;text-align:center;overflow:auto';
    var en = function (s, m) { return '<div lang="en" style="font-size:14px;color:#5f5a52;margin-top:' + m + 'px">' + s + '</div>'; };
    box.innerHTML = '<div style="width:100%;max-width:380px;margin:auto;box-sizing:border-box;padding:26px 22px 24px;border:1px solid #8d877c;border-radius:18px;box-shadow:0 8px 30px rgba(28,27,25,.12)">' +
      '<div style="font-size:44px;line-height:1.2">🔒</div>' +
      '<div style="font-size:23px;font-weight:700;line-height:1.35;margin-top:8px;text-wrap:balance">' + T[0] + '</div>' + en(T[1], 6) +
      '<div style="font-size:17px;line-height:1.4;margin-top:20px;text-wrap:balance">' + T[2] + '</div>' + en(T[3], 4) +
      '<a id="hgLockDm" target="_blank" rel="noopener" href="' + DM + '" style="display:block;max-width:300px;margin:18px auto 0;padding:9px 0;border-radius:999px;background:#1c1b19;color:#f2ece0;text-decoration:none;font-size:18px;line-height:1.2">Escríbeme<small lang="en" style="display:block;font-size:12px;opacity:.85">Message me</small></a></div>';
    document.documentElement.appendChild(box);
    if (document.body) document.body.inert = true;
  }
  function unlock() { ls(SS, FLAG, null); if (box) { box.remove(); box = null; if (document.body) document.body.inert = false; } }
  function lockHard() { if (box) return; lock(); location.reload(); }   // 已經開始了：重新整理，聲音和計時才會停

  var ROOM = QS.has('room');   // 連線房間：要等讀到房間資料才知道是不是老師的班級，所以開頁時先不鎖
  function apply(n) {
    lim = n;
    if (n === Infinity) { early = 0; unlock(); return; }
    var played = early, was = used(); early = 0;
    if (was >= n && (played || box || !ROOM)) { if (played) lockHard(); else lock(); return; }
    unlock();
    if (played) use(played);
  }
  async function run() {
    base = await setting();
    if (base === null || await inTaiwan() || await linkPaid()) return apply(Infinity);
    apply(cls && await paidBy('classes', cls) ? Infinity : base);
  }
  // 遊戲開始一局：回傳 false＝不能玩
  function begin() {
    if (box) return false;
    if (lim === undefined) { early++; return true; }
    if (lim === Infinity) return true;
    if (used() >= lim) { lockHard(); return false; }
    use(1); return true;
  }
  if (window.HGPlays) { var st = HGPlays.start; HGPlays.start = function () { if (begin()) return st.apply(this, arguments); }; }
  if (!window.TEACHPLAY && QS.has('preview')) window.TEACHPLAY = begin;   // 有些遊戲的 ?preview 不叫 HGPlays.start；不讓人加這個字就無限玩

  window.HGGeo = {
    // 天打雷劈的班級房間：學生用 ?room= 進來，讀到房間資料才知道是哪一班
    cls: function (cid) {
      if (cls === cid) return; cls = cid;
      if (lim === undefined || lim === Infinity) return;   // 還在查：run() 最後會一起看這個班級
      var n = lim; lim = undefined;
      paidBy('classes', cid).then(function (yes) { apply(yes ? Infinity : n); });
    }
  };
  var flag = ls(SS, FLAG);
  if (flag) lock();   // 剛才鎖住後重新整理：先蓋住，再重查（後台可能剛調高次數）
  run().catch(function () { apply(Infinity); });
  if (window.HG_CID) HGGeo.cls(window.HG_CID);
})();
