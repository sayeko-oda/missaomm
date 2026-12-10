/**
 * MISSÃO MOMO — "servidor" do jogo em Google Apps Script
 * --------------------------------------------------------
 * Guarda tudo nesta planilha e envia as notificações.
 *
 * Primeira vez: no menu acima, escolha a função `configurar` e clique em ▶ Executar.
 * Depois: Implantar → Nova implantação → App da Web (veja o LEIA-ME).
 */

// ===================== estrutura da planilha =====================
const TABLES = {
  Jogadoras: ["id", "name", "key", "points", "xp", "completed", "email"],
  Missoes:   ["id", "player", "title", "briefing", "category", "points", "xp", "locType", "room", "lat", "lng", "place",
              "dueAt", "remindAt", "recurrence", "status", "createdAt", "completedAt", "notifiedReminder", "notifiedOverdue",
              "agenda", "calEventId"],
  Premios:   ["id", "player", "title", "description", "cost", "emoji", "active"],
  Resgates:  ["id", "player", "rewardId", "title", "emoji", "cost", "at", "status"],
  Aparelhos: ["token", "player", "device", "at"],
  Historico: ["at", "player", "tipo", "descricao", "grana", "xp"]
};
const NUM = ["points", "xp", "cost", "lat", "lng", "completed"];
const BOOL = ["notifiedReminder", "notifiedOverdue", "agenda"];
const ADMIN_ONLY = ["saveMission", "deleteMission", "saveReward", "deleteReward", "deliverRedemption", "adjustPoints", "testNotify"];

// ===================== configuração inicial =====================
function configurar() {
  const ss = SpreadsheetApp.getActive();
  let cfg = ss.getSheetByName("Config");
  if (!cfg) {
    cfg = ss.insertSheet("Config", 0);
    cfg.getRange("A:B").setNumberFormat("@");
    cfg.getRange(1, 1, 7, 3).setValues([
      ["chave", "valor", "o que é"],
      ["ADMIN_KEY", randomKey(10), "Código da Central de Comando (só você). Os códigos de cada jogadora ficam na aba Jogadoras."],
      ["APP_URL", "", "Endereço do app no GitHub Pages, ex.: https://seuusuario.github.io/app-casa/"],
      ["SERVICE_ACCOUNT", "", "Cole aqui TODO o conteúdo do arquivo .json da conta de serviço do Firebase"],
      ["NTFY_TOPIC", "", "(opcional) prefixo de canal do app ntfy; cada jogadora recebe em <prefixo>-<id>"],
      ["APP_NAME", "MISSÃO MOMO", "Nome do jogo"],
      ["CALENDAR_ID", "", "Agenda do Google onde as missões aparecem (preenchido sozinho pela função configurar)"]
    ]);
    cfg.getRange("A1:C1").setFontWeight("bold");
    cfg.setColumnWidth(1, 150); cfg.setColumnWidth(2, 320); cfg.setColumnWidth(3, 480);
  }
  Object.keys(TABLES).forEach(name => {
    let s = ss.getSheetByName(name);
    if (!s) {
      s = ss.insertSheet(name);
      s.getRange("A:Z").setNumberFormat("@"); // evita que a planilha "converta" datas e números
      s.setFrozenRows(1);
    }
    // garante que o cabeçalho tem todas as colunas (útil quando o código é atualizado)
    s.getRange(1, 1, 1, TABLES[name].length).setValues([TABLES[name]]).setFontWeight("bold");
  });
  if (readTable("Jogadoras").length === 0) {
    writeTable("Jogadoras", [
      { id: "momo",  name: "Momo",  key: randomKey(6), points: 0, xp: 0, completed: 0, email: "" },
      { id: "paula", name: "Paula", key: randomKey(6), points: 0, xp: 0, completed: 0, email: "" }
    ]);
  }
  if (readTable("Premios").length === 0) {
    writeTable("Premios", [
      { id: uid(), player: "ambas", title: "Massagem de 20 min", description: "Nas costas, com óleo e sem pressa.", cost: 150, emoji: "💆‍♀️", active: "sim" },
      { id: uid(), player: "ambas", title: "Vale 'hoje eu não lavo louça'", description: "Válido por um dia inteiro.", cost: 100, emoji: "🍽️", active: "sim" },
      { id: uid(), player: "ambas", title: "Café da manhã na cama", description: "Completo, com suco e tudo.", cost: 250, emoji: "🥐", active: "sim" },
      { id: uid(), player: "ambas", title: "Jantar fora, você escolhe", description: "Qualquer lugar da cidade.", cost: 600, emoji: "🍷", active: "sim" }
    ]);
  }
  ["Página1", "Sheet1", "Planilha1"].forEach(n => { const s = ss.getSheetByName(n); if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });

  // agenda do Google (só ida: app → Google Agenda)
  if (!conf("CALENDAR_ID")) {
    const cal = CalendarApp.createCalendar("Missão Momo", { color: CalendarApp.Color.PURPLE, summary: "Missões e compromissos criados no app Missão Momo" });
    setConf("CALENDAR_ID", cal.getId());
  }

  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "verificarLembretes").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("verificarLembretes").timeBased().everyMinutes(5).create();

  Logger.log("✅ Pronto! Códigos de acesso:");
  Logger.log("   Central (ADMIN_KEY): " + conf("ADMIN_KEY"));
  readTable("Jogadoras").forEach(j => Logger.log("   " + j.name + ": " + j.key));
}

