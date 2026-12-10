/**
 * MISSÃO MOMO — "servidor" do jogo em Google Apps Script
 * --------------------------------------------------------
 * Guarda tudo nesta planilha e envia as notificações.
 *
 * Primeira vez: no menu acima, escolha a função `configurar` e clique em ▶ Executar.
 * Depois: Implantar → Nova implantação → App da Web (veja o LEIA-ME).
 */

// ===================== planilha =====================
// ID da planilha (o trecho entre /d/ e /edit no endereço dela). Assim o script
// funciona mesmo se não tiver sido criado pelo menu Extensões da planilha.
const SHEET_ID = "1mdgwqqApB6L4V0_yeEORb1-_8WVS6Ts2EEa1A5lYGCM";
let _book = null;
function book() {
  if (_book) return _book;
  _book = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive();
  return _book;
}

// ===================== estrutura da planilha =====================
const TABLES = {
  Jogadoras: ["id", "name", "key", "points", "xp", "completed", "email"],
  Missoes:   ["id", "player", "title", "briefing", "category", "points", "xp", "locType", "room", "lat", "lng", "place",
              "dueAt", "remindAt", "recurrence", "status", "createdAt", "completedAt", "notifiedReminder", "notifiedOverdue",
              "agenda", "calEventId", "rotina", "kind", "gotPoints", "gotXp"],
  Premios:   ["id", "player", "title", "description", "cost", "emoji", "active"],
  Resgates:  ["id", "player", "rewardId", "title", "emoji", "cost", "at", "status"],
  Aparelhos: ["token", "player", "device", "at"],
  Historico: ["at", "player", "tipo", "descricao", "grana", "xp"],
  Rotina:    ["id", "ativa", "title", "briefing", "category", "room", "freq", "quem", "dia", "points", "xp", "agenda", "kind"],
  Notas:     ["id", "semana", "de", "para", "notas", "comentario", "at"],
  Compromissos: ["id", "criador", "quem", "title", "start", "end", "allDay", "place", "fora", "notes", "calEventId", "createdAt"]
};
// Valor que cai com o tempo (mesmos números do DECAY no config.js)
const DECAY = { MIN: 0.5, LATE: 0.25, PENALTY: 0.5 };
const DIAS = { seg: 0, ter: 1, qua: 2, qui: 3, sex: 4, sab: 5, "sáb": 5, dom: 6 };
const NUM = ["points", "xp", "cost", "lat", "lng", "completed", "gotPoints", "gotXp"];
const BOOL = ["notifiedReminder", "notifiedOverdue", "agenda", "allDay", "fora"];
const ADMIN_ONLY = ["importRotina", "gerarRotina", "saveMissions", "saveMission", "deleteMission", "saveReward", "deleteReward", "deliverRedemption", "adjustPoints", "testNotify"];

