/* 遊戲排行圖（IG 限時動態 1080×1920）
   分享區後台 stats.html（全部遊戲，台灣生存日記所有場景加總成一項）和
   台灣生存日記後台 taiwan-life/admin（場景排行）共用這一個檔案。
   算法：memorma 的 plays，一筆＝按一次「開始玩」；同分比裝置數；排除「我的裝置」。
   讀過的紀錄存在這個瀏覽器（IndexedDB），資料庫裡清掉的舊紀錄照樣算。
   分享區後台「遊玩紀錄」的全部累計也用這份快取（plays 和 visits）。
   新遊戲／新場景：在下面 GAMES／SCENES 加一行（中文、西文）。 */

export const FIRST = "2026-10-21";   // 遊戲紀錄最早的日期
const PAGE = 1000;
const CFG = { apiKey: "AIzaSyC_YSDn2OH6_GKKwCq0d8QFNl3fYXzTC60", authDomain: "memorma-24dab.firebaseapp.com", projectId: "memorma-24dab", storageBucket: "memorma-24dab.firebasestorage.app", messagingSenderId: "806709458465", appId: "1:806709458465:web:f0d12acb2f911f2f165560" };
const ADMIN = "a2224907@gmail.com", V = "12.17.1";

export const GAMES = {
  tw: ["台灣生存日記", "Sobrevive en Taiwán"],
  mole: ["打地鼠學中文", "Atrapa al topo"], jigsaw: ["文字拼圖", "Rompecabezas de chino"], corre: ["跑吧！漢字", "¡Corre, Hanzi!"],
  dragon: ["墨龍飛天", "El dragón de tinta"], compras: ["幫媽媽買東西", "Compras para mamá"], numeros: ["數字聽力練習", "Escucha de números"],
  pop: ["色數消消樂", "Pop Colores y Números"], ba: ["把", "Oración con 把"], bei: ["被", "Oración con 被"], agarrar: ["我要放哪裡？", "¿Dónde lo pongo?"],
  perdido: ["問路小達人", "¡Me he perdido!"], memorama: ["翻牌記憶", "Memorama"], ordena: ["收納小達人", "Ordena el armario"],
  perrito: ["小狗找寶藏", "El perrito busca el tesoro"], fangwei: ["方位轉轉轉", "¡Gira y ubica!"], compara: ["比比看", "Compara y Adivina"],
  que_me_pongo_hoy: ["天氣與穿衣", "¿Qué me pongo hoy?"], hora: ["練習時間", "¿Qué hora es?"], rayo: ["天打雷劈", "¡Cuidado con el rayo!"],
  come_caracteres: ["吃字小籠包", "Come Caracteres"], dron: ["量詞空戰", "¡Dispara al clasificador!"], detective_de_tonos: ["聲調偵探", "Detective de tonos"],
  pumpum: ["咚咚拼音", "¡Pum Pum Pinyin!"], ordena_hanzi: ["漢字收納", "Ordena los hanzi"],
  numero_secreto: ["終極密碼", "Número secreto"]
};
export const SCENES = {
  drinks: ["飲料店", "La tienda de bebidas"], reserva: ["打電話訂位", "Reserva por teléfono"], breakfast: ["早餐店", "El desayuno"],
  parcel: ["超商領包裹", "Recoger paquetes"], nightmarket: ["夜市殺價", "Regateo en el mercado nocturno"], bakery: ["麵包店", "La panadería"],
  clinic: ["看醫生", "Ir al médico"], mrt: ["搭捷運", "El metro de Taipei"], street: ["走在路上", "Imprevistos en la calle"],
  school: ["學校請假", "Pedir permiso en la escuela"], ubike: ["YouBike", "Alquilar una YouBike"], bus: ["搭公車", "Tomar el autobús"],
  barber: ["理髮店", "La peluquería"], cinema: ["電影院", "Ir al cine"], parking: ["停車場", "El estacionamiento"], icecream: ["冰淇淋店", "La heladería"],
  bookstore: ["書店", "La librería"], market: ["菜市場", "Mercado tradicional"], elevator: ["搭電梯", "Subir en ascensor"], noodle: ["麵店", "Fonda de fideos"],
  conbini: ["超商購物", "Compras en la tienda 24 h"], yansuji: ["鹽酥雞", "Pollo frito crujiente"], guandi: ["關帝廟", "Templo de Guan Di"],
  clothes: ["服飾店", "Tienda de ropa"], hotel: ["飯店", "El hotel"], hsr: ["高鐵", "Tren de alta velocidad"], train: ["台鐵", "El tren (TRA)"],
  taxi: ["計程車", "Tomar un taxi"], pharmacy: ["藥局", "La farmacia"], bank: ["銀行", "En el banco"], telecom: ["電信行", "La tienda de telefonía"],
  laundry: ["自助洗衣店", "La lavandería"], rental: ["租屋看房", "Ver un piso"], gasstation: ["加油站", "La gasolinera"],
  scooterrent: ["租機車", "Alquilar una moto"], trash: ["垃圾車倒垃圾", "Tirar la basura"], rechao: ["熱炒店", "Restaurante de salteados"]
};

