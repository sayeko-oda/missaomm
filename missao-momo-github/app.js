// =====================================================================
//  App da jogadora
// =====================================================================
let S = null;                 // estado vindo da planilha
let mapMode = "house";
let cityMap = null, cityLayer = null;
let phoneView = "home";
let boss = C.PLAYERS[0].from;
function setBoss() { boss = (C.PLAYERS.find(p => p.id === S?.player?.id) || C.PLAYERS[0]).from || "Central"; $("#toast-av").textContent = (boss[0] || "?").toUpperCase(); }

document.title = C.APP_NAME;
$("#app-name").textContent = C.APP_NAME;
$("#gate-title").textContent = C.APP_NAME;
if (DEMO) $("#demo-flag").hidden = false;

// ---------------- início ----------------
async function boot() {
  if (!DEMO && !Keys.get("player")) { $("#gate").classList.add("on"); return; }
  try { await refresh(); } catch (e) {
    if (/chave|key|acesso/i.test(e.message)) { $("#gate").classList.add("on"); $("#gate-err").textContent = e.message; return; }
    toast("Sem conexão", "Não consegui falar com a base: " + e.message);
  }
  const open = new URLSearchParams(location.search).get("m");
  if (open) openMission(open);
  setInterval(() => refresh().catch(() => {}), 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh().catch(() => {}); });
  registerSW();
}
$("#gate-go").onclick = async () => {
  Keys.set("player", $("#gate-key").value.trim());
  $("#gate-err").textContent = "";
  try { await refresh(); $("#gate").classList.remove("on"); boot(); }
  catch (e) { $("#gate-err").textContent = e.message; }
};

async function refresh() {
  const prevIds = new Set((S?.missions || []).map(m => m.id));
  S = await api("state");
  setBoss();
  if (prevIds.size) {
    const fresh = S.missions.filter(m => m.status === "ativa" && !prevIds.has(m.id));
    if (fresh.length) { Sfx.sms(); toast(boss, "📱 Nova missão: " + fresh[0].title); }
  }
  render();
}

function render() {
  renderHud(); renderHouse(); if (mapMode === "city") renderCity();
  renderMissions(); renderPhone(); renderRewards(); renderHeart(); renderBadges();
}

// ---------------- HUD ----------------
function renderHud(bump) {
  const p = S.player, lvl = levelFromXp(p.xp);
  const lo = xpForLevel(lvl), hi = xpForLevel(lvl + 1);
  $("#cash").textContent = money(p.points);
  if (bump) { $("#cash").classList.remove("bump"); void $("#cash").offsetWidth; $("#cash").classList.add("bump"); }
  $("#lvl").textContent = lvl;
  $("#rank").textContent = rankName(lvl);
  $("#xp").style.width = Math.round(100 * (p.xp - lo) / (hi - lo)) + "%";
  const late = Math.min(5, S.missions.filter(isOverdue).length);
  $("#stars").innerHTML = [0,1,2,3,4].map(i => `<span class="${i < late ? "on" : ""}">★</span>`).join("");
}
function active() { return S.missions.filter(m => m.status === "ativa").sort((a, b) => new Date(a.dueAt || 8e15) - new Date(b.dueAt || 8e15)); }

