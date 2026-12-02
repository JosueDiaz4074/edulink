const GRADOS = Object.entries(CFG.niveles).flatMap(([n, g]) => g.map(x => `${n} ${x}`));
const KEY = "edulink_db";
function getDB() {
  let d = JSON.parse(localStorage.getItem(KEY) || "null");
  if (!d) {
    const al = (id, pw, n, a, g) => ({ id, pw, nombres: n, apellidos: a, dni: "7" + Math.floor(1e6 + Math.random() * 9e6), nac: "2014-05-10", grado: g, seccion: "A", apoderado: "Apoderado " + a, tel: "999 888 777", correo: "", rol: "estudiante" });
    d = {
      staff: [{ id: "admin", pw: "admin123", nombres: "Administrador", rol: "admin" }, { id: "prof01", pw: "prof123", nombres: "Prof. Carla Ríos", rol: "profesor" }],
      alumnos: [al("2026001", "luc123", "Lucía", "Torres", "Primaria 3°"), al("2026002", "die456", "Diego", "Quispe", "Primaria 3°"), al("2026003", "val789", "Valeria", "Soto", "Secundaria 2°")],
      notas: {}, solicitudes: []
    };
    saveDB(d);
  }
  return d;
}
const saveDB = d => localStorage.setItem(KEY, JSON.stringify(d));
function login(id, pw) {
  const d = getDB();
  const u = d.staff.find(x => x.id === id && x.pw === pw) || d.alumnos.find(x => x.id === id && x.pw === pw);
  if (u) sessionStorage.s = JSON.stringify(u);
  return u;
}
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-colegio]").forEach(e => e.textContent = CFG.colegio);
  const f = document.getElementById("ft");
  if (f) f.innerHTML = `© ${new Date().getFullYear()} ${CFG.empresa}. Todos los derechos reservados. ${CFG.colegio} es un producto desarrollado por ${CFG.empresa}.`;
});
