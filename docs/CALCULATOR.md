# Калькулятор MEbelON: формулы и допущения

Движок: [`src/features/calculator/engine.ts`](../src/features/calculator/engine.ts). Тесты: [`tests/calculator.test.ts`](../tests/calculator.test.ts). Валюта — TJS, все входные размеры в миллиметрах, расчёт ведётся в метрах.

Калькулятор даёт **прозрачную предварительную оценку** прямоугольного корпусного изделия. Это **не** оптимизация раскроя (nesting) и не точная спецификация фурнитуры: листы резервируются целиком с запасом на отходы, геометрия упрощена. Итоговая цена фиксируется мастером после замера.

## 1. Входные параметры (`CalculatorInput`)

| Параметр | Обозначение | Допустимый диапазон |
| --- | --- | --- |
| `furnitureType` | тип | `wardrobe`, `kitchen`, `cabinet`, `shelving`, `desk` |
| `widthMm` | W, мм | 200…6000 |
| `heightMm` | H, мм | 200…3200 |
| `depthMm` | D, мм | 100…1200 |
| `boardThicknessMm` | t, мм | 8…40 |
| `shelves` | полки, шт. | целое 0…30 |
| `doors` | двери, шт. | целое 0…12 |
| `drawers` | ящики, шт. | целое 0…20 |
| `materialId` | материал плиты | активный материал с `kind = board` |
| `edgeMaterialId` | материал кромки | материал с `kind = edge` (если `edgeBanding = true`) |
| `hardwareTierId` | уровень фурнитуры | один из `config.hardwareTiers` |
| `edgeBanding` | кромкование | да/нет |

Настройки из `calculator_config` дополнительно проверяются: запас плиты 0…100%, запас кромки 0…300%, ставки работы/монтажа 0…1e9, накладные 0…500%, целевая маржа 0…95%. При ошибке возвращается `ok: false`, список кодов ошибок и нулевая цена (цена никогда не показывается при ошибке).

## 2. Геометрия и площадь плиты

Обозначения: `w = widthMm / 1000`, `h = heightMm / 1000`, `d = depthMm / 1000` (метры).

- **Боковины**: `2 · h · d`
- **Верх и низ**: `2 · w · d`
- **Задняя стенка**: `w · h` (учитывается по цене выбранной плиты)
- **Полки**: `shelves · w · d` (полная ширина)
- **Перегородки**: `dividers · h · d`, где перегородки считаются только для `wardrobe` и `kitchen`:
  `dividers = max(0, ceil(doors / 2) − 1)` при `doors > 0`, иначе `0`.
  Пример: 3 двери → 1 перегородка; 5 дверей → 2; для `cabinet`, `shelving`, `desk` → 0.
- **Фасады дверей**: `w · h`, если `doors > 0`, иначе `0` (распашные и раздвижные считаются одинаково по полной площади).
- **Фронты ящиков**: `drawers · drawerColumnWidth · 0.22`, где высота фронта = 22 см.
  `drawerColumnWidth = w / drawerColumns`;
  `drawerColumns = 1`, если `doors <= 0` или `doors ∈ {1, 2}`; `2`, если `doors >= 3`.
- **Короба ящиков**: `drawers · (drawerColumnWidth · d + 2 · d · 0.20 + 2 · drawerColumnWidth · 0.20)` — дно + две боковины высотой 20 см + передняя/задняя планки высотой 20 см.

Итого: `boardAreaM2 = сумма всех составляющих`. Объём: `boardVolumeM3 = boardAreaM2 · t / 1000` (справочно). В результате отдаётся расшифровка по составляющим (`boardAreaBreakdown`), округлённая до 0,01 м².

## 3. Плита: листы и стоимость

- Площадь листа: `sheetAreaM2 = (sheetWidthMm / 1000) · (sheetHeightMm / 1000)`.
- Расход с запасом: `boardConsumptionM2 = boardAreaM2 · (1 + sheetWastePercent / 100)`.
- Листов к закупке: `sheetsRequired = ceil(boardConsumptionM2 / sheetAreaM2)` (при `boardAreaM2 = 0` → 0). Раскрой не оптимизируется.
- Стоимость плиты: `boardCost = sheetsRequired · sheetAreaM2 · pricePerUnit` (цена плиты за м²).

## 4. Кромка

Если `edgeBanding = true`, длина кромки считается по открытым периметрам:

```
rawEdgeLengthM =
    4h                      // боковины
  + 4w                      // верх и низ
  + shelves · 4w            // полки
  + dividers · 4h           // перегородки
  + (doors > 0 ? 2(w + h) : 0)            // фасады дверей
  + drawers · 2 · (drawerColumnWidth + 0.22)  // фронты ящиков
```

- С запасом: `edgeLengthM = rawEdgeLengthM · (1 + edgeWastePercent / 100)`.
- Стоимость: `edgeCost = edgeLengthM · edge.pricePerUnit` (цена за метр).
- Если кромкование выключено: длина, стоимость кромки и работа с кромкой = 0; материал кромки не требуется.

## 5. Фурнитура

Для выбранного уровня (`hardwareTiers`):

