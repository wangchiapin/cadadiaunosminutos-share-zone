/**
 * 訂閱中心：收到「已付款」申請時，寄一封信給你（含付款截圖），並把截圖存進 Google 雲端硬碟。
 *
 * 部署步驟（只做一次）：
 *  1. 開 https://script.google.com ，用 a2224907@gmail.com 登入 → 「新專案」
 *  2. 刪掉原本內容，把這整個檔案貼上，按 💾 存檔（專案名稱可取「訂閱中心通知」）
 *  3. 右上「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」
 *       執行身分：我（你的帳號）
 *       誰可以存取：所有人
 *     按「部署」→ 「授權存取」→ 選你的帳號 →（出現「Google 尚未驗證」就按「進階」→「前往…(不安全)」）→ 允許
 *  4. 複製「網頁應用程式網址」（https://script.google.com/macros/s/…/exec）
 *  5. 把網址貼到 index.html 裡的  const SITE_NOTIFY_URL = "";  兩個引號中間
 *  之後若改了這份程式，要「部署 → 管理部署作業 → 編輯 → 版本：新版本」才會生效，網址不變。
 */

const MAX_IMG_BYTES = 6 * 1024 * 1024;   // 截圖上限（網頁端已先縮圖，通常 < 500KB）
const FOLDER_NAME = "訂閱中心付款截圖";
const RATE_LIMIT_PER_10MIN = 20;          // 全站 10 分鐘最多收幾封，防洗版

function doGet() {
  return ContentService.createTextOutput("site-notify ok");
}

function doPost(e) {
  const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  try {
    const d = JSON.parse(e.postData.contents);
    console.log("收到申請 " + String(d.id || "").slice(0, 8) + "，有截圖：" + !!(d.screenshot && d.screenshot.data));
    if (d.hp) return out({ ok: true });                       // 蜜罐：機器人才會填，假裝成功
    const s = (v, n) => String(v == null ? "" : v).slice(0, n);

    const cache = CacheService.getScriptCache();
    const n = Number(cache.get("rate") || 0);
    if (n >= RATE_LIMIT_PER_10MIN) return out({ ok: false, error: "rate" });
    cache.put("rate", String(n + 1), 600);

    const plan = s(d.plan, 10), method = s(d.method, 10), currency = s(d.currency, 5);
    if (["month", "year"].indexOf(plan) < 0 || ["paypal", "twd", "linepay", "mxn"].indexOf(method) < 0) return out({ ok: false, error: "bad" });

    const info = {
      id: s(d.id, 40).slice(0, 8).toUpperCase(), email: s(d.email, 120), plan: plan, method: method,
      currency: currency, amount: s(d.amount, 20), ref: s(d.ref, 80), paidAt: s(d.paidAt, 32), note: s(d.note, 300)
    };

    const attachments = [];
    let driveLink = "";
    const sh = d.screenshot;
    if (sh && sh.data && /^image\/(jpeg|png|webp)$/.test(sh.mime)) {
      const bytes = Utilities.base64Decode(sh.data);
      if (bytes.length <= MAX_IMG_BYTES) {
        const ext = sh.mime === "image/png" ? "png" : sh.mime === "image/webp" ? "webp" : "jpg";
        const blob = Utilities.newBlob(bytes, sh.mime, "付款截圖_" + info.id + "." + ext);
        attachments.push(blob);
        try {
          const it = DriveApp.getFoldersByName(FOLDER_NAME);
          const folder = it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
          driveLink = folder.createFile(blob).getUrl();
        } catch (err) { /* 存雲端失敗不影響寄信 */ }
      }
    }

    const planZh = plan === "month" ? "月訂" : "年訂";
    const body = [
      "有人送出了訂閱付款申請（申請編號 " + info.id + "）",
      "",
      "會員：" + info.email,
      "方案：" + planZh + "　幣別：" + currency + (info.amount ? "　金額：" + info.amount : ""),
      "付款方式：" + method,
      "付款編號／帳號後5碼：" + info.ref,
      "付款時間：" + (info.paidAt || "（未填）"),
      "備註：" + (info.note || "（無）"),
      "截圖：" + (attachments.length ? "已附在這封信" + (driveLink ? "，也存到雲端：" + driveLink : "") : "（沒有附）"),
      "",
      "→ 核對收款後，到華師工具箱 → 管理後台 → 訂閱申請 → 「確認收款並開通」。\nhttps://wangchiapin.github.io/profesor/"
    ].join("\n");

    MailApp.sendEmail({
      to: Session.getEffectiveUser().getEmail(),
      subject: "【訂閱申請】" + info.email + "・" + planZh + "・" + info.id,
      body: body,
      attachments: attachments
    });
    return out({ ok: true });
  } catch (err) {
    console.error(err && err.stack ? err.stack : String(err));
    return out({ ok: false, error: "server", detail: String(err && err.message ? err.message : err).slice(0, 200) });
  }
}