// ===================== configuração inicial =====================
function configurar() {
  const ss = book();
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
  // prêmios padrão (só adiciona os que ainda não existem, pelo nome)
  const PREMIOS = [
    { title: "Noite do cinema em casa", description: "Filme escolhido por você, pipoca e cobertor.", cost: 800, emoji: "🍿" },
    { title: "Noite dos jogos", description: "Você escolhe o jogo.", cost: 800, emoji: "🎲" },
    { title: "Massagem", description: "20 minutos, com óleo e sem pressa.", cost: 1000, emoji: "💆‍♀️" },
    { title: "Café da manhã na cama", description: "Completo, com suco e tudo.", cost: 1200, emoji: "🥐" },
    { title: "Jantar especial em casa", description: "A outra cozinha (ou pede) algo especial, com mesa arrumada.", cost: 2000, emoji: "🕯️" },
    { title: "Jantar fora", description: "Você escolhe o lugar.", cost: 3000, emoji: "🍷" },
    { title: "Item da lista de desejos", description: "Um item do carrinho do Mercado Livre, TikTok Shop ou Amazon. Combinem um valor máximo.", cost: 4000, emoji: "🛍️" }
  ];
  const ANTIGOS = ["vale 'hoje eu não lavo louça'", "massagem de 20 min", "jantar fora, você escolhe"];
  const pr = readTable("Premios");
  pr.forEach(r => { if (ANTIGOS.indexOf(r.title.toLowerCase()) >= 0) r.active = "não"; });
  PREMIOS.forEach(p => {
    const old = pr.find(r => r.title.toLowerCase() === p.title.toLowerCase());
    if (old) { if (old.cost <= p.cost / 3) old.cost = p.cost; } // só corrige valores antigos (bem mais baratos)
    else pr.push({ id: uid(), player: "ambas", title: p.title, description: p.description, cost: p.cost, emoji: p.emoji, active: "sim" });
  });
  writeTable("Premios", pr);
  if (!conf("META_CORACAO") || conf("META_CORACAO") === "600") setConf("META_CORACAO", "1200");
  ["Página1", "Sheet1", "Planilha1"].forEach(n => { const s = ss.getSheetByName(n); if (s && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s); });

  // agenda do Google (só ida: app → Google Agenda)
  if (!conf("CALENDAR_ID")) {
    const cal = CalendarApp.createCalendar("Missão Momo", { color: CalendarApp.Color.PURPLE, summary: "Missões e compromissos criados no app Missão Momo" });
    setConf("CALENDAR_ID", cal.getId());
  }

  ScriptApp.getProjectTriggers().filter(t => ["verificarLembretes", "gerarRotina"].indexOf(t.getHandlerFunction()) >= 0).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("verificarLembretes").timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger("gerarRotina").timeBased().everyHours(1).create();

  Logger.log("✅ Pronto! Planilha: " + book().getName() + " → " + book().getUrl());
  Logger.log("   Códigos de acesso:");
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
      const ms = readTable("Missoes"), js = readTable("Jogadoras");
      const m = ms.find(x => x.id === req.id);
      if (!m || m.status !== "ativa" || (me && m.player !== me)) throw new Error("Missão não encontrada ou já cumprida");
      const reward = completeMission(m, ms, js);
      writeTable("Missoes", ms); writeTable("Jogadoras", js);
      const s = state(me); s.reward = reward;
      return s;
    }

    case "rate": {
      if (!me) throw new Error("Só a jogadora pode dar nota");
      const js = readTable("Jogadoras"), wk = "w" + weekIndex(new Date());
      const notas = readTable("Notas");
      js.filter(j => j.id !== me).forEach(o => {
        const old = notas.find(n => n.semana === wk && n.de === me && n.para === o.id);
        const row = old || { id: uid(), semana: wk, de: me, para: o.id };
        row.notas = JSON.stringify(req.scores || {}); row.comentario = String(req.comment || "").slice(0, 500); row.at = now();
        if (!old) notas.push(row);
        sendPush(o.id, "💌 Você recebeu a nota da semana", "Abra o app para ver.", "");
      });
      writeTable("Notas", notas);
      // cumpre a missão "nota da semana", se houver
      const ms = readTable("Missoes"), m = ms.find(x => x.status === "ativa" && x.player === me && x.kind === "nota");
      let reward = null;
      if (m) { reward = completeMission(m, ms, js); writeTable("Missoes", ms); writeTable("Jogadoras", js); }
      const s = state(me); s.reward = reward; s.ratedMission = m ? m.title : "";
      return s;
    }

    case "saveCompromisso": {
      const cs = readTable("Compromissos"), c = req.compromisso || {};
      if (!c.title || !c.start) throw new Error("Preencha o nome e a data.");
      let row = c.id ? cs.find(x => x.id === c.id) : null;
      if (c.id && !row) throw new Error("Compromisso não encontrado");
      if (row && me && row.criador !== me) throw new Error("Só quem criou pode editar.");
      const quem = c.quem === "ambas" ? "ambas" : (me || c.quem || "ambas");
      if (!row) { row = { id: uid(), criador: me || "admin", createdAt: now(), calEventId: "" }; cs.push(row); }
      Object.assign(row, { quem: quem, title: String(c.title).slice(0, 80), start: c.start, end: c.end || "", allDay: !!c.allDay,
        place: String(c.place || "").slice(0, 120), fora: !!c.fora, notes: String(c.notes || "").slice(0, 300) });
      syncCompromisso(row);
      writeTable("Compromissos", cs);
      const others = readTable("Jogadoras").map(j => j.id).filter(id => id !== me && (quem === "ambas" || id === quem));
      others.forEach(id => sendPush(id, "📌 Compromisso: " + row.title, fmt(row.start) + (row.place ? " · " + row.place : ""), ""));
      return state(me);
    }
    case "deleteCompromisso": {
      const cs = readTable("Compromissos"), row = cs.find(x => x.id === req.id);
      if (!row) return state(me);
      if (me && row.criador !== me) throw new Error("Só quem criou pode apagar.");
      deleteEvent(row);
      writeTable("Compromissos", cs.filter(x => x.id !== req.id));
      return state(me);
    }

    case "importRotina": {
      const cur = readTable("Rotina");
      if (cur.length && !req.replace) throw new Error("A aba Rotina já tem tarefas. Apague as linhas dela na planilha para importar de novo.");
      writeTable("Rotina", (req.rows || []).map(r => ({ id: uid(), ativa: r.ativa || "sim", title: r.title, briefing: r.briefing || "", category: r.category || "casa",
        room: r.room || "", freq: r.freq || "semanal", quem: r.quem || "alternar", dia: r.dia || "dom", points: Number(r.points) || 0, xp: Number(r.xp) || 0,
        agenda: r.agenda ? "sim" : "", kind: r.kind || "" })));
      const s = state(null); s.info = "✔ " + (req.rows || []).length + " tarefas na aba Rotina.";
      return s;
    }
    case "gerarRotina": {
      const n = gerarRotina(true);
      const s = state(null); s.info = n ? "✔ " + n + " missões novas criadas." : "Nenhuma missão nova: a rotina deste período já foi gerada.";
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
    case "saveMissions": { // missão especial: várias de uma vez
      const ms = readTable("Missoes"), ids = readTable("Jogadoras").map(j => j.id), per = {};
      (req.missions || []).forEach(m => {
        if (ids.indexOf(m.player) < 0) return;
        const saved = { id: uid(), status: "ativa", createdAt: now(), completedAt: "", notifiedReminder: false, notifiedOverdue: false, calEventId: "", rotina: "", kind: "", gotPoints: "", gotXp: "" };
        ["player", "title", "briefing", "category", "points", "xp", "locType", "room", "lat", "lng", "place", "dueAt", "remindAt", "recurrence", "agenda"].forEach(f => saved[f] = m[f]);
        syncEvent(saved); ms.push(saved); per[m.player] = (per[m.player] || 0) + 1;
      });
      writeTable("Missoes", ms);
      Object.keys(per).forEach(pid => sendPush(pid, "🌟 Missão especial: " + (req.packTitle || "nova"), per[pid] + " tarefas novas pra você.", ""));
      const s = state(null); s.info = "✔ " + Object.values(per).reduce((a, b) => a + b, 0) + " missões criadas.";
      return s;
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
  const missions = readTable("Missoes"), rewards = readTable("Premios").filter(r => r.active !== "não"), red = readTable("Resgates");
  const ws = weekStart(new Date()), wk = "w" + weekIndex(new Date());
  const players = readTable("Jogadoras").map(j => ({ id: j.id, name: j.name, points: j.points, xp: j.xp, completed: j.completed, level: levelFromXp(j.xp),
    weekXp: missions.filter(m => m.player === j.id && m.status === "cumprida" && m.completedAt && new Date(m.completedAt) >= ws)
                    .reduce((a, m) => a + (m.gotXp !== "" && m.gotXp != null ? Number(m.gotXp) : Number(m.xp) || 0), 0) }));
  const heart = { goal: Number(conf("META_CORACAO")) || 1200, weekStart: ws.toISOString(), weekEnd: new Date(ws.getTime() + 7 * 864e5).toISOString() };
  const decay = DECAY;
  const comps = readTable("Compromissos").filter(c => new Date(c.end || c.start) > new Date(Date.now() - 2 * 864e5));
  if (!me) return { players: players, missions: missions, rewards: rewards, redemptions: red, heart: heart, decay: decay, compromissos: comps };
  const notas = readTable("Notas");
  return {
    player: players.find(p => p.id === me), players: players,
    missions: missions.filter(m => m.player === me),
    rewards: rewards.filter(r => visibleTo(r, me)),
    redemptions: red.filter(r => r.player === me),
    heart: heart, decay: decay,
    compromissos: comps, // as duas veem todos; só quem criou edita
    notes: { received: notas.filter(n => n.para === me).slice(-16), ratedThisWeek: notas.some(n => n.semana === wk && n.de === me) }
  };
}

// ===================== valor que cai com o tempo =====================
function valueFactor(m, t) {
  t = t || new Date();
  if (!m.dueAt) return 1;
  const due = new Date(m.dueAt).getTime(), now = t.getTime();
  if (now > due) return DECAY.LATE;
  const start = m.createdAt ? new Date(m.createdAt).getTime() : due - 7 * 864e5;
  const frac = Math.min(1, Math.max(0, (now - start) / Math.max(1, due - start)));
  return 1 - (1 - DECAY.MIN) * frac;
}
function completeMission(m, ms, js) {
  const p = js.find(j => j.id === m.player);
  if (!p) throw new Error("Jogadora da missão não existe");
  const before = levelFromXp(p.xp), f = valueFactor(m);
  const late = m.dueAt && new Date(m.dueAt) < new Date();
  const pts = Math.round(m.points * f), xp = Math.round(m.xp * f);
  m.status = "cumprida"; m.completedAt = now(); m.gotPoints = pts; m.gotXp = xp;
  const next = nextRecurrence(m); if (next) ms.push(next);
  syncEvent(m); if (next) syncEvent(next);
  p.points += pts; p.xp += xp; p.completed += 1;
  log(p.id, "missão", m.title + (late ? " (atrasada)" : ""), pts, xp);
  const after = levelFromXp(p.xp);
  return { points: pts, xp: xp, late: !!late, factor: Math.round(f * 100), levelUp: after > before ? after : 0 };
}
// missão não cumprida: vira "perdida" e desconta multa
function perder(m, js, semMulta) {
  const p = js.find(j => j.id === m.player);
  const pen = semMulta ? 0 : Math.round(m.points * DECAY.PENALTY);
  m.status = "perdida"; m.completedAt = now(); m.gotPoints = -pen; m.gotXp = 0;
  if (p && pen) { p.points -= pen; log(p.id, "multa", "Perdida: " + m.title, -pen, 0); }
  syncEvent(m);
  return pen;
}

// ===================== datas no horário de Brasília =====================
const SP_OFFSET = 3 * 3600e3; // UTC-3
function spParts(d) { const x = new Date(d.getTime() - SP_OFFSET); return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), h: x.getUTCHours(), dow: (x.getUTCDay() + 6) % 7 }; }
function fromSp(y, m, d, h) { return new Date(Date.UTC(y, m, d, h || 0) + SP_OFFSET); }
function weekStart(t) { const p = spParts(t); return fromSp(p.y, p.m, p.d - p.dow, 0); }
function weekIndex(t) { return Math.floor((weekStart(t).getTime() - fromSp(2024, 0, 1, 0).getTime()) / (7 * 864e5) + 0.5); }

