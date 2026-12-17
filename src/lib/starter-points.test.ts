import { describe, expect, it } from "vitest";
import {
  addProductPoints,
  MAX_HEADINGS,
  MAX_POINTS,
  MAX_POINT_LENGTH,
  pointCounts,
  pointRows,
  pointSections,
  pointsProblem,
  pointsText,
  rowsFromPastedText,
} from "./quotation-points";
import { machineFromForm, replaceNotePoints, starterMachinePoints, starterStandardPoints, WATER_HEATING_NOTE_POINTS } from "./starter-points";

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

// The Note under the list of items in the company's own quotations (the two demo quotations the client sent carry the
// same five lines; these are the words of the one for a space heating system).
describe("the suggested standard points start with the Note of the company's quotations", () => {
  const rows = starterStandardPoints();

  it("have it first, as a heading with its five lines under it, and the terms after it", () => {
    expect(rows.slice(0, 6)).toEqual([
      { heading: true, text: "Note" },
      { heading: false, text: "Unloading, Shifting and Placement of above system is at client scope and not added in above commercials." },
      { heading: false, text: "Transportation charges have to be paid by client at actuals." },
      { heading: false, text: "Any Civil work required is under client scope." },
      { heading: false, text: "Building Plumbing Line for FCU's is under client scope." },
      { heading: false, text: "Accommodation and Food for installation engineers has to be provided by Client." },
    ]);
    expect(rows[6]).toEqual({ heading: true, text: "Payment Terms" });
  });

  it("make 16 headings and 28 points in all", () => {
    expect(pointCounts(rows)).toEqual({ headings: 16, points: 28 });
  });
});

// The company's own Terms and Conditions document (Adreco Engineering Pvt Ltd): 13 numbered terms, then the scope of
// work for the client and Adreco's own scope of work. The suggested points follow it heading by heading (after the Note),
// so a change to the list that no longer matches the document is caught here.
describe("the suggested standard points follow the company's Terms and Conditions document", () => {
  const rows = starterStandardPoints().slice(6);
  const sections = pointSections(rows);
  const section = (title: string) => {
    const found = sections.find((s) => s.heading === title);
    if (!found) throw new Error(`No heading "${title}"`);
    return found.points.join(" ");
  };

  it("have its 13 terms and two scopes of work as headings, in its order", () => {
    expect(rows.filter((row) => row.heading).map((row) => row.text)).toEqual([
      "Payment Terms",
      "Advance Payment & Payment delay clause",
      "Validity",
      "Response Time",
      "Resolution Time",
      "Delivery Terms",
      "Force Majeure",
      "Legal Jurisdiction",
      "Warranty Terms",
      "AMC Terms",
      "Water Hardness",
      "T&C Acceptance Clause",
      "Installation, Testing and Commissioning Visit",
      "Scope of work for the Client",
      "Our Scope of work",
    ]);
  });

  it("keep one point for each paragraph or numbered item of the document, nothing split or merged", () => {
    expect(sections.map((s) => [s.heading, s.points.length])).toEqual([
      ["Payment Terms", 1],
      ["Advance Payment & Payment delay clause", 3],
      ["Validity", 1],
      ["Response Time", 1],
      ["Resolution Time", 1],
      ["Delivery Terms", 1],
      ["Force Majeure", 1],
      ["Legal Jurisdiction", 1],
      ["Warranty Terms", 1],
      ["AMC Terms", 1],
      ["Water Hardness", 1],
      ["T&C Acceptance Clause", 1],
      ["Installation, Testing and Commissioning Visit", 1],
      ["Scope of work for the Client", 5],
      ["Our Scope of work", 3],
    ]);
  });

  it("take the document's wording as it is, without corrections of its own", () => {
    // Spot checks of words the document has and a copy editor would change: the list follows the document, not the editor.
    const text = pointsText(rows);
    expect(text).toContain("DD/ Cheque favouring Adreco Engineering Pvt Ltd, along with technically and commercially clear Purchase Order");
    expect(text).toContain("45% against Performa invoice before delivery and 5% against installation and commissioning.");
    expect(text).toContain("Adreco Engineering Pvt Ltd, adheres no responsibility for any delays");
    expect(text).toContain("client will have to pay the expanse for the same.");
  });

  it("keep the figures of the document", () => {
    expect(section("Payment Terms")).toMatch(/50% in advance .* 45% against .* 5% against installation and commissioning/);
    expect(section("Advance Payment & Payment delay clause")).toMatch(/non-refundable/);
    expect(section("Advance Payment & Payment delay clause")).toMatch(/15 business days .* 0\.5% per week, of the total order value/);
    expect(section("Advance Payment & Payment delay clause")).toMatch(/exceeding 90 days/);
    expect(section("Validity")).toMatch(/valid for 30 days from the date of this proposal/);
    expect(section("Response Time")).toMatch(/48 business hours/);
    expect(section("Resolution Time")).toMatch(/within 2-3 days/);
    expect(section("Delivery Terms")).toMatch(/within 4-5 business weeks/);
    expect(section("Legal Jurisdiction")).toMatch(/exclusive jurisdiction of the Court of Chandigarh only/);
    expect(section("Warranty Terms")).toMatch(/Two-year warranty .* from the date of delivery of Heat pump/);
    expect(section("AMC Terms")).toMatch(/only upon mutual agreement after the commissioning/);
    expect(section("Water Hardness")).toMatch(/less than 300 ppm/);
    expect(section("Installation, Testing and Commissioning Visit")).toMatch(/only twice/);
  });

  it("list the client's five items and Adreco's three, as the document numbers them", () => {
    const client = sections.find((s) => s.heading === "Scope of work for the Client")?.points ?? [];
    const ours = sections.find((s) => s.heading === "Our Scope of work")?.points ?? [];
    expect(client).toHaveLength(5);
    expect(ours).toHaveLength(3);
    expect(client[0]).toMatch(/NRV .* Non-Pressurised Tank/);
    expect(client[1]).toMatch(/pedestal/);
    expect(client[2]).toMatch(/within 2\.5 to 5 meters of system/);
    expect(client[3]).toMatch(/Softened water .* 300 ppm/);
    expect(client[4]).toMatch(/Crane operation/);
    expect(ours[0]).toMatch(/maintenance for one year from the date of delivery/);
    expect(ours[1]).toMatch(/Swimming Pool/);
    expect(ours[2]).toMatch(/within 5 meters of Hot Water System/);
  });

  it("have each point end in a full stop or a bracket, so that none is taken for a heading when read back", () => {
    for (const row of rows.filter((r) => !r.heading)) expect(row.text, row.text).toMatch(/[.)]$/);
  });
});