/* =====================================================================
 * 每 3 小時檢查：第一次用信箱登入的新會員、華師工具箱的新回饋，有新的才寄一封彙整信。
 * （上面的訂閱申請仍然是一送出就寄。）
 *
 * 啟用步驟（只做一次）：
 *  1. 左邊齒輪「專案設定」→ 勾「在編輯器中顯示 appsscript.json 資訊清單檔案」
 *  2. 打開 appsscript.json，整個換成 apps-script/site-notify.appsscript.json 的內容 → 存檔
 *  3. 回到這支程式貼上最新內容 → 存檔 → 上方函式選 setupCenterNotify → 按「執行」→ 允許授權
 *  不需要重新部署（定時執行用的是存檔後的最新程式）。
 * ===================================================================== */
const FS_PROJECT = "subscription-48d3c";
const ADMIN_MAIL = "a2224907@gmail.com";
const CENTER_URL = "https://wangchiapin.github.io/profesor/#/admin";
const BATCH = 100;   // 一次最多讀幾筆，超過的下一次接著寄

function setupCenterNotify() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (["checkCenter", "checkMail"].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  const props = PropertiesService.getScriptProperties();
  const now = new Date().toISOString();
  ["site_members", "center_feedback", "board_posts"].forEach(c => {
    queryNew_(c, now);                                  // 先試讀，權限有問題會在這裡直接報錯
    if (!props.getProperty("last_" + c)) props.setProperty("last_" + c, now);   // 以前的資料不寄
  });
  ScriptApp.newTrigger("checkCenter").timeBased().everyHours(3).create();
  ScriptApp.newTrigger("checkMail").timeBased().everyMinutes(5).create();
  MailApp.sendEmail(ADMIN_MAIL, "【華師工具箱】通知已啟用", "之後每 3 小時檢查一次，有新會員、新回饋或新留言才會寄信。後台「寄信」排的信，每 5 分鐘寄一次。");
}

function checkCenter() {
  const props = PropertiesService.getScriptProperties();
  const since = c => props.getProperty("last_" + c) || new Date().toISOString();
  const members = queryNew_("site_members", since("site_members"));
  const feedback = queryNew_("center_feedback", since("center_feedback"));
  const posts = queryNew_("board_posts", since("board_posts"));
  const newPosts = posts.filter(p => p.admin !== true);
  const newMembers = members.filter(m => m.email !== ADMIN_MAIL);
  const newFeedback = feedback.filter(f => f.email !== ADMIN_MAIL);

  if (newMembers.length || newFeedback.length || newPosts.length) {
    const lines = [];
    if (newMembers.length) {
      lines.push("■ 第一次用信箱登入（" + newMembers.length + "）");
      newMembers.forEach(m => lines.push("・" + (m.email || "（沒有信箱）") + (m.name ? "（" + m.name + "）" : "") + "　" + tw_(m.createdAt)));
      lines.push("");
    }
    if (newFeedback.length) {
      lines.push("■ 華師工具箱的意見回饋（" + newFeedback.length + "）");
      newFeedback.forEach(f => lines.push("・" + tw_(f.createdAt) + "　" + (f.email || "") + "　〔" + (f.type || "") + "〕", String(f.message || ""), ""));
    }
    if (newPosts.length) {
      lines.push("■ 留言板的新留言（" + newPosts.length + "）");
      newPosts.forEach(p => lines.push("・" + tw_(p.createdAt) + "　" + (p.name || ""), String(p.message || ""), ""));
      lines.push("→ 到留言板回覆：" + CENTER_URL.replace("#/admin", "#/board"), "");
    }
    lines.push("→ 到管理後台看：" + CENTER_URL);
    MailApp.sendEmail(ADMIN_MAIL,
      "【華師工具箱】新會員 " + newMembers.length + "、回饋 " + newFeedback.length + "、留言 " + newPosts.length, lines.join("\n"));
  }
  // 寄出成功後才往後移，寄信失敗的話下一次會再寄
  if (members.length) props.setProperty("last_site_members", members[members.length - 1].createdAt);
  if (feedback.length) props.setProperty("last_center_feedback", feedback[feedback.length - 1].createdAt);
  if (posts.length) props.setProperty("last_board_posts", posts[posts.length - 1].createdAt);
}

