/* 宣傳彈跳公告：首頁 (index.html) 和後台 (stats.html) 共用
   公告資料存在 Firebase 的 portalPublic/popups（後台「彈跳公告」分頁編輯）；還沒存過時用下面的預設兩則 */
window.GTPopup = (() => {
  const IG_DM = "https://ig.me/m/cadadiaunosminutos_ben_chino";
  // 購買表單（Google 表單的完整網址；推薦碼要用完整網址才能自動填入）
  const BUY_FORM = "https://docs.google.com/forms/d/e/1FAIpQLScyI9Qflg7D1T2rZAHXmo-4d83NWuqLAXSWp81V4SbKT_8qvA/viewform";
  const isBuyForm = u => String(u || "").startsWith(BUY_FORM) || /^https:\/\/forms\.gle\/(T3gSbDAqfCVJ3kPb7|WWpBfZtvtkmVNXM79)$/.test(String(u || ""));
  const DEFAULTS = [
  {
    "id": "pre",
    "name": "預購版",
    "enabled": true,
    "start": "2026-12-01",
    "end": "2026-12-24",
    "title": "🎉 GoodTeacher 完整版小工具，開放預購！",
    "body": "讀音不是你要的？\n自己建規則，實現**讀音自由**！\n\n✅ PowerPoint＋Word 兩個小工具\n✅ 單字更換讀音、輪流換讀音、一鍵換字型\n✅ 加入我的規則，不用等字體更新\n\n💰 原價 NT$2,500 → **預購價 NT$1,800**\n📌 12/24（含）前分享預購貼文到 IG、FB 或 Threads 並 tag 我，且完成付款\n☕ 曾經小額捐款的老師，可再折抵捐款金額\n📦 12/25 寄出檔案\n💻 適用 Windows、Mac\n\n字體和 PowerPoint 簡易版維持免費。",
    "detail": "1. 分享預購貼文到 IG、FB 或 Threads，並 tag 我\n2. 私訊我：分享截圖、授權姓名、收件 Email（有捐款過再附後 5 碼）\n3. 我回覆應付金額和匯款方式\n4. 12/24（含）前完成付款，12/25 寄出檔案\n\n・限購買者本人使用；學校或補習班多位老師使用請另外洽詢\n・自建規則：PowerPoint 按「校正讀音」套用；Word 打字時不會自動套用，要按「套用我的規則」\n・Pages、Numbers、Keynote 裝字體就能用，完整版小工具製作中\n・已經裝舊版小工具的老師可以繼續使用，請不要用簡易版覆蓋",
    "bar": "📢 GT小工具完整版預購中，12/24 截止",
    "badge": "預購中",
    "card": "預購價 NT$1,800（原價 2,500）・付款後寄送檔案",
    "dm": "私訊我預購",
    "dmUrl": "https://ig.me/m/cadadiaunosminutos_ben_chino",
    "shareUrl": ""
  },
  {
    "id": "sale",
    "name": "販售版（兩套）",
    "enabled": true,
    "start": "2026-12-25",
    "end": "",
    "title": "✏️ 讀音，這次你說了算",
    "body": "讀音不是你要的？不用另開網頁、不用複製貼上，**直接在文件裡改好**，還能存成自己的規則。\n\n**A. PowerPoint＋Word 小工具**（Windows、Mac）\n原價 NT$2,500 → **優惠價 NT$2,000**\n\n**B. Mac 快速動作**（Keynote、Numbers、Pages，只有 Mac 可以用）\n原價 NT$2,500 → **優惠價 NT$2,000**\n\n🎁 加贈三種字體：文楷拼音、正楷拼音、正楷注音",
    "detail": "1. 按「我要購買」，打開購買表單\n2. 看完說明後匯款，填寫帳號後 5 碼並送出\n3. 確認收款後 3 天內，檔案、序號和安裝說明書會寄到你的 Email\n\n・檔案和序號寄出後不能退款，請先下載免費的文楷拼音或 PowerPoint 簡易版試用\n・小工具和序號只給購買者本人使用\n・學校或補習班多位老師使用，請先私訊我",
    "bar": "📢 GT 完整版小工具販售中，優惠價 NT$2,000",
    "badge": "販售中",
    "card": "PowerPoint＋Word、Mac 快速動作，各 NT$2,000（原價 2,500）",
    "dm": "我要購買",
    "dmUrl": BUY_FORM,
    "shareUrl": ""
  }
];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  // 一般打字：空一行＝分段、換行＝換行、**文字**＝粗體
  const fmt = text => String(text || "").trim().split(/\n\s*\n/).filter(Boolean)
    .map(p => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>")}</p>`).join("");
  const isActive = (p, day) => p.enabled !== false && !!p.start && p.start <= day && (!p.end || day <= p.end);
  // 同一天有好幾則：用開始日期較新的；開始日期相同用清單中比較後面的
  const pick = (list, day) => (list || []).filter(p => isActive(p, day))
    .reduce((best, p) => (!best || p.start >= best.start ? p : best), null);
  const safeUrl = u => /^https:\/\//i.test(String(u || "").trim()) ? String(u).trim() : "";
  // 後台存的「販售版」如果還是舊的（按鈕連到 IG），就換成上面的新內容；在後台改過表單連結後，就以後台為準
  const upgrade = list => list.map(p => p.id === "sale" && p.dmUrl === IG_DM ? { ...DEFAULTS.find(d => d.id === "sale") } : p);
  return { IG_DM, BUY_FORM, isBuyForm, upgrade, DEFAULTS, esc, fmt, isActive, pick, safeUrl };
})();