// ===================== API (chamada pelo app) =====================
function doGet() {
  return ContentService.createTextOutput("Missão Momo: API funcionando ✔");
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents || "{}");
    let role = null, me = null;
    if (req.key && req.key === conf("ADMIN_KEY")) role = "admin";
    else if (req.key) { me = readTable("Jogadoras").find(j => j.key === req.key); if (me) role = "player"; }
    if (!role) throw new Error("Código de acesso inválido");
    if (ADMIN_ONLY.indexOf(req.action) >= 0 && role !== "admin") throw new Error("Sem permissão");
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { out = handle(req, role, me ? me.id : null); } finally { lock.releaseLock(); }
  } catch (err) {
    out = { error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle(req, role, me) {
  switch (req.action) {
    case "state": return state(me);

    case "registerToken": {
      if (!me) return state(me);
      if (!req.token) throw new Error("Token vazio");
      const devs = readTable("Aparelhos").filter(d => d.token !== req.token);
      devs.push({ token: req.token, player: me, device: req.device || "", at: now() });
      writeTable("Aparelhos", devs);
      return state(me);
    }

    case "complete": {
      const ms = readTable("Missoes");
      const m = ms.find(x => x.id === req.id);
      if (!m || m.status !== "ativa" || (me && m.player !== me)) throw new Error("Missão não encontrada ou já cumprida");
      const js = readTable("Jogadoras"), p = js.find(j => j.id === m.player);
      if (!p) throw new Error("Jogadora da missão não existe");
      const before = levelFromXp(p.xp);
      const late = m.dueAt && new Date(m.dueAt) < new Date();
      const pts = late ? Math.round(m.points / 2) : m.points;
      m.status = "cumprida"; m.completedAt = now();
      const next = nextRecurrence(m); if (next) ms.push(next);
      syncEvent(m); if (next) syncEvent(next);
      writeTable("Missoes", ms);
      p.points += pts; p.xp += m.xp; p.completed += 1; writeTable("Jogadoras", js);
      log(p.id, "missão", m.title + (late ? " (atrasada)" : ""), pts, m.xp);
      const after = levelFromXp(p.xp);
      const s = state(me); s.reward = { points: pts, xp: m.xp, late: !!late, levelUp: after > before ? after : 0 };
      return s;
    }

    case "redeem": {
      if (!me) throw new Error("Só a jogadora pode resgatar");
      const r = readTable("Premios").find(x => x.id === req.rewardId && visibleTo(x, me));
      if (!r) throw new Error("Prêmio não encontrado");
      const js = readTable("Jogadoras"), p = js.find(j => j.id === me);
      if (p.points < r.cost) throw new Error("Grana insuficiente");
      p.points -= r.cost; writeTable("Jogadoras", js);
      const red = readTable("Resgates");
      red.unshift({ id: uid(), player: me, rewardId: r.id, title: r.title, emoji: r.emoji, cost: r.cost, at: now(), status: "pendente" });
      writeTable("Resgates", red);
      log(me, "resgate", r.title, -r.cost, 0);
      return state(me);
    }

    // ---------- Central de Comando ----------
    case "saveMission": {
      const ms = readTable("Missoes"), m = req.mission || {};
      if (!readTable("Jogadoras").some(j => j.id === m.player)) throw new Error("Escolha para quem é a missão");
      const fields = ["player", "title", "briefing", "category", "points", "xp", "locType", "room", "lat", "lng", "place", "dueAt", "remindAt", "recurrence", "agenda"];
      let saved;
      if (m.id) {
        saved = ms.find(x => x.id === m.id);
        if (!saved) throw new Error("Missão não encontrada");
        fields.forEach(f => saved[f] = m[f]);
        saved.notifiedReminder = false; saved.notifiedOverdue = false;
      } else {
        saved = { id: uid(), status: "ativa", createdAt: now(), completedAt: "", notifiedReminder: false, notifiedOverdue: false };
        fields.forEach(f => saved[f] = m[f]);
        ms.push(saved);
      }
      syncEvent(saved);
      writeTable("Missoes", ms);
      if (req.notify) {
        const prazo = saved.dueAt ? " · prazo " + fmt(saved.dueAt) : "";
        sendPush(saved.player, "📱 Nova missão: " + saved.title, (saved.briefing || "Abra o app para ver os detalhes.").slice(0, 140) + prazo, saved.id);
      }
      return state(null);
    }
    case "deleteMission": {
      const ms = readTable("Missoes"), m = ms.find(x => x.id === req.id);
      if (m) deleteEvent(m);
      writeTable("Missoes", ms.filter(x => x.id !== req.id)); return state(null);
    }
    case "saveReward": {
      const rs = readTable("Premios"), r = req.reward || {};
      rs.push({ id: uid(), player: r.player || "ambas", title: r.title, description: r.description || "", cost: Number(r.cost) || 0, emoji: r.emoji || "🎁", active: "sim" });
      writeTable("Premios", rs); return state(null);
    }
    case "deleteReward":
      writeTable("Premios", readTable("Premios").filter(x => x.id !== req.id)); return state(null);
    case "deliverRedemption": {
      const red = readTable("Resgates"), r = red.find(x => x.id === req.id);
      if (r) { r.status = "entregue"; writeTable("Resgates", red); }
      return state(null);
    }
    case "adjustPoints": {
      const js = readTable("Jogadoras"), p = js.find(j => j.id === req.player), a = Number(req.amount) || 0;
      if (!p) throw new Error("Jogadora não encontrada");
      p.points += a; writeTable("Jogadoras", js); log(p.id, a >= 0 ? "bônus" : "multa", req.reason || "", a, 0);
      sendPush(p.id, a >= 0 ? "💰 Bônus de $" + a : "🚨 Multa de $" + Math.abs(a), a >= 0 ? "Caiu grana na sua conta. Bom trabalho!" : "Descontado da sua grana.", "");
      return state(null);
    }
    case "testNotify": {
      const n = sendPush(req.player, "📱 Teste da Central", "Se você está lendo isso, as notificações funcionam! 🎉", "");
      const s = state(null); s.info = n ? "✔ Enviada para " + n + " destino(s)." : "Nenhum aparelho cadastrado ainda. Ela precisa tocar em Ativar notificações no app.";
      return s;
    }
    default: throw new Error("Ação desconhecida: " + req.action);
  }
}

function visibleTo(r, me) { return !r.player || r.player === "ambas" || r.player === me; }

function state(me) {
  const players = readTable("Jogadoras").map(j => ({ id: j.id, name: j.name, points: j.points, xp: j.xp, completed: j.completed, level: levelFromXp(j.xp) }));
  const missions = readTable("Missoes"), rewards = readTable("Premios").filter(r => r.active !== "não"), red = readTable("Resgates");
  if (!me) return { players: players, missions: missions, rewards: rewards, redemptions: red };
  return {
    player: players.find(p => p.id === me), players: players,
    missions: missions.filter(m => m.player === me),
    rewards: rewards.filter(r => visibleTo(r, me)),
    redemptions: red.filter(r => r.player === me)
  };
}

// ===================== lembretes (gatilho a cada 5 min) =====================
function verificarLembretes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const ms = readTable("Missoes"), t = new Date();
    let changed = false;
    ms.filter(m => m.status === "ativa").forEach(m => {
      if (m.remindAt && !m.notifiedReminder && new Date(m.remindAt) <= t) {
        sendPush(m.player, "⏰ Lembrete: " + m.title, m.dueAt ? "Prazo " + fmt(m.dueAt) + ". Vale $" + m.points + "." : "Não esquece! 😉", m.id);
        m.notifiedReminder = true; changed = true;
      }
      if (m.dueAt && !m.notifiedOverdue && new Date(m.dueAt) <= t) {
        sendPush(m.player, "★ Você está sendo procurada!", "A missão \"" + m.title + "\" passou do prazo. Agora vale metade da grana.", m.id);
        m.notifiedOverdue = true; m.notifiedReminder = true; changed = true;
      }
    });
    if (changed) writeTable("Missoes", ms);
  } finally { lock.releaseLock(); }
}