/* =====================================================================
 * 寄信：華師工具箱「管理後台 → 寄信」排進 mail_queue，這裡每 5 分鐘一人寄一封。
 * 啟用：貼上最新程式 → 存檔 → 再執行一次 setupCenterNotify（上面通知和寄信一起設好）。
 * ===================================================================== */
const MAIL_KEEP = 5;   // 每天留幾封額度給通知信
const FS_DOCS = "https://firestore.googleapis.com/v1/projects/" + FS_PROJECT + "/databases/(default)/documents";

function checkMail() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;   // 上一輪還在寄
  try {
    const res = fs_("post", FS_DOCS + ":runQuery", { structuredQuery: {
      from: [{ collectionId: "mail_queue" }],
      where: { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "pending" } } },
      limit: 20
    } });
    const strs = v => ((v && v.arrayValue && v.arrayValue.values) || []).map(x => x.stringValue);
    res.filter(r => r.document).map(r => r.document)
      .sort((a, b) => a.fields.createdAt.timestampValue < b.fields.createdAt.timestampValue ? -1 : 1)
      .forEach(doc => {
        const f = doc.fields, to = strs(f.to), failed = strs(f.failed);
        let sent = Number((f.sent && f.sent.integerValue) || 0);
        const arr = a => ({ arrayValue: { values: a.map(x => ({ stringValue: x })) } });
        // 紀錄被刪掉（取消寄送）時這裡會失敗並停止
        const save = () => {
          const mask = ["to", "sent", "failed", "status"].map(k => "updateMask.fieldPaths=" + k).join("&");
          fs_("patch", "https://firestore.googleapis.com/v1/" + doc.name + "?" + mask + "&currentDocument.exists=true", { fields: {
            to: arr(to), failed: arr(failed), sent: { integerValue: String(sent) },
            status: { stringValue: to.length ? "pending" : sent ? "sent" : "error" }
          } });
        };
        if (!to.length) save();
        while (to.length && MailApp.getRemainingDailyQuota() > MAIL_KEEP) {
          const email = to.shift();
          save();   // 先從名單拿掉再寄：中途出錯最多漏寄一人，不會重複寄
          try {
            MailApp.sendEmail({ to: email, subject: f.subject.stringValue, body: f.body.stringValue, name: "Ben・華師工具箱" });
            sent++;
          } catch (err) { console.error(email + " " + err); failed.push(email); }
          save();
        }
      });
    // 後台「寄信」顯示的今天剩餘人數
    fs_("patch", FS_DOCS + "/mail_status/quota", { fields: {
      left: { integerValue: String(Math.max(0, MailApp.getRemainingDailyQuota() - MAIL_KEEP)) },
      at: { timestampValue: new Date().toISOString() }
    } });
  } finally {
    lock.releaseLock();
  }
}

function fs_(method, url, body) {
  const res = UrlFetchApp.fetch(url, {
    method: method, contentType: "application/json", muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "x-goog-user-project": FS_PROJECT },
    payload: JSON.stringify(body)
  });
  if (res.getResponseCode() !== 200) throw new Error("Firestore 失敗（" + res.getResponseCode() + "）：" + res.getContentText().slice(0, 500));
  return JSON.parse(res.getContentText());
}

/** 讀某個集合裡 createdAt 比 since 新的資料（舊到新） */
function queryNew_(collection, since) {
  const res = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + FS_PROJECT + "/databases/(default)/documents:runQuery", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken(), "x-goog-user-project": FS_PROJECT },
    muteHttpExceptions: true,
    payload: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: collection }],
      where: { fieldFilter: { field: { fieldPath: "createdAt" }, op: "GREATER_THAN", value: { timestampValue: since } } },
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "ASCENDING" }],
      limit: BATCH
    } })
  });
  if (res.getResponseCode() !== 200) throw new Error("讀取 " + collection + " 失敗（" + res.getResponseCode() + "）：" + res.getContentText().slice(0, 500));
  return JSON.parse(res.getContentText()).filter(r => r.document).map(r => {
    const o = {};
    const f = r.document.fields || {};
    Object.keys(f).forEach(k => { o[k] = f[k].stringValue !== undefined ? f[k].stringValue : f[k].booleanValue !== undefined ? f[k].booleanValue : f[k].timestampValue; });
    return o;
  });
}

function tw_(iso) {
  return Utilities.formatDate(new Date(iso), "Asia/Taipei", "MM/dd HH:mm");
}
