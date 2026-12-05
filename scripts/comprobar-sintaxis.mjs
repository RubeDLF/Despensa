// Comprueba la sintaxis de todos los archivos JavaScript como módulos ES.
// Evita publicar un error tonto que deje la app en "Cargando…" (hallazgo H01).
import { execFileSync } from "node:child_process";
import { readdirSync, statSync, mkdtempSync, copyFileSync } from "node:fs";
import { join, extname } from "node:path";
import { tmpdir } from "node:os";

const IGNORAR = new Set(["node_modules", ".git", "docs"]);
const archivos = [];
(function recorrer(dir) {
  for (const n of readdirSync(dir)) {
    if (IGNORAR.has(n)) continue;
    const r = join(dir, n);
    if (statSync(r).isDirectory()) recorrer(r);
    else if ([".js", ".mjs"].includes(extname(n))) archivos.push(r);
  }
})(".");

const tmp = mkdtempSync(join(tmpdir(), "sintaxis-"));
let errores = 0;
for (const f of archivos) {
  // sw.js es un script clásico; el resto son módulos
  const destino = join(tmp, f.replace(/[\\/]/g, "_") + (f.endsWith("sw.js") ? ".cjs" : ".mjs"));
  copyFileSync(f, destino);
  try { execFileSync(process.execPath, ["--check", destino], { stdio: "pipe" }); console.log("OK   " + f); }
  catch (e) { errores++; console.error("FALLO " + f + "\n" + e.stderr.toString()); }
}
if (errores) { console.error(`\n${errores} archivo(s) con errores de sintaxis.`); process.exit(1); }
console.log(`\n${archivos.length} archivos sin errores de sintaxis.`);
