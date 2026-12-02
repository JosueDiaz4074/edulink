const S = JSON.parse(sessionStorage.s || "null");
if (!S) location = "login.html";
const $ = id => document.getElementById(id);
const out = () => { sessionStorage.clear(); location = "login.html"; };
$("who").textContent = S.nombres; $("rol").textContent = S.rol;
const M = new bootstrap.Modal("#m"); let okFn = null;
function modal(t, html, ok) { $("mt").textContent = t; $("mb").innerHTML = html; okFn = ok; $("mok").style.display = ok ? "" : "none"; M.show(); }
$("mok").onclick = () => { if (okFn && okFn() !== false) M.hide(); };
const opts = (arr, sel) => arr.map(g => `<option ${g === sel ? "selected" : ""}>${g}</option>`).join("");
const rnd = n => Math.random().toString(36).slice(2, 2 + n);

/* ---------- ADMINISTRADOR ---------- */
function admin() {
  $("view").innerHTML = `<div class="d-flex flex-wrap gap-2 justify-content-between mb-3">
   <h2 class="h3">Estudiantes</h2><div class="d-flex gap-2">
   <input id="q" class="form-control" placeholder="Buscar por nombre, ID o grado">
   <button class="btn btn-line text-nowrap" onclick="promover()">Pasar de año</button>
   <button class="btn btn-gold text-nowrap" onclick="form()">+ Registrar</button></div></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>ID</th><th>Estudiante</th><th>Grado</th><th>Apoderado</th><th></th></tr></thead><tbody id="tb"></tbody></table></div>`;
  $("q").oninput = draw; draw();
}
function draw() {
  const q = $("q").value.toLowerCase();
  const r = getDB().alumnos.filter(a => (a.id + a.nombres + a.apellidos + a.grado).toLowerCase().includes(q));
  $("tb").innerHTML = r.map(a => `<tr><td>${a.id}</td><td>${a.apellidos}, ${a.nombres}</td><td>${a.grado} ${a.seccion}</td><td>${a.apoderado}</td>
   <td class="text-end text-nowrap"><button class="btn btn-sm btn-line" onclick="form('${a.id}')">Editar</button>
   <button class="btn btn-sm btn-line" onclick="mover('${a.id}')">Mover</button>
   <button class="btn btn-sm btn-outline-danger" onclick="borrar('${a.id}')">Eliminar</button></td></tr>`).join("") || `<tr><td colspan="5" class="text-mut">No hay estudiantes. Usa "+ Registrar" para añadir el primero.</td></tr>`;
}
function form(id) {
  const d = getDB(), a = d.alumnos.find(x => x.id === id) || { grado: GRADOS[0], seccion: "A" };
  const f = (k, l, t = "text") => `<div class="col-6"><label class="form-label">${l}</label><input class="form-control" id="f_${k}" type="${t}" value="${a[k] || ""}"></div>`;
  modal(id ? "Editar estudiante" : "Registrar estudiante", `<div class="row g-2">${f("nombres", "Nombres")}${f("apellidos", "Apellidos")}${f("dni", "DNI")}${f("nac", "Nacimiento", "date")}
   <div class="col-6"><label class="form-label">Grado</label><select class="form-select" id="f_grado">${opts(GRADOS, a.grado)}</select></div>
   <div class="col-6"><label class="form-label">Sección</label><select class="form-select" id="f_seccion">${opts(["A", "B", "C"], a.seccion)}</select></div>
   ${f("apoderado", "Apoderado")}${f("tel", "Teléfono")}<div class="col-12"><label class="form-label">Correo (opcional)</label><input class="form-control" id="f_correo" value="${a.correo || ""}"></div></div>`, () => {
    const v = {}; ["nombres", "apellidos", "dni", "nac", "grado", "seccion", "apoderado", "tel", "correo"].forEach(k => v[k] = $("f_" + k).value.trim());
    if (!v.nombres || !v.apellidos) { alert("Escribe nombres y apellidos."); return false; }
    if (id) Object.assign(d.alumnos.find(x => x.id === id), v);
    else {
      const n = Math.max(0, ...d.alumnos.map(x => +x.id.slice(4))) + 1;
      const nuevo = { ...v, id: new Date().getFullYear() + String(n).padStart(3, "0"), pw: rnd(6), rol: "estudiante" };
      d.alumnos.push(nuevo); saveDB(d); draw();
      setTimeout(() => modal("Estudiante registrado", `<p>Entrega estos datos a la familia:</p><div class="card-d gold fs-5">ID: <b>${nuevo.id}</b><br>Contraseña: <b>${nuevo.pw}</b></div>`), 350);
      return;
    }
    saveDB(d); draw();
  });
}
function mover(id) {
  const d = getDB(), a = d.alumnos.find(x => x.id === id);
  modal("Mover de grado", `<p>${a.nombres} ${a.apellidos}</p><select class="form-select" id="ng">${opts([...GRADOS, "Egresado"], a.grado)}</select>`, () => { a.grado = $("ng").value; saveDB(d); draw(); });
}
function borrar(id) {
  modal("Eliminar estudiante", "<p>Se borrarán también sus notas. Esta acción no se puede deshacer.</p>", () => {
    const d = getDB(); d.alumnos = d.alumnos.filter(x => x.id !== id);
    Object.keys(d.notas).filter(k => k.startsWith(id + "|")).forEach(k => delete d.notas[k]); saveDB(d); draw();
  });
}
function promover() {
  modal("Pasar de año", "<p>Todos los estudiantes pasarán al siguiente grado. Los de 5° de secundaria quedarán como egresados.</p>", () => {
    const d = getDB(); d.alumnos.forEach(a => { const i = GRADOS.indexOf(a.grado); if (i >= 0) a.grado = GRADOS[i + 1] || "Egresado"; }); saveDB(d); draw();
  });
}