// ---------------- mapa da casa ----------------
function roomBox(r) {
  if (!r.pts) return { x: r.x, y: r.y, w: r.w, h: r.h };
  const xs = r.pts.map(p => p[0]), ys = r.pts.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
function shape(o, cls) {
  return o.pts ? `<polygon class="${cls}" points="${o.pts.map(p => p.join(",")).join(" ")}"/>`
               : `<rect class="${cls}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"/>`;
}
function label(r) {
  const lines = r.name.split("\n"), b = roomBox(r);
  if (r.vertical) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    return `<text class="room-label" x="${cx}" y="${cy}" transform="rotate(-90 ${cx} ${cy})" text-anchor="middle" dominant-baseline="central">${esc(r.name)}</text>`;
  }
  const x = r.lx ?? b.x + 1.2, y = r.ly ?? b.y + 3.2;
  return `<text class="room-label" x="${x}" y="${y}">` + lines.map((l, i) => `<tspan x="${x}" dy="${i ? 2.7 : 0}">${esc(l)}</tspan>`).join("") + `</text>`;
}
function renderHouse() {
  const act = active(), H = C.HOUSE || { w: 100, h: 70 };
  let svg = `<svg viewBox="-1.5 -1.5 ${H.w + 3} ${H.h + 3}" xmlns="http://www.w3.org/2000/svg">`;
  for (const r of C.ROOMS) {
    const has = act.some(m => m.locType === "casa" && m.room === r.id);
    svg += shape(r, "room" + (has ? " has" : ""));
  }
  for (const p of C.PROPS || []) {
    if (p.circle) {
      const [cx, cy, rr] = p.circle;
      svg += `<circle class="prop" cx="${cx}" cy="${cy}" r="${rr}"/><text class="prop-label" x="${cx}" y="${cy + rr + 1.6}" text-anchor="middle">${esc(p.label)}</text>`;
      continue;
    }
    svg += shape(p, "prop");
    if (p.burners) [[.3, .3], [.7, .3], [.3, .7], [.7, .7]].forEach(([fx, fy]) => svg += `<circle class="burner" cx="${p.x + p.w * fx}" cy="${p.y + p.h * fy}" r="${Math.min(p.w, p.h) * .13}"/>`);
    const b = roomBox(p);
    if (!p.burners && p.label) svg += `<text class="prop-label" x="${b.x + b.w / 2}" y="${b.y + b.h / 2}" text-anchor="middle" dominant-baseline="central">${esc(p.label)}</text>`;
  }
  svg += `<rect x="0" y="0" width="${H.w}" height="${H.h}" fill="none" stroke="#8796ad" stroke-width=".8"/>`;
  for (const r of C.ROOMS) {
    svg += label(r);
    const all = act.filter(m => m.locType === "casa" && m.room === r.id); if (!all.length) continue;
    const ms = all.slice(0, 3), extra = all.length - ms.length;
    const b = roomBox(r), cx0 = r.cx ?? b.x + b.w / 2, cy0 = r.cy ?? b.y + b.h / 2 + (r.vertical ? 0 : 1.5);
    const cols = Math.max(1, Math.min(3, Math.floor(b.w / 8))), gap = 7.5;
    ms.forEach((m, i) => {
      const cx = cx0 + ((i % cols) - (Math.min(ms.length, cols) - 1) / 2) * gap;
      const cy = cy0 + (Math.floor(i / cols) - (Math.ceil(ms.length / cols) - 1) / 2) * gap;
      const color = isOverdue(m) ? "#ff4d5a" : cat(m).color;
      svg += `<g class="blip" data-id="${m.id}">
        <circle class="ring" cx="${cx}" cy="${cy}" r="3.2" stroke="${color}"/>
        <circle cx="${cx}" cy="${cy}" r="3" fill="#0b0d12" stroke="${color}" stroke-width=".6"/>
        <text x="${cx}" y="${cy + .2}">${cat(m).icon}</text></g>`;
    });
    if (extra > 0) svg += `<g class="blip more" data-room="${r.id}"><rect x="${cx0 + 4.5}" y="${cy0 - 6.8}" width="6.4" height="3.6" rx="1.8" fill="#ff4d5a"/><text x="${cx0 + 7.7}" y="${cy0 - 4.9}" style="font-size:2.4px;fill:#fff;font-weight:700">+${extra}</text></g>`;
  }
  const [hx, hy] = hiroPos();
  svg += `<g id="hiro" class="hiro" style="transform:translate(${hx}px,${hy}px)"><text x="0" y="0">🐶</text></g>`;
  svg += `</svg>`;
  $("#map-house").innerHTML = svg;
  $$("#map-house .blip").forEach(b => b.onclick = () => { Sfx.click(); b.dataset.room ? (tab("missions"), toast(roomName(b.dataset.room), "Todas as missões estão na lista.")) : openMission(b.dataset.id); });
  $("#hiro").onclick = () => {
    const n = active().filter(m => m.category === "hiro").length;
    Sfx.sms(); toast("Hiro 🐶", n ? `Au au! Tem ${n} missão${n > 1 ? "ões" : ""} minha${n > 1 ? "s" : ""} pra você.` : "Au au! 🦴");
  };
  startHiro();
}

// ---------------- Hiro passeando ----------------
let hiroIdx = 0, hiroTimer = null;
function hiroPos() { const spots = C.HIRO_SPOTS || [[50, 60]]; return spots[hiroIdx % spots.length]; }
function startHiro() {
  if (hiroTimer || !(C.HIRO_SPOTS || []).length) return;
  hiroTimer = setInterval(() => {
    if (document.hidden || mapMode !== "house") return;
    let n; do { n = Math.floor(Math.random() * C.HIRO_SPOTS.length); } while (n === hiroIdx && C.HIRO_SPOTS.length > 1);
    hiroIdx = n;
    const el = $("#hiro"), [x, y] = hiroPos();
    if (el) { el.classList.toggle("flip", x < parseFloat(el.dataset.x || 0)); el.dataset.x = x; el.style.transform = `translate(${x}px,${y}px)`; }
  }, 5000);
}

// ---------------- mapa da cidade ----------------
function renderCity(focus) {
  if (!window.L) { $("#map-city").innerHTML = `<p class="empty" style="padding-top:160px">Mapa indisponível sem internet.</p>`; return; }
  if (!cityMap) {
    cityMap = L.map("map-city", { zoomControl: false, attributionControl: true }).setView(C.CITY_CENTER, C.CITY_ZOOM);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      maxZoom: 19, subdomains: "abcd",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
    }).addTo(cityMap);
    cityLayer = L.layerGroup().addTo(cityMap);
  }
  cityLayer.clearLayers();
  const pts = [];
  for (const m of active().filter(m => m.locType === "cidade" && m.lat && m.lng)) {
    const c = isOverdue(m) ? "#ff4d5a" : cat(m).color;
    const icon = L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17],
      html: `<div class="city-blip ${isOverdue(m) ? "late" : ""}" style="background:${c}">${cat(m).icon}</div>` });
    L.marker([m.lat, m.lng], { icon }).addTo(cityLayer).on("click", () => { Sfx.click(); openMission(m.id); });
    pts.push([m.lat, m.lng]);
  }
  setTimeout(() => {
    cityMap.invalidateSize();
    if (focus) cityMap.setView(focus, 16);
    else if (pts.length) cityMap.fitBounds(pts, { padding: [70, 70], maxZoom: 15 });
  }, 50);
}

$$(".map-toggle button").forEach(b => b.onclick = () => setMap(b.dataset.map));
function setMap(mode, focus) {
  mapMode = mode;
  $$(".map-toggle button").forEach(x => x.classList.toggle("on", x.dataset.map === mode));
  $("#map-house").style.display = mode === "house" ? "" : "none";
  $("#map-city").style.display = mode === "city" ? "" : "none";
  if (mode === "city") renderCity(focus);
}

