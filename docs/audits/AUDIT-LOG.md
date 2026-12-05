# Registro de auditorías — Nuestra Despensa

Historial de auditorías periódicas del proyecto. Cada entrada resume la auditoría y enlaza al informe completo.
Severidades: Crítica / Alta / Media / Baja. Notas de 1 a 10.

| Fecha | Commit | Arq. | Código | Seg./Rend. | Func. | Diseño | Crít. | Alta | Media | Baja | Abiertos | Cerrados | Informe |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-05 | `7d52bdc` | 6 | 5 | 7 | 6 | 6 | 0 | 2 | 9 | 13 | 24 | 0 | [AUDIT-2026-12-05.md](AUDIT-2026-12-05.md) |
| 2026-12-05 (plan aplicado) | `ba8141f` | — | — | — | — | — | 0 | 1 (parcial) | 6 | 11 | 17 + 1 parcial | 6 | [AUDIT-2026-12-05.md §0](AUDIT-2026-12-05.md) |

## 2026-12-05 · Primera auditoría
- **Hallazgos abiertos (24):** H01–H24.
  - Altas: H01 (sin comprobación antes de publicar) y H02 (precio manual sobrescrito).
- **Cerrados:** ninguno, porque es la primera auditoría.
- **Pendiente de verificar en dispositivo:** H21 (altura en iPhone), H22 (arranque sin conexión) y H03 (avisos sin conexión).

## 2026-12-05 · Aplicación del bloque "Esta semana"
- **Cerrados (6):**
  - H02 (`ae34432`).
  - H03 y H04 (`7c43295`). H03 sin verificar en dispositivo.
  - H11 (`da4a6fe`).
  - H14 y H15 (`ba8141f`).
- **Parcial (1):** H01 (`fedd5c6`). Hay comprobación y tests en CI, pero falta que un fallo bloquee la publicación (cambiar el origen de Pages a Actions, pendiente de confirmación).
- **Siguen abiertos (17):**
  - Media: H05, H06, H07, H08, H09, H10.
  - Baja: H12, H13, H16, H17, H18, H19, H20, H21, H22, H23, H24.
- **Resultado final:** sintaxis OK en 12 de 12 archivos JS; 9 de 9 tests superados en local y en GitHub Actions. Linter: no hay.