// ===================== notificações =====================
// player: id da jogadora (ou vazio = todas)
function sendPush(player, title, body, missionId) {
  let sent = 0;
  const base = conf("APP_URL") || "";
  const link = base ? base.replace(/\/?$/, "/") + "index.html" + (missionId ? "?m=" + missionId : "") : "";
  if (conf("SERVICE_ACCOUNT")) {
    try {
      const sa = JSON.parse(conf("SERVICE_ACCOUNT"));
      const token = fcmAccessToken(sa);
      const devs = readTable("Aparelhos"); const dead = [];
      devs.filter(d => !player || d.player === player).forEach(d => {
        const res = UrlFetchApp.fetch("https://fcm.googleapis.com/v1/projects/" + sa.project_id + "/messages:send", {
          method: "post", contentType: "application/json", muteHttpExceptions: true,
          headers: { Authorization: "Bearer " + token },
          payload: JSON.stringify({ message: {
            token: d.token,
            data: { title: title, body: body, missionId: missionId || "", link: link },
            webpush: { headers: { Urgency: "high", TTL: "86400" } }
          } })
        });
        const code = res.getResponseCode();
        if (code === 200) sent++;
        else if (code === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(res.getContentText())) dead.push(d.token);
        else Logger.log("FCM erro " + code + ": " + res.getContentText());
      });
      if (dead.length) writeTable("Aparelhos", devs.filter(d => dead.indexOf(d.token) < 0));
    } catch (err) { Logger.log("Firebase: " + err); }
  }
  const prefix = conf("NTFY_TOPIC");
  if (prefix) {
    const ids = player ? [player] : readTable("Jogadoras").map(j => j.id);
    ids.forEach(id => {
      try {
        const headers = { Title: encodeHeader(title), Tags: "video_game" };
        if (link) headers.Click = link;
        UrlFetchApp.fetch("https://ntfy.sh/" + encodeURIComponent(prefix + "-" + id), { method: "post", payload: body, headers: headers, muteHttpExceptions: true });
        sent++;
      } catch (err) { Logger.log("ntfy: " + err); }
    });
  }
  return sent;
}
function encodeHeader(s) { return "=?UTF-8?B?" + Utilities.base64Encode(s, Utilities.Charset.UTF_8) + "?="; }

