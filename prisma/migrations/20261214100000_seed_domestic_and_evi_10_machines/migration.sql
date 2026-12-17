-- Seeds the three Domestic heat pumps (5, 7 and 10 kW) and the 10 kW EVI heat pump from their technical specification sheets.
-- Only adds machines that do not already exist by model code, name, or category + capacity, and backfills specification only if empty.

WITH "machine" (
  "id", "name", "modelCode", "category", "heatingCapacityKw", "inputPowerKw", "cop", "refrigerant", "compressor", "heatExchanger",
  "operatingRange", "specification"
) AS (
  VALUES
  ('builtin-domestic-5', 'Domestic Heat Pump 5 kW', 'ARC/PW/D/5', 'Domestic Heat Pump', 4.9, 1.34, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 4.9 kW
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
  ('builtin-domestic-7', 'Domestic Heat Pump 7 kW', 'ARC/PW/D/7', 'Domestic Heat Pump', 6.8, 1.87, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 6.8 kW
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
  ('builtin-domestic-10', 'Domestic Heat Pump 10 kW', 'ARC/PW/D/10', 'Domestic Heat Pump', 9.5, 2.61, 3.6, 'R410A', 'Panasonic', 'Shell in Tube', '-7°C to 43°C', $adreco_machine$Heating capacity: 9.5 kW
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
Defrosting: Four-way valve reverse defrosting
Nominal water flow: 6.4 m³/h
Water connection: 20 mm
Sound level: ≤ 50 dB(A)
Maximum water temperature: 60°C
Outdoor temperature operating limit: -7°C to 43°C
Degree of protection: IPX4
Net weight: 89 kg
Length: 960 mm
Width: 385 mm
Height: 560 mm
Nominal test condition: Dry bulb temperature 20 °C, Wet bulb temperature 15 °C, Inlet water temperature 15 °C, Outlet water temperature 55 °C$adreco_machine$),
  ('builtin-evi-10', 'EVI Heat Pump 10 kW', 'ARC/PW/EVI/10', 'EVI Heat Pump', 10.3, 2.7, 3.81, 'R410A', 'SCROLL/GMCC/PANASONIC', 'Shell and Tube', '-25°C to 43°C', $adreco_machine$Heating capacity: 10.3 kW
Power input: 2.7 kW
COP: 3.81
Power supply: 220/1/50
Compressor type/brand: SCROLL/GMCC/PANASONIC
Compressor quantity: 1
Fan type: Axial
Fan quantity: 1
Heat exchanger: Shell and Tube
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
