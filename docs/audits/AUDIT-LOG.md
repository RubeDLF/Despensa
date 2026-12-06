# Registro de auditorías — Nuestra Despensa

Historial de auditorías periódicas del proyecto. Cada entrada resume la auditoría y enlaza al informe completo.
Severidades: Crítica / Alta / Media / Baja. Notas de 1 a 10.

| Fecha | Commit | Arq. | Código | Seg./Rend. | Func. | Diseño | Crít. | Alta | Media | Baja | Abiertos | Cerrados | Informe |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 2026-12-05 | `7d52bdc` | 6 | 5 | 7 | 6 | 6 | 0 | 2 | 9 | 13 | 24 | 0 | [AUDIT-2026-12-05.md](AUDIT-2026-12-05.md) |
| 2026-12-05 (plan aplicado) | `265aba1` | — | — | — | — | — | 0 | 0 | 6 | 10 | 16 | 8 | [AUDIT-2026-12-05.md §0](AUDIT-2026-12-05.md) |
| 2026-12-05 (este mes, lotes 2, 3 y 1) | `509eb62` | — | — | — | — | — | 0 | 0 | 2 | 10 | 12 | 12 | [AUDIT-2026-12-05.md §0.1](AUDIT-2026-12-05.md) |

## 2026-12-05 · Primera auditoría
- **Hallazgos abiertos (24):** H01–H24.
  - Altas: H01 (sin comprobación antes de publicar) y H02 (precio manual sobrescrito).
- **Cerrados:** ninguno, porque es la primera auditoría.
- **Pendiente de verificar en dispositivo:** H21 (altura en iPhone), H22 (arranque sin conexión) y H03 (avisos sin conexión).

## 2026-12-05 · Aplicación del bloque "Esta semana"
- **Cerrados (7):**
  - H01 (`fedd5c6`, `747122c`): solo se publica si pasan la comprobación y las pruebas.
  - H02 (`ae34432`).
  - H03 y H04 (`7c43295`). H03 sin verificar en dispositivo.
  - H11 (`da4a6fe`).
  - H14 y H15 (`ba8141f`).
- **Siguen abiertos (16):**
  - Media: H05, H06, H07, H08, H09, H10.
  - Baja: H12, H13, H16, H17, H18, H19, H20, H22, H23, H24.
- **Cerrado tras verificar (1):** H21 (`265aba1`). Barra de estado sólida; el usuario confirmó en el iPhone que la franja gris ha desaparecido.
- **Resultado final:** sintaxis OK en 12 de 12 archivos JS; 10 de 10 tests superados en local y en GitHub Actions. Linter: no hay.

## 2026-12-05 · Bloque "Este mes": lotes 2, 3 y 1
- **Cerrados (4):** H06 (`285c2c3`), H07 y H08 (`f0f4127`), H05 (`509eb62`). H05 sin verificar en un Android real.
- **Siguen abiertos (12):**
  - Media: H09, H10.
  - Baja: H12, H13, H16, H17, H18, H19, H20, H22, H23, H24.
- **Pendientes de aprobación:** lote 4 (H10, H16) y lote 5 (H13).
- **Resultado final:** sintaxis OK en 15 de 15 archivos JS; 17 de 17 tests superados en local.

## 2026-12-06 · Regresión de H05
- Borrar un producto desde su ficha no hacía nada (lo detectó el usuario). Corregido en `972cc20`, con un test nuevo que falla con `509eb62`.
- **Resultado:** 19 de 19 tests superados en local y en GitHub Actions.