function fcmAccessToken(sa) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("fcm_token"); if (hit) return hit;
  const b64 = s => Utilities.base64EncodeWebSafe(s).replace(/=+$/, "");
  const t = Math.floor(Date.now() / 1000);
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
                                     aud: "https://oauth2.googleapis.com/token", iat: t, exp: t + 3600 }));
  const sig = b64(Utilities.computeRsaSha256Signature(head + "." + claim, sa.private_key));
  const res = UrlFetchApp.fetch("https://oauth2.googleapis.com/token", { method: "post", muteHttpExceptions: true,
    payload: { grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + claim + "." + sig } });
  const json = JSON.parse(res.getContentText());
  if (!json.access_token) throw new Error("Falha ao autenticar no Firebase: " + res.getContentText());
  cache.put("fcm_token", json.access_token, 3000);
  return json.access_token;
}

// ===================== Google Agenda (só ida) =====================
const EVENT_COLORS = ["GRAPE", "PEACOCK", "TANGERINE", "SAGE", "FLAMINGO", "BANANA"];
function calendar() {
  const id = conf("CALENDAR_ID");
  if (!id) return null;
  try { return CalendarApp.getCalendarById(id); } catch (e) { Logger.log("Agenda: " + e); return null; }
}
function syncEvent(m) {
  try {
    if (!m.agenda || !m.dueAt) { deleteEvent(m); return; }
    const cal = calendar(); if (!cal) return;
    const js = readTable("Jogadoras"), idx = Math.max(0, js.findIndex(j => j.id === m.player));
    const who = js[idx] ? js[idx].name : m.player;
    const title = (m.status === "cumprida" ? "✔ " : "") + "[" + who + "] " + m.title;
    const start = new Date(m.dueAt), end = new Date(start.getTime() + (m.category === "compromisso" ? 60 : 30) * 60000);
    const base = conf("APP_URL");
    const desc = (m.briefing || "") + "\n\nVale $" + m.points + " · " + m.xp + " XP" + (base ? "\nAbrir no app: " + base.replace(/\/?$/, "/") + "index.html?m=" + m.id : "");
    const loc = m.locType === "cidade" && m.lat ? (m.place ? m.place + " (" + m.lat + ", " + m.lng + ")" : m.lat + ", " + m.lng) : "";
    // convidada: o e-mail da jogadora (aba Jogadoras), se não for a dona da planilha
    const email = js[idx] && js[idx].email ? String(js[idx].email).trim().toLowerCase() : "";
    const owner = (Session.getEffectiveUser().getEmail() || "").toLowerCase();
    const guest = email && email !== owner ? email : "";
    let ev = null;
    if (m.calEventId) { try { ev = cal.getEventById(m.calEventId); } catch (e) {} }
    if (ev) {
      ev.setTitle(title); ev.setTime(start, end); ev.setDescription(desc); ev.setLocation(loc);
      if (guest && !ev.getGuestByEmail(guest)) ev.addGuest(guest);
    } else {
      const opts = { description: desc, location: loc };
      if (guest) { opts.guests = guest; opts.sendInvites = true; }
      ev = cal.createEvent(title, start, end, opts); m.calEventId = ev.getId();
    }
    ev.setColor(CalendarApp.EventColor[EVENT_COLORS[idx % EVENT_COLORS.length]]);
  } catch (e) { Logger.log("Agenda: " + e); }
}
function deleteEvent(m) {
  if (!m.calEventId) return;
  try { const cal = calendar(), ev = cal && cal.getEventById(m.calEventId); if (ev) ev.deleteEvent(); } catch (e) { Logger.log("Agenda: " + e); }
  m.calEventId = "";
}