/* ---------- PROFESOR ---------- */
function prof() {
  $("view").innerHTML = `<h2 class="h3 mb-3">Registro de notas</h2><div class="row g-2 mb-3">
   <div class="col-md-4"><select id="pg" class="form-select">${opts(GRADOS)}</select></div>
   <div class="col-md-4"><select id="pc" class="form-select">${opts(CFG.cursos)}</select></div>
   <div class="col-md-4"><select id="pb" class="form-select">${Array.from({ length: CFG.bimestres }, (_, i) => `<option value="${i + 1}">Bimestre ${i + 1}</option>`).join("")}</select></div></div>
   <div class="table-responsive"><table class="table align-middle"><thead><tr><th>ID</th><th>Estudiante</th><th style="width:140px">Nota (0-${CFG.notaMax})</th></tr></thead><tbody id="tb"></tbody></table></div>
   <button class="btn btn-gold" onclick="guardarNotas()">Guardar notas</button> <span id="gok" class="text-success ms-2"></span>`;
  ["pg", "pc", "pb"].forEach(i => $(i).onchange = cargar); cargar();
}
function cargar() {
  const d = getDB(); $("gok").textContent = "";
  $("tb").innerHTML = d.alumnos.filter(a => a.grado === $("pg").value).map(a => `<tr><td>${a.id}</td><td>${a.apellidos}, ${a.nombres}</td>
   <td><input type="number" min="0" max="${CFG.notaMax}" class="form-control nota" data-id="${a.id}" value="${d.notas[`${a.id}|${$("pc").value}|${$("pb").value}`] ?? ""}"></td></tr>`).join("") || `<tr><td colspan="3" class="text-mut">No hay estudiantes en este grado.</td></tr>`;
}
function guardarNotas() {
  const d = getDB(); let bad = false;
  document.querySelectorAll(".nota").forEach(i => {
    const k = `${i.dataset.id}|${$("pc").value}|${$("pb").value}`;
    if (i.value === "") return delete d.notas[k];
    const n = +i.value; if (n < 0 || n > CFG.notaMax) bad = true; else d.notas[k] = n;
  });
  if (bad) return alert(`Las notas deben estar entre 0 y ${CFG.notaMax}.`);
  saveDB(d); $("gok").textContent = "Notas guardadas.";
}

/* ---------- ESTUDIANTE / FAMILIA ---------- */
function alumno() {
  const d = getDB(), cab = Array.from({ length: CFG.bimestres }, (_, i) => `<th>B${i + 1}</th>`).join("");
  const filas = CFG.cursos.map(c => {
    const ns = Array.from({ length: CFG.bimestres }, (_, i) => d.notas[`${S.id}|${c}|${i + 1}`]);
    const v = ns.filter(x => x !== undefined), p = v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "-";
    return `<tr><td>${c}</td>${ns.map(n => `<td class="${n < 11 ? "text-danger" : ""}">${n ?? "-"}</td>`).join("")}<td><b>${p}</b></td></tr>`;
  }).join("");
  $("view").innerHTML = `<div class="d-flex justify-content-between mb-3"><div><h2 class="h3 mb-0">${S.apellidos}, ${S.nombres}</h2><span class="text-mut">${S.grado} ${S.seccion} · ID ${S.id}</span></div>
   <button class="btn btn-gold no-print align-self-start" onclick="print()">Descargar libreta (PDF)</button></div>
   <div class="table-responsive"><table class="table"><thead><tr><th>Curso</th>${cab}<th>Promedio</th></tr></thead><tbody>${filas}</tbody></table></div>
   <p class="text-mut small no-print">En el cuadro de impresión elige "Guardar como PDF".</p>`;
}
({ admin, profesor: prof, estudiante: alumno })[S.rol]();
