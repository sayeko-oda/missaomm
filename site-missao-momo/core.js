// =====================================================================
//  Núcleo compartilhado: conexão com a planilha (ou modo demo) e regras
// =====================================================================
const C = self.CONFIG;
const DEMO = !C.API_URL;

// ---------- níveis ----------
function xpForLevel(n) { return 50 * n * (n - 1); }          // N1=0, N2=100, N3=300, N4=600...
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
    let s; try { s = JSON.parse(localStorage.getItem("ol_demo2") || "null"); } catch {}
    return s || this._mem || this.seed();
  },
  save(s) { try { localStorage.setItem("ol_demo2", JSON.stringify(s)); } catch {} this._mem = s; },
  seed() {
    const h = (hrs) => new Date(Date.now() + hrs * 3600e3).toISOString();
    const [la, ln] = C.CITY_CENTER;
    const P1 = C.PLAYERS[0].id, P2 = (C.PLAYERS[1] || C.PLAYERS[0]).id;
    const base = { status: "ativa", recurrence: "nenhuma", createdAt: new Date().toISOString(), remindAt: "" };
    return {
      players: C.PLAYERS.map((p, i) => ({ id: p.id, name: p.name, points: i ? 80 : 120, xp: i ? 120 : 180, completed: i ? 2 : 3 })),
      missions: [
        { ...base, player: P1, id: uid(), title: "Pia limpinha", briefing: "A pia tá parecendo cena de crime. Limpa tudo antes do jantar? Conto com você! 😘", category: "casa", points: 40, xp: 30, locType: "casa", room: "cozinha", dueAt: h(3) },
        { ...base, player: P1, id: uid(), title: "Roupa no varal", briefing: "Tem uma carga inteira esperando na máquina. Estender antes que vire evidência de mofo.", category: "casa", points: 30, xp: 25, locType: "casa", room: "lavanderia", dueAt: h(-2) },
        { ...base, player: P1, id: uid(), title: "Compras da semana", briefing: "Lista: leite, café, banana, pão de forma, sabão em pó. Não volta sem o café.", category: "compras", points: 60, xp: 40, locType: "cidade", lat: la + 0.006, lng: ln - 0.008, place: "Mercado", dueAt: h(26) },
        { ...base, player: P1, id: uid(), title: "Dentista", briefing: "Consulta às 15h. Leva a carteirinha do plano.", category: "saude", points: 50, xp: 40, locType: "cidade", lat: la - 0.01, lng: ln + 0.007, place: "Consultório", dueAt: h(50) },
        { ...base, player: P1, id: uid(), title: "Noite de filme", briefing: "Escolher o filme e fazer a pipoca. Eu levo o vinho. 🍿", category: "nos", points: 20, xp: 20, locType: "casa", room: "sala", dueAt: h(72) },
        { ...base, player: P1, id: uid(), title: "Esvaziar o reservatório da Max", briefing: "A Max tá cheia de novo. 🤖", category: "casa", points: 10, xp: 10, locType: "casa", room: "sala", dueAt: h(8), recurrence: "semanal" },
        { ...base, player: P1, id: uid(), title: "Limpar o banheiro da suíte", briefing: "Box, pia e vaso.", category: "casa", points: 40, xp: 30, locType: "casa", room: "banho_suite", dueAt: h(28), recurrence: "semanal" },
        { ...base, player: P1, id: uid(), title: "Lixo pra fora", briefing: "O caminhão passa cedo. Leva o lixo até a calçada hoje à noite.", category: "casa", points: 15, xp: 10, locType: "nenhum", dueAt: h(5), recurrence: "semanal" },
        { ...base, player: P2, id: uid(), title: "Regar as plantas", briefing: "As da varanda estão pedindo socorro.", category: "casa", points: 15, xp: 10, locType: "casa", room: "varanda", dueAt: h(4), recurrence: "semanal" },
        { ...base, player: P2, id: uid(), title: "Pagar a conta de luz", briefing: "Vence amanhã.", category: "compromisso", points: 25, xp: 20, locType: "nenhum", dueAt: h(20) },
        { ...base, player: P2, id: uid(), title: "Arrumar o escritório", briefing: "Papéis da mesa, livros de volta na estante.", category: "casa", points: 40, xp: 30, locType: "casa", room: "escritorio", dueAt: h(30) }
      ],
      rewards: [
        { id: uid(), player: "ambas", title: "Massagem de 20 min", description: "Nas costas, com óleo e sem pressa.", cost: 150, emoji: "💆‍♀️", active: true },
        { id: uid(), player: "ambas", title: "Café da manhã na cama", description: "Completo, com suco e tudo.", cost: 250, emoji: "🥐", active: true },
        { id: uid(), player: "ambas", title: "Vale 'hoje eu não lavo louça'", description: "Válido por um dia inteiro.", cost: 100, emoji: "🍽️", active: true },
        { id: uid(), player: P1, title: "Jantar fora, você escolhe", description: "Qualquer lugar da cidade.", cost: 600, emoji: "🍷", active: true },
        { id: uid(), player: P2, title: "Tarde livre sem culpa", description: "Sem nenhuma tarefa da casa.", cost: 300, emoji: "📚", active: true }
      ],
      redemptions: []
    };
  },
  state(s, kind) {
    const players = s.players.map(p => ({ ...p, level: levelFromXp(p.xp) }));
    if (kind === "admin") return { players, missions: s.missions, rewards: s.rewards, redemptions: s.redemptions, demo: true };
    const me = this.me();
    return { player: players.find(p => p.id === me), players,
      missions: s.missions.filter(m => m.player === me),
      rewards: s.rewards.filter(r => r.active !== false && (r.player === "ambas" || !r.player || r.player === me)),
      redemptions: s.redemptions.filter(r => r.player === me), demo: true };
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
        const pl = s.players.find(x => x.id === m.player), before = levelFromXp(pl.xp);
        m.status = "cumprida"; m.completedAt = new Date().toISOString();
        const late = m.dueAt && new Date(m.dueAt) < new Date();
        const pts = late ? Math.round(m.points / 2) : Number(m.points);
        pl.points += pts; pl.xp += Number(m.xp); pl.completed++;
        const next = nextRecurrence(m); if (next) s.missions.push(next);
        const after = levelFromXp(pl.xp);
        return out({ reward: { points: pts, xp: Number(m.xp), late, levelUp: after > before ? after : 0 } });
      }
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
