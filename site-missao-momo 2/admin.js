// =====================================================================
//  Central de comando (painel de quem cria as missões)
// =====================================================================
let S = null, editing = null, pickMap = null, pickMarker = null;
const PL = C.PLAYERS;
let listFilter = "todas", rPlayer = "ambas", mPlayer = PL[0].id;
const F = { player: PL[0].id, category: "casa", locType: "nenhum", room: C.ROOMS[0].id, recurrence: "nenhuma", lat: null, lng: null };

document.title = "Central — " + C.APP_NAME;
$("#app-name").textContent = C.APP_NAME;
if (DEMO) { $("#demo-flag").hidden = false; $("#demo-reset").hidden = false; }

async function boot() {
  if (!DEMO && !Keys.get("admin")) { $("#gate").classList.add("on"); return; }
  try { await load(); } catch (e) { $("#gate").classList.add("on"); $("#gate-err").textContent = e.message; }
}
$("#gate-go").onclick = async () => {
  Keys.set("admin", $("#gate-key").value.trim()); $("#gate-err").textContent = "";
  try { await load(); $("#gate").classList.remove("on"); } catch (e) { $("#gate-err").textContent = e.message; }
};
async function load() { S = await api("state", {}, "admin"); render(); }
async function call(action, payload) { S = await api(action, payload, "admin"); render(); return S; }

function render() {
  $("#who").innerHTML = S.players.map(p => `<div>${esc(p.name)} <b>${money(p.points)}</b> · N${levelFromXp(p.xp)}</div>`).join("");
  const pend = S.redemptions.filter(r => r.status === "pendente").length;
  $("#b-red").textContent = pend ? `(${pend})` : "";
  renderList(); renderRewards(); renderRedeems();
}

// ---------------- abas ----------------
$$(".atabs button").forEach(b => b.onclick = () => showPane(b.dataset.p));
function showPane(p) {
  $$(".atabs button").forEach(x => x.classList.toggle("on", x.dataset.p === p));
  $$(".pane").forEach(x => x.classList.toggle("on", x.id === "p-" + p));
  if (p === "new" && F.locType === "cidade") initPickMap();
}

// ---------------- formulário ----------------
function chips(el, items, key, onPick) {
  el.innerHTML = items.map(([v, label]) => `<button data-v="${v}" class="${F[key] === v ? "on" : ""}">${label}</button>`).join("");
  $$("button", el).forEach(b => b.onclick = () => { F[key] = b.dataset.v; $$("button", el).forEach(x => x.classList.toggle("on", x === b)); onPick && onPick(b.dataset.v); });
}
function drawChips() {
  chips($("#f-player"), PL.map(p => [p.id, p.name]), "player");
  chips($("#f-cat"), Object.entries(C.CATEGORIES).map(([k, c]) => [k, c.icon + " " + c.label]), "category");
  chips($("#f-loc"), [["nenhum", "Sem local"], ["casa", "🏠 Em casa"], ["cidade", "📍 Na cidade"]], "locType", showLoc);
  chips($("#f-room"), C.ROOMS.map(r => [r.id, roomName(r.id)]), "room", renderTemplates);
  renderTemplates();
  chips($("#f-rec"), [["nenhuma", "Não repete"], ["diaria", "Todo dia"], ["semanal", "Toda semana"], ["quinzenal", "A cada 15 dias"], ["mensal", "Todo mês"]], "recurrence");
  showLoc(F.locType);
}
const REC_LABEL = { diaria: "todo dia", semanal: "toda semana", quinzenal: "a cada 15 dias", mensal: "todo mês" };
function renderTemplates() {
  const key = (C.TEMPLATE_ALIASES || {})[F.room] || F.room;
  const rn = roomName(F.room);
  const list = [...((C.TEMPLATES || {})[key] || []),
    ...(C.TEMPLATES_ALL || []).map(t => ({ ...t, title: t.title + " — " + rn }))];
  $("#tpl-label").hidden = !list.length;
  tplButtons($("#tpl"), list, "casa");
  tplButtons($("#tpl-hiro"), C.HIRO_TEMPLATES || [], "hiro");
  tplButtons($("#tpl-casal"), C.COUPLE_TEMPLATES || [], "nos");
}
function tplButtons(el, list, defCat) {
  el.innerHTML = list.map((t, i) => `<button data-t="${i}">${esc(t.title)}${REC_LABEL[t.rec] ? " · 🔁 " + REC_LABEL[t.rec] : ""}</button>`).join("");
  $$("button", el).forEach(b => b.onclick = () => {
    const t = list[b.dataset.t];
    $("#f-title").value = t.title; $("#f-brief").value = t.briefing || "";
    $("#f-points").value = t.points ?? 20; $("#f-xp").value = t.xp ?? 15;
    F.category = t.category || defCat; F.recurrence = t.rec || "nenhuma";
    if (t.room) { F.locType = "casa"; F.room = t.room; drawChips(); }
    chips($("#f-cat"), Object.entries(C.CATEGORIES).map(([k, c]) => [k, c.icon + " " + c.label]), "category");
    chips($("#f-rec"), [["nenhuma", "Não repete"], ["diaria", "Todo dia"], ["semanal", "Toda semana"], ["quinzenal", "A cada 15 dias"], ["mensal", "Todo mês"]], "recurrence");
    if (!$("#f-due").value) $("#f-due").value = defaultDue();
    flash("save-msg", "Preenchido. Confira prazo e para quem, e envie.");
  });
}
function showLoc(v) {
  $("#loc-casa").hidden = v !== "casa"; $("#loc-cidade").hidden = v !== "cidade";
  if (v === "cidade") initPickMap();
}
$$("#f-diff button").forEach(b => b.onclick = () => { $("#f-points").value = b.dataset.p; $("#f-xp").value = b.dataset.x; });

