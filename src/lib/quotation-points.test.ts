import { describe, expect, it } from "vitest";
import {
  addProductPoints,
  MAX_HEADINGS,
  MAX_POINTS,
  MAX_POINT_LENGTH,
  pasteKey,
  pointCounts,
  pointNumbers,
  pointRows,
  pointSections,
  pointsProblem,
  pointsText,
  rowNames,
  rowsFromPastedText,
  type PointRow,
} from "./quotation-points";

const point = (text: string): PointRow => ({ heading: false, text });
const heading = (text: string): PointRow => ({ heading: true, text });

describe("pointRows", () => {
  it("makes one point of each line and drops the blank ones", () => {
    expect(pointRows("Prices are ex-works.\n\n  Delivery in 4 weeks.  \r\nWarranty 24 months.\n")).toEqual([
      point("Prices are ex-works."),
      point("Delivery in 4 weeks."),
      point("Warranty 24 months."),
    ]);
  });

  it("takes numbers and bullets off the front, because the printed list numbers the points itself", () => {
    expect(pointRows("1. Prices are ex-works\n2) Payment 50% advance\n- Delivery in 4 weeks\n• Warranty 24 months\n* GST extra")).toEqual([
      point("Prices are ex-works"),
      point("Payment 50% advance"),
      point("Delivery in 4 weeks"),
      point("Warranty 24 months"),
      point("GST extra"),
    ]);
  });

  it("leaves a number that is part of the sentence alone", () => {
    expect(pointRows("10 days notice is needed\n2.5 kW is the minimum\n-5% discount is not offered\n30) Warranty")).toEqual([
      point("10 days notice is needed"),
      point("2.5 kW is the minimum"),
      point("-5% discount is not offered"),
      point("Warranty"),
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(pointRows("")).toEqual([]);
    expect(pointRows("  \n \n")).toEqual([]);
    expect(pointRows(null)).toEqual([]);
    expect(pointRows(undefined)).toEqual([]);
  });

  it("reads a quotation's old free text as points, one per line", () => {
    expect(pointRows("50% advance, balance before dispatch.")).toEqual([point("50% advance, balance before dispatch.")]);
  });

  describe("headings", () => {
    it("reads a line that starts with # and a space as a heading, not a point", () => {
      expect(pointRows("# Payment\n50% advance\n40% before dispatch\n# Delivery\n4 to 6 weeks")).toEqual([
        heading("Payment"),
        point("50% advance"),
        point("40% before dispatch"),
        heading("Delivery"),
        point("4 to 6 weeks"),
      ]);
    });

    it("accepts more than one # and spaces in front, as pasted from elsewhere", () => {
      expect(pointRows("## Payment\n   # Delivery  ")).toEqual([heading("Payment"), heading("Delivery")]);
    });

    it("keeps a heading's own number or words as they are", () => {
      expect(pointRows("# 1. Payment terms\n# - Notes")).toEqual([heading("1. Payment terms"), heading("- Notes")]);
    });

    it("drops a heading with no words", () => {
      expect(pointRows("#\n# \n##   \nA point")).toEqual([point("A point")]);
    });

    it("leaves a # that is part of a point alone", () => {
      expect(pointRows("#1 priority is the compressor\nOrder #45 is excluded\nC# is not a heading")).toEqual([
        point("#1 priority is the compressor"),
        point("Order #45 is excluded"),
        point("C# is not a heading"),
      ]);
    });
  });
});

describe("pointsText", () => {
  it("puts one row on each line and drops the empty ones", () => {
    expect(pointsText([point("First"), point("  "), point("Second  "), point("")])).toBe("First\nSecond");
  });

  it("keeps a point on one line even when it was typed over two", () => {
    expect(pointsText([point("Delivery in\n4 weeks"), point("Warranty\r\n  24 months")])).toBe("Delivery in 4 weeks\nWarranty 24 months");
  });

  it("writes a heading with its # and drops one with no words", () => {
    expect(pointsText([heading("Payment"), point("50% advance"), heading("  "), heading(" Delivery "), point("4 weeks")])).toBe(
      "# Payment\n50% advance\n# Delivery\n4 weeks",
    );
  });

  it("leaves the # off a point that starts with one, so it does not read back as a heading", () => {
    expect(pointsText([point("# Note that GST is extra")])).toBe("Note that GST is extra");
    expect(pointRows(pointsText([point("# Note that GST is extra")]))).toEqual([point("Note that GST is extra")]);
    expect(pointsText([point("#1 priority")])).toBe("#1 priority");
  });

  it("is the inverse of pointRows for a clean list", () => {
    const rows = [point("Prices are ex-works"), heading("Payment"), point("50% advance"), point("Balance before dispatch"), heading("# odd")];
    expect(pointRows(pointsText(rows))).toEqual(rows);
    expect(pointsText([])).toBe("");
  });
});

describe("pointNumbers", () => {
  it("numbers the points and gives a heading no number", () => {
    expect(pointNumbers([point("a"), point("b"), point("c")])).toEqual([1, 2, 3]);
    expect(pointNumbers([])).toEqual([]);
  });

  it("starts again from 1 under each heading, as the client asked", () => {
    const rows = [heading("Terms and Conditions"), heading("Payment"), point("50% advance"), point("40% before dispatch"), point("10% after commissioning"), heading("Delivery"), point("4 to 6 weeks")];
    expect(pointNumbers(rows)).toEqual([null, null, 1, 2, 3, null, 1]);
  });

  it("numbers the points before the first heading from 1 too", () => {
    expect(pointNumbers([point("a"), point("b"), heading("H"), point("c")])).toEqual([1, 2, null, 1]);
  });

  it("counts an empty point being typed, so its number shows at once", () => {
    expect(pointNumbers([heading("H"), point("a"), point("")])).toEqual([null, 1, 2]);
  });
});

describe("rowNames", () => {
  it("calls a point by its number and, under a heading, by that heading too", () => {
    const names = rowNames([point("a"), heading("Payment"), point("b"), point("c"), heading(""), point("d")]);
    expect(names.map((n) => n.box)).toEqual(["Point 1", "Heading 1", "Point 1 under Payment", "Point 2 under Payment", "Heading 2", "Point 1 under heading 2"]);
    expect(names[0].remove).toBe("Remove point 1");
    expect(names[2].remove).toBe("Remove point 1 under Payment");
    expect(names[2].toggle).toBe("Make point 1 under Payment a heading");
    expect(names[1].remove).toBe("Remove heading 1");
    expect(names[1].toggle).toBe("Make heading 1 a point");
    expect(names.map((n) => n.underHeading)).toEqual([false, false, true, true, false, true]);
  });

  it("gives no two rows the same name", () => {
    const names = rowNames([heading("Payment"), point("a"), point("b"), heading("Delivery"), point("c"), point("d")]).map((n) => n.box);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("pointSections", () => {
  it("groups the points under their headings", () => {
    expect(pointSections([heading("Payment"), point("a"), point("b"), heading("Delivery"), point("c")])).toEqual([
      { heading: "Payment", points: ["a", "b"] },
      { heading: "Delivery", points: ["c"] },
    ]);
  });

  it("puts the points that come before any heading in a section of their own", () => {
    expect(pointSections([point("x"), point("y"), heading("Payment"), point("a")])).toEqual([
      { heading: null, points: ["x", "y"] },
      { heading: "Payment", points: ["a"] },
    ]);
  });

  it("keeps a heading that has no points, and a list with no headings at all", () => {
    expect(pointSections([heading("Terms and Conditions"), heading("Payment"), point("a")])).toEqual([
      { heading: "Terms and Conditions", points: [] },
      { heading: "Payment", points: ["a"] },
    ]);
    expect(pointSections([point("a"), point("b")])).toEqual([{ heading: null, points: ["a", "b"] }]);
    expect(pointSections([])).toEqual([]);
  });
});

describe("pointCounts", () => {
  it("counts points and headings apart, leaving out the empty rows", () => {
    expect(pointCounts([heading("Payment"), point("a"), point(""), heading(""), point("b")])).toEqual({ points: 2, headings: 1 });
    expect(pointCounts([])).toEqual({ points: 0, headings: 0 });
  });
});

describe("pointsProblem", () => {
  it("accepts a reasonable list", () => {
    expect(pointsProblem([point("One"), point("Two"), point("")])).toBeNull();
    expect(pointsProblem([heading("Payment"), point("One")])).toBeNull();
    expect(pointsProblem([])).toBeNull();
  });

  it("refuses too many points and a point that is too long", () => {
    expect(pointsProblem(Array.from({ length: MAX_POINTS + 1 }, (_, i) => point(`Point ${i}`)))).toMatch(/at most 100 points/);
    expect(pointsProblem(Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`)))).toBeNull();
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
    expect(pointsProblem([point("x".repeat(MAX_POINT_LENGTH))])).toBeNull();
  });

  it("does not count headings as points, but limits them too", () => {
    const full = Array.from({ length: MAX_POINTS }, (_, i) => point(`Point ${i}`));
    expect(pointsProblem([heading("Payment"), ...full])).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS }, (_, i) => heading(`Heading ${i}`)))).toBeNull();
    expect(pointsProblem(Array.from({ length: MAX_HEADINGS + 1 }, (_, i) => heading(`Heading ${i}`)))).toMatch(/at most 30 headings/);
    expect(pointsProblem([heading("x".repeat(MAX_POINT_LENGTH + 1))])).toMatch(/under 500/);
  });
});

describe("pasteKey", () => {
  it("writes a line as the paste compares it: no mark, no colon, one space, lower case", () => {
    expect(pasteKey("1. Payment Terms:")).toBe("payment terms");
    expect(pasteKey("# Payment")).toBe("payment");
    expect(pasteKey("•\tPrices  are ex-works")).toBe("prices are ex-works");
    expect(pasteKey("  (a)  Balance before dispatch ")).toBe("balance before dispatch");
  });
});

describe("rowsFromPastedText", () => {
  it("picks the headings out of a document, so that a heading and its lines are not all points", () => {
    const pasted = rowsFromPastedText(
      [
        "Terms and Conditions",
        "Payment",
        "50% advance with the order",
        "40% before dispatch",
        "Balance after commissioning",
        "Delivery",
        "Within 4 to 6 weeks of the advance",
      ].join("\n"),
    );
    expect(pasted.rows).toEqual([
      heading("Terms and Conditions"),
      heading("Payment"),
      point("50% advance with the order"),
      point("40% before dispatch"),
      point("Balance after commissioning"),
      heading("Delivery"),
      point("Within 4 to 6 weeks of the advance"),
    ]);
    expect(pasted).toMatchObject({ headings: 3, points: 4 });
  });

  it("takes a line that ends with a colon as a heading and drops the colon", () => {
    expect(rowsFromPastedText("Payment terms are as follows:\n50% advance\nbalance before dispatch").rows).toEqual([
      heading("Payment terms are as follows"),
      point("50% advance"),
      point("balance before dispatch"),
    ]);
  });

  it("takes a line in capitals as a heading, numbered or not", () => {
    expect(rowsFromPastedText("1. PAYMENT TERMS\n50% advance\nDELIVERY\nin 4 to 6 weeks").rows).toEqual([
      heading("PAYMENT TERMS"),
      point("50% advance"),
      heading("DELIVERY"),
      point("in 4 to 6 weeks"),
    ]);
  });

  it("takes the numbers, letters and bullets off the points, Word's and PDF's included", () => {
    const pasted = rowsFromPastedText(
      "1. Payment terms:\n a) 50% advance\n (b) balance before dispatch\n•\tDelivery in 4 weeks\n·\tGST extra\n\tFreight at actual\n- Octroi extra\no\tNo returns",
    );
    expect(pasted.rows).toEqual([
      heading("Payment terms"),
      point("50% advance"),
      point("balance before dispatch"),
      point("Delivery in 4 weeks"),
      point("GST extra"),
      point("Freight at actual"),
      point("Octroi extra"),
      point("No returns"),
    ]);
  });

  it("keeps a line that is a sentence, or has figures in it, as a point", () => {
    const pasted = rowsFromPastedText("Warranty\n24 months on the compressor\nGST extra\nBalance before dispatch\nPrices ex-works");
    expect(pasted.rows.map((r) => r.heading)).toEqual([true, false, false, false, false]);
  });

  it("does not take the last line for a heading, since nothing follows it", () => {
    expect(rowsFromPastedText("50% advance\nPayment").rows).toEqual([point("50% advance"), point("Payment")]);
  });

  it("does not take a numbered short line for a heading unless it is in capitals or ends with a colon", () => {
    expect(rowsFromPastedText("1. Payment\n2. Delivery\n3. 50% advance").rows.map((r) => r.heading)).toEqual([false, false, false]);
  });

  it("reads a line that starts with # as a heading, as it is saved", () => {
    expect(rowsFromPastedText("# Payment\n50% advance\n## Delivery\nin 4 weeks").rows).toEqual([
      heading("Payment"),
      point("50% advance"),
      heading("Delivery"),
      point("in 4 weeks"),
    ]);
  });

  it("drops blank lines and lines that are only a bullet", () => {
    expect(rowsFromPastedText("Payment\n\n•\n50% advance\n  \n").rows).toEqual([heading("Payment"), point("50% advance")]);
  });

  describe("a document whose headings are numbered or whose lists are nested", () => {
    it("takes a numbered title for a heading when the lines under it are marked another way, or not at all", () => {
      expect(rowsFromPastedText("1. Payment Terms\na) 50% advance\nb) 40% before dispatch\n2. Delivery\na) 4 weeks").rows).toEqual([
        heading("Payment Terms"),
        point("50% advance"),
        point("40% before dispatch"),
        heading("Delivery"),
        point("4 weeks"),
      ]);
      expect(rowsFromPastedText("1. Payment Terms\n50% advance with the order\n2. Delivery\nWithin 4 weeks").rows).toEqual([
        heading("Payment Terms"),
        point("50% advance with the order"),
        heading("Delivery"),
        point("Within 4 weeks"),
      ]);
    });

    it("keeps numbered short lines as points when the lines after them are numbered the same way", () => {
      expect(rowsFromPastedText("1. Prices\n2. Taxes\n3. Freight").rows.map((r) => r.heading)).toEqual([false, false, false]);
    });

    it("takes a line with indented, marked lines under it for their heading, whatever it looks like", () => {
      const nested = "1.\tPayment as per the schedule below\n\ta)\t50% advance\n\tb)\t50% before dispatch\n2.\tDelivery period\n\ta)\t4 weeks";
      expect(rowsFromPastedText(nested).rows).toEqual([
        heading("Payment as per the schedule below"),
        point("50% advance"),
        point("50% before dispatch"),
        heading("Delivery period"),
        point("4 weeks"),
      ]);
    });

    it("does not take a point for a heading just because its wrapped line is indented", () => {
      expect(rowsFromPastedText("• Payment: 50% advance with the order, balance before\n    dispatch of the material\n• GST extra").rows).toEqual([
        point("Payment: 50% advance with the order, balance before"),
        point("dispatch of the material"),
        point("GST extra"),
      ]);
    });

    it("leaves these rules aside when the document's bold lines are known", () => {
      const bold = new Set([pasteKey("Payment terms")]);
      const pasted = rowsFromPastedText("1. Payment terms\na) 50% advance\n2. Delivery\na) 4 weeks", bold);
      expect(pasted.rows.map((r) => r.heading)).toEqual([true, false, false, false]);
    });
  });

  describe("a document with longer titles, numbers run into the words, and lines cut at the edge of the page", () => {
    it("leaves out a row of dots between two parts of a page and a page number on its own, but not a line with words or figures", () => {
      expect(
        rowsFromPastedText(
          "1. Payment Terms\n50% in advance with the order.\n………………………………\n2\n2. Validity\nThis quotation is valid for 30 days.\n- - -\n12 months",
        ).rows,
      ).toEqual([
        heading("Payment Terms"),
        point("50% in advance with the order."),
        heading("Validity"),
        point("This quotation is valid for 30 days."),
        point("12 months"),
      ]);
    });

    it("takes a number that runs into the words for a mark, but not one that is part of a figure", () => {
      expect(rowsFromPastedText("8.Legal Jurisdiction\nBoth the parties submit to the Court of Chandigarh only.").rows).toEqual([
        heading("Legal Jurisdiction"),
        point("Both the parties submit to the Court of Chandigarh only."),
      ]);
      expect(rowsFromPastedText("2.5 kW of connected load\n3.Heat pump on a pedestal").rows).toEqual([
        point("2.5 kW of connected load"),
        point("Heat pump on a pedestal"),
      ]);
    });

    it("takes a numbered title that is longer than a word or two for a heading when its paragraph follows", () => {
      expect(
        rowsFromPastedText(
          "2. Advance Payment & Payment delay clause\nAny advance payment received will be considered as the complete agreement.\nAdvance payment is non-refundable.",
        ).rows,
      ).toEqual([
        heading("Advance Payment & Payment delay clause"),
        point("Any advance payment received will be considered as the complete agreement."),
        point("Advance payment is non-refundable."),
      ]);
    });

    it("keeps a numbered line that is a point of a numbered list a point, even when a sentence follows it", () => {
      expect(rowsFromPastedText("1. Payment as per schedule\n2. Delivery in four weeks\n3. GST extra as applicable.").rows.map((r) => r.heading)).toEqual([
        false,
        false,
        false,
      ]);
      expect(rowsFromPastedText("1. Prices are 10% higher in the hills\nWithin the limits of the state, with GST extra.").rows.map((r) => r.heading)).toEqual([
        false,
        false,
      ]);
    });

    it("takes an unmarked title for a heading when a list follows it, as long as the title is", () => {
      expect(rowsFromPastedText("Scope of work for the Client\n1. Feed water supply to the tank.\n2. Pedestal for the heat pump.").rows).toEqual([
        heading("Scope of work for the Client"),
        point("Feed water supply to the tank."),
        point("Pedestal for the heat pump."),
      ]);
      // A line in the middle of a list is not a title just because the next line is marked.
      expect(rowsFromPastedText("1. Feed water supply to the tank.\nBalance in two parts\n2. Pedestal for the heat pump.").rows.map((r) => r.heading)).toEqual([
        false,
        false,
        false,
      ]);
    });

    it("puts back together a line that was cut at the edge of the page and goes on in lower case", () => {
      const cut = [
        "Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week,",
        "of the total order value. Payment delay by the client exceeding 90 days will serve unconditional",
        "authority to claim back the equipment.",
        "Advance payment is non-refundable.",
      ].join("\n");
      expect(rowsFromPastedText(cut).rows).toEqual([
        point(
          "Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week, of the total order value. Payment delay by the client exceeding 90 days will serve unconditional authority to claim back the equipment.",
        ),
        point("Advance payment is non-refundable."),
      ]);
    });

    it("puts back together a line that stops on a word that needs another after it, whatever the next line starts with", () => {
      expect(
        rowsFromPastedText(
          "1. Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of\nNon-Pressurised Tank, plumbing work for air release.\n2. Pedestal.",
        ).rows,
      ).toEqual([
        point("Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of Non-Pressurised Tank, plumbing work for air release."),
        point("Pedestal."),
      ]);
    });

    it("keeps a numbered point's second paragraph with it, when the next number follows", () => {
      expect(
        rowsFromPastedText("1. Plumbing between the tank and the heat pump.\nIn case of a pool: between the filter and the heat pump.\n2. Wiring within 5 meters.").rows,
      ).toEqual([
        point("Plumbing between the tank and the heat pump. In case of a pool: between the filter and the heat pump."),
        point("Wiring within 5 meters."),
      ]);
    });

    it("does not put lines together that are separate points: short ones, whole sentences, titles and marked lines", () => {
      // A short line, even without an end, is a point of its own.
      expect(rowsFromPastedText("• Payment: 50% advance with the order, balance before\n• delivery in 4 weeks").rows.map((r) => r.text)).toEqual([
        "Payment: 50% advance with the order, balance before",
        "delivery in 4 weeks",
      ]);
      // A long line that is a whole sentence ends the point, whatever the next line starts with.
      expect(
        rowsFromPastedText(
          "Prices are ex-works and valid for thirty days from the date of this quotation only.\nwithin 4 weeks of the advance",
        ).rows.map((r) => r.text),
      ).toEqual(["Prices are ex-works and valid for thirty days from the date of this quotation only.", "within 4 weeks of the advance"]);
      // A line that stops on "of" is not joined with a title that follows it.
      expect(
        rowsFromPastedText(
          "Payment is due within thirty days of the date of the invoice, with the balance in the ordinary course of\nDelivery\nin 4 weeks",
        ).rows.map((r) => r.text),
      ).toEqual(["Payment is due within thirty days of the date of the invoice, with the balance in the ordinary course of", "Delivery", "in 4 weeks"]);
    });
  });

  describe("with the bold lines of the document", () => {
    const bold = new Set([pasteKey("Payment terms"), pasteKey("Delivery")]);

    it("takes the bold lines for headings and every other line for a point", () => {
      const pasted = rowsFromPastedText("Payment terms\nBalance Due\nDelivery\nin 4 weeks", bold);
      expect(pasted.rows).toEqual([heading("Payment terms"), point("Balance Due"), heading("Delivery"), point("in 4 weeks")]);
    });

    it("matches a bold line however its number and spacing were written", () => {
      expect(rowsFromPastedText("1.\tPayment  terms\n50% advance", bold).rows).toEqual([heading("Payment terms"), point("50% advance")]);
    });

    it("goes by the lines' own look instead when everything is bold, or nothing is", () => {
      const everything = new Set([pasteKey("Payment"), pasteKey("50% advance")]);
      expect(rowsFromPastedText("Payment\n50% advance", everything).rows).toEqual([heading("Payment"), point("50% advance")]);
      expect(rowsFromPastedText("Payment\n50% advance", new Set()).rows).toEqual([heading("Payment"), point("50% advance")]);
      // Most lines bold is not a document with bold headings.
      const most = new Set(["a one", "b two", "c three", "d four", "e five"].map(pasteKey));
      expect(rowsFromPastedText("a one\nb two\nc three\nd four\ne five\nf six", most).rows.map((r) => r.heading)).toEqual([
        false,
        false,
        false,
        false,
        false,
        false,
      ]);
    });

    it("still takes a line in capitals or ending with a colon for a heading", () => {
      expect(rowsFromPastedText("Payment terms\nin advance\nDELIVERY\nnotes:\nin 4 weeks", bold).rows.map((r) => r.heading)).toEqual([
        true,
        false,
        true,
        true,
        false,
      ]);
    });
  });
});

describe("addProductPoints", () => {
  const machine = { name: "Commercial Heat Pump 37 kW", points: [point("One unit with its controller."), point("Commissioning is included.")] };

  it("adds a machine's points to the end, under a heading with its name", () => {
    const rows = [heading("Payment"), point("50% advance")];
    expect(addProductPoints(rows, machine)).toEqual([
      heading("Payment"),
      point("50% advance"),
      heading("Commercial Heat Pump 37 kW"),
      point("One unit with its controller."),
      point("Commissioning is included."),
    ]);
  });

  it("adds no heading of its own when the machine's points start with one", () => {
    const own = { name: "Pool Heat Pump 21 kW", points: [heading("Supply"), point("One unit."), heading("Electrical"), point("Own breaker.")] };
    expect(addProductPoints([point("GST extra")], own)).toEqual([point("GST extra"), ...own.points]);
  });

  it("adds nothing for a machine whose points are already in the list, however it was put on twice", () => {
    const once = addProductPoints([point("GST extra")], machine);
    expect(addProductPoints(once, machine)).toEqual(once);
    const twice = addProductPoints(addProductPoints([], machine), machine);
    expect(twice.filter((r) => r.heading)).toHaveLength(1);
  });

  it("adds them again when they have been changed or taken out", () => {
    const changed = [heading("Commercial Heat Pump 37 kW"), point("One unit, supplied by us."), point("Commissioning is included.")];
    expect(addProductPoints(changed, machine)).toHaveLength(changed.length + 3);
  });

  it("leaves the list as it was for a machine with no points, and does not change the list it was given", () => {
    const rows = [point("GST extra")];
    expect(addProductPoints(rows, { name: "Spare", points: [] })).toEqual(rows);
    expect(addProductPoints(rows, { name: "Spare" })).toEqual(rows);
    expect(addProductPoints(rows, { name: "Spare", points: [point("  ")] })).toEqual(rows);
    addProductPoints(rows, machine);
    expect(rows).toEqual([point("GST extra")]);
  });
});