// ---------------- lista de missões ----------------
function missionCard(m) {
  const late = isOverdue(m), c = cat(m);
  const where = m.locType === "casa" ? (roomName(m.room) || "Casa") : m.locType === "cidade" ? (m.place || "Na rua") : "";
  const when = m.status === "perdida" ? "❌ Perdida " + relTime(m.completedAt) : m.status === "cumprida" ? "Cumprida " + relTime(m.completedAt)
    : m.dueAt ? (late ? `<span class="late">ATRASADA ${relTime(m.dueAt)}</span>` : "Prazo " + relTime(m.dueAt)) : "Sem prazo";
  return `<button class="mcard ${m.status !== "ativa" ? "done" : ""}" style="--c:${late ? "var(--red)" : c.color}" data-id="${m.id}">
    <span class="ico">${c.icon}</span>
    <span><span class="t">${esc(m.title)}</span><span class="m">${when}${where ? " · " + esc(where) : ""}${m.recurrence && m.recurrence !== "nenhuma" ? " · 🔁" : ""}</span></span>
    ${m.status === "ativa" ? (() => { const v = nowValue(m), f = valueFactor(m);
      return `<span class="pay">${money(v.points)}<small>+${v.xp} XP${f < .999 ? ' <b class="drop">↓</b>' : ""}</small></span>`; })()
      : m.status === "perdida" ? `<span class="pay" style="color:var(--red)">${money(m.gotPoints)}<small>perdida</small></span>`
      : `<span class="pay">${money(m.gotPoints ?? m.points)}<small>+${m.gotXp ?? m.xp} XP</small></span>`}</button>`;
}
function renderMissions() {
  const act = active();
  const late = act.filter(isOverdue), soon = act.filter(m => !isOverdue(m));
  const done = S.missions.filter(m => m.status === "cumprida" || m.status === "perdida").sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0, 10);
  let h = `<h2 class="h2">MISSÕES</h2><p class="sub">${act.length} ativa${act.length === 1 ? "" : "s"} · ${S.player.completed || 0} cumpridas no total</p>`;
  if (late.length) h += `<div class="section" style="color:var(--red)">★ Procurada — atrasadas</div>` + late.map(missionCard).join("");
  h += `<div class="section">Disponíveis</div>` + (soon.length ? soon.map(missionCard).join("") : `<div class="empty">Nenhuma missão no momento. Aproveita! 😎</div>`);
  if (done.length) h += `<div class="section" style="color:var(--muted)">Últimas</div>` + done.map(missionCard).join("");
  $("#missions").innerHTML = h;
  $$("#missions .mcard").forEach(b => b.onclick = () => openMission(b.dataset.id));
}

// ---------------- detalhe ----------------
function openMission(id) {
  const m = S?.missions.find(x => x.id === id); if (!m) return;
  const c = cat(m), late = isOverdue(m), sheet = $("#sheet");
  sheet.style.setProperty("--c", late ? "var(--red)" : c.color);
  const where = m.locType === "casa" ? "🏠 " + (roomName(m.room) || "Casa")
    : m.locType === "cidade" ? "📍 " + (m.place || "Ver no mapa") : "—";
  const rec = { diaria: "Todo dia", semanal: "Toda semana", quinzenal: "A cada 15 dias", mensal: "Todo mês" }[m.recurrence];
  sheet.innerHTML = `
    <div class="kicker">${c.icon} ${c.label}${late ? " · ATRASADA" : ""}${rec ? " · 🔁 " + rec : ""}</div>
    <h3>${esc(m.title)}</h3>
    <p class="brief">${esc(m.briefing || "Sem detalhes. Se vira! 😅")}</p>
    ${m.locType === "cidade" && m.lat ? `<div class="gmap"><iframe loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa"
      src="https://maps.google.com/maps?q=${Number(m.lat)},${Number(m.lng)}&z=16&hl=pt-BR&output=embed"></iframe></div>` : ""}
    <div class="facts">
      <div class="fact"><span>Vale agora</span><b style="color:var(--cash)">${money(nowValue(m).points)}</b><span style="text-transform:none;color:${late ? "var(--red)" : "var(--muted)"}">${m.status !== "ativa" ? "" : late ? "atrasada: só " + Math.round((C.DECAY?.LATE ?? .25) * 100) + "%" : m.dueAt ? "de " + money(m.points) + ", cai até " + money(Math.round(m.points * (C.DECAY?.MIN ?? .5))) + " no prazo" : "valor fixo (sem prazo)"}</span></div>
      <div class="fact"><span>Experiência</span><b style="color:#7ad7ff">+${nowValue(m).xp} XP</b></div>
      <div class="fact"><span>Prazo</span><b>${m.dueAt ? fmtDate(m.dueAt) : "Livre"}</b></div>
      <div class="fact"><span>Local</span><b>${esc(where)}</b></div>
    </div>
    ${m.status !== "ativa" ? `<div class="empty" style="color:${m.status === "perdida" ? "var(--red)" : "var(--cash)"}">${m.status === "perdida" ? "❌ Perdida" : "✔ Cumprida"} ${relTime(m.completedAt)}</div>`
      : m.kind === "nota" ? `<button class="btn" id="do-rate" style="background:var(--pink);box-shadow:0 4px 0 #9c2f55">💌 Dar a nota da semana</button>`
      : `<button class="btn" id="do-complete">✔ Missão cumprida</button>`}
    ${m.locType !== "nenhum" ? `<button class="btn ghost" id="do-map">Ver no mapa do jogo</button>` : ""}
    ${m.locType === "cidade" && m.lat ? `<a class="btn ghost" style="text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}">🧭 Como chegar (Google Maps)</a>` : ""}
    <button class="btn ghost" id="do-close">Fechar</button>`;
  sheet.classList.add("on"); $("#sheet-bg").classList.add("on");
  $("#do-close").onclick = closeSheet;
  if ($("#do-map")) $("#do-map").onclick = () => { closeSheet(); tab("map"); m.locType === "cidade" ? setMap("city", [m.lat, m.lng]) : setMap("house"); };
  if ($("#do-complete")) $("#do-complete").onclick = () => complete(m);
  if ($("#do-rate")) $("#do-rate").onclick = () => openRating();
}
function closeSheet() { $("#sheet").classList.remove("on"); $("#sheet-bg").classList.remove("on"); }
$("#sheet-bg").onclick = closeSheet;

