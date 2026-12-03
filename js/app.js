let GRADOS = Object.entries(CFG.niveles).flatMap(([n, g]) => g.map(x => `${n} ${x}`));
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-colegio]").forEach(e => e.textContent = CFG.colegio);
  const f = document.getElementById("ft");
  if (f) f.innerHTML = `© ${new Date().getFullYear()} ${CFG.empresa}. Todos los derechos reservados. ${CFG.colegio} es un producto desarrollado por ${CFG.empresa}.`;
});

// Lee cursos y grados desde Supabase (si no hay datos, usa los de config.js)
async function cargarCatalogo() {
  const [c, g] = await Promise.all([SB.from("cursos").select("nombre").order("orden"), SB.from("grados").select("nombre").order("orden")]);
  if (c.data && c.data.length) CFG.cursos = c.data.map(x => x.nombre);
  if (g.data && g.data.length) GRADOS = g.data.map(x => x.nombre);
}
