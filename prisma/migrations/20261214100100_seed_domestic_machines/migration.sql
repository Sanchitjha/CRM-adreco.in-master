-- The company's three domestic heat pumps (5, 7 and 10 kW) with every row of their technical sheets, the same way as the
-- commercial and EVI ones (see 20261212100100_seed_commercial_machines): a machine picked for a quotation brings all of its
-- rows, and typing its capacity finds it. The same data is in src/lib/builtin-machines.ts (a test keeps the two equal).
--
-- Nothing in the catalog is replaced or removed:
--   1. A machine is added only when the catalog has no machine with its model code, none with its name, and no machine of
--      its category and capacity. A catalog that already has them is left as it is.
--   2. A machine that is already there with the same category and capacity, and has no specification yet, gets the
--      specification of its sheet. Its own figures, name, code, prices and anything written on it stay untouched.
-- A new machine starts the way a product made on the new product page does: the company's two year warranty, nothing in
-- stock, active, and no price (the price is typed on the quotation line, or on the product).
--
-- The domestic sheets print no model code, and a model code is required and unique, so each machine is called DOM-<kW>
-- (DOM-5 and so on). It can be changed on the product's edit page.

-- One statement, so that it needs nothing but the right to write to the product table (no scratch table).
WITH "machine" (
  "id", "name", "modelCode", "category", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant", "compressor", "heatExchanger",
  "operatingRange", "specification"
) AS (
  VALUES
  ('builtin-domestic-5', 'Domestic Heat Pump 5 kW', 'DOM-5', 'Domestic Heat Pump', 4.9, 1.34, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 4.9 kW
Power input: 1.34 kW
COP: 3.6
Power supply: 220V/50Hz/1PH
Compressor type/brand: Panasonic
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 1.8 m³/h
Water connection: 20 mm
Sound level: ≤ 50 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 60 kg
Length: 985 mm
Width: 305 mm
Height: 520 mm$adreco_machine$),
  ('builtin-domestic-7', 'Domestic Heat Pump 7 kW', 'DOM-7', 'Domestic Heat Pump', 6.8, 1.87, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 6.8 kW
Power input: 1.87 kW
COP: 3.6
Power supply: 220V/50Hz/1PH
Compressor type/brand: Panasonic
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 3.1 m³/h
Water connection: 20 mm
Sound level: ≤ 50 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 64 kg
Length: 985 mm
Width: 305 mm
Height: 520 mm$adreco_machine$),
  ('builtin-domestic-10', 'Domestic Heat Pump 10 kW', 'DOM-10', 'Domestic Heat Pump', 9.5, 2.61, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 9.5 kW
Power input: 2.61 kW
COP: 3.6
Power supply: 220V/50Hz/1PH
Compressor type/brand: Panasonic
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 6.4 m³/h
Water connection: 20 mm
Sound level: ≤ 50 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 89 kg
Length: 960 mm
Width: 385 mm
Height: 560 mm$adreco_machine$)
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