describe("the suggested points of a machine", () => {
  it("start with a heading that names the machine, so that two machines on one quotation keep their own block", () => {
    const rows = starterMachinePoints({ name: "Commercial Heat Pump 37 kW" });
    expect(rows[0]).toEqual({ heading: true, text: "Commercial Heat Pump 37 kW: installation notes" });
    expect(rows.slice(1).every((row) => !row.heading)).toBe(true);
    expect(pointsProblem(rows)).toBeNull();
  });

  it("carry only what belongs to the machine, not the client's scope of work that the standard points already state", () => {
    const text = pointsText(starterMachinePoints({ name: "EVI 37", heatingCapacityKw: 37, inputPowerKw: 8.3, cop: 4.5 }));
    // (The performance note mentions the water's temperature; what must not come back is a second wording of the client's duties.)
    expect(text).not.toMatch(/pedestal|platform|drain|outdoors|inlet|outlet|crane|softened|hard water|customer provides/i);
    expect(pointCounts(starterMachinePoints({ name: "EVI 37" })).points).toBe(2);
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

describe("replaceNotePoints", () => {
  it("replaces the # Note block with the 4 Water Heating note points (removing FCU plumbing) without touching later sections", () => {
    const standard = starterStandardPoints();
    const wh = replaceNotePoints(standard, "WATER_HEATING");
    expect(wh[0]).toEqual({ heading: true, text: "Note" });
    expect(wh.slice(1, 5).map((r) => r.text)).toEqual([...WATER_HEATING_NOTE_POINTS]);
    // The client's earthing point follows the Note, then the terms as they were.
    expect(wh[5]).toEqual({ heading: true, text: "Earthing for safety of equipment" });
    expect(wh[6]).toEqual({ heading: false, text: "Proper earth wire should reach up to the Heat Pump's control panel. This will remain in the client's scope, so that the heat pump equipment gets proper earthing. If the equipment gets damaged due to improper earthing, it will not be covered under warranty." });
    expect(wh[7]).toEqual({ heading: true, text: "Payment Terms" });
    expect(wh.some((r) => /FCU/i.test(r.text))).toBe(false);
  });

  it("has the earthing point once, even when it is applied again, and a space heating quotation has none", () => {
    const once = replaceNotePoints(starterStandardPoints(), "WATER_HEATING");
    expect(replaceNotePoints(once, "WATER_HEATING").filter((r) => r.heading && /earthing/i.test(r.text))).toHaveLength(1);
    expect(replaceNotePoints(starterStandardPoints(), "SPACE_HEATING").some((r) => /earthing/i.test(r.text))).toBe(false);
  });

  it("adds no Note to points that have none, and no earthing point either", () => {
    const none = [{ heading: true, text: "Payment" }, { heading: false, text: "50% advance." }];
    expect(replaceNotePoints(none, "WATER_HEATING")).toEqual(none);
    expect(replaceNotePoints(none, "SPACE_HEATING")).toEqual(none);
    expect(replaceNotePoints([], "WATER_HEATING")).toEqual([]);
  });

  it("keeps an earthing section the person wrote or changed", () => {
    const own = [{ heading: true, text: "Note" }, { heading: true, text: "Earthing" }, { heading: false, text: "Our own wording." }];
    expect(replaceNotePoints(own, "WATER_HEATING").filter((r) => /earthing/i.test(r.text))).toHaveLength(1);
    const changed = replaceNotePoints([{ heading: true, text: "Note" }, { heading: true, text: "Earthing for safety of equipment" }, { heading: false, text: "Changed." }], "SPACE_HEATING");
    expect(changed.map((r) => r.text)).toContain("Changed.");
  });

  it("restores the 5 Space Heating note points when switching back to Space Heating", () => {
    const wh = replaceNotePoints(starterStandardPoints(), "WATER_HEATING");
    const sh = replaceNotePoints(wh, "SPACE_HEATING");
    expect(sh.slice(0, 6)).toEqual(starterStandardPoints().slice(0, 6));
  });
});
