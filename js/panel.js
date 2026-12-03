const $ = id => document.getElementById(id);
let ME, ALU = [];
const M = new bootstrap.Modal("#m"); let okFn = null;
function modal(t, html, ok) { $("mt").textContent = t; $("mb").innerHTML = html; okFn = ok; $("mok").style.display = ok ? "" : "none"; M.show(); }
$("mok").onclick = async () => { if (okFn && (await okFn()) === false) return; M.hide(); };
const opts = (arr, sel) => arr.map(g => `<option ${g === sel ? "selected" : ""}>${g}</option>`).join("");
const out = async () => { await SB.auth.signOut(); location = "login.html"; };
async function fnErr(error) { try { return (await error.context.json()).error; } catch { return error.message; } }
async function usuarios(body) {
  const { data, error } = await SB.functions.invoke("gestionar-usuarios", { body });
  if (error) { alert("Error: " + await fnErr(error)); return null; }
  return data;
}
(async () => {
  const { data: { session } } = await SB.auth.getSession();
  if (!session) return location = "login.html";
  const { data } = await SB.from("perfiles").select("*").eq("id", session.user.id).single();
  if (!data || data.activo === false) { await SB.auth.signOut(); return location = "login.html"; }
  await cargarCatalogo();
  ME = data; $("who").textContent = ME.nombres; $("rol").textContent = ME.rol; pintarAvatar();
  if (ME.rol !== "estudiante") { $("bclave").textContent = "Mi perfil"; $("bclave").onclick = perfil; }
  ({ admin, profesor: prof, estudiante: alumno })[ME.rol]();
})();