async function complete(m) {
  const btn = $("#do-complete"); btn.disabled = true; btn.textContent = "Enviando...";
  try {
    const res = await api("complete", { id: m.id });
    S = res; closeSheet(); render(); renderHud(true);
    showPassed(m, res.reward);
  } catch (e) { btn.disabled = false; btn.textContent = "✔ Missão cumprida"; toast("Erro", e.message); }
}

function showPassed(m, r) {
  const el = $("#passed");
  el.innerHTML = `<div class="band"><h1>MISSÃO CUMPRIDA</h1><div class="mname">${esc(m.title)}</div></div>
    <div class="gain">+${money(r.points)}</div><div class="gain2">+${r.xp} XP</div>
    ${r.late ? `<div class="note">Entregue depois do prazo: valeu só ${r.factor}%.</div>` : r.factor && r.factor < 100 ? `<div class="note">Valeu ${r.factor}% (quanto antes, mais vale!)</div>` : ""}
    <div class="tap">TOQUE PARA CONTINUAR</div>`;
  el.classList.add("on"); Sfx.passed();
  el.onclick = () => {
    if (r.levelUp) {
      el.innerHTML = `<div class="band"><h1 class="lvlup">NÍVEL ${r.levelUp}</h1><div class="mname">Novo título: ${esc(rankName(r.levelUp))}</div></div><div class="tap">TOQUE PARA CONTINUAR</div>`;
      Sfx.level(); r.levelUp = 0; return;
    }
    el.classList.remove("on");
  };
}

// ---------------- celular ----------------
function seenAt() { try { return Number(localStorage.getItem("ol_seen") || 0); } catch { return 0; } }
function unread() { const t = seenAt(); return S.missions.filter(m => m.status === "ativa" && new Date(m.createdAt).getTime() > t).length; }