// datas
const toLocal = iso => { if (!iso) return ""; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const fromLocal = v => v ? new Date(v).toISOString() : "";
$$("[data-due]").forEach(b => b.onclick = () => {
  const v = b.dataset.due, d = new Date();
  if (v === "") return $("#f-due").value = "";
  if (v === "today") d.setHours(20, 0, 0, 0);
  else if (v === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(12, 0, 0, 0); }
  else d.setHours(d.getHours() + Number(v), 0, 0, 0);
  $("#f-due").value = toLocal(d.toISOString());
});
$$("[data-rem]").forEach(b => b.onclick = () => {
  if (!b.dataset.rem) return $("#f-remind").value = "";
  if (!$("#f-due").value) return flash("save-msg", "Defina o prazo primeiro.", true);
  const d = new Date($("#f-due").value); d.setMinutes(d.getMinutes() - Number(b.dataset.rem));
  $("#f-remind").value = toLocal(d.toISOString());
});

// mapa para escolher o ponto
function initPickMap() {
  if (!window.L) return;
  if (!pickMap) {
    pickMap = L.map("pick-map").setView(F.lat ? [F.lat, F.lng] : C.CITY_CENTER, F.lat ? 16 : C.CITY_ZOOM);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", { maxZoom: 19, subdomains: "abcd",
      attribution: '&copy; OpenStreetMap &copy; CARTO' }).addTo(pickMap);
    pickMap.on("click", e => setPoint(e.latlng.lat, e.latlng.lng));
  }
  setTimeout(() => pickMap.invalidateSize(), 60);
  if (F.lat) setPoint(F.lat, F.lng, true);
}
function setPoint(lat, lng, center) {
  F.lat = +lat.toFixed(6); F.lng = +lng.toFixed(6);
  if (pickMarker) pickMarker.setLatLng([lat, lng]);
  else pickMarker = L.marker([lat, lng], { icon: L.divIcon({ className: "", iconSize: [34, 34], iconAnchor: [17, 17], html: '<div class="city-blip" style="background:#f4c430">📍</div>' }) }).addTo(pickMap);
  if (center) pickMap.setView([lat, lng], 16);
  $("#f-coords").textContent = `Ponto marcado: ${F.lat}, ${F.lng}`;
}
$("#do-search").onclick = async () => {
  const q = $("#f-search").value.trim(); if (!q) return;
  // coordenadas ou link do Google Maps
  const c = q.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || q.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || q.match(/[?&](?:q|query|destination|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) ||
            q.match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/);
  if (c) return setPoint(Number(c[1]), Number(c[2]), true);
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/.test(q)) return $("#f-coords").textContent = "Link curto não funciona aqui. No Google Maps, segure o dedo no lugar e copie as coordenadas.";
  try {
    const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=" + encodeURIComponent(q)).then(r => r.json());
    if (!r.length) return $("#f-coords").textContent = "Endereço não encontrado. Toque no mapa.";
    setPoint(Number(r[0].lat), Number(r[0].lon), true);
    if (!$("#f-place").value) $("#f-place").value = r[0].display_name.split(",")[0];
  } catch { $("#f-coords").textContent = "Busca indisponível. Toque no mapa."; }
};

