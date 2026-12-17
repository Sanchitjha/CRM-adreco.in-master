-- The pick-lists of the water heating quotation, as the company's "Water Heating System CRM" sheet gives them: the tank materials
-- of a water heating system (MS and SS 304), the tank test pressures (1 to 10 kg/cm2), the pump makes (Grundfos, CNP, Lubi), the
-- circulation pump models with the flow and head of each, and the choices for the pressure pump (header type, pressure switch or
-- transmitter, VFD or fixed speed, how many pumps work and stand by). They become ordinary Settings pick-lists, so the company
-- can add, hide or delete a value itself. The same lists are in src/lib/selection-lists.ts (a test keeps the two equal).
--
-- Only values that are not there yet are added (a group is new, so all of them are); nothing is changed or removed.

INSERT INTO "SettingOption" ("id", "group", "value", "sortOrder", "active")
VALUES
  ('seed-WH_TANK_MOC-1', 'WH_TANK_MOC', 'MS', 1, true),
  ('seed-WH_TANK_MOC-2', 'WH_TANK_MOC', 'SS 304', 2, true),
  ('seed-WH_TANK_MOC-3', 'WH_TANK_MOC', 'SS 316', 3, true),
  ('seed-TANK_TEST_PRESSURE-1', 'TANK_TEST_PRESSURE', '1 kg/cm2', 1, true),
  ('seed-TANK_TEST_PRESSURE-2', 'TANK_TEST_PRESSURE', '2 kg/cm2', 2, true),
  ('seed-TANK_TEST_PRESSURE-3', 'TANK_TEST_PRESSURE', '3 kg/cm2', 3, true),
  ('seed-TANK_TEST_PRESSURE-4', 'TANK_TEST_PRESSURE', '4 kg/cm2', 4, true),
  ('seed-TANK_TEST_PRESSURE-5', 'TANK_TEST_PRESSURE', '5 kg/cm2', 5, true),
  ('seed-TANK_TEST_PRESSURE-6', 'TANK_TEST_PRESSURE', '6 kg/cm2', 6, true),
  ('seed-TANK_TEST_PRESSURE-7', 'TANK_TEST_PRESSURE', '7 kg/cm2', 7, true),
  ('seed-TANK_TEST_PRESSURE-8', 'TANK_TEST_PRESSURE', '8 kg/cm2', 8, true),
  ('seed-TANK_TEST_PRESSURE-9', 'TANK_TEST_PRESSURE', '9 kg/cm2', 9, true),
  ('seed-TANK_TEST_PRESSURE-10', 'TANK_TEST_PRESSURE', '10 kg/cm2', 10, true),
  ('seed-PUMP_MAKE-1', 'PUMP_MAKE', 'Grundfos', 1, true),
  ('seed-PUMP_MAKE-2', 'PUMP_MAKE', 'CNP', 2, true),
  ('seed-PUMP_MAKE-3', 'PUMP_MAKE', 'Lubi', 3, true),
  ('seed-PUMP_MODEL-1', 'PUMP_MODEL', 'CM 3-2: 3000 LPH @ 13.5 meter', 1, true),
  ('seed-PUMP_MODEL-2', 'PUMP_MODEL', 'CM 3-3: 3000 LPH @ 20.6 meter', 2, true),
  ('seed-PUMP_MODEL-3', 'PUMP_MODEL', 'CM 5-2: 5000 LPH @ 14.8 meter', 3, true),
  ('seed-PUMP_MODEL-4', 'PUMP_MODEL', 'CM 5-3: 5000 LPH @ 22.7 meter', 4, true),
  ('seed-PUMP_MODEL-5', 'PUMP_MODEL', 'CM 10-1: 10000 LPH @ 13.6 meter', 5, true),
  ('seed-PUMP_MODEL-6', 'PUMP_MODEL', 'CM 10-2: 10000 LPH @ 27 meter', 6, true),
  ('seed-PUMP_MODEL-7', 'PUMP_MODEL', 'CM 15-1: 17000 LPH @ 14.7 meter', 7, true),
  ('seed-PUMP_MODEL-8', 'PUMP_MODEL', 'CM 15-2: 17000 LPH @ 29.6 meter', 8, true),
  ('seed-PUMP_MODEL-9', 'PUMP_MODEL', 'CM 25-1: 22000 LPH @ 16.1 meter', 9, true),
  ('seed-PUMP_MODEL-10', 'PUMP_MODEL', 'CM 25-2: 22000 LPH @ 32.6 meter', 10, true),
  ('seed-PRESSURE_HEADER_TYPE-1', 'PRESSURE_HEADER_TYPE', 'MS', 1, true),
  ('seed-PRESSURE_HEADER_TYPE-2', 'PRESSURE_HEADER_TYPE', 'SS 304', 2, true),
  ('seed-PRESSURE_HEADER_TYPE-3', 'PRESSURE_HEADER_TYPE', 'CPVC', 3, true),
  ('seed-PRESSURE_CONTROL-1', 'PRESSURE_CONTROL', 'Pressure Switch', 1, true),
  ('seed-PRESSURE_CONTROL-2', 'PRESSURE_CONTROL', 'Pressure Transmitter', 2, true),
  ('seed-DRIVE_TYPE-1', 'DRIVE_TYPE', 'VFD', 1, true),
  ('seed-DRIVE_TYPE-2', 'DRIVE_TYPE', 'Fixed Speed', 2, true),
  ('seed-PUMP_CONFIG-1', 'PUMP_CONFIG', '1 Working + 1 Standby', 1, true),
  ('seed-PUMP_CONFIG-2', 'PUMP_CONFIG', '2 Working + 1 Standby', 2, true),
  ('seed-PLUMBING_MAKE-1', 'PLUMBING_MAKE', 'Supreme', 1, true),
  ('seed-PLUMBING_MAKE-2', 'PLUMBING_MAKE', 'Prince', 2, true),
  ('seed-PLUMBING_MAKE-3', 'PLUMBING_MAKE', 'Astral', 3, true),
  ('seed-PLUMBING_MAKE-4', 'PLUMBING_MAKE', 'Jindal', 4, true),
  ('seed-PLUMBING_MAKE-5', 'PLUMBING_MAKE', 'SAIL', 5, true)
ON CONFLICT DO NOTHING;
