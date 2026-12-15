-- The company's 10 kW EVI heat pump (it works down to -25°C), with every row of its technical sheet, the same way as the other
-- five EVI machines (see 20261212100200_seed_evi_machines). The same data is in src/lib/builtin-machines.ts (a test keeps the
-- two equal).
--
-- Nothing in the catalog is replaced or removed:
--   1. A machine is added only when the catalog has no machine with its model code, none with its name, and no machine of
--      its category and capacity. A catalog that already has them is left as it is.
--   2. A machine that is already there with the same category and capacity, and has no specification yet, gets the
--      specification of its sheet. Its own figures, name, code, prices and anything written on it stay untouched.
-- A new machine starts the way a product made on the new product page does: the company's two year warranty, nothing in
-- stock, active, and no price (the price is typed on the quotation line, or on the product).
--
-- This sheet prints its model code (ARC/PW/EVI/10), so the machine has it.

-- One statement, so that it needs nothing but the right to write to the product table (no scratch table).
WITH "machine" (
  "id", "name", "modelCode", "category", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant", "compressor", "heatExchanger",
  "operatingRange", "specification"
) AS (
  VALUES
  ('builtin-evi-10', 'EVI Heat Pump 10 kW', 'ARC/PW/EVI/10', 'EVI Heat Pump', 10.3, 2.7, 3.81, 'R410A', 'SCROLL/GMCC/PANASONIC', 'SHELL AND TUBE', '-25°C to 43°C', $adreco_machine$Heating capacity: 10.3 kW
Power input: 2.7 kW
COP: 3.81
Power supply: 220/1/50
Compressor type/brand: SCROLL/GMCC/PANASONIC
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell and tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four-way valve reverse defrosting
Nominal water flow: 2.1 m³/h
Water connection: 20 mm
Sound level: ≤ 57 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Gross weight: 105 kg
Length: 750 mm
Width: 805 mm
Height: 1165 mm
Nominal test condition: Dry bulb temperature 20 °C, Wet bulb temperature 15 °C, Inlet water temperature 15 °C, Outlet water temperature 55 °C$adreco_machine$)
),
"added" AS (
  INSERT INTO "Product" (
    "id", "name", "modelCode", "category", "isSparePart", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant",
    "compressor", "heatExchanger", "operatingRange", "specification", "warrantyMonths", "stockQty", "active", "createdAt", "updatedAt"
  )
  SELECT
    m."id", m."name", m."modelCode", m."category", false, m."heatingCapacityKw", m."inputPowerKw", m."cop", m."refrigerant",
    m."compressor", m."heatExchanger", m."operatingRange", m."specification", 24, 0, true,
    (now() AT TIME ZONE 'utc'), (now() AT TIME ZONE 'utc')
  FROM "machine" m
  WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE lower(btrim(p."modelCode")) = lower(m."modelCode"))
    AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE lower(btrim(p."name")) = lower(m."name"))
    AND NOT EXISTS (
      SELECT 1 FROM "Product" p
      WHERE NOT p."isSparePart"
        AND lower(btrim(coalesce(p."category", ''))) = lower(m."category")
        AND abs(coalesce(p."heatingCapacityKw", 0) - m."heatingCapacityKw") < 0.005
    )
  ON CONFLICT DO NOTHING
  RETURNING "id"
)
UPDATE "Product" p
SET "specification" = m."specification", "updatedAt" = (now() AT TIME ZONE 'utc')
FROM "machine" m
WHERE (p."specification" IS NULL OR p."specification" ~ '^\s*$')
  AND NOT p."isSparePart"
  AND lower(btrim(coalesce(p."category", ''))) = lower(m."category")
  AND abs(coalesce(p."heatingCapacityKw", 0) - m."heatingCapacityKw") < 0.005;