// salvar
$("#save").onclick = async () => {
  const title = $("#f-title").value.trim();
  if (!title) return flash("save-msg", "Dê um nome para a missão.", true);
  if (F.locType === "cidade" && !F.lat) return flash("save-msg", "Marque o ponto no mapa.", true);
  const mission = {
    id: editing || undefined, player: F.player, title, briefing: $("#f-brief").value.trim(), category: F.category,
    points: Number($("#f-points").value || 0), xp: Number($("#f-xp").value || 0),
    locType: F.locType, room: F.locType === "casa" ? F.room : "",
    lat: F.locType === "cidade" ? F.lat : "", lng: F.locType === "cidade" ? F.lng : "", place: F.locType === "cidade" ? $("#f-place").value.trim() : "",
    dueAt: fromLocal($("#f-due").value), remindAt: fromLocal($("#f-remind").value), recurrence: F.recurrence,
    agenda: $("#f-agenda").checked && !!$("#f-due").value
  };
  if (editing) { mission.notifiedReminder = false; mission.notifiedOverdue = false; }
  $("#save").disabled = true;
  try {
    await call("saveMission", { mission, notify: $("#f-notify").checked });
    flash("save-msg", editing ? "✔ Missão atualizada." : "✔ Missão enviada!" + (DEMO ? " (demonstração: sem notificação real)" : ""));
    resetForm();
  } catch (e) { flash("save-msg", "Erro: " + e.message, true); }
  $("#save").disabled = false;
};
function defaultDue() { const d = new Date(); d.setDate(d.getDate() + 7); d.setHours(20, 0, 0, 0); return toLocal(d.toISOString()); }
function resetForm() {
  editing = null;
  ["f-title", "f-brief", "f-place", "f-search", "f-due", "f-remind"].forEach(id => $("#" + id).value = "");
  $("#f-due").value = defaultDue();
  $("#f-points").value = 30; $("#f-xp").value = 25; $("#f-notify").checked = true; $("#f-agenda").checked = true;
  Object.assign(F, { player: F.player, category: "casa", locType: "nenhum", room: C.ROOMS[0].id, recurrence: "nenhuma", lat: null, lng: null });
  if (pickMarker) { pickMarker.remove(); pickMarker = null; }
  $("#f-coords").textContent = "Toque no mapa para marcar o ponto.";
  $("#form-title").textContent = "NOVA MISSÃO"; $("#save").textContent = "Enviar missão"; $("#cancel-edit").hidden = true;
  drawChips();
}
$("#cancel-edit").onclick = resetForm;
function edit(id) {
  const m = S.missions.find(x => x.id === id); if (!m) return;
  editing = id;
  $("#f-title").value = m.title; $("#f-brief").value = m.briefing || "";
  $("#f-points").value = m.points; $("#f-xp").value = m.xp;
  $("#f-due").value = toLocal(m.dueAt); $("#f-remind").value = toLocal(m.remindAt);
  $("#f-place").value = m.place || ""; $("#f-notify").checked = false; $("#f-agenda").checked = m.agenda !== false && m.agenda !== "";
  Object.assign(F, { player: m.player || PL[0].id, category: m.category || "outro", locType: m.locType || "nenhum", room: m.room || C.ROOMS[0].id,
    recurrence: m.recurrence || "nenhuma", lat: m.lat ? Number(m.lat) : null, lng: m.lng ? Number(m.lng) : null });
  $("#form-title").textContent = "EDITAR MISSÃO"; $("#save").textContent = "Salvar alterações"; $("#cancel-edit").hidden = false;
  drawChips(); showPane("new"); window.scrollTo(0, 0);
}

