-- Seeds the Water Heating System pick-lists from "Water Heating System CRM.xlsx":
-- tank test pressures, pump makes, pressure pump header types, and interconnection plumbing materials/makes.

INSERT INTO "SettingOption" ("id", "group", "value", "sortOrder", "active")
VALUES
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
  ('seed-PRESSURE_HEADER_TYPE-1', 'PRESSURE_HEADER_TYPE', 'MS', 1, true),
  ('seed-PRESSURE_HEADER_TYPE-2', 'PRESSURE_HEADER_TYPE', 'SS 304', 2, true),
  ('seed-PRESSURE_HEADER_TYPE-3', 'PRESSURE_HEADER_TYPE', 'CPVC', 3, true),
  ('seed-PLUMBING_MOC-1', 'PLUMBING_MOC', 'CPVC', 1, true),
  ('seed-PLUMBING_MOC-2', 'PLUMBING_MOC', 'MS', 2, true),
  ('seed-PLUMBING_MOC-3', 'PLUMBING_MOC', 'SS 304', 3, true),
  ('seed-PLUMBING_MOC-4', 'PLUMBING_MOC', 'PPR', 4, true),
  ('seed-PLUMBING_MOC-5', 'PLUMBING_MOC', 'PVC', 5, true),
  ('seed-PLUMBING_MAKE-1', 'PLUMBING_MAKE', 'Supreme', 1, true),
  ('seed-PLUMBING_MAKE-2', 'PLUMBING_MAKE', 'Prince', 2, true),
  ('seed-PLUMBING_MAKE-3', 'PLUMBING_MAKE', 'Astral', 3, true),
  ('seed-PLUMBING_MAKE-4', 'PLUMBING_MAKE', 'Jindal', 4, true),
  ('seed-PLUMBING_MAKE-5', 'PLUMBING_MAKE', 'SAIL', 5, true)
ON CONFLICT DO NOTHING;