```
hardwareCost = doors · perDoor + drawers · perDrawer + shelves · perShelf
```

Уровни по умолчанию: Эконом (90 / 180 / 15), Стандарт (160 / 280 / 20), Премиум (320 / 520 / 30). Ставки и состав уровней настраиваются в админ-панели.

## 6. Работы, накладные, монтаж, себестоимость

- `materialCost = boardCost + edgeCost + hardwareCost`
- `laborCost = boardAreaM2 · laborRatePerM2` (раскрой и сборка)
- `edgeLaborCost = edgeLengthM · edgeBandingRatePerM` (0 без кромкования)
- `overheadBase = materialCost + laborCost + edgeLaborCost`
- `overheadCost = overheadBase · manufacturingOverheadPercent / 100`
- `installationCost = boardAreaM2 · installationRatePerM2 + installationFixed` (доставка и монтаж)
- `productionCost = materialCost + laborCost + edgeLaborCost + overheadCost + installationCost`

## 7. Цена продажи и маржа

Маржа задаётся **долей в цене продажи**, а не наценкой на себестоимость:

```
sellingPrice = productionCost / (1 − targetMarginPercent / 100)
estimatedProfit = sellingPrice − productionCost
actualMarginPercent = estimatedProfit / sellingPrice · 100
```

При целевой марже 25% цена = себестоимость / 0,75; фактическая маржа в результате = 25%. При марже 0% цена равна себестоимости. Маржа 100% запрещена.

Округление: деньги и площади — до 0,01 (`roundMoney`, с `Number.EPSILON`); объём — до 0,0001 м³; площадь листа — до 0,0001 м²; фактическая маржа — до 0,1 п.п.

## 8. Пример (тест «wardrobe sample»)

Шкаф: W = 2000 мм, H = 2400 мм, D = 600 мм, t = 16 мм, 4 полки, 3 двери, 0 ящиков, плита ЛДСП 280 TJS/м² (лист 2800×2070), кромка ПВХ 22 TJS/м, фурнитура «Стандарт», кромкование включено. Нормативы по умолчанию: запас плиты 15%, кромки 10%, работа 220 TJS/м², кромка 25 TJS/м, монтаж 120 TJS/м² + 250 TJS, накладные 12%, маржа 25%.

| Показатель | Значение |
| --- | --- |
| Боковины / верх-низ / задняя стенка | 2,88 / 2,40 / 4,80 м² |
| Полки / перегородки / фасады | 4,80 / 1,44 / 4,80 м² |
| Площадь плиты | **21,12 м²** |
| Листов к закупке | **5** (21,12 × 1,15 = 24,288 м²; лист 5,796 м²) |
| Стоимость плиты | 8 114,40 TJS (5 × 5,796 × 280) |
| Длина кромки | **74,8 м** (сырая 68 м + 10%) |
| Кромка | 1 645,60 TJS |
| Фурнитура | 560 TJS (3 × 160 + 4 × 20) |
| Материалы всего | 10 320,00 TJS |
| Работа | 4 646,40 TJS |
| Работа с кромкой | 1 870,00 TJS |
| Накладные 12% | 2 020,37 TJS |
| Монтаж | 2 784,40 TJS |
| **Полная себестоимость** | **21 641,17 TJS** |
| **Цена продажи (маржа 25%)** | **28 854,89 TJS** |
| Расчётная прибыль | 7 213,72 TJS |

## 9. Опции конструктора

`calculateAccessoriesCost(selectedIds, accessories, {widthMm, heightMm, doors, drawers})`:

| Единица (`unit`) | Формула |
| --- | --- |
| `fixed` | `price` |
| `per_door` | `price × doors` |
| `per_drawer` | `price × drawers` |
| `per_m2` | `price × (widthMm / 1000) × (heightMm / 1000)` — **площадь фасада W × H**, а не всей плиты |

Стоимость опций прибавляется к цене в конструкторе (`useBuilder`): `estimatedPrice = result.sellingPrice + accessoriesCost`. В калькуляторе (вкладка «Расчёт») опции не выбираются и в себестоимость не входят.

## 10. Что НЕ учитывается

- Оптимизация раскроя, обрезки, текстура и направление рисунка плиты.
- Точная спецификация кромки по каждой детали (кромкуется только внешний контур по упрощённой формуле).
- Направляющие, петли, ручки, замки, крепёж сверх ставок `hardwareTiers` (они заложены в `perDoor`/`perDrawer`/`perShelf`).
- Сложные формы: угловые, радиусные, скошенные, Г-образные кухни; антресоли и цоколь отдельно не выделяются.
- Доставка за пределы города, подъём на этаж, демонтаж старой мебели, срочность, брак/переделки.
- Налоги и эквайринг.
- Инфляция и сезонное изменение цен материалов (цены берутся из актуального справочника `materials` на момент расчёта).

При изменении формул обновите этот файл и тесты `tests/calculator.test.ts`; при изменении состава `CalculationResult` обновите `src/types/index.ts`, `emptyResult`, PDF-выгрузку и `tests/calculator.test.ts`.