/* ---- 日期（一律用台灣時間的 YYYY-MM-DD） ---- */
export const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const monday = d => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
export function weekList(now = today()) { const out = []; for (let w = monday(now); addDays(w, 6) >= FIRST; w = addDays(w, -7)) out.push(w); return out; }
export function monthList(now = today()) {
  const out = []; let [y, m] = now.split("-").map(Number);
  for (;;) { const s = `${y}-${String(m).padStart(2, "0")}`; if (s < FIRST.slice(0, 7)) break; out.push(s); if (--m < 1) { m = 12; y--; } }
  return out;
}
export function rangeOf(kind, pick, now = today()) {
  let from = FIRST, to = now;
  if (kind === "7" || kind === "30") from = addDays(now, 1 - kind);
  if (kind === "week") { from = pick; to = addDays(pick, 6); }
  if (kind === "month") { from = pick + "-01"; const [y, m] = pick.split("-").map(Number); to = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); }
  return { from: from < FIRST ? FIRST : from, to: to > now ? now : to };
}
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export function rangeLabel(lang, kind, pick, { from, to }) {
  const [y1, m1, d1] = from.split("-"), [y2, m2, d2] = to.split("-"), es = lang === "es";
  const dates = es ? `${d1}/${m1}${y1 !== y2 ? "/" + y1 : ""} – ${d2}/${m2}/${y2}` : `${y1}/${m1}/${d1} – ${y1 !== y2 ? y2 + "/" : ""}${m2}/${d2}`;
  const name = kind === "7" ? (es ? "Últimos 7 días" : "最近 7 天") : kind === "30" ? (es ? "Últimos 30 días" : "最近 30 天")
    : kind === "week" ? (es ? "Semana" : "單週") : kind === "month" ? (es ? MES[+pick.slice(5) - 1].replace(/^./, c => c.toUpperCase()) : `${+pick.slice(5)} 月`)
    : (es ? "Total" : "全部累計");
  return name + (es ? " · " : "｜") + dates;
}

/* ---- 計算排行 ---- */
export function rank(records, mode, range, mine = {}) {
  const m = new Map();
  for (const p of records) {
    if (p.day < range.from || p.day > range.to || Object.hasOwn(mine, p.uid)) continue;
    const g = String(p.game), tw = g.startsWith("tw_");
    if (mode === "taiwan" && !tw) continue;
    const k = mode === "taiwan" ? g.slice(3) : tw ? "tw" : g;
    if (!m.has(k)) m.set(k, { id: k, plays: 0, dev: new Set() });
    const r = m.get(k); r.plays++; r.dev.add(p.uid || "?");
  }
  return [...m.values()].map(r => ({ id: r.id, plays: r.plays, devices: r.dev.size }))
    .sort((a, b) => b.plays - a.plays || b.devices - a.devices || a.id.localeCompare(b.id)).slice(0, 10);
}
function mine() {
  try { if (localStorage.getItem("ben-my-devices-show") === "1") return {}; return (JSON.parse(localStorage.getItem("ben-my-devices")) || {}).u || {}; }
  catch (e) { return {}; }
}