/* ---------- ADMINISTRADOR ---------- */
function admin() {
  $("view").innerHTML = TABS("e") + `<div class="d-flex flex-wrap gap-2 justify-content-between mb-3">
   <h2 class="h3">Estudiantes</h2><div class="d-flex gap-2">
   <input id="q" class="form-control" placeholder="Buscar por nombre, ID o grado">
   <button class="btn btn-line text-nowrap" onclick="promover()">Pasar de año</button>
   <button class="btn btn-gold text-nowrap" onclick="formAlumno()">+ Registrar</button></div></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>ID</th><th>Estudiante</th><th>Grado</th><th>Apoderado</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  $("q").oninput = draw; load();
}
async function load() {
  const { data, error } = await SB.from("perfiles").select("*").eq("rol", "estudiante").order("apellidos");
  if (error) return alert("No se pudo cargar: " + error.message);
  ALU = data; draw();
}
function draw() {
  const q = $("q").value.toLowerCase();
  const r = ALU.filter(a => (a.codigo + a.nombres + a.apellidos + a.grado).toLowerCase().includes(q));
  $("tb").innerHTML = r.map(a => `<tr><td>${a.codigo}</td><td>${a.apellidos}, ${a.nombres}</td><td>${a.grado} ${a.seccion}</td><td>${a.apoderado || ""}</td>
   <td class="text-end text-nowrap"><button class="btn btn-sm btn-line" onclick="formAlumno('${a.id}')">Editar</button>
   <button class="btn btn-sm btn-line" onclick="mover('${a.id}')">Mover</button>
   <button class="btn btn-sm btn-line" onclick="clave('${a.id}')">Contraseña</button>
   <button class="btn btn-sm btn-outline-danger" onclick="borrar('${a.id}')">Eliminar</button></td></tr>`).join("") || `<tr><td colspan="5" class="text-mut">No hay estudiantes. Usa "+ Registrar" para añadir el primero.</td></tr>`;
}
function formAlumno(id) {
  const a = ALU.find(x => x.id === id) || { grado: GRADOS[0], seccion: "A" };
  const f = (k, l, t = "text") => `<div class="col-6"><label class="form-label">${l}</label><input class="form-control" id="f_${k}" type="${t}" value="${a[k] || ""}"></div>`;
  modal(id ? "Editar estudiante" : "Registrar estudiante", `<div class="row g-2">${f("nombres", "Nombres")}${f("apellidos", "Apellidos")}${f("dni", "DNI")}${f("nacimiento", "Nacimiento", "date")}
   <div class="col-6"><label class="form-label">Grado</label><select class="form-select" id="f_grado">${opts(GRADOS, a.grado)}</select></div>
   <div class="col-6"><label class="form-label">Sección</label><select class="form-select" id="f_seccion">${opts(["A", "B", "C"], a.seccion)}</select></div>
   ${f("apoderado", "Apoderado")}${f("telefono", "Teléfono")}<div class="col-12"><label class="form-label">Correo (opcional)</label><input class="form-control" id="f_correo" value="${a.correo || ""}"></div></div>`, async () => {
    const v = {}; ["nombres", "apellidos", "dni", "nacimiento", "grado", "seccion", "apoderado", "telefono", "correo"].forEach(k => v[k] = $("f_" + k).value.trim() || null);
    if (!v.nombres || !v.apellidos) { alert("Escribe nombres y apellidos."); return false; }
    if (id) {
      const { error } = await SB.from("perfiles").update(v).eq("id", id);
      if (error) { alert("Error: " + error.message); return false; }
    } else {
      const r = await usuarios({ accion: "crear", datos: v });
      if (!r) return false;
      await load();
      setTimeout(() => modal("Estudiante registrado", `<p>Entrega estos datos a la familia:</p><div class="card-d gold fs-5">ID: <b>${r.codigo}</b><br>Contraseña: <b>${r.pw}</b></div><p class="text-mut small mt-2">Anótalos ahora: la contraseña no se vuelve a mostrar.</p>`), 450);
      return;
    }
    await load();
  });
}
function mover(id) {
  const a = ALU.find(x => x.id === id);
  modal("Mover de grado", `<p>${a.nombres} ${a.apellidos}</p><select class="form-select" id="ng">${opts([...GRADOS, "Egresado"], a.grado)}</select>`, async () => {
    await SB.from("perfiles").update({ grado: $("ng").value }).eq("id", id); await load();
  });
}
function borrar(id) {
  modal("Eliminar estudiante", "<p>Se borrarán también su cuenta y sus notas. Esta acción no se puede deshacer.</p>", async () => {
    if (!(await usuarios({ accion: "eliminar", id }))) return false; await load();
  });
}
function promover() {
  modal("Pasar de año", "<p>Todos los estudiantes pasarán al siguiente grado. Los de 5° de secundaria quedarán como egresados.</p>", async () => {
    await Promise.all(ALU.filter(a => GRADOS.includes(a.grado)).map(a => SB.from("perfiles").update({ grado: GRADOS[GRADOS.indexOf(a.grado) + 1] || "Egresado" }).eq("id", a.id)));
    await load();
  });
}

/* ---------- PROFESOR: solo sus cursos asignados ---------- */
let LISTA = [];
async function prof() {
  const { data } = await SB.from("asignaciones").select("*").eq("profesor_id", ME.id).order("grado");
  if (!data || !data.length) { $("view").innerHTML = '<h2 class="h3">Registro de notas</h2><p class="text-mut">Aún no tienes cursos asignados. Pide al administrador que te los asigne.</p>'; return; }
  $("view").innerHTML = PTABS("n") + `<h2 class="h3 mb-3">Registro de notas</h2><div class="row g-2 mb-3">
   <div class="col-md-8"><select id="pa" class="form-select">${data.map(s => `<option value="${s.curso}|${s.grado}">${s.curso} · ${s.grado}</option>`).join("")}</select></div>
   <div class="col-md-4"><select id="pb" class="form-select">${Array.from({ length: CFG.bimestres }, (_, i) => `<option value="${i + 1}">Bimestre ${i + 1}</option>`).join("")}</select></div></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>ID</th><th>Estudiante</th><th style="width:140px">Nota (0-${CFG.notaMax})</th></tr></thead><tbody id="tb"></tbody></table></div>
   <button class="btn btn-gold" onclick="guardarNotas()">Guardar notas</button> <span id="gok" class="text-success ms-2"></span>`;
  ["pa", "pb"].forEach(i => $(i).onchange = cargar); cargar();
}
async function cargar() {
  $("gok").textContent = ""; const [c, g] = $("pa").value.split("|");
  const { data: al } = await SB.from("perfiles").select("id,codigo,nombres,apellidos").eq("rol", "estudiante").eq("grado", g).order("apellidos");
  LISTA = al || [];
  const { data: ns } = LISTA.length ? await SB.from("notas").select("alumno_id,nota").eq("curso", c).eq("bimestre", +$("pb").value).in("alumno_id", LISTA.map(a => a.id)) : { data: [] };
  const m = Object.fromEntries((ns || []).map(n => [n.alumno_id, n.nota]));
  $("tb").innerHTML = LISTA.map(a => `<tr><td>${a.codigo}</td><td>${a.apellidos}, ${a.nombres}</td>
   <td><input type="number" step="0.5" min="0" max="${CFG.notaMax}" class="form-control nota" data-id="${a.id}" value="${m[a.id] ?? ""}"></td></tr>`).join("") || `<tr><td colspan="3" class="text-mut">No hay estudiantes en este grado.</td></tr>`;
}
async function guardarNotas() {
  const c = $("pa").value.split("|")[0], b = +$("pb").value, up = [], del = []; let bad = false;
  document.querySelectorAll(".nota").forEach(i => {
    if (i.value === "") return del.push(i.dataset.id);
    const n = +i.value; if (n < 0 || n > CFG.notaMax) bad = true; else up.push({ alumno_id: i.dataset.id, curso: c, bimestre: b, nota: n });
  });
  if (bad) return alert(`Las notas deben estar entre 0 y ${CFG.notaMax}.`);
  const r = up.length ? await SB.from("notas").upsert(up, { onConflict: "alumno_id,curso,bimestre" }) : {};
  if (del.length) await SB.from("notas").delete().eq("curso", c).eq("bimestre", b).in("alumno_id", del);
  $("gok").textContent = r.error ? "Error: " + r.error.message : "Notas guardadas.";
}

/* ---------- ESTUDIANTE / FAMILIA ---------- */
async function alumno() {
  const { data } = await SB.from("notas").select("curso,bimestre,nota").eq("alumno_id", ME.id);
  const { data: asd } = await SB.from("asistencia").select("curso,estado").eq("alumno_id", ME.id);
  const N = {}; (data || []).forEach(n => N[n.curso + "|" + n.bimestre] = +n.nota);
  const cab = Array.from({ length: CFG.bimestres }, (_, i) => `<th>B${i + 1}</th>`).join("");
  const filas = CFG.cursos.map(c => {
    const ns = Array.from({ length: CFG.bimestres }, (_, i) => N[c + "|" + (i + 1)]);
    const v = ns.filter(x => x !== undefined), p = v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "-";
    return `<tr><td>${c}</td>${ns.map(n => `<td class="${n < 11 ? "text-danger" : ""}">${n ?? "-"}</td>`).join("")}<td><b>${p}</b></td></tr>`;
  }).join("");
  const A = {}; (asd || []).forEach(r => { (A[r.curso] ??= { P: 0, T: 0, F: 0 })[r.estado]++; });
  const asTabla = `<div class="table-responsive"><table class="table"><thead><tr><th>Curso</th><th>Presente</th><th>Tardanza</th><th>Falta</th><th>Asistencia</th></tr></thead><tbody>${CFG.cursos.map(c => { const r = A[c]; if (!r) return `<tr><td>${c}</td><td colspan="4" class="text-mut">Sin registros</td></tr>`; const t = r.P + r.T + r.F; return `<tr><td>${c}</td><td>${r.P}</td><td>${r.T}</td><td>${r.F}</td><td><b>${Math.round((r.P + r.T) / t * 100)}%</b></td></tr>`; }).join("")}</tbody></table></div>`;
  LIB = { N, A };
  $("view").innerHTML = `<div class="d-flex justify-content-between mb-3"><div><h2 class="h3 mb-0">${ME.apellidos}, ${ME.nombres}</h2><span class="text-mut">${ME.grado} ${ME.seccion} · ID ${ME.codigo}</span></div>
   <button class="btn btn-gold no-print align-self-start" onclick="libretaPDF()">Descargar libreta (PDF)</button></div>
   <div class="table-responsive"><table class="table"><thead><tr><th>Curso</th>${cab}<th>Promedio</th></tr></thead><tbody>${filas}</tbody></table></div>
   <h3 class="h5 mt-4">Asistencia</h3>${asTabla}`;
}

/* ---------- ADMIN: pestañas, profesores, asignaciones, claves ---------- */
const TABS = a => `<div class="mb-3 d-flex gap-2"><button class="btn btn-sm ${a === "e" ? "btn-gold" : "btn-line"}" onclick="admin()">Estudiantes</button><button class="btn btn-sm ${a === "p" ? "btn-gold" : "btn-line"}" onclick="profesores()">Profesores</button><button class="btn btn-sm ${a === "s" ? "btn-gold" : "btn-line"}" onclick="solicitudes()">Solicitudes</button><button class="btn btn-sm ${a === "c" ? "btn-gold" : "btn-line"}" onclick="catalogo()">Cursos y grados</button></div>`;
let PRO = [];
async function profesores() {
  $("view").innerHTML = TABS("p") + `<div class="d-flex justify-content-between mb-3"><h2 class="h3">Profesores</h2><button class="btn btn-gold" onclick="formProf()">+ Registrar</button></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>ID</th><th>Profesor</th><th>Cursos asignados</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  await cargarProf();
}
async function cargarProf() {
  const [p, a] = await Promise.all([SB.from("perfiles").select("*").eq("rol", "profesor").order("apellidos"), SB.from("asignaciones").select("*").order("grado")]);
  PRO = p.data || []; const AS = a.data || [];
  $("tb").innerHTML = PRO.map(x => `<tr><td>${x.codigo}</td><td>${x.apellidos}, ${x.nombres}${x.activo ? "" : ' <span class="badge bg-secondary">inactivo</span>'}</td>
   <td class="small">${AS.filter(s => s.profesor_id === x.id).map(s => `${s.curso} · ${s.grado}`).join("<br>") || '<span class="text-mut">Sin asignaciones</span>'}</td>
   <td class="text-end text-nowrap"><button class="btn btn-sm btn-gold" onclick="asignar('${x.id}')">Asignar</button>
   <button class="btn btn-sm btn-line" onclick="formProf('${x.id}')">Editar</button>
   <button class="btn btn-sm btn-line" onclick="clave('${x.id}')">Contraseña</button>
   <button class="btn btn-sm btn-line" onclick="activar('${x.id}')">${x.activo ? "Desactivar" : "Activar"}</button>
   <button class="btn btn-sm btn-outline-danger" onclick="borrarProf('${x.id}')">Eliminar</button></td></tr>`).join("") || `<tr><td colspan="4" class="text-mut">No hay profesores. Usa "+ Registrar" para añadir el primero.</td></tr>`;
}
function formProf(id) {
  const a = PRO.find(x => x.id === id) || {};
  const f = (k, l) => `<div class="col-6"><label class="form-label">${l}</label><input class="form-control" id="f_${k}" value="${a[k] || ""}"></div>`;
  modal(id ? "Editar profesor" : "Registrar profesor", `<div class="row g-2">${f("nombres", "Nombres")}${f("apellidos", "Apellidos")}${f("dni", "DNI")}${f("telefono", "Teléfono")}<div class="col-12"><label class="form-label">Correo (opcional)</label><input class="form-control" id="f_correo" value="${a.correo || ""}"></div></div>`, async () => {
    const v = {}; ["nombres", "apellidos", "dni", "telefono", "correo"].forEach(k => v[k] = $("f_" + k).value.trim() || null);
    if (!v.nombres || !v.apellidos) { alert("Escribe nombres y apellidos."); return false; }
    if (id) { const { error } = await SB.from("perfiles").update(v).eq("id", id); if (error) { alert("Error: " + error.message); return false; } }
    else {
      const r = await usuarios({ accion: "crear", rol: "profesor", datos: v }); if (!r) return false;
      await cargarProf();
      setTimeout(() => modal("Profesor registrado", `<p>Entrega estos datos al profesor:</p><div class="card-d gold fs-5">ID: <b>${r.codigo}</b><br>Contraseña: <b>${r.pw}</b></div><p class="text-mut small mt-2">Anótalos ahora: la contraseña no se vuelve a mostrar.</p>`), 450);
      return;
    }
    await cargarProf();
  });
}
async function asignar(id) {
  const { data } = await SB.from("asignaciones").select("*").eq("profesor_id", id).order("grado");
  const p = PRO.find(x => x.id === id);
  modal("Cursos de " + p.nombres, `<ul class="list-unstyled">${(data || []).map(s => `<li class="d-flex justify-content-between align-items-center border-bottom border-secondary py-1">${s.curso} · ${s.grado}<button class="btn btn-sm btn-outline-danger" onclick="delAsg(${s.id},'${id}')">Quitar</button></li>`).join("") || '<li class="text-mut">Aún sin cursos.</li>'}</ul>
   <div class="row g-2"><div class="col-6"><select id="ac" class="form-select">${opts(CFG.cursos)}</select></div><div class="col-6"><select id="ag" class="form-select">${opts(GRADOS)}</select></div></div>
   <button class="btn btn-gold mt-2" onclick="addAsg('${id}')">Agregar</button>`);
}
async function addAsg(id) { const { error } = await SB.from("asignaciones").insert({ profesor_id: id, curso: $("ac").value, grado: $("ag").value }); if (error && error.code !== "23505") alert(error.message); await asignar(id); await cargarProf(); }
async function delAsg(aid, id) { await SB.from("asignaciones").delete().eq("id", aid); await asignar(id); await cargarProf(); }
async function activar(id) { const x = PRO.find(p => p.id === id); await SB.from("perfiles").update({ activo: !x.activo }).eq("id", id); await cargarProf(); }
function borrarProf(id) {
  modal("Eliminar profesor", "<p>Se borrarán su cuenta y sus asignaciones. Las notas ya subidas se conservan.</p>", async () => { if (!(await usuarios({ accion: "eliminar", id }))) return false; await cargarProf(); });
}
function clave(id) {
  const x = [...ALU, ...PRO].find(a => a.id === id);
  modal("Nueva contraseña", `<p>Se generará una contraseña nueva para ${x.nombres} ${x.apellidos} (ID ${x.codigo}). La anterior dejará de funcionar.</p>`, async () => {
    const r = await usuarios({ accion: "clave", id }); if (!r) return false;
    setTimeout(() => modal("Contraseña nueva", `<div class="card-d gold fs-5">ID: <b>${x.codigo}</b><br>Contraseña: <b>${r.pw}</b></div><p class="text-mut small mt-2">Anótala ahora: no se vuelve a mostrar.</p>`), 450);
  });
}

