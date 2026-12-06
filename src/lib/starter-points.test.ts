import { describe, expect, it } from "vitest";
import {
  addProductPoints,
  MAX_HEADINGS,
  MAX_POINTS,
  MAX_POINT_LENGTH,
  pointCounts,
  pointRows,
  pointsProblem,
  pointsText,
  rowsFromPastedText,
} from "./quotation-points";
import { machineFromForm, starterMachinePoints, starterStandardPoints } from "./starter-points";

describe("the suggested standard points", () => {
  const rows = starterStandardPoints();

  it("are a real list of terms: headings with points under them, and nothing empty", () => {
    const { points, headings } = pointCounts(rows);
    expect(headings).toBeGreaterThanOrEqual(6);
    expect(points).toBeGreaterThanOrEqual(15);
    expect(rows.every((row) => row.text.trim() !== "")).toBe(true);
    // Every heading has at least one point under it, and the list starts with a heading.
    expect(rows[0].heading).toBe(true);
    rows.forEach((row, i) => {
      if (row.heading) expect(rows[i + 1]?.heading).toBe(false);
    });
  });

  it("fit the limits, with room left for the points of several machines on the same quotation", () => {
    expect(pointsProblem(rows)).toBeNull();
    const { points, headings } = pointCounts(rows);
    const machine = pointCounts(starterMachinePoints({ name: "Heat pump 37 kW", heatingCapacityKw: 37, inputPowerKw: 8.3, cop: 4.5 }));
    expect(points + 5 * machine.points).toBeLessThanOrEqual(MAX_POINTS);
    expect(headings + 5 * machine.headings).toBeLessThanOrEqual(MAX_HEADINGS);
    expect(Math.max(...rows.map((row) => row.text.length))).toBeLessThanOrEqual(MAX_POINT_LENGTH);
  });

  it("come back as the same rows after they are saved and read again (no number or mark is taken off a point)", () => {
    expect(pointRows(pointsText(rows))).toEqual(rows);
  });

  it("are a new list every time, so changing one does not change the next", () => {
    const first = starterStandardPoints();
    first[0].text = "Changed";
    expect(starterStandardPoints()[0].text).not.toBe("Changed");
  });

  it("are read back the same way when pasted as plain text", () => {
    const pasted = rowsFromPastedText(pointsText(rows));
    expect(pasted.rows).toEqual(rows);
  });
});

describe("the suggested points of a machine", () => {
  it("start with a heading that names the machine, so that two machines on one quotation keep their own block", () => {
    const rows = starterMachinePoints({ name: "Commercial Heat Pump 37 kW" });
    expect(rows[0]).toEqual({ heading: true, text: "Commercial Heat Pump 37 kW: installation notes" });
    expect(rows.slice(1).every((row) => !row.heading)).toBe(true);
    expect(pointsProblem(rows)).toBeNull();
  });

  it("put the machine's own figures in where they are known", () => {
    const text = pointsText(starterMachinePoints({ name: "EVI 37", heatingCapacityKw: 37, inputPowerKw: "8.30", cop: 4.5 }));
    expect(text).toContain("rated input power is 8.3 kW");
    expect(text).toContain("37 kW heating capacity and COP 4.5");
  });

  it("leave a figure out where it is not known, and claim nothing in its place", () => {
    const text = pointsText(starterMachinePoints({ name: "EVI 37", heatingCapacityKw: null, inputPowerKw: "", cop: 0 }));
    expect(text).not.toMatch(/input power is/);
    expect(text).not.toMatch(/COP/);
    expect(text).not.toMatch(/\d+ kW heating capacity/);
    expect(text).toContain("Performance: the figures are at the rated conditions");
  });

  it("take a capacity typed with a comma, and refuse text, zero and negative figures", () => {
    expect(pointsText(starterMachinePoints({ heatingCapacityKw: "12,5" }))).toContain("12.5 kW heating capacity is at the rated conditions");
    expect(pointsText(starterMachinePoints({ heatingCapacityKw: "abc", inputPowerKw: -3, cop: "0" }))).not.toMatch(/kW heating|input power is|COP/);
  });

  it("call a machine with no name a heat pump", () => {
    expect(starterMachinePoints({})[0].text).toBe("Heat pump: installation notes");
    expect(starterMachinePoints({ name: "  " })[0].text).toBe("Heat pump: installation notes");
  });

  it("go onto a quotation as they are, without a second heading, and only once", () => {
    const points = starterMachinePoints({ name: "EVI 37", heatingCapacityKw: 37 });
    const standard = starterStandardPoints();
    const once = addProductPoints(standard, { name: "EVI 37", points });
    expect(once).toEqual([...standard, ...points]);
    expect(addProductPoints(once, { name: "EVI 37", points })).toEqual(once);
  });

  it("read the details out of a product form's fields", () => {
    const data = new FormData();
    data.set("name", "EVI Heat Pump 30 kW");
    data.set("heatingCapacityKw", "30");
    data.set("inputPowerKw", "6.5");
    data.set("cop", "4.4");
    expect(machineFromForm(data)).toEqual({ name: "EVI Heat Pump 30 kW", heatingCapacityKw: "30", inputPowerKw: "6.5", cop: "4.4" });
    expect(machineFromForm(new FormData())).toEqual({ name: null, heatingCapacityKw: null, inputPowerKw: null, cop: null });
  });
});
