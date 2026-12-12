-- The company's five EVI heat pumps (36, 53, 86, 108 and 172 kW; they work down to -25°C) with every row of their technical
-- sheets, the same way as the commercial ones (see 20261212100100_seed_commercial_machines): a machine picked for a quotation
-- brings all of its rows, and typing its capacity finds it. The same data is in src/lib/builtin-machines.ts (a test keeps the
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
-- The EVI sheets print no model code, and a model code is required and unique, so each machine is called EVI-<kW> (EVI-36
-- and so on). It can be changed on the product's edit page.

-- One statement, so that it needs nothing but the right to write to the product table (no scratch table).
WITH "machine" (
  "id", "name", "modelCode", "category", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant", "compressor", "heatExchanger",
  "operatingRange", "specification"
) AS (
  VALUES
  ('builtin-evi-36', 'EVI Heat Pump 36 kW', 'EVI-36', 'EVI Heat Pump', 36, 9.1, 3.9, 'R410A/2500g*2', 'Copeland', 'Shell in Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 36 kW
Power input: 9.1 kW
COP: 3.9
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A/2500g*2
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 6.11 m³/h
Water connection: 40 mm
Sound level: ≤ 60 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Net weight: 257 kg
Length: 1480 mm
Width: 917 mm
Height: 1070 mm$adreco_machine$),
  ('builtin-evi-53', 'EVI Heat Pump 53 kW', 'EVI-53', 'EVI Heat Pump', 53, 12.8, 4.1, 'R410A/7000g', 'Copeland', 'Shell in Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 53 kW
Power input: 12.8 kW
COP: 4.1
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A/7000g
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 9.03 m³/h
Water connection: 40 mm
Sound level: ≤ 60 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Net weight: 420 kg
Length: 1020 mm
Width: 980 mm
Height: 1870 mm$adreco_machine$),
  ('builtin-evi-86', 'EVI Heat Pump 86 kW', 'EVI-86', 'EVI Heat Pump', 86, 20.98, 4.1, 'R410A/6500g*2', 'Copeland', 'Shell in Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 86 kW
Power input: 20.98 kW
COP: 4.1
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A/6500g*2
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 14.79 m³/h
Water connection: 65 mm flange
Sound level: ≤ 62 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Net weight: 590 kg
Length: 2080 mm
Width: 1000 mm
Height: 1900 mm$adreco_machine$),
  ('builtin-evi-108', 'EVI Heat Pump 108 kW', 'EVI-108', 'EVI Heat Pump', 108, 26.34, 4.1, 'R410A/7000g*2', 'Copeland', 'Shell in Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 108 kW
Power input: 26.34 kW
COP: 4.1
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A/7000g*2
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 18.58 m³/h
Water connection: 65 mm flange
Sound level: ≤ 62 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Net weight: 638 kg
Length: 2080 mm
Width: 1000 mm
Height: 1900 mm$adreco_machine$),
  ('builtin-evi-172', 'EVI Heat Pump 172 kW', 'EVI-172', 'EVI Heat Pump', 172, 41.95, 4.1, 'R410A/7000g*4', 'Copeland', 'Shell in Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 172 kW
Power input: 41.95 kW
COP: 4.1
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 4
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A/7000g*4
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 29.58 m³/h
Water connection: 65 mm flange
Sound level: ≤ 69 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -25°C to 43°C
Degree of protection: IPX4
Net weight: 1490 kg
Length: 2400 mm
Width: 1300 mm
Height: 2350 mm$adreco_machine$)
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