/* ---------- PROFESOR: asistencia ---------- */
const PTABS = a => `<div class="mb-3 d-flex gap-2"><button class="btn btn-sm ${a === "n" ? "btn-gold" : "btn-line"}" onclick="prof()">Notas</button><button class="btn btn-sm ${a === "a" ? "btn-gold" : "btn-line"}" onclick="asist()">Asistencia</button></div>`;
async function asist() {
  const { data } = await SB.from("asignaciones").select("*").eq("profesor_id", ME.id).order("grado");
  if (!data || !data.length) { $("view").innerHTML = PTABS("a") + '<p class="text-mut">Aún no tienes cursos asignados. Pide al administrador que te los asigne.</p>'; return; }
  $("view").innerHTML = PTABS("a") + `<h2 class="h3 mb-3">Asistencia</h2><div class="row g-2 mb-3">
   <div class="col-md-7"><select id="pa" class="form-select">${data.map(s => `<option value="${s.curso}|${s.grado}">${s.curso} · ${s.grado}</option>`).join("")}</select></div>
   <div class="col-md-5"><input id="pf" type="date" class="form-control" value="${new Date().toLocaleDateString("en-CA")}"></div></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>Estudiante</th><th>Estado</th></tr></thead><tbody id="tb"></tbody></table></div>
   <button class="btn btn-gold" onclick="guardarAs()">Guardar asistencia</button> <span id="gok" class="text-success ms-2"></span>`;
  $("pa").onchange = $("pf").onchange = cargarAs; cargarAs();
}
async function cargarAs() {
  $("gok").textContent = ""; const [c, g] = $("pa").value.split("|");
  const { data: al } = await SB.from("perfiles").select("id,nombres,apellidos").eq("rol", "estudiante").eq("grado", g).order("apellidos");
  LISTA = al || [];
  const { data: rs } = LISTA.length ? await SB.from("asistencia").select("alumno_id,estado").eq("curso", c).eq("fecha", $("pf").value).in("alumno_id", LISTA.map(a => a.id)) : { data: [] };
  const m = Object.fromEntries((rs || []).map(r => [r.alumno_id, r.estado]));
  const op = (a, v, t, k) => `<input type="radio" class="btn-check" name="a${a.id}" id="${v}${a.id}" value="${v}" ${(m[a.id] || "P") === v ? "checked" : ""}><label class="btn btn-sm btn-outline-${k}" for="${v}${a.id}">${t}</label>`;
  $("tb").innerHTML = LISTA.map(a => `<tr><td>${a.apellidos}, ${a.nombres}</td><td><div class="btn-group">${op(a, "P", "Presente", "success")}${op(a, "T", "Tardanza", "warning")}${op(a, "F", "Falta", "danger")}</div></td></tr>`).join("") || `<tr><td colspan="2" class="text-mut">No hay estudiantes en este grado.</td></tr>`;
}
async function guardarAs() {
  const c = $("pa").value.split("|")[0], f = $("pf").value;
  if (!f) return alert("Elige una fecha.");
  const rows = LISTA.map(a => ({ alumno_id: a.id, curso: c, fecha: f, estado: document.querySelector(`input[name="a${a.id}"]:checked`)?.value || "P" }));
  if (!rows.length) return;
  const { error } = await SB.from("asistencia").upsert(rows, { onConflict: "alumno_id,curso,fecha" });
  $("gok").textContent = error ? "Error: " + error.message : "Asistencia guardada.";
}