// ===================== viagens ("fora de casa") =====================
function viagens() { return readTable("Compromissos").filter(c => c.fora && c.start); }
function compEnd(c) {
  const e = new Date(c.end || c.start);
  if (c.allDay || !c.end) { const p = spParts(e); return fromSp(p.y, p.m, p.d + 1, 0); } // fim do dia
  return e;
}
function awayAt(pid, t, vs) {
  vs = vs || viagens();
  return vs.some(c => (c.quem === "ambas" || c.quem === pid) && new Date(c.start) <= t && t < compEnd(c));
}
function returnAfter(pid, t, vs) { // fim da viagem que cobre t
  vs = vs || viagens();
  const c = vs.find(c => (c.quem === "ambas" || c.quem === pid) && new Date(c.start) <= t && t < compEnd(c));
  return c ? compEnd(c) : null;
}

// ===================== rotina automática (gatilho a cada hora) =====================
function gerarRotina(force) {
  const t = new Date(), P = spParts(t);
  if (!force && P.h < 6) return 0; // só depois das 6h
  const rows = readTable("Rotina").filter(r => r.title && r.ativa !== "não");
  if (!rows.length) return 0;
  const ms = readTable("Missoes"), js = readTable("Jogadoras"), ids = js.map(j => j.id);
  const ws = weekStart(t), wi = weekIndex(t), created = {}, lost = {}, vs = viagens();
  rows.forEach(r => {
    const freq = r.freq || "semanal", dia = DIAS[String(r.dia || "dom").toLowerCase().slice(0, 3)];
    let period, due, alt;
    if (freq === "diaria") { period = "d" + P.y + "-" + (P.m + 1) + "-" + P.d; due = fromSp(P.y, P.m, P.d, 20); alt = wi; }
    else if (freq === "quinzenal") { const q = Math.floor(wi / 2); period = "q" + q; due = new Date(ws.getTime() - (wi % 2) * 7 * 864e5 + (7 + (dia == null ? 6 : dia)) * 864e5 + 20 * 3600e3); alt = q; }
    else if (freq === "mensal") { period = "m" + P.y + "-" + (P.m + 1); due = fromSp(P.y, P.m + 1, 0, 20); alt = P.y * 12 + P.m; }
    else { period = "w" + wi; due = new Date(ws.getTime() + (dia == null ? 6 : dia) * 864e5 + 20 * 3600e3); alt = wi; }
    // missões antigas desta tarefa que ninguém cumpriu: perdidas
    ms.filter(x => x.status === "ativa" && x.rotina && x.rotina.split("|")[0] === r.id && x.rotina.split("|")[1] !== period)
      .forEach(x => { perder(x, js, awayAt(x.player, new Date(x.dueAt), vs)); lost[x.player] = (lost[x.player] || 0) + 1; });
    const quem = String(r.quem || "alternar").toLowerCase();
    let who = quem === "ambas" ? ids : quem === "alternar" ? [ids[alt % ids.length]] : ids.filter(i => i === quem);
    if (freq === "diaria") {
      // quem está viajando não recebe as diárias; elas vão pra quem ficou em casa
      const home = ids.filter(i => !awayAt(i, t, vs));
      who = quem === "ambas" ? who.filter(i => home.indexOf(i) >= 0) : who.map(i => home.indexOf(i) >= 0 ? i : home[0]).filter(Boolean);
    }
    who.forEach(pid => {
      let dueP = due;
      const back = awayAt(pid, due, vs) ? returnAfter(pid, due, vs) : null;
      if (back) { const b = spParts(back); dueP = fromSp(b.y, b.m, b.d, 20); if (dueP <= back) dueP = fromSp(b.y, b.m, b.d + 1, 20); }
      const key = r.id + "|" + period + "|" + pid;
      if (ms.some(x => x.rotina === key)) return;
      const m = { id: uid(), player: pid, title: r.title, briefing: r.briefing, category: r.category || "casa", points: r.points, xp: r.xp,
        locType: r.room ? "casa" : "nenhum", room: r.room || "", lat: "", lng: "", place: "", dueAt: dueP.toISOString(), remindAt: "",
        recurrence: "nenhuma", status: "ativa", createdAt: now(), completedAt: "", notifiedReminder: false, notifiedOverdue: false,
        agenda: r.agenda === "sim" || r.agenda === true, calEventId: "", rotina: key, kind: r.kind || "", gotPoints: "", gotXp: "" };
      syncEvent(m);
      ms.push(m); (created[pid] = created[pid] || []).push(m.title);
    });
  });
  writeTable("Missoes", ms); writeTable("Jogadoras", js);
  let total = 0;
  Object.keys(created).forEach(pid => {
    const list = created[pid]; total += list.length;
    sendPush(pid, "📋 " + list.length + " missões novas na rotina", list.slice(0, 3).join(", ") + (list.length > 3 ? "…" : ""), "");
  });
  return total;
}