function renderPhone() {
  const now = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const bar = `<div class="phone-bar"><span>${now}</span><span>📶 🔋</span></div>`;
  let h = bar;
  if (phoneView === "home") {
    const u = unread();
    h += `<div class="apps">
      <button class="app" data-go="msgs"><span class="i" style="background:#34c759">💬</span>Mensagens${u ? `<span class="badge">${u}</span>` : ""}</button>
      <button class="app" data-tab="missions"><span class="i" style="background:#f4c430">🎯</span>Missões</button>
      <button class="app" data-tab="map"><span class="i" style="background:#4fc3f7">🗺️</span>Mapa</button>
      <button class="app" data-tab="rewards"><span class="i" style="background:#f06292">🎁</span>Prêmios</button>
      <button class="app" data-go="stats"><span class="i" style="background:#7e57c2">📊</span>Ficha</button>
      <button class="app" data-go="board"><span class="i" style="background:#ff7043">🏆</span>Placar</button>
      <button class="app" data-go="agenda"><span class="i" style="background:#fff;color:#000">📅</span>Agenda</button>
      <button class="app" data-go="notas"><span class="i" style="background:#f06292">💌</span>Notas${S.notes && !S.notes.ratedThisWeek ? `<span class="badge">!</span>` : ""}</button>
      <button class="app" data-go="settings"><span class="i" style="background:#607d8b">⚙️</span>Ajustes</button>
    </div>`;
  } else if (phoneView === "msgs") {
    const list = [...S.missions].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).slice(-30);
    h += head(boss, "missões e recados");
    h += `<div class="phone-body" id="phone-body">` + (list.length ? list.map(m => `
      <div class="bubble ${m.status === "cumprida" ? "done" : ""}"><span class="bt">${m.status === "cumprida" ? "✔ " : cat(m).icon + " "}${esc(m.title)}</span>${esc(m.briefing || "")}
      <span class="when">${fmtDate(m.createdAt)}${m.dueAt ? " · prazo " + fmtDate(m.dueAt) : ""}</span>
      ${m.status === "ativa" ? `<button data-open="${m.id}">Abrir missão ›</button>` : ""}</div>`).join("") : `<div class="empty">Nenhuma mensagem.</div>`) + `</div>`;
    try { localStorage.setItem("ol_seen", Date.now()); } catch {}
  } else if (phoneView === "stats") {
    const p = S.player, lvl = levelFromXp(p.xp);
    h += head("Ficha", "sua carreira");
    h += `<div class="phone-body">
      <div class="setrow"><b>${esc(p.name)}</b>Nível ${lvl} — ${esc(rankName(lvl))}<br>${p.xp} XP (próximo nível em ${xpForLevel(lvl + 1) - p.xp} XP)</div>
      <div class="setrow"><b>Missões cumpridas</b>${p.completed || 0}</div>
      <div class="setrow"><b>Grana no bolso</b>${money(p.points)}</div>
      <div class="setrow"><b>Prêmios resgatados</b>${S.redemptions.length}${S.redemptions.filter(r => r.status === "pendente").length ? ` (${S.redemptions.filter(r => r.status === "pendente").length} esperando entrega)` : ""}</div></div>`;
  } else if (phoneView === "agenda") {
    const items = active().filter(m => m.dueAt).map(m => ({ t: m.dueAt, m })), days = {};
    (S.compromissos || []).forEach(c => items.push({ t: c.start, c }));
    items.sort((a, b) => new Date(a.t) - new Date(b.t));
    items.forEach(it => { const k = new Date(it.t).toDateString(); (days[k] = days[k] || []).push(it); });
    const today = new Date().toDateString(), tomorrow = new Date(Date.now() + 864e5).toDateString();
    h += head("Agenda", "missões e compromissos");
    h += `<div class="phone-body"><button class="btn small" id="new-comp" style="width:100%;margin-bottom:4px">+ Compromisso</button>` + (Object.keys(days).length ? Object.entries(days).map(([k, its]) => {
      const d = new Date(k), label = k === today ? "Hoje" : k === tomorrow ? "Amanhã" : d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
      return `<div class="section" style="margin:14px 0 6px;text-transform:capitalize">${label}</div>` + its.map(({ m, c }) => c ? compRow(c) : `
        <button class="setrow" data-open="${m.id}" style="display:flex;gap:10px;width:100%;text-align:left;align-items:center;${isOverdue(m) ? "border-left:3px solid var(--red)" : ""}">
          <b style="margin:0;font-family:var(--cond);font-size:17px;min-width:44px">${new Date(m.dueAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</b>
          <span>${cat(m).icon} ${esc(m.title)}${m.locType === "cidade" && m.place ? `<br><small style="color:var(--muted)">📍 ${esc(m.place)}</small>` : ""}</span></button>`).join("");
    }).join("") : `<div class="empty">Nada marcado. 🎉</div>`) + `</div>`;
  } else if (phoneView === "notas") {
    const rec = [...(S.notes?.received || [])].sort((a, b) => new Date(b.at) - new Date(a.at));
    h += head("Notas", "o que ela achou da sua semana");
    h += `<div class="phone-body"><button class="btn small" id="rate-now" style="width:100%;background:var(--pink)">💌 ${S.notes?.ratedThisWeek ? "Refazer" : "Dar"} a nota desta semana</button>`;
    h += rec.length ? rec.map(n => {
      let sc = {}; try { sc = JSON.parse(n.notas || "{}"); } catch {}
      const vals = Object.values(sc).map(Number).filter(Boolean), avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      return `<div class="setrow"><b>${fmtDate(n.at).split(" ").slice(0, 2).join(" ")} · média ${avg.toFixed(1)} ⭐</b>` +
        Object.entries(sc).map(([k, v]) => `<div style="display:flex;justify-content:space-between"><span>${esc(k)}</span><span style="color:var(--gold)">${"★".repeat(v)}<span style="color:#444">${"★".repeat(5 - v)}</span></span></div>`).join("") +
        (n.comentario ? `<div style="margin-top:6px;font-style:italic">“${esc(n.comentario)}”</div>` : "") + `</div>`;
    }).join("") : `<div class="empty">Nenhuma nota recebida ainda.</div>`;
    h += `</div>`;
  } else if (phoneView === "board") {
    const rank = [...(S.players || [])].sort((a, b) => b.xp - a.xp);
    h += head("Placar", "quem tá mandando bem");
    h += `<div class="phone-body">` + rank.map((p, i) => `
      <div class="setrow" style="${p.id === S.player.id ? "outline:1px solid var(--gold)" : ""}">
      <b>${["🥇", "🥈", "🥉"][i] || "🎖️"} ${esc(p.name)}${p.id === S.player.id ? " (você)" : ""}</b>
      Nível ${levelFromXp(p.xp)} — ${esc(rankName(levelFromXp(p.xp)))}<br>${p.xp} XP · ${p.completed || 0} missões cumpridas · ${money(p.points)}</div>`).join("") +
      `<p class="hint" style="font-size:12px;color:var(--muted);text-align:center">O placar conta a experiência (XP) total.</p></div>`;
  } else if (phoneView === "settings") {
    const perm = "Notification" in window ? Notification.permission : "indisponível";
    h += head("Ajustes", "notificações");
    h += `<div class="phone-body">
      <div class="setrow"><b>Notificações no celular</b>Status: ${{ granted: "✅ ativadas", denied: "🚫 bloqueadas no navegador", default: "desativadas" }[perm] || perm}
      <button class="btn" id="push-on" style="margin-top:8px">Ativar notificações</button><div class="err" id="push-msg"></div></div>
      <div class="setrow"><b>Instalar como app</b>No Chrome: menu ⋮ → <i>Adicionar à tela inicial</i>.</div>
      ${DEMO ? `<div class="setrow"><b>Modo demonstração</b>Os dados ficam só neste aparelho.<br>Jogar como:
          <div style="display:flex;gap:6px;margin-top:6px">${C.PLAYERS.map(p => `<button class="btn small ${p.id === S.player.id ? "" : "ghost"}" style="margin:0" data-as="${p.id}">${esc(p.name)}</button>`).join("")}</div>
          <button class="btn ghost" id="demo-reset">Recomeçar demonstração</button></div>`
             : `<div class="setrow"><b>Código de acesso</b><button class="btn ghost" id="logout">Trocar código</button></div>`}
    </div>`;
  }
  $("#phone").innerHTML = h;
  $$("#phone [data-go]").forEach(b => b.onclick = () => { Sfx.click(); phoneView = b.dataset.go; renderPhone(); renderBadges(); });
  $$("#phone [data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
  $$("#phone [data-open]").forEach(b => b.onclick = () => openMission(b.dataset.open));
  $$("#phone .back").forEach(b => b.onclick = () => { phoneView = "home"; renderPhone(); });
  if ($("#phone-body") && phoneView === "msgs") $("#phone-body").scrollTop = 1e6;
  if ($("#push-on")) $("#push-on").onclick = enablePush;
  if ($("#new-comp")) $("#new-comp").onclick = () => openComp();
  $$("#phone [data-comp]").forEach(b => b.onclick = () => openComp(b.dataset.comp));
  if ($("#rate-now")) $("#rate-now").onclick = () => openRating();
  $$("#phone [data-as]").forEach(b => b.onclick = async () => { Demo.setMe(b.dataset.as); S = await api("state"); setBoss(); phoneView = "home"; render(); toast(boss, "Agora você está jogando como " + S.player.name + "."); });
  if ($("#demo-reset")) $("#demo-reset").onclick = async () => { S = await api("resetDemo"); phoneView = "home"; render(); };
  if ($("#logout")) $("#logout").onclick = () => { Keys.set("player", ""); location.reload(); };
}
function head(name, sub) {
  return `<div class="phone-head"><button class="back">‹</button><div class="av">${esc(name[0] || "?")}</div><div><b>${esc(name)}</b><small>${esc(sub)}</small></div></div>`;
}