// ---------------- lista ----------------
function renderList() {
  const mine = S.missions.filter(m => listFilter === "todas" || m.player === listFilter);
  const act = mine.filter(m => m.status === "ativa").sort((a, b) => new Date(a.dueAt || 8e15) - new Date(b.dueAt || 8e15));
  const done = mine.filter(m => m.status === "cumprida").sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt)).slice(0, 20);
  const row = m => {
    const late = isOverdue(m);
    const where = m.locType === "casa" ? roomName(m.room) : m.locType === "cidade" ? m.place || "cidade" : "";
    const when = (m.agenda && m.dueAt ? "📅 " : "") + (m.status === "cumprida" ? "cumprida " + relTime(m.completedAt) : m.dueAt ? (late ? "⚠ atrasada " : "prazo ") + fmtDate(m.dueAt) : "sem prazo");
    return `<div class="item ${m.status === "cumprida" ? "done" : ""}" style="--c:${late ? "var(--red)" : cat(m).color}">
      <div><div class="t">${cat(m).icon} ${esc(m.title)}</div><div class="m"><b style="color:var(--text)">${esc(pName(m.player))}</b> · ${when}${where ? " · " + esc(where) : ""} · ${money(m.points)} · ${m.xp} XP${m.recurrence !== "nenhuma" && m.recurrence ? " · 🔁" : ""}</div></div>
      <div class="acts">${m.status === "ativa" ? `<button data-edit="${m.id}">Editar</button>` : ""}<button data-del="${m.id}">🗑</button></div></div>`;
  };
  $("#list-filter").innerHTML = [["todas", "Todas"], ...PL.map(p => [p.id, p.name])].map(([v, l]) => `<button data-v="${v}" class="${listFilter === v ? "on" : ""}">${esc(l)}</button>`).join("");
  $$("#list-filter button").forEach(b => b.onclick = () => { listFilter = b.dataset.v; renderList(); });
  $("#list").innerHTML = `<div class="section">Ativas (${act.length})</div>` +
    (act.map(row).join("") || `<div class="empty">Nenhuma missão ativa.</div>`) +
    (done.length ? `<div class="section">Cumpridas recentemente</div>` + done.map(row).join("") : "");
  $$("#list [data-edit]").forEach(b => b.onclick = () => edit(b.dataset.edit));
  $$("#list [data-del]").forEach(b => b.onclick = async () => {
    const m = S.missions.find(x => x.id === b.dataset.del);
    if (confirm(`Apagar "${m.title}"?`)) await call("deleteMission", { id: m.id }).catch(e => alert(e.message));
  });
}

// ---------------- prêmios ----------------
function renderRewards() {
  $("#rlist").innerHTML = S.rewards.map(r => `<div class="item"><div style="font-size:26px">${esc(r.emoji)}</div>
    <div><div class="t">${esc(r.title)}</div><div class="m">${r.player && r.player !== "ambas" ? "só " + esc(pName(r.player)) : "as duas"} · ${money(r.cost)}${r.description ? " · " + esc(r.description) : ""}</div></div>
    <div class="acts"><button data-rdel="${r.id}">🗑</button></div></div>`).join("") || `<div class="empty">Nenhum prêmio ainda.</div>`;
  $$("[data-rdel]").forEach(b => b.onclick = async () => { if (confirm("Apagar este prêmio?")) await call("deleteReward", { id: b.dataset.rdel }); });
}
$("#r-save").onclick = async () => {
  const title = $("#r-title").value.trim(); if (!title) return;
  await call("saveReward", { reward: { player: rPlayer, title, description: $("#r-desc").value.trim(), cost: Number($("#r-cost").value || 0), emoji: $("#r-emoji").value || "🎁" } });
  $("#r-title").value = ""; $("#r-desc").value = "";
};
function renderRedeems() {
  $("#redlist").innerHTML = S.redemptions.map(r => `<div class="item ${r.status === "entregue" ? "done" : ""}" style="--c:${r.status === "entregue" ? "#555" : "var(--pink)"}">
    <div style="font-size:26px">${esc(r.emoji || "🎁")}</div><div><div class="t">${esc(r.title)}</div><div class="m"><b style="color:var(--text)">${esc(pName(r.player))}</b> · ${fmtDate(r.at)} · ${money(r.cost)} · ${r.status}</div></div>
    <div class="acts">${r.status === "pendente" ? `<button data-dl="${r.id}">✔ Entreguei</button>` : ""}</div></div>`).join("") || `<div class="empty">Nenhum resgate ainda.</div>`;
  $$("[data-dl]").forEach(b => b.onclick = () => call("deliverRedemption", { id: b.dataset.dl }));
}