// ===================== regras do jogo =====================
function xpForLevel(n) { return 50 * n * (n - 1); }
function levelFromXp(xp) { let n = 1; while (xpForLevel(n + 1) <= xp) n++; return n; }

function nextRecurrence(m) {
  const step = { diaria: 1, semanal: 7, quinzenal: 14, mensal: 30 }[m.recurrence];
  if (!step) return null;
  const day = 864e5;
  let due = m.dueAt ? new Date(new Date(m.dueAt).getTime() + step * day) : null;
  while (due && due < new Date()) due = new Date(due.getTime() + step * day);
  const shift = m.dueAt && due ? due - new Date(m.dueAt) : step * day;
  return {
    id: uid(), player: m.player, title: m.title, briefing: m.briefing, category: m.category, points: m.points, xp: m.xp,
    locType: m.locType, room: m.room, lat: m.lat, lng: m.lng, place: m.place,
    dueAt: due ? due.toISOString() : "", remindAt: m.remindAt ? new Date(new Date(m.remindAt).getTime() + shift).toISOString() : "",
    recurrence: m.recurrence, status: "ativa", createdAt: now(), completedAt: "", notifiedReminder: false, notifiedOverdue: false,
    agenda: m.agenda, calEventId: ""
  };
}

// ===================== planilha =====================
function sheet(name) {
  const s = SpreadsheetApp.getActive().getSheetByName(name);
  if (!s) throw new Error("Aba '" + name + "' não existe. Rode a função configurar.");
  return s;
}
function readTable(name) {
  const s = sheet(name), last = s.getLastRow(), head = TABLES[name];
  if (last < 2) return [];
  return s.getRange(2, 1, last - 1, head.length).getValues().filter(r => r[0] !== "").map(r => {
    const o = {};
    head.forEach((h, i) => {
      let v = r[i];
      if (v instanceof Date) v = v.toISOString();
      if (NUM.indexOf(h) >= 0) v = v === "" ? (h === "lat" || h === "lng" ? "" : 0) : Number(v);
      else if (BOOL.indexOf(h) >= 0) v = v === true || v === "sim" || v === "TRUE";
      else v = String(v).trim();
      o[h] = v;
    });
    return o;
  });
}
function writeTable(name, rows) {
  const s = sheet(name), head = TABLES[name], last = s.getLastRow();
  if (last > 1) s.getRange(2, 1, last - 1, head.length).clearContent();
  if (!rows.length) return;
  s.getRange(2, 1, rows.length, head.length).setNumberFormat("@").setValues(rows.map(o => head.map(h => {
    const v = o[h];
    if (v === undefined || v === null) return "";
    if (typeof v === "boolean") return v ? "sim" : "";
    return String(v);
  })));
}
function log(player, tipo, desc, grana, xp) {
  sheet("Historico").appendRow([now(), player, tipo, desc, String(grana), String(xp)]);
}