/* ---- 瀏覽器裡的紀錄快取 ---- */
// 訪客另開一個資料庫：不用升級舊的，開著舊分頁也不會卡住
const DB = { "ben-rank-cache": ["plays", "meta"], "ben-rank-visits": ["visits"] };
const idbP = {}, mem = { plays: new Map(), visits: new Map(), meta: new Map() };
function idb(store) {
  const name = Object.keys(DB).find(n => DB[n].includes(store));
  return idbP[name] || (idbP[name] = new Promise(ok => {
    try {
      const q = indexedDB.open(name, 1);
      q.onupgradeneeded = () => DB[name].forEach(s => q.result.createObjectStore(s, { keyPath: "id" }));
      q.onsuccess = () => ok(q.result); q.onerror = () => ok(null);
    } catch (e) { ok(null); }
  }));
}
async function put(store, rows) {
  rows.forEach(r => mem[store].set(r.id, r));
  const db = await idb(store); if (!db || !rows.length) return;
  await new Promise((ok, no) => { const t = db.transaction(store, "readwrite"); rows.forEach(r => t.objectStore(store).put(r)); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
}
async function all(store) {
  const db = await idb(store); if (!db) return [...mem[store].values()];
  return new Promise((ok, no) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
}
// 每種紀錄要記住哪些欄位；v 變大＝欄位增加了，要重新全部讀一次
const KINDS = {
  plays: { meta: "full", v: 2, row: x => ({ game: x.game, uid: x.uid || "", day: x.day, done: !!x.done }) },
  visits: { meta: "visits", v: 1, row: x => ({ game: x.game, uid: x.uid || "", day: x.day, ref: x.ref || "" }) }
};
/* 讀新紀錄。讀過全部一次之後，只讀上次之後的（往前多讀 2 天）；快取只增不減。
   c＝{F, db}。persist＝一定要能存進瀏覽器（刪除前備份用）。回傳 { records, read } */
export async function sync(c, { coll = "plays", range, whole = false, redo = false, persist = false, progress } = {}) {
  const K = KINDS[coll];
  if (persist && !(await idb(coll) && await idb("meta"))) throw new Error("這個瀏覽器存不了紀錄（例如無痕視窗）");
  const meta = (await all("meta")).find(x => x.id === K.meta && (x.v || 1) >= K.v), now = today();
  let from, to = now;
  if (redo || (!meta && whole)) from = FIRST;
  else if (meta) from = addDays(meta.through, -2);
  else ({ from, to } = range);
  const { F, db } = c; let last = null, read = 0;
  for (;;) {
    const parts = [F.where("day", ">=", from), F.where("day", "<=", to), F.orderBy("day", "asc")];
    if (last) parts.push(F.startAfter(last));
    const snap = await F.getDocs(F.query(F.collection(db, coll), ...parts, F.limit(PAGE)));
    await put(coll, snap.docs.map(d => ({ id: d.id, ...K.row(d.data()) })));
    read += snap.docs.length; if (progress) progress(read);
    if (snap.docs.length < PAGE) break;
    last = snap.docs[snap.docs.length - 1];
  }
  if (meta || whole || redo) await put("meta", [{ id: K.meta, v: K.v, through: now }]);
  return { records: await all(coll), read };
}

/* ---- 畫圖 ---- */
const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
export async function draw(canvas, { mode, lang, rows, label, showPlays, showDevices }) {
  const es = lang === "es", names = mode === "taiwan" ? SCENES : GAMES, INK = "#141414", RED = "#ff4d3d", BLUE = "#2f6bff", YEL = "#ffd23f", GRN = "#2fae63", PINK = "#ff7bbf";
  const name = id => (names[id] || [id, id])[es ? 1 : 0], n = rows.length;
  const title = mode === "taiwan" ? (es ? `Top ${n} escenarios` : `熱門場景 TOP ${n}`) : (es ? `Top ${n} juegos` : `遊戲排行榜 TOP ${n}`);
  const sub = mode === "taiwan" ? name2("tw") : (es ? "Cada día unos minutos" : "華語老師分享區");
  function name2(k) { return GAMES[k][es ? 1 : 0]; }
  try {
    const text = title + sub + label + rows.map(r => name(r.id)).join("") + "0123456789次台裝置";
    await Promise.race([Promise.all([700, 900].map(w => document.fonts.load(`${w} 40px "Noto Sans TC"`, text))), new Promise(ok => setTimeout(ok, 4000))]);
  } catch (e) {}
  canvas.width = 1080; canvas.height = 1920;
  const x = canvas.getContext("2d");
  const box = (a, b, w, h, r, fill, sh = 0, lw = 5) => {
    const path = (p, q) => { x.beginPath(); x.moveTo(p + r, q); x.arcTo(p + w, q, p + w, q + h, r); x.arcTo(p + w, q + h, p, q + h, r); x.arcTo(p, q + h, p, q, r); x.arcTo(p, q, p + w, q, r); x.closePath(); };
    if (sh) { x.fillStyle = INK; path(a + sh, b + sh); x.fill(); }
    x.fillStyle = fill; path(a, b); x.fill();
    if (lw) { x.lineWidth = lw; x.strokeStyle = INK; x.stroke(); }
  };
  const txt = (s, a, b, size, col = INK, al = "left", max = 9999, w = 900) => {
    do { x.font = `${w} ${size}px ${FONT}`; if (x.measureText(s).width <= max) break; } while (--size > 14);
    x.fillStyle = col; x.textAlign = al; x.textBaseline = "middle"; x.fillText(s, a, b);
  };
  x.fillStyle = "#fffaf0"; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = "rgba(20,20,20,.07)";
  for (let i = 16; i < 1080; i += 32) for (let j = 16; j < 1920; j += 32) { x.beginPath(); x.arc(i, j, 2.4, 0, 7); x.fill(); }
  const head = mode === "taiwan" ? YEL : es ? BLUE : RED, tc = head === YEL ? INK : "#fff";
  const up = label ? 0 : 40;   // 不印期間時，標題下移、清單上移，版面才平均
  box(60, 200 + up, 950, 200, 20, head, 10, 6);
  txt(title, 535, 270 + up, 74, tc, "center", 890);
  txt(sub, 535, 354 + up, 38, tc, "center", 890, 700);
  if (label) { box(120, 428, 830, 76, 38, "#fff", 6); txt(label, 535, 467, 36, INK, "center", 790); }
  const cols = [YEL, BLUE, RED, GRN, PINK], max = n ? rows[0].plays : 1;
  rows.forEach((r, i) => {
    const y = (label ? 546 : 506) + i * 117, col = cols[i % 5];
    box(60, y, 950, 102, 16, "#fff", 7);
    box(60, y, 112, 102, 16, col);
    txt(String(i + 1), 116, y + 53, 52, col === YEL || col === PINK ? INK : "#fff", "center");
    const nums = [];
    if (showPlays) nums.push(es ? `${r.plays} ${r.plays === 1 ? "partida" : "partidas"}` : `${r.plays} 次`);
    if (showDevices) nums.push(es ? `${r.devices} ${r.devices === 1 ? "dispositivo" : "dispositivos"}` : `${r.devices} 台裝置`);
    const w = 790 - (nums.length ? 230 : 0);
    txt(name(r.id), 196, y + 34, 40, INK, "left", w - 10);
    box(196, y + 62, Math.max(24, r.plays / max * (w - 20)), 24, 12, col, 0, 3);
    if (nums.length === 2) { txt(nums[0], 988, y + 34, 34, INK, "right", 215); txt(nums[1], 988, y + 74, 26, "#5a5a5a", "right", 215, 700); }
    else if (nums.length) txt(nums[0], 988, y + 52, 36, INK, "right", 215);
  });
  box(220, 1737, 640, 82, 16, INK, 0, 0);
  txt("@cadadiaunosminutos_ben_chino", 540, 1779, 34, YEL, "center", 600);
}

/* ---- 登入 memorma（跟分享區後台同一個 app 名稱，同網域共用登入） ---- */
let connP;
export function ownConn() {
  return connP || (connP = (async () => {
    const u = n => `https://www.gstatic.com/firebasejs/${V}/firebase-${n}.js`;
    const App = await import(u("app")), F = await import(u("firestore")), A = await import(u("auth"));
    const app = App.getApps().find(a => a.name === "bd-memorma") || App.initializeApp(CFG, "bd-memorma");
    const c = { F, A, db: F.initializeFirestore(app, { experimentalForceLongPolling: true }), auth: A.getAuth(app) };
    await c.auth.authStateReady();
    return c;
  })());
}

/* ---- 操作面板 ---- */
const KEY = "ben-rank-opts";
const S = { kind: "7", week: "", month: "", lang: "zh", plays: true, devices: false };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
export function panel(el, { mode, conn = ownConn }) {
  if (!document.getElementById("rkFont")) {
    const l = document.createElement("link"); l.id = "rkFont"; l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@700;900&display=swap"; document.head.appendChild(l);
  }
  const weeks = weekList(), months = monthList();
  if (!weeks.includes(S.week)) S.week = weeks[1] || weeks[0];
  if (!months.includes(S.month)) S.month = months[1] || months[0];
  const opt = (v, t, cur) => `<option value="${v}"${v === cur ? " selected" : ""}>${t}</option>`;
  const sel = 'style="font:inherit;padding:6px 10px;border:2px solid var(--line);border-radius:8px;background:#fff;color:#111;max-width:100%"';
  const btn = 'style="font:inherit;font-weight:700;padding:6px 16px;border:2px solid currentColor;border-radius:999px;background:transparent;color:inherit;cursor:pointer"';
  const row = 'style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:8px 0"';
  el.innerHTML = `<div ${row}>
      <select data-rk="kind" aria-label="期間" ${sel}>${opt("7", "最近 7 天", S.kind)}${opt("30", "最近 30 天", S.kind)}${opt("week", "某個星期", S.kind)}${opt("month", "某個月份", S.kind)}${opt("all", "全部累計", S.kind)}</select>
      <select data-rk="week" aria-label="星期" ${sel}>${weeks.map(w => opt(w, `${w.slice(5).replace("-", "/")}（一）～${addDays(w, 6).slice(5).replace("-", "/")}（日）`, S.week)).join("")}</select>
      <select data-rk="month" aria-label="月份" ${sel}>${months.map(m => opt(m, `${m.slice(0, 4)} 年 ${+m.slice(5)} 月`, S.month)).join("")}</select>
    </div><div ${row}>
      <select data-rk="lang" aria-label="語言" ${sel}>${opt("zh", "全中文", S.lang)}${opt("es", "全西文", S.lang)}</select>
      <label><input type="checkbox" data-rk="plays"${S.plays ? " checked" : ""}> 顯示次數</label>
      <label><input type="checkbox" data-rk="devices"${S.devices ? " checked" : ""}> 顯示裝置數</label>
      <label><input type="checkbox" data-rk="dates"${S.dates !== false ? " checked" : ""}> 顯示期間</label>
    </div><div ${row}>
      <button type="button" data-act="go" ${btn}>🏆 產生排行圖</button>
      <button type="button" data-act="redo" ${btn}>↻ 全部重新讀取</button>
      <span data-rk-auth></span>
    </div>
    <p data-rk-msg style="margin:6px 0;font-size:13px;opacity:.8"></p>
    <div data-rk-out hidden><img alt="排行圖預覽" style="display:block;width:100%;max-width:360px;border:2px solid var(--line);border-radius:12px">
      <div ${row}><button type="button" data-act="dl" ${btn}>⬇ 下載圖片</button><button type="button" data-act="share" ${btn} hidden>📤 分享／存到相簿</button></div></div>
    <p style="margin:6px 0;font-size:12px;opacity:.7">依「開始玩」次數排名，不計入「我的裝置」。讀過的紀錄會記在這個瀏覽器，資料庫裡清掉的舊紀錄照樣算；換瀏覽器或清除瀏覽器資料後就讀不回清掉的部分。</p>`;
  const q = s => el.querySelector(s), msg = t => q("[data-rk-msg]").textContent = t, out = q("[data-rk-out]"), canvas = document.createElement("canvas");
  let records = null, loadedKey = "", file = null, busy = false;
  const keyNow = () => [S.kind, S.kind === "week" ? S.week : S.kind === "month" ? S.month : ""].join("|");
  const show = () => { q('[data-rk="week"]').hidden = S.kind !== "week"; q('[data-rk="month"]').hidden = S.kind !== "month"; };
  async function paint() {
    const pick = S.kind === "week" ? S.week : S.month, range = rangeOf(S.kind, pick), rows = rank(records, mode, range, mine());
    if (!rows.length) { out.hidden = true; return msg("這段期間沒有遊玩紀錄。"); }
    await draw(canvas, { mode, lang: S.lang, rows, label: S.dates === false ? "" : rangeLabel(S.lang, S.kind, pick, range), showPlays: S.plays, showDevices: S.devices });
    out.querySelector("img").src = canvas.toDataURL("image/png"); out.hidden = false;
    const blob = await new Promise(ok => canvas.toBlob(ok, "image/png"));
    file = new File([blob], `ranking_${mode}_${S.lang}_${range.from}_${range.to}.png`, { type: "image/png" });
    q('[data-act="share"]').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
  }
  function login(c) {
    const a = q("[data-rk-auth]");
    a.innerHTML = `<button type="button" ${btn}>🔑 登入管理員（memorma）</button>`;
    a.firstChild.onclick = async () => {
      try { await c.A.signInWithPopup(c.auth, new c.A.GoogleAuthProvider()); a.innerHTML = ""; run(false); }
      catch (e) { msg(`登入失敗（${e.code || e.message}）。按了沒反應的話，先到分享區後台的「遊玩紀錄」登入一次，再回來。`); }
    };
  }
  async function run(redo) {
    if (busy) return; busy = true;
    try {
      msg("讀取中…");
      const c = await conn();
      if (c.auth.authStateReady) await c.auth.authStateReady();
      const u = c.auth.currentUser;
      if (!u || u.email !== ADMIN) { login(c); msg("要先用管理員帳號登入，才讀得到遊玩紀錄。"); return; }
      q("[data-rk-auth]").innerHTML = "";
      const pick = S.kind === "week" ? S.week : S.month, key = keyNow();
      const res = await sync(c, { range: rangeOf(S.kind, pick), whole: S.kind === "all", redo, progress: n => msg(`讀取中…已讀 ${n} 筆`) });
      records = res.records; loadedKey = key;
      msg(`這次從資料庫讀了 ${res.read} 筆。`);
      await paint();
    } catch (e) { console.error(e); msg(`讀取失敗（${e.code || e.message}）`); }
    finally { busy = false; }
  }
  el.querySelectorAll("[data-rk]").forEach(i => i.onchange = () => {
    const k = i.dataset.rk; S[k] = i.type === "checkbox" ? i.checked : i.value;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    show();
    if (records && loadedKey === keyNow()) paint(); else { out.hidden = true; msg("按「產生排行圖」。"); }
  });
  q('[data-act="go"]').onclick = () => run(false);
  q('[data-act="redo"]').onclick = () => run(true);
  q('[data-act="dl"]').onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  q('[data-act="share"]').onclick = () => navigator.share({ files: [file] }).catch(() => {});
  show();
}