// ---------------- compromissos ----------------
function compRow(c) {
  const mine = c.criador === S.player.id, t = new Date(c.start);
  const time = c.allDay ? "dia todo" : t.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const until = c.end ? " → " + new Date(c.end).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : "";
  return `<button class="setrow" data-comp="${c.id}" style="display:flex;gap:10px;width:100%;text-align:left;align-items:center;border-left:3px solid ${c.fora ? "var(--blue)" : "var(--pink)"}">
    <b style="margin:0;font-family:var(--cond);font-size:15px;min-width:44px">${time}</b>
    <span>${c.fora ? "✈️" : "📌"} ${esc(c.title)}${until}<br><small style="color:var(--muted)">${c.quem === "ambas" ? "nós duas" : esc(pName(c.quem))}${c.place ? " · 📍 " + esc(c.place) : ""}${mine ? " · ✏️" : ""}</small></span></button>`;
}
const toLocalInput = (iso, dateOnly) => { if (!iso) return ""; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, dateOnly ? 10 : 16); };
function openComp(id) {
  const c = (S.compromissos || []).find(x => x.id === id) || { quem: S.player.id, allDay: false, fora: false };
  const mine = !id || c.criador === S.player.id, dis = mine ? "" : "disabled";
  const sheet = $("#sheet"); sheet.style.setProperty("--c", "var(--pink)");
  sheet.innerHTML = `<div class="kicker">${c.fora ? "✈️ Viagem" : "📌 Compromisso"}</div><h3>${id ? (mine ? "Editar" : esc(c.title)) : "Novo compromisso"}</h3>
    <div class="form">
      <label>O quê</label><input id="c-title" value="${esc(c.title || "")}" placeholder="Ex.: Dentista, ir pra Itajubá" ${dis}>
      <label>De quem</label><div class="seg"><button data-q="me" class="${c.quem !== "ambas" ? "on" : ""}" ${dis}>Só meu</button><button data-q="ambas" class="${c.quem === "ambas" ? "on" : ""}" ${dis}>Nós duas</button></div>
      <label class="chk"><input type="checkbox" id="c-all" ${c.allDay ? "checked" : ""} ${dis}> Dia inteiro</label>
      <label>Começa</label><input id="c-start" type="${c.allDay ? "date" : "datetime-local"}" value="${toLocalInput(c.start, c.allDay)}" ${dis}>
      <label>Termina (opcional)</label><input id="c-end" type="${c.allDay ? "date" : "datetime-local"}" value="${toLocalInput(c.end, c.allDay)}" ${dis}>
      <label>Onde</label><input id="c-place" value="${esc(c.place || "")}" placeholder="Endereço ou nome do lugar" ${dis}>
      <label class="chk"><input type="checkbox" id="c-fora" ${c.fora ? "checked" : ""} ${dis}> ✈️ Fora de casa (viagem): as tarefas da casa se ajustam</label>
      <label>Observações</label><input id="c-notes" value="${esc(c.notes || "")}" ${dis}>
    </div>
    ${mine ? `<button class="btn" id="c-save" style="margin-top:14px">Salvar</button>` : `<p class="empty">Só quem criou pode editar.</p>`}
    ${id && mine ? `<button class="btn ghost" id="c-del">Apagar</button>` : ""}
    <button class="btn ghost" id="do-close">Fechar</button><div class="err" id="c-err"></div>`;
  sheet.classList.add("on"); $("#sheet-bg").classList.add("on");
  let quem = c.quem === "ambas" ? "ambas" : "me";
  $$(".seg button", sheet).forEach(b => b.onclick = () => { quem = b.dataset.q; $$(".seg button", sheet).forEach(x => x.classList.toggle("on", x === b)); });
  $("#c-all").onchange = () => { const t = $("#c-all").checked ? "date" : "datetime-local"; ["#c-start", "#c-end"].forEach(s => { const v = $(s).value; $(s).type = t; $(s).value = v ? (t === "date" ? v.slice(0, 10) : v + "T09:00") : ""; }); };
  $("#do-close").onclick = closeSheet;
  if ($("#c-del")) $("#c-del").onclick = async () => { if (!confirm("Apagar este compromisso?")) return; S = await api("deleteCompromisso", { id }); closeSheet(); render(); };
  if ($("#c-save")) $("#c-save").onclick = async () => {
    const all = $("#c-all").checked, sv = $("#c-start").value, ev = $("#c-end").value;
    const iso = v => v ? new Date(all ? v + "T12:00" : v).toISOString() : "";
    const comp = { id: id || undefined, title: $("#c-title").value.trim(), quem: quem === "ambas" ? "ambas" : S.player.id, allDay: all,
      start: iso(sv), end: iso(ev), place: $("#c-place").value.trim(), fora: $("#c-fora").checked, notes: $("#c-notes").value.trim() };
    if (!comp.title || !comp.start) return $("#c-err").textContent = "Preencha o que é e quando começa.";
    $("#c-save").disabled = true;
    try { S = await api("saveCompromisso", { compromisso: comp }); closeSheet(); render(); toast("Agenda", "📌 Compromisso salvo" + (DEMO ? "" : " e enviado pro Google Agenda") + "."); }
    catch (e) { $("#c-save").disabled = false; $("#c-err").textContent = e.message; }
  };
}

