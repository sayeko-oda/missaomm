// =====================================================================
//  Núcleo compartilhado: conexão com a planilha (ou modo demo) e regras
// =====================================================================
const C = self.CONFIG;
const DEMO = !C.API_URL;

// ---------- níveis ----------
function xpForLevel(n) { return 200 * n * (n - 1); }         // N1=0, N2=400, N3=1200, N4=2400...
function levelFromXp(xp) { let n = 1; while (xpForLevel(n + 1) <= xp) n++; return n; }
function rankName(level) { return C.RANKS[Math.min(level - 1, C.RANKS.length - 1)]; }

// ---------- utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => "$" + Number(n || 0).toLocaleString("pt-BR");
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }) + " " +
         d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
function relTime(iso) {
  if (!iso) return "";
  const diff = new Date(iso) - Date.now(), abs = Math.abs(diff), m = Math.round(abs / 60000);
  const d = Math.round(m / 1440);
  const txt = m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : d + (d === 1 ? " dia" : " dias");
  return diff >= 0 ? "em " + txt : "há " + txt;
}
// valor que cai com o tempo: 100% → MIN no prazo → LATE depois
function valueFactor(m, t) {
  const D = C.DECAY || { MIN: .5, LATE: .25 };
  if (!m.dueAt) return 1;
  const due = new Date(m.dueAt).getTime(), now = (t || new Date()).getTime();
  if (now > due) return D.LATE;
  const start = m.createdAt ? new Date(m.createdAt).getTime() : due - 7 * 864e5;
  return 1 - (1 - D.MIN) * Math.min(1, Math.max(0, (now - start) / Math.max(1, due - start)));
}
const nowValue = m => ({ points: Math.round(m.points * valueFactor(m)), xp: Math.round(m.xp * valueFactor(m)) });
function weekStartLocal(t) { const d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
function isOverdue(m) { return m.status === "ativa" && m.dueAt && new Date(m.dueAt) < new Date(); }
function roomName(id) { const r = C.ROOMS.find(x => x.id === id); return r ? r.name.replace(/-\n/g, "").replace(/\n/g, " ") : ""; }
function cat(m) { return C.CATEGORIES[m.category] || C.CATEGORIES.outro; }

// ---------- chaves de acesso (guardadas no aparelho) ----------
const Keys = {
  get(kind) { try { return localStorage.getItem("ol_key_" + kind) || ""; } catch { return ""; } },
  set(kind, v) { try { localStorage.setItem("ol_key_" + kind, v); } catch {} }
};

// ---------- chamada à API ----------
async function api(action, payload = {}, kind = "player") {
  if (DEMO) return Demo.handle(action, payload, kind);
  const body = JSON.stringify({ action, key: Keys.get(kind), ...payload });
  const res = await fetch(C.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data;
}

// =====================================================================
//  MODO DEMONSTRAÇÃO — imita a planilha, guardando tudo no navegador
// =====================================================================
const pName = id => (C.PLAYERS.find(p => p.id === id) || {}).name || id;
const Demo = {
  me() { try { return localStorage.getItem("ol_demo_me") || C.PLAYERS[0].id; } catch { return C.PLAYERS[0].id; } },
  setMe(id) { try { localStorage.setItem("ol_demo_me", id); } catch {} },
  load() {
    let s; try { s = JSON.parse(localStorage.getItem("ol_demo3") || "null"); } catch {}
    return s || this._mem || this.seed();
  },
  save(s) { try { localStorage.setItem("ol_demo3", JSON.stringify(s)); } catch {} this._mem = s; },
  seed() {
    const h = (hrs) => new Date(Date.now() + hrs * 3600e3).toISOString();
    const [la, ln] = C.CITY_CENTER;
    const P1 = C.PLAYERS[0].id, P2 = (C.PLAYERS[1] || C.PLAYERS[0]).id;
    const base = { status: "ativa", recurrence: "nenhuma", createdAt: new Date(Date.now() - 20 * 3600e3).toISOString(), remindAt: "" };
    return {
      players: C.PLAYERS.map((p, i) => ({ id: p.id, name: p.name, points: i ? 900 : 1300, xp: i ? 700 : 1100, completed: i ? 20 : 31 })),
      missions: [
        { ...base, player: P1, id: uid(), title: "Pia limpinha", briefing: "A pia tá parecendo cena de crime. Limpa tudo antes do jantar? Conto com você! 😘", category: "casa", points: 40, xp: 30, locType: "casa", room: "cozinha", dueAt: h(3) },
        { ...base, player: P1, id: uid(), title: "Roupa no varal", briefing: "Tem uma carga inteira esperando na máquina. Estender antes que vire evidência de mofo.", category: "casa", points: 30, xp: 25, locType: "casa", room: "lavanderia", dueAt: h(-2) },
        { ...base, player: P1, id: uid(), title: "Compras da semana", briefing: "Lista: leite, café, banana, pão de forma, sabão em pó. Não volta sem o café.", category: "compras", points: 60, xp: 40, locType: "cidade", lat: la + 0.006, lng: ln - 0.008, place: "Mercado", dueAt: h(26) },
        { ...base, player: P1, id: uid(), title: "Dentista", briefing: "Consulta às 15h. Leva a carteirinha do plano.", category: "saude", points: 50, xp: 40, locType: "cidade", lat: la - 0.01, lng: ln + 0.007, place: "Consultório", dueAt: h(50) },
        { ...base, player: P1, id: uid(), title: "Noite de filme", briefing: "Escolher o filme e fazer a pipoca. Eu levo o vinho. 🍿", category: "nos", points: 20, xp: 20, locType: "casa", room: "sala", dueAt: h(72) },
        { ...base, player: P1, id: uid(), title: "Esvaziar o reservatório da Max", briefing: "A Max tá cheia de novo. 🤖", category: "casa", points: 10, xp: 10, locType: "casa", room: "sala", dueAt: h(8), recurrence: "semanal" },
        { ...base, player: P1, id: uid(), title: "Limpar o banheiro da suíte", briefing: "Box, pia e vaso.", category: "casa", points: 40, xp: 30, locType: "casa", room: "banho_suite", dueAt: h(28), recurrence: "semanal" },
        { ...base, player: P1, id: uid(), title: "Lixo pra fora", briefing: "O caminhão passa cedo. Leva o lixo até a calçada hoje à noite.", category: "casa", points: 15, xp: 10, locType: "nenhum", dueAt: h(5), recurrence: "semanal" },
        { ...base, player: P1, id: uid(), title: "Escovar os dentes do Hiro", briefing: "", category: "hiro", points: 10, xp: 10, locType: "casa", room: "varanda", dueAt: h(6) },
        { ...base, player: P1, id: uid(), title: "Nota da semana 💌", briefing: "Dar a nota da semana pra ela.", category: "nos", kind: "nota", points: 20, xp: 20, locType: "nenhum", dueAt: h(60) },
        { ...base, player: P2, id: uid(), title: "Nota da semana 💌", briefing: "Dar a nota da semana pra ela.", category: "nos", kind: "nota", points: 20, xp: 20, locType: "nenhum", dueAt: h(60) },
        { ...base, player: P2, id: uid(), title: "Regar as plantas", briefing: "As da varanda estão pedindo socorro.", category: "casa", points: 15, xp: 10, locType: "casa", room: "varanda", dueAt: h(4), recurrence: "semanal" },
        { ...base, player: P2, id: uid(), title: "Pagar a conta de luz", briefing: "Vence amanhã.", category: "compromisso", points: 25, xp: 20, locType: "nenhum", dueAt: h(20) },
        { ...base, player: P2, id: uid(), title: "Arrumar o escritório", briefing: "Papéis da mesa, livros de volta na estante.", category: "casa", points: 40, xp: 30, locType: "casa", room: "escritorio", dueAt: h(30) }
      ],
      rewards: [
        { id: uid(), player: "ambas", title: "Noite do cinema em casa", description: "Filme escolhido por você, pipoca e cobertor.", cost: 800, emoji: "🍿", active: true },
        { id: uid(), player: "ambas", title: "Noite dos jogos", description: "Você escolhe o jogo.", cost: 800, emoji: "🎲", active: true },
        { id: uid(), player: "ambas", title: "Massagem", description: "20 minutos, com óleo e sem pressa.", cost: 1000, emoji: "💆‍♀️", active: true },
        { id: uid(), player: "ambas", title: "Café da manhã na cama", description: "Completo, com suco e tudo.", cost: 1200, emoji: "🥐", active: true },
        { id: uid(), player: "ambas", title: "Jantar especial em casa", description: "A outra cozinha algo especial, com mesa arrumada.", cost: 2000, emoji: "🕯️", active: true },
        { id: uid(), player: "ambas", title: "Jantar fora", description: "Você escolhe o lugar.", cost: 3000, emoji: "🍷", active: true },
        { id: uid(), player: "ambas", title: "Item da lista de desejos", description: "Um item do carrinho do Mercado Livre, TikTok Shop ou Amazon.", cost: 4000, emoji: "🛍️", active: true }
      ],
      redemptions: [],
      notas: [{ id: uid(), semana: "antiga", de: P2, para: P1, notas: JSON.stringify({ "Cumpriu o combinado": 4, "Carinho": 5, "Parceria": 5, "Comunicação": 4, "Paciência": 4 }), comentario: "Semana linda! 💜", at: new Date(Date.now() - 6 * 864e5).toISOString() }],
      compromissos: [{ id: uid(), criador: P1, quem: P1, title: "Dentista", start: h(30), end: "", allDay: false, place: "Consultório", fora: false }]
    };
  },
  state(s, kind) {
    s.notas = s.notas || []; s.compromissos = s.compromissos || [];
    const ws = weekStartLocal();
    const players = s.players.map(p => ({ ...p, level: levelFromXp(p.xp),
      weekXp: s.missions.filter(m => m.player === p.id && m.status === "cumprida" && new Date(m.completedAt) >= ws).reduce((a, m) => a + Number(m.gotXp ?? m.xp), 0) }));
    const heart = { goal: 1200, weekStart: ws.toISOString(), weekEnd: new Date(ws.getTime() + 7 * 864e5).toISOString() };
    if (kind === "admin") return { players, missions: s.missions, rewards: s.rewards, redemptions: s.redemptions, heart, compromissos: s.compromissos, demo: true };
    const me = this.me(), wk = ws.toISOString();
    return { player: players.find(p => p.id === me), players, heart,
      missions: s.missions.filter(m => m.player === me),
      rewards: s.rewards.filter(r => r.active !== false && (r.player === "ambas" || !r.player || r.player === me)),
      redemptions: s.redemptions.filter(r => r.player === me),
      compromissos: s.compromissos,
      notes: { received: s.notas.filter(n => n.para === me), ratedThisWeek: s.notas.some(n => n.semana === wk && n.de === me) }, demo: true };
  },
  completeM(s, m) {
    const pl = s.players.find(x => x.id === m.player), before = levelFromXp(pl.xp), f = valueFactor(m);
    const late = m.dueAt && new Date(m.dueAt) < new Date();
    const pts = Math.round(m.points * f), xp = Math.round(m.xp * f);
    m.status = "cumprida"; m.completedAt = new Date().toISOString(); m.gotPoints = pts; m.gotXp = xp;
    pl.points += pts; pl.xp += xp; pl.completed++;
    const next = nextRecurrence(m); if (next) s.missions.push(next);
    const after = levelFromXp(pl.xp);
    return { points: pts, xp, late, factor: Math.round(f * 100), levelUp: after > before ? after : 0 };
  },
  handle(action, p, kind) {
    const s = this.load(), me = this.me();
    const out = (extra = {}) => { this.save(s); return Promise.resolve({ ...this.state(s, kind), ...extra }); };
    const fail = msg => Promise.reject(new Error(msg));
    switch (action) {
      case "state": case "registerToken": return out();
      case "complete": {
        const m = s.missions.find(x => x.id === p.id);
        if (!m || m.status !== "ativa" || (kind !== "admin" && m.player !== me)) return fail("Missão não encontrada");
        return out({ reward: this.completeM(s, m) });
      }
      case "rate": {
        s.notas = s.notas || []; const wk = weekStartLocal().toISOString();
        s.players.filter(x => x.id !== me).forEach(o => {
          s.notas = s.notas.filter(n => !(n.semana === wk && n.de === me && n.para === o.id));
          s.notas.push({ id: uid(), semana: wk, de: me, para: o.id, notas: JSON.stringify(p.scores || {}), comentario: p.comment || "", at: new Date().toISOString() });
        });
        const m = s.missions.find(x => x.status === "ativa" && x.player === me && x.kind === "nota");
        return out({ reward: m ? this.completeM(s, m) : null, ratedMission: m ? m.title : "" });
      }
      case "saveCompromisso": {
        s.compromissos = s.compromissos || []; const c = p.compromisso;
        if (!c.title || !c.start) return fail("Preencha o nome e a data.");
        const old = c.id && s.compromissos.find(x => x.id === c.id);
        if (old && kind !== "admin" && old.criador !== me) return fail("Só quem criou pode editar.");
        const row = { ...(old || { id: uid(), criador: kind === "admin" ? "admin" : me }), ...c, quem: c.quem === "ambas" ? "ambas" : (kind === "admin" ? c.quem : me) };
        s.compromissos = s.compromissos.filter(x => x.id !== row.id).concat(row);
        return out();
      }
      case "deleteCompromisso": s.compromissos = (s.compromissos || []).filter(x => x.id !== p.id); return out();
      case "saveMissions": (p.missions || []).forEach(m => s.missions.push({ ...m, id: uid(), status: "ativa", createdAt: new Date().toISOString() })); return out({ info: "✔ " + (p.missions || []).length + " missões criadas." });
      case "importRotina": case "gerarRotina": return out({ info: "No modo demonstração a rotina automática não roda. Ela funciona quando o app está ligado à planilha." });
      case "redeem": {
        const r = s.rewards.find(x => x.id === p.rewardId), pl = s.players.find(x => x.id === me);
        if (!r) return fail("Prêmio não encontrado");
        if (pl.points < r.cost) return fail("Grana insuficiente");
        pl.points -= r.cost;
        s.redemptions.unshift({ id: uid(), player: me, rewardId: r.id, title: r.title, emoji: r.emoji, cost: r.cost, at: new Date().toISOString(), status: "pendente" });
        return out();
      }
      case "saveMission": {
        const m = p.mission; const i = s.missions.findIndex(x => x.id === m.id);
        if (i >= 0) s.missions[i] = { ...s.missions[i], ...m };
        else s.missions.push({ ...m, id: uid(), status: "ativa", createdAt: new Date().toISOString() });
        return out();
      }
      case "deleteMission": s.missions = s.missions.filter(x => x.id !== p.id); return out();
      case "saveReward": s.rewards.push({ ...p.reward, id: uid(), active: true }); return out();
      case "deleteReward": s.rewards = s.rewards.filter(x => x.id !== p.id); return out();
      case "deliverRedemption": { const r = s.redemptions.find(x => x.id === p.id); if (r) r.status = "entregue"; return out(); }
      case "adjustPoints": { const pl = s.players.find(x => x.id === p.player); if (pl) pl.points += Number(p.amount || 0); return out(); }
      case "testNotify": return out({ info: "No modo demonstração não há notificação real." });
      case "resetDemo": { const n = this.seed(); this.save(n); return Promise.resolve(this.state(n, kind)); }
      default: return fail("Ação desconhecida: " + action);
    }
  }
};

function nextRecurrence(m) {
  const step = { diaria: 1, semanal: 7, quinzenal: 14, mensal: 30 }[m.recurrence];
  if (!step) return null;
  const add = iso => iso ? new Date(new Date(iso).getTime() + step * 864e5).toISOString() : "";
  let due = add(m.dueAt);
  // se estava muito atrasada, pula para a próxima data no futuro
  while (due && new Date(due) < new Date()) due = new Date(new Date(due).getTime() + step * 864e5).toISOString();
  const shift = m.dueAt && due ? new Date(due) - new Date(m.dueAt) : step * 864e5;
  return { ...m, id: uid(), status: "ativa", completedAt: "", dueAt: due,
           remindAt: m.remindAt ? new Date(new Date(m.remindAt).getTime() + shift).toISOString() : "",
           createdAt: new Date().toISOString(), notifiedNew: true, notifiedReminder: false, notifiedOverdue: false };
}

// ---------- sons (sintetizados, sem arquivos) ----------
const Sfx = {
  ctx: null,
  ac() { return this.ctx || (this.ctx = new (window.AudioContext || window.webkitAudioContext)()); },
  tone(freq, start, dur, type = "square", vol = 0.08) {
    const a = this.ac(), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, a.currentTime + start);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
    o.connect(g).connect(a.destination); o.start(a.currentTime + start); o.stop(a.currentTime + start + dur + 0.05);
  },
  passed() { try { [[392,0,.18],[523,.16,.18],[659,.32,.18],[784,.48,.5],[659,.48,.5,"triangle"]].forEach(([f,s,d,t]) => this.tone(f,s,d,t||"square",.07)); } catch {} },
  level()  { try { [523,659,784,1047,1319].forEach((f,i) => this.tone(f, i*.09, .25, "triangle", .08)); } catch {} },
  sms()    { try { this.tone(1318,0,.08,"sine",.1); this.tone(1760,.1,.12,"sine",.1); } catch {} },
  click()  { try { this.tone(880,0,.04,"square",.03); } catch {} }
};