// ===================== lembretes (gatilho a cada 5 min) =====================
function verificarLembretes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const ms = readTable("Missoes"), t = new Date();
    let changed = false, js = null;
    ms.filter(m => m.status === "ativa").forEach(m => {
      if (m.remindAt && !m.notifiedReminder && new Date(m.remindAt) <= t) {
        sendPush(m.player, "⏰ Lembrete: " + m.title, m.dueAt ? "Prazo " + fmt(m.dueAt) + ". Vale $" + m.points + "." : "Não esquece! 😉", m.id);
        m.notifiedReminder = true; changed = true;
      }
      if (m.dueAt && !m.notifiedOverdue && new Date(m.dueAt) <= t) {
        if (!m.rotina || m.category === "nos") sendPush(m.player, "★ Você está sendo procurada!", "A missão \"" + m.title + "\" passou do prazo. Agora vale só " + Math.round(DECAY.LATE * 100) + "% da grana.", m.id);
        m.notifiedOverdue = true; m.notifiedReminder = true; changed = true;
      }
      // missão avulsa: 1 semana depois do prazo, vira perdida com multa
      if (!m.rotina && m.dueAt && t - new Date(m.dueAt) > 7 * 864e5) {
        if (!js) js = readTable("Jogadoras");
        perder(m, js, awayAt(m.player, new Date(m.dueAt))); changed = true;
      }
    });
    if (changed) { writeTable("Missoes", ms); if (js) writeTable("Jogadoras", js); }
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
function syncCompromisso(c) {
  try {
    const cal = calendar(); if (!cal) return;
    const js = readTable("Jogadoras"), owner = (Session.getEffectiveUser().getEmail() || "").toLowerCase();
    const who = c.quem === "ambas" ? "Nós duas" : ((js.find(j => j.id === c.quem) || {}).name || c.quem);
    const title = (c.fora ? "✈️ " : "📌 ") + "[" + who + "] " + c.title;
    const guests = js.filter(j => (c.quem === "ambas" || j.id === c.quem) && j.email && String(j.email).toLowerCase() !== owner).map(j => String(j.email).trim());
    const start = new Date(c.start);
    let ev = null;
    if (c.calEventId) { try { ev = cal.getEventById(c.calEventId); } catch (e) {} }
    if (ev) { try { ev.deleteEvent(); } catch (e) {} ev = null; } // recria (mais simples que converter dia inteiro ↔ horário)
    const opts = { description: c.notes || "", location: c.place || "" };
    if (guests.length) { opts.guests = guests.join(","); opts.sendInvites = true; }
    if (c.allDay) {
      const p = spParts(start), e = spParts(new Date(c.end || c.start));
      ev = cal.createAllDayEvent(title, new Date(p.y, p.m, p.d), new Date(e.y, e.m, e.d + 1), opts);
    } else {
      const end = c.end ? new Date(c.end) : new Date(start.getTime() + 3600e3);
      ev = cal.createEvent(title, start, end, opts);
    }
    c.calEventId = ev.getId();
  } catch (e) { Logger.log("Agenda (compromisso): " + e); }
}
function deleteEvent(m) {
  if (!m.calEventId) return;
  try { const cal = calendar(), ev = cal && cal.getEventById(m.calEventId); if (ev) ev.deleteEvent(); } catch (e) { Logger.log("Agenda: " + e); }
  m.calEventId = "";
}

// ===================== regras do jogo =====================
function xpForLevel(n) { return 200 * n * (n - 1); }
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
  const s = book().getSheetByName(name);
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
    const s = book().getSheetByName("Config");
    if (s) s.getDataRange().getValues().forEach(r => _conf[String(r[0]).trim()] = String(r[1]).trim());
  }
  return _conf[k] || "";
}
function setConf(k, v) {
  const s = book().getSheetByName("Config"), vals = s.getDataRange().getValues();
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