// ---------------- nota da semana ----------------
function openRating() {
  const cats = C.NOTA_CATEGORIAS || ["Carinho"], other = (S.players || []).find(p => p.id !== S.player.id);
  const sc = {}; cats.forEach(c => sc[c] = 0);
  const sheet = $("#sheet"); sheet.style.setProperty("--c", "var(--pink)");
  sheet.innerHTML = `<div class="kicker">💌 Nota da semana</div><h3>Como foi a semana ${other ? "da " + esc(other.name) : ""}?</h3>
    ${S.notes?.ratedThisWeek ? `<p class="sub">Você já deu a nota desta semana. Enviar de novo substitui a anterior.</p>` : ""}
    ${cats.map(c => `<div class="rate-row"><span>${esc(c)}</span><span class="stars-in" data-c="${esc(c)}">${[1, 2, 3, 4, 5].map(i => `<button data-v="${i}">★</button>`).join("")}</span></div>`).join("")}
    <label class="lbl">Um recado (opcional)</label><textarea id="r-comment" rows="3" placeholder="O que foi bom, o que pode melhorar…"></textarea>
    <button class="btn" id="r-send" style="margin-top:14px;background:var(--pink);box-shadow:0 4px 0 #9c2f55">Enviar nota</button>
    <button class="btn ghost" id="do-close">Fechar</button><div class="err" id="r-err"></div>`;
  sheet.classList.add("on"); $("#sheet-bg").classList.add("on");
  $$(".stars-in", sheet).forEach(g => $$("button", g).forEach(b => b.onclick = () => {
    sc[g.dataset.c] = Number(b.dataset.v); Sfx.click();
    $$("button", g).forEach(x => x.classList.toggle("on", Number(x.dataset.v) <= sc[g.dataset.c]));
  }));
  $("#do-close").onclick = closeSheet;
  $("#r-send").onclick = async () => {
    if (Object.values(sc).some(v => !v)) return $("#r-err").textContent = "Dê estrelas em todas as categorias.";
    $("#r-send").disabled = true;
    try {
      const res = await api("rate", { scores: sc, comment: $("#r-comment").value.trim() });
      S = res; closeSheet(); render();
      if (res.reward) showPassed({ title: res.ratedMission || "Nota da semana" }, res.reward); else toast("💌", "Nota enviada!");
    } catch (e) { $("#r-send").disabled = false; $("#r-err").textContent = e.message; }
  };
}

// ---------------- coração da semana ----------------
function renderHeart() {
  if (!$("#heart")) return;
  const H = S.heart || { goal: 1200, weekStart: weekStartLocal().toISOString() }, ps = S.players || [S.player];
  const goal = Number(H.goal) || 1200, total = ps.reduce((a, p) => a + (p.weekXp || 0), 0), frac = Math.min(1, total / goal);
  const ws = new Date(H.weekStart), we = new Date(ws.getTime() + 6 * 864e5), d = x => x.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const done = total >= goal;
  $("#heart").innerHTML = `
    <h2 class="h2">CORAÇÃO DA SEMANA</h2>
    <p class="sub">${d(ws)} a ${d(we)} · recomeça na segunda</p>
    <div class="heart-stage">
      <svg viewBox="0 0 100 158" class="heart-svg">
        <defs><clipPath id="hfill"><rect x="0" y="${8 + 40 * (1 - frac)}" width="100" height="${40 * frac + 1}"/></clipPath>
          <radialGradient id="hglow"><stop offset="0" stop-color="#ff5c8a" stop-opacity=".55"/><stop offset="1" stop-color="#ff5c8a" stop-opacity="0"/></radialGradient></defs>
        ${done ? `<circle cx="50" cy="28" r="34" fill="url(#hglow)" class="pulse"/>` : ""}
        <path id="hshape" d="M50 46 C18 30 22 8 38 9 C45 9.5 49 14 50 18 C51 14 55 9.5 62 9 C78 8 82 30 50 46 Z" fill="#2a1d2a" stroke="#ff5c8a" stroke-width="1.2"/>
        <path d="M50 46 C18 30 22 8 38 9 C45 9.5 49 14 50 18 C51 14 55 9.5 62 9 C78 8 82 30 50 46 Z" fill="#ff3d77" clip-path="url(#hfill)"/>
        <text x="50" y="30" text-anchor="middle" class="heart-pct">${Math.round(frac * 100)}%</text>
        <path id="road" d="M50 142 C20 128 80 112 50 98 S20 70 50 50" fill="none" stroke="#2c3442" stroke-width="9" stroke-linecap="round"/>
        <path d="M50 142 C20 128 80 112 50 98 S20 70 50 50" fill="none" stroke="#4b5568" stroke-width=".6" stroke-dasharray="2 2.5"/>
        ${ps.map((p, i) => `<g class="walker" id="walker-${p.id}"><circle r="5.2" fill="${(C.PLAYERS.find(x => x.id === p.id) || {}).color || "#999"}" stroke="#000" stroke-width=".6"/>
          <text y="1.8" text-anchor="middle" style="font-size:5.4px">${(C.PLAYERS.find(x => x.id === p.id) || {}).avatar || "🙂"}</text>
          <text y="9.6" text-anchor="middle" class="walker-name">${esc(p.name)}</text></g>`).join("")}
      </svg>
    </div>
    <div class="heart-legend">
      ${ps.map(p => `<div><b style="color:${(C.PLAYERS.find(x => x.id === p.id) || {}).color}">${esc(p.name)}</b> ${p.weekXp || 0} XP</div>`).join("")}
    </div>
    <p class="heart-msg">${done ? "💜 <b>Coração conquistado!</b> Semana linda, vocês duas." : `Faltam <b>${goal - total} XP</b> das duas juntas pra completar o coração (meta ${goal} XP).`}</p>`;
  // posiciona as personagens no caminho: cada uma anda com o próprio XP (metade da meta = chegar no coração)
  const road = $("#road"), L = road.getTotalLength();
  ps.forEach((p, i) => {
    const f = Math.min(1, (p.weekXp || 0) / (goal / ps.length)), pt = road.getPointAtLength(L * f);
    const off = (i - (ps.length - 1) / 2) * 7;
    const el = $("#walker-" + p.id); if (el) el.setAttribute("transform", `translate(${pt.x + off} ${pt.y})`);
  });
}