// ---------------- mais ----------------
$("#adj-go").onclick = async () => {
  const amount = Number($("#adj").value); if (!amount) return;
  await call("adjustPoints", { player: mPlayer, amount, reason: amount > 0 ? "Bônus" : "Multa" });
  $("#adj").value = ""; flash("more-msg", `✔ ${amount > 0 ? "Bônus" : "Multa"} de ${money(Math.abs(amount))} para ${pName(mPlayer)}.`);
};
$("#test").onclick = async () => {
  try { const r = await api("testNotify", { player: mPlayer }, "admin"); flash("more-msg", r.info || "✔ Enviada."); } catch (e) { flash("more-msg", "Erro: " + e.message, true); }
};
$("#logout").onclick = () => { Keys.set("admin", ""); location.reload(); };
$("#demo-reset").onclick = async () => { S = await api("resetDemo", {}, "admin"); render(); flash("more-msg", "Demonstração reiniciada."); };

function flash(id, text, bad) { const el = $("#" + id); el.textContent = text; el.style.color = bad ? "var(--red)" : "var(--cash)"; clearTimeout(el._t); el._t = setTimeout(() => el.textContent = "", 6000); }

function smallChips(el, items, get, set) {
  el.innerHTML = items.map(([v, l]) => `<button data-v="${v}" class="${get() === v ? "on" : ""}">${esc(l)}</button>`).join("");
  $$("button", el).forEach(b => b.onclick = () => { set(b.dataset.v); $$("button", el).forEach(x => x.classList.toggle("on", x === b)); });
}
// ---------------- missão especial ----------------
let spPack = (C.SPECIAL_PACKS || [])[0], spWho = "dividir";
function renderSpecial() {
  if (!spPack) return;
  smallChips($("#sp-pack"), (C.SPECIAL_PACKS || []).map(p => [p.id, p.icon + " " + p.title]), () => spPack.id, v => { spPack = C.SPECIAL_PACKS.find(p => p.id === v); renderSpecial(); });
  smallChips($("#sp-who"), [["dividir", "Dividir entre as duas"], ...PL.map(p => [p.id, "Só " + p.name])], () => spWho, v => { spWho = v; renderSpecial(); });
  const when = $("#sp-date").value ? new Date($("#sp-date").value) : null;
  $("#sp-tasks").innerHTML = spPack.tasks.map((t, i) => {
    const due = when ? new Date(when.getTime() - t.dias * 864e5) : null;
    const who = spWho === "dividir" ? PL[i % PL.length].name : pName(spWho);
    return `<label class="check" style="margin-top:6px;font-size:14px"><input type="checkbox" data-i="${i}" checked>
      <span>${esc(t.title)} <span style="color:var(--muted)">· ${t.dias > 0 ? t.dias + " dia(s) antes" : t.dias === 0 ? "no dia" : -t.dias + " dia(s) depois"}${due ? " (" + fmtDate(due.toISOString()) + ")" : ""} · ${esc(who)} · ${money(t.points)}</span></span></label>`;
  }).join("");
}
$("#sp-date").onchange = renderSpecial;
$("#sp-save").onclick = async () => {
  if (!$("#sp-date").value) return flash("sp-msg", "Escolha o dia da ocasião.", true);
  const when = new Date($("#sp-date").value), name = $("#sp-name").value.trim() || spPack.title;
  const picked = $$("#sp-tasks input:checked").map(x => Number(x.dataset.i));
  const missions = picked.map((i, k) => {
    const t = spPack.tasks[i]; let due = new Date(when.getTime() - t.dias * 864e5);
    if (t.dias !== 0) due.setHours(20, 0, 0, 0);
    if (due < new Date()) due = new Date(Date.now() + 3 * 3600e3);
    return { player: spWho === "dividir" ? PL[i % PL.length].id : spWho, title: t.title, briefing: "🌟 " + name + (t.briefing ? "\n" + t.briefing : ""),
      category: t.category || "especial", points: Math.round(t.points * 1.5), xp: Math.round(t.xp * 1.5),
      locType: t.room ? "casa" : "nenhum", room: t.room || "", lat: "", lng: "", place: "", dueAt: due.toISOString(), remindAt: "", recurrence: "nenhuma",
      agenda: $("#sp-agenda").checked };
  });
  if (!missions.length) return flash("sp-msg", "Marque pelo menos uma tarefa.", true);
  $("#sp-save").disabled = true;
  try { const r = await call("saveMissions", { missions, packTitle: name }); flash("sp-msg", r.info || "✔ Criada!"); }
  catch (e) { flash("sp-msg", "Erro: " + e.message, true); }
  $("#sp-save").disabled = false;
};