/* ---------- LIBRETA EN PDF ---------- */
let LIB;
function libretaPDF() {
  const { jsPDF } = window.jspdf, d = new jsPDF(), oro = [160, 125, 40], bim = CFG.bimestres;
  d.setFont("times", "bold"); d.setFontSize(24); d.setTextColor(...oro); d.text(CFG.colegio, 14, 20);
  d.setFont("helvetica", "normal"); d.setFontSize(10); d.setTextColor(100); d.text(CFG.lema, 14, 26);
  d.setDrawColor(...oro); d.setLineWidth(0.8); d.line(14, 30, 196, 30);
  d.setFont("helvetica", "bold"); d.setFontSize(14); d.setTextColor(20); d.text("Libreta de notas " + new Date().getFullYear(), 14, 40);
  d.setFont("helvetica", "normal"); d.setFontSize(11);
  d.text(`Estudiante: ${ME.apellidos}, ${ME.nombres}`, 14, 48);
  d.text(`Grado: ${ME.grado} ${ME.seccion}        ID: ${ME.codigo}`, 14, 54);
  const proms = [];
  const filas = CFG.cursos.map(c => {
    const ns = Array.from({ length: bim }, (_, i) => LIB.N[c + "|" + (i + 1)]), v = ns.filter(x => x !== undefined);
    const p = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; if (p !== null) proms.push(p);
    return [c, ...ns.map(n => n ?? "-"), p === null ? "-" : p.toFixed(1)];
  });
  d.autoTable({
    startY: 60, head: [["Curso", ...Array.from({ length: bim }, (_, i) => "B" + (i + 1)), "Promedio"]], body: filas,
    headStyles: { fillColor: oro, textColor: 255 }, styles: { fontSize: 10 }, columnStyles: { 0: { cellWidth: 70 } },
    didParseCell: h => { if (h.section === "body" && h.column.index > 0 && +h.cell.raw < 11 && h.cell.raw !== "-") h.cell.styles.textColor = [200, 40, 40]; }
  });
  let y = d.lastAutoTable.finalY + 8;
  if (proms.length) { d.setFont("helvetica", "bold"); d.text("Promedio general: " + (proms.reduce((a, b) => a + b, 0) / proms.length).toFixed(1), 14, y); y += 10; }
  d.setFont("helvetica", "bold"); d.setFontSize(12); d.text("Asistencia", 14, y);
  const asi = CFG.cursos.map(c => { const r = LIB.A[c]; if (!r) return [c, "-", "-", "-", "-"]; const t = r.P + r.T + r.F; return [c, r.P, r.T, r.F, Math.round((r.P + r.T) / t * 100) + "%"]; });
  d.autoTable({ startY: y + 3, head: [["Curso", "Presente", "Tardanza", "Falta", "Asistencia"]], body: asi, headStyles: { fillColor: oro, textColor: 255 }, styles: { fontSize: 10 }, columnStyles: { 0: { cellWidth: 70 } } });
  d.setFont("helvetica", "normal"); d.setFontSize(9); d.setTextColor(120);
  d.text("Emitida el " + new Date().toLocaleDateString("es-PE"), 14, 280);
  d.text(`© ${new Date().getFullYear()} ${CFG.empresa}. Todos los derechos reservados.`, 196, 280, { align: "right" });
  d.save(`Libreta_${ME.codigo}.pdf`);
}