// ===================== utilidades =====================
let _conf = null;
function conf(k) {
  if (!_conf) {
    _conf = {};
    const s = SpreadsheetApp.getActive().getSheetByName("Config");
    if (s) s.getDataRange().getValues().forEach(r => _conf[String(r[0]).trim()] = String(r[1]).trim());
  }
  return _conf[k] || "";
}
function setConf(k, v) {
  const s = SpreadsheetApp.getActive().getSheetByName("Config"), vals = s.getDataRange().getValues();
  let row = vals.findIndex(r => String(r[0]).trim() === k) + 1;
  if (!row) { row = vals.length + 1; s.getRange(row, 1).setValue(k); }
  s.getRange(row, 2).setNumberFormat("@").setValue(v);
  if (_conf) _conf[k] = v;
}
function uid() { return Utilities.getUuid().replace(/-/g, "").slice(0, 12); }
function now() { return new Date().toISOString(); }
function randomKey(n) { const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
function fmt(iso) { return Utilities.formatDate(new Date(iso), "America/Sao_Paulo", "dd/MM HH:mm"); }

/** Rode esta função para testar a notificação (todas as jogadoras) direto do editor. */
function testarNotificacao() {
  const n = sendPush("", "📱 Teste", "Notificação de teste enviada do editor do Apps Script.", "");
  Logger.log(n ? "Enviada para " + n + " destino(s)." : "Nenhum destino. Alguém já tocou em 'Ativar notificações' no app?");
}