// ---------------- rotina ----------------
function buildRotina() {
  const rows = [], A = C.TEMPLATE_ALIASES || {}, shared = Object.values(A);
  C.ROOMS.forEach(r => {
    const key = A[r.id] || r.id, isShared = A[r.id] || shared.includes(r.id);
    ((C.TEMPLATES || {})[key] || []).forEach(t => {
      if (!t.rec || t.rec === "nenhuma") return;
      rows.push({ title: t.title + (isShared ? " — " + roomName(r.id) : ""), briefing: t.briefing || "", category: t.category || "casa", room: r.id,
        freq: t.rec, quem: "alternar", points: t.points, xp: t.xp, ativa: /^Faxina completa|^Roupa do começo/.test(t.title) ? "não" : "sim" });
    });
    const all = C.TEMPLATES_ALL || [];
    if (all.length) rows.push({ title: "Limpeza geral — " + roomName(r.id), briefing: all.map(t => "• " + t.title).join("\n"), category: "casa", room: r.id,
      freq: "semanal", quem: "alternar", points: all.reduce((a, t) => a + t.points, 0), xp: all.reduce((a, t) => a + t.xp, 0) });
  });
  (C.HIRO_TEMPLATES || []).filter(t => t.rec && t.rec !== "nenhuma").forEach(t => rows.push({ title: t.title, briefing: t.briefing || "", category: t.category || "hiro", room: t.room || "",
    freq: t.rec, quem: "alternar", points: t.points, xp: t.xp }));
  (C.COUPLE_TEMPLATES || []).filter(t => t.rec && t.rec !== "nenhuma").forEach(t => rows.push({ title: t.title, briefing: t.briefing || "", category: t.category || "nos", room: "",
    freq: t.rec, quem: "ambas", points: t.points, xp: t.xp, agenda: true, kind: t.kind || "" }));
  return rows;
}
$("#rot-count").textContent = buildRotina().length + " tarefas no cardápio (as \"Faxina completa\" entram pausadas, pra não repetir).";
$("#rot-import").onclick = async () => {
  if (!confirm("Copiar o cardápio de tarefas para a aba Rotina da planilha?")) return;
  try { const r = await call("importRotina", { rows: buildRotina() }); flash("rot-msg", r.info || "✔ Pronto."); } catch (e) { flash("rot-msg", e.message, true); }
};
$("#rot-gen").onclick = async () => {
  try { const r = await call("gerarRotina", {}); flash("rot-msg", r.info || "✔ Pronto."); } catch (e) { flash("rot-msg", e.message, true); }
};

smallChips($("#r-player"), [["ambas", "As duas"], ...PL.map(p => [p.id, "Só " + p.name])], () => rPlayer, v => rPlayer = v);
smallChips($("#m-player"), PL.map(p => [p.id, p.name]), () => mPlayer, v => mPlayer = v);
drawChips();
$("#f-due").value = defaultDue();
{ const d = new Date(); d.setDate(d.getDate() + 3); d.setHours(12, 0, 0, 0); $("#sp-date").value = toLocal(d.toISOString()); }
renderSpecial();
boot();