/* ---------- ADMIN: solicitudes de admisión ---------- */
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
async function solicitudes() {
  $("view").innerHTML = TABS("s") + `<h2 class="h3 mb-3">Solicitudes de admisión</h2>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>Fecha</th><th>Apoderado</th><th>Teléfono</th><th>Postulante</th><th>Grado</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  await cargarSol();
}
async function cargarSol() {
  const { data, error } = await SB.from("solicitudes").select("*").order("creado", { ascending: false });
  if (error) return alert("No se pudo cargar: " + error.message);
  $("tb").innerHTML = data.map(r => `<tr class="${r.atendida ? "opacity-50" : ""}"><td>${new Date(r.creado).toLocaleDateString("es-PE")}</td><td>${esc(r.apoderado)}</td>
   <td><a href="tel:${esc(r.telefono)}">${esc(r.telefono)}</a></td><td>${esc(r.postulante)}</td><td>${esc(r.grado)}</td>
   <td class="text-end text-nowrap"><button class="btn btn-sm btn-line" onclick="atender(${r.id},${!r.atendida})">${r.atendida ? "Reabrir" : "Marcar atendida"}</button>
   <button class="btn btn-sm btn-outline-danger" onclick="borrarSol(${r.id})">Eliminar</button></td></tr>`).join("") || `<tr><td colspan="6" class="text-mut">Aún no hay solicitudes. Aparecerán aquí cuando alguien use el formulario de admisión.</td></tr>`;
}
async function atender(id, v) { await SB.from("solicitudes").update({ atendida: v }).eq("id", id); await cargarSol(); }
function borrarSol(id) {
  modal("Eliminar solicitud", "<p>Esta acción no se puede deshacer.</p>", async () => { await SB.from("solicitudes").delete().eq("id", id); await cargarSol(); });
}

/* ---------- ADMIN: cursos y grados ---------- */
let CAT = { cursos: [], grados: [] };
async function catalogo() {
  const bloque = (t, tit, ph, nota) => `<div class="col-lg-6"><h2 class="h4">${tit}</h2><p class="text-mut small">${nota}</p>
   <div class="input-group mb-3"><input id="n_${t}" class="form-control" placeholder="${ph}"><button class="btn btn-gold" onclick="addCat('${t}')">Agregar</button></div><ul class="list-group" id="l_${t}"></ul></div>`;
  $("view").innerHTML = TABS("c") + `<div class="row g-4">${bloque("cursos", "Cursos", "Nuevo curso", "Aparecen al asignar profesores y en las libretas.")}${bloque("grados", "Grados", "Ej.: Primaria 7°", "El orden importa: \"Pasar de año\" mueve a cada estudiante al grado siguiente de esta lista.")}</div>`;
  await dibujarCat();
}
async function dibujarCat() {
  const [c, g] = await Promise.all([SB.from("cursos").select("*").order("orden"), SB.from("grados").select("*").order("orden")]);
  CAT = { cursos: c.data || [], grados: g.data || [] };
  ["cursos", "grados"].forEach(t => {
    $("l_" + t).innerHTML = CAT[t].map((r, i) => `<li class="list-group-item bg-transparent text-light border-secondary d-flex justify-content-between align-items-center">${esc(r.nombre)}
     <span class="text-nowrap">${t === "grados" ? `<button class="btn btn-sm btn-line" ${i === 0 ? "disabled" : ""} onclick="ordenCat(${i},-1)">▲</button> <button class="btn btn-sm btn-line" ${i === CAT[t].length - 1 ? "disabled" : ""} onclick="ordenCat(${i},1)">▼</button> ` : ""}
     <button class="btn btn-sm btn-outline-danger" onclick="delCat('${t}',${r.id})">Eliminar</button></span></li>`).join("");
  });
}
async function addCat(t) {
  const nombre = $("n_" + t).value.trim(); if (!nombre) return;
  const orden = Math.max(0, ...CAT[t].map(r => r.orden)) + 1;
  const { error } = await SB.from(t).insert({ nombre, orden });
  if (error) return alert(error.code === "23505" ? "Ese nombre ya existe." : "Error: " + error.message);
  $("n_" + t).value = ""; await cargarCatalogo(); await dibujarCat();
}
async function ordenCat(i, d) {
  const a = CAT.grados[i], b = CAT.grados[i + d];
  await Promise.all([SB.from("grados").update({ orden: b.orden }).eq("id", a.id), SB.from("grados").update({ orden: a.orden }).eq("id", b.id)]);
  await cargarCatalogo(); await dibujarCat();
}
async function delCat(t, id) {
  const r = CAT[t].find(x => x.id === id), col = t === "cursos" ? "curso" : "grado";
  const q = (tab) => SB.from(tab).select("id", { count: "exact", head: true }).eq(col, r.nombre);
  const rs = await Promise.all((t === "cursos" ? ["notas", "asistencia", "asignaciones"] : ["perfiles", "asignaciones"]).map(q));
  if (rs.some(x => x.count > 0)) return alert(`No se puede eliminar "${r.nombre}" porque ya está en uso (estudiantes, notas, asistencia o asignaciones).`);
  modal("Eliminar", `<p>¿Eliminar "${esc(r.nombre)}"?</p>`, async () => { await SB.from(t).delete().eq("id", id); await cargarCatalogo(); await dibujarCat(); });
}

/* ---------- CAMBIAR MI CONTRASEÑA ---------- */
function cambiarClave() {
  modal("Cambiar contraseña", `<label class="form-label">Contraseña actual</label><input id="c0" type="password" class="form-control mb-2">
   <label class="form-label">Nueva contraseña (mínimo 6 caracteres)</label><input id="c1" type="password" class="form-control mb-2">
   <label class="form-label">Repite la nueva contraseña</label><input id="c2" type="password" class="form-control">`, async () => {
    const a = $("c0").value, b = $("c1").value, c = $("c2").value;
    if (b.length < 6) { alert("La nueva contraseña debe tener al menos 6 caracteres."); return false; }
    if (b !== c) { alert("Las contraseñas nuevas no coinciden."); return false; }
    const { error: e1 } = await SB.auth.signInWithPassword({ email: ME.codigo + "@" + DOMINIO, password: a });
    if (e1) { alert("La contraseña actual es incorrecta."); return false; }
    const { error } = await SB.auth.updateUser({ password: b });
    if (error) { alert("Error: " + error.message); return false; }
    setTimeout(() => modal("Listo", "<p>Tu contraseña se cambió correctamente.</p>"), 450);
  });
}

/* ---------- MI PERFIL (administrador y profesores) ---------- */
const msg = (id, t, ok) => { $(id).className = "small mt-2 " + (ok ? "text-success" : "text-danger"); $(id).textContent = t; };
function pintarAvatar() { const a = $("av"); if (ME.foto) { a.src = ME.foto; a.classList.remove("d-none"); } else a.classList.add("d-none"); }
const volver = () => ({ admin, profesor: prof })[ME.rol]();
function perfil() {
  const ini = esc((ME.nombres[0] || "") + ((ME.apellidos || "")[0] || ""));
  const foto = ME.foto ? `<img class="avatar-lg" src="${esc(ME.foto)}" alt="Foto">` : `<div class="avatar-lg">${ini}</div>`;
  $("view").innerHTML = `<button class="btn btn-sm btn-line mb-3" onclick="volver()">← Volver</button><h2 class="h3 mb-3">Mi perfil</h2><div class="row g-4">
   <div class="col-md-4"><div class="card-d text-center">${foto}<h3 class="h5 mb-1">${esc(ME.nombres + " " + (ME.apellidos || ""))}</h3><span class="badge badge-rol">${esc(ME.rol)}</span>
    <p class="text-mut small mt-2 mb-3">ID: ${esc(ME.codigo)}</p>
    <input type="file" id="ff" accept="image/*" class="d-none" onchange="subirFoto(this)"><button class="btn btn-gold btn-sm" onclick="$('ff').click()">Cambiar foto</button><div id="mf" class="small mt-2"></div></div></div>
   <div class="col-md-8 d-grid gap-4">
    <div class="card-d"><h3 class="h5">Usuario</h3><p class="text-mut small">Puedes ingresar con tu ID (<b>${esc(ME.codigo)}</b>) o con el usuario que elijas aquí. De 3 a 20 caracteres: letras, números, punto, guion o guion bajo.</p>
     <div class="input-group"><input id="pu" class="form-control" maxlength="20" placeholder="Ej.: josue.diaz" value="${esc(ME.usuario || "")}"><button class="btn btn-gold" onclick="guardarCampo('usuario')">Guardar</button></div><div id="mu" class="small mt-2"></div></div>
    <div class="card-d"><h3 class="h5">Correo electrónico</h3><p class="text-mut small">Es tu correo de contacto. No cambia la forma de ingresar.</p>
     <div class="input-group"><input id="pc" type="email" class="form-control" placeholder="correo@ejemplo.com" value="${esc(ME.correo || "")}"><button class="btn btn-gold" onclick="guardarCampo('correo')">Guardar</button></div><div id="mc" class="small mt-2"></div></div>
    <div class="card-d"><h3 class="h5">Contraseña</h3>
     <div class="row g-2"><div class="col-md-4"><input id="p0" type="password" class="form-control" placeholder="Contraseña actual"></div>
      <div class="col-md-4"><input id="p1" type="password" class="form-control" placeholder="Nueva (mín. 6)"></div>
      <div class="col-md-4"><input id="p2" type="password" class="form-control" placeholder="Repite la nueva"></div></div>
     <button class="btn btn-gold mt-3" onclick="cambiarPw()">Cambiar contraseña</button><div id="mp" class="small mt-2"></div></div>
   </div></div>`;
}
async function guardarPerfil(c) {
  const v = { usuario: ME.usuario, foto: ME.foto, correo: ME.correo, ...c };
  const { error } = await SB.rpc("actualizar_mi_perfil", { p_usuario: v.usuario || "", p_foto: v.foto || "", p_correo: v.correo || "" });
  if (error) return error.message;
  Object.assign(ME, { usuario: (v.usuario || "").trim().toLowerCase() || null, foto: v.foto || null, correo: (v.correo || "").trim() || null });
  return null;
}
async function guardarCampo(k) {
  const i = { usuario: "pu", correo: "pc" }[k], m = { usuario: "mu", correo: "mc" }[k];
  const e = await guardarPerfil({ [k]: $(i).value.trim() });
  if (e) return msg(m, e, false);
  $(i).value = ME[k] || ""; msg(m, "Guardado.", true);
}
async function redim(f, n) {
  const b = await createImageBitmap(f, { imageOrientation: "from-image" });
  const s = Math.min(b.width, b.height), c = document.createElement("canvas"); c.width = c.height = n;
  c.getContext("2d").drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, n, n);
  return new Promise(r => c.toBlob(r, "image/jpeg", 0.85));
}
async function subirFoto(inp) {
  const f = inp.files[0]; if (!f) return;
  if (!f.type.startsWith("image/") || f.size > 10e6) return msg("mf", "Elige una imagen de menos de 10 MB.", false);
  msg("mf", "Subiendo…", true);
  try {
    const ruta = `${ME.id}/avatar.jpg`;
    const { error } = await SB.storage.from("fotos").upload(ruta, await redim(f, 256), { upsert: true, contentType: "image/jpeg" });
    if (error) return msg("mf", "Error: " + error.message, false);
    const e = await guardarPerfil({ foto: SB.storage.from("fotos").getPublicUrl(ruta).data.publicUrl + "?v=" + Date.now() });
    if (e) return msg("mf", e, false);
    perfil(); pintarAvatar(); msg("mf", "Foto actualizada.", true);
  } catch (x) { msg("mf", "No se pudo procesar la imagen.", false); }
}
async function cambiarPw() {
  const a = $("p0").value, b = $("p1").value, c = $("p2").value;
  if (b.length < 6) return msg("mp", "La nueva contraseña debe tener al menos 6 caracteres.", false);
  if (b !== c) return msg("mp", "Las contraseñas nuevas no coinciden.", false);
  const { error: e1 } = await SB.auth.signInWithPassword({ email: ME.codigo + "@" + DOMINIO, password: a });
  if (e1) return msg("mp", "La contraseña actual es incorrecta.", false);
  const { error } = await SB.auth.updateUser({ password: b });
  if (error) return msg("mp", error.message, false);
  ["p0", "p1", "p2"].forEach(i => $(i).value = ""); msg("mp", "Contraseña cambiada correctamente.", true);
}
