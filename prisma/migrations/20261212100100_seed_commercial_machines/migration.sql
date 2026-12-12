-- The company's nine commercial heat pumps (10.2, 18, 23, 37, 47, 71, 88, 102 and 172 kW) with every row of their technical
-- sheets, so that nobody has to type them or pick their PDFs: a machine picked for a quotation brings all of its rows, and
-- typing its capacity finds it. The same data is in src/lib/builtin-machines.ts (a test keeps the two equal).
--
-- Nothing in the catalog is replaced or removed:
--   1. A machine is added only when the catalog has no machine with its model code, none with its name, and no machine of
--      its category and capacity. A catalog that already has them is left as it is.
--   2. A machine that is already there with the same category and capacity, and has no specification yet, gets the
--      specification of its sheet. Its own figures, name, code, prices and anything written on it stay untouched.
-- A new machine starts the way a product made on the new product page does: the company's two year warranty, nothing in
-- stock, active, and no price (the price is typed on the quotation line, or on the product).
--
-- Only the 10.2, 18 and 23 kW sheets print a model code (ARC/PW/C/10.2, /18, /23). The other six follow the same pattern
-- (ARC/PW/C/37 and so on) because a model code is required and unique; it can be changed on the product's edit page.

-- One statement, so that it needs nothing but the right to write to the product table (no scratch table).
WITH "machine" (
  "id", "name", "modelCode", "category", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant", "compressor", "heatExchanger",
  "operatingRange", "specification"
) AS (
  VALUES
  ('builtin-commercial-10-2', 'Commercial Heat Pump 10.2 kW', 'ARC/PW/C/10.2', 'Commercial Heat Pump', 10.2, 2.7, 3.9, 'R410A', 'Copeland/GMCC', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 10.2 kW
Power input: 2.7 kW
COP: 3.9
Power supply: 220V/50Hz/1PH
Compressor type/brand: Copeland/GMCC
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 1.8 m³/h
Water connection: 20 mm
Sound level: ≤ 55 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 100 kg
Length: 810 mm
Width: 695 mm
Height: 865 mm$adreco_machine$),
  ('builtin-commercial-18', 'Commercial Heat Pump 18 kW', 'ARC/PW/C/18', 'Commercial Heat Pump', 18, 4.5, 4, 'R410A', 'SCROLL/GMCC/COPELAND', 'TUBE AND TUBE', '-7°C to 43°C', $adreco_machine$Heating capacity: 18 kW
Power input: 4.5 kW
COP: 4
Power supply: 380-400/3/50
Compressor type/brand: SCROLL/GMCC/COPELAND
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Tube and tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four-way valve reverse defrosting
Nominal water flow: 3.1 m³/h
Water connection: 25 mm
Sound level: ≤ 58 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 135 kg
Length: 750 mm
Width: 805 mm
Height: 1165 mm
Nominal test condition: Dry bulb temperature 20 °C, Wet bulb temperature 15 °C, Inlet water temperature 15 °C, Outlet water temperature 55 °C$adreco_machine$),
  ('builtin-commercial-23', 'Commercial Heat Pump 23 kW', 'ARC/PW/C/23', 'Commercial Heat Pump', 23.3, 5.5, 4.24, 'R410A', 'SCROLL/COPELAND/GMCC', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 23.3 kW
Power input: 5.5 kW
COP: 4.24
Power supply: 380-400/3/50
Hot water output: 485 L/h
Compressor type/brand: SCROLL/COPELAND/GMCC
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four-way valve reverse defrosting
Nominal water flow: 4 m³/h
Water connection: 25 mm
Sound level: ≤ 58 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 133 kg
Length: 750 mm
Width: 805 mm
Height: 1165 mm
Nominal test condition: Dry bulb temperature 20 °C, Wet bulb temperature 15 °C, Inlet water temperature 15 °C, Outlet water temperature 55 °C$adreco_machine$),
  ('builtin-commercial-37', 'Commercial Heat Pump 37 kW', 'ARC/PW/C/37', 'Commercial Heat Pump', 37, 8.9, 4.1, 'R410A', 'Copeland/GMCC', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 37 kW
Power input: 8.9 kW
COP: 4.1
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland/GMCC
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 6.4 m³/h
Water connection: 40 mm
Sound level: ≤ 62 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 257 kg
Length: 1500 mm
Width: 750 mm
Height: 1065 mm$adreco_machine$),
  ('builtin-commercial-47', 'Commercial Heat Pump 47 kW', 'ARC/PW/C/47', 'Commercial Heat Pump', 47, 11, 4.2, 'R410A', 'Copeland', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 47 kW
Power input: 11 kW
COP: 4.2
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 1
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 8.1 m³/h
Water connection: 40 mm
Sound level: ≤ 63 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 420 kg
Length: 1530 mm
Width: 790 mm
Height: 1100 mm$adreco_machine$),
  ('builtin-commercial-71', 'Commercial Heat Pump 71 kW', 'ARC/PW/C/71', 'Commercial Heat Pump', 71, 18, 3.9, 'R410A', 'Copeland', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 71 kW
Power input: 18 kW
COP: 3.9
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 12.2 m³/h
Water connection: 50 mm
Sound level: ≤ 67 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 590 kg
Length: 1705 mm
Width: 1005 mm
Height: 1250 mm$adreco_machine$),
  ('builtin-commercial-88', 'Commercial Heat Pump 88 kW', 'ARC/PW/C/88', 'Commercial Heat Pump', 88, 20.95, 4.2, 'R410A', 'Copeland', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 88 kW
Power input: 20.95 kW
COP: 4.2
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 15.1 m³/h
Water connection: 65 mm flange
Sound level: ≤ 71 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 638 kg
Length: 2000 mm
Width: 1000 mm
Height: 1310 mm$adreco_machine$),
  ('builtin-commercial-102', 'Commercial Heat Pump 102 kW', 'ARC/PW/C/102', 'Commercial Heat Pump', 102, 23.7, 4.3, 'R410A', 'Copeland', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 102 kW
Power input: 23.7 kW
COP: 4.3
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 2
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 15.5 m³/h
Water connection: 65 mm flange
Sound level: ≤ 73 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Length: 2000 mm
Width: 1000 mm
Height: 1310 mm$adreco_machine$),
  ('builtin-commercial-172', 'Commercial Heat Pump 172 kW', 'ARC/PW/C/172', 'Commercial Heat Pump', 172, 40.95, 4.2, 'R410A', 'Copeland', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 172 kW
Power input: 40.95 kW
COP: 4.2
Power supply: 380V 3N~/50Hz
Compressor type/brand: Copeland
Compressor quantity: 4
Fan type: Axial
Fan quantity: 2
Heat exchanger: Shell in Tube
Refrigerant: R410A
Refrigerant control: Electronic expansion valve
Defrosting: Four way valve reverse defrosting
Nominal water flow: 29.58 m³/h
Water connection: 65 mm flange
Sound level: ≤ 78 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 1490 kg
Length: 2400 mm
Width: 1300 mm
Height: 2270 mm$adreco_machine$)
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
