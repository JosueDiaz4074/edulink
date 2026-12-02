const GRADOS = Object.entries(CFG.niveles).flatMap(([n, g]) => g.map(x => `${n} ${x}`));
document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-colegio]").forEach(e => e.textContent = CFG.colegio);
  const f = document.getElementById("ft");
  if (f) f.innerHTML = `© ${new Date().getFullYear()} ${CFG.empresa}. Todos los derechos reservados. ${CFG.colegio} es un producto desarrollado por ${CFG.empresa}.`;
});