// ---------------- prêmios ----------------
function renderRewards() {
  const p = S.player;
  let h = `<h2 class="h2">PRÊMIOS</h2><p class="sub">Troque sua grana por recompensas reais. Você tem <b style="color:var(--cash)">${money(p.points)}</b>.</p>`;
  h += S.rewards.length ? S.rewards.map(r => `
    <div class="rcard"><div class="e">${esc(r.emoji || "🎁")}</div>
    <div><div class="t">${esc(r.title)}</div><div class="d">${esc(r.description || "")}</div><div class="price">${money(r.cost)}</div></div>
    <button class="btn small" data-r="${r.id}" ${p.points < r.cost ? "disabled" : ""}>Resgatar</button></div>`).join("")
    : `<div class="empty">Nenhum prêmio cadastrado ainda.</div>`;
  if (S.redemptions.length) {
    h += `<div class="section">Seus resgates</div>` + S.redemptions.slice(0, 12).map(r => `
      <div class="rcard"><div class="e">${esc(r.emoji || "🎁")}</div><div><div class="t">${esc(r.title)}</div>
      <div class="d">${fmtDate(r.at)} · ${r.status === "entregue" ? "✅ entregue" : "⏳ esperando entrega"}</div></div></div>`).join("");
  }
  $("#rewards").innerHTML = h;
  $$("#rewards [data-r]").forEach(b => b.onclick = async () => {
    const r = S.rewards.find(x => x.id === b.dataset.r);
    if (!confirm(`Resgatar "${r.title}" por ${money(r.cost)}?`)) return;
    b.disabled = true;
    try { S = await api("redeem", { rewardId: r.id }); render(); renderHud(true); Sfx.level(); toast(boss, `🎁 Pedido recebido: ${r.title}. Vou cumprir!`); }
    catch (e) { b.disabled = false; toast("Erro", e.message); }
  });
}

// ---------------- abas ----------------
function renderBadges() {
  const late = S.missions.filter(isOverdue).length, u = unread();
  $("#b-missions").hidden = !late; $("#b-missions").textContent = late;
  $("#b-phone").hidden = !u; $("#b-phone").textContent = u;
}
function tab(name) {
  closeSheet();
  $$("nav.tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === name));
  $$(".screen").forEach(s => s.classList.toggle("on", s.id === "s-" + name));
  if (name === "map" && mapMode === "city") renderCity();
  if (name === "phone") { phoneView = "home"; renderPhone(); }
  if (name === "heart") renderHeart();
}
$$("nav.tabs button").forEach(b => b.onclick = () => { Sfx.click(); tab(b.dataset.tab); });

// ---------------- notificação interna ----------------
let toastTimer;
function toast(title, body) {
  $("#toast-t").textContent = title; $("#toast-b").textContent = body;
  $("#toast").classList.add("on"); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("#toast").classList.remove("on"), 4500);
}
$("#toast").onclick = () => { $("#toast").classList.remove("on"); tab("phone"); phoneView = "msgs"; renderPhone(); };

// ---------------- notificações push (Firebase) ----------------
let swReg = null;
async function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  try { swReg = await navigator.serviceWorker.register("sw.js"); } catch (e) { console.warn("SW", e); }
  if (!DEMO && C.FIREBASE.apiKey && "Notification" in window && Notification.permission === "granted") enablePush(true);
}
async function enablePush(silent) {
  const msg = t => { if ($("#push-msg")) $("#push-msg").textContent = t; };
  if (DEMO) return msg("No modo demonstração não há notificação real. Configure a planilha e o Firebase (LEIA-ME).");
  if (!C.FIREBASE.apiKey || !C.VAPID_KEY) return msg("Firebase ainda não configurado no config.js.");
  if (!("Notification" in window)) return msg("Este navegador não aceita notificações.");
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return msg("Permissão negada. Libere nas configurações do site no Chrome.");
    if (!firebase.apps.length) firebase.initializeApp(C.FIREBASE);
    const messaging = firebase.messaging();
    swReg = swReg || await navigator.serviceWorker.register("sw.js");
    const token = await messaging.getToken({ vapidKey: C.VAPID_KEY, serviceWorkerRegistration: swReg });
    await api("registerToken", { token, device: navigator.userAgent.slice(0, 120) });
    messaging.onMessage(p => {
      const d = p.data || p.notification || {};
      Sfx.sms(); toast(d.title || boss, d.body || "");
      refresh().catch(() => {});
    });
    if (!silent) { msg("✅ Pronto! As missões vão chegar como notificação."); renderPhone(); }
  } catch (e) { msg("Erro: " + e.message); console.error(e); }
}

boot();
