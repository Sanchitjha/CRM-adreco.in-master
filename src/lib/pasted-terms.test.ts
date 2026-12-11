import { describe, expect, it } from "vitest";
import { pointCounts, pointSections, rowsFromPastedText } from "./quotation-points";
import { starterStandardPoints } from "./starter-points";

// The company's own Terms and Conditions document ("Terms and Conditions.pdf", Adreco Engineering Pvt Ltd) pasted into the
// list of points, the way the client's people do it: from the Word document, where each paragraph is one line, and from the
// PDF, where every line is cut at the edge of the page. The characters are the document's own (its curly apostrophes, the
// missing space in "8.Legal Jurisdiction", the "Contractor" next to the MCB).

const AS_WORD = [
  "Terms and Conditions",
  "1. Payment Terms",
  "50% in advance by DD/ Cheque favouring Adreco Engineering Pvt Ltd, along with technically and commercially clear Purchase Order, 45% against Performa invoice before delivery and 5% against installation and commissioning.",
  "2. Advance Payment & Payment delay clause",
  "Any advance payment received will be considered as the complete agreement of all terms and conditions mentioned below.",
  "Advance payment is non-refundable in case of order cancellation from client side.",
  "Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week, of the total order value. Payment delay by the client exceeding 90 days will serve unconditional authority without any prior notification by the company herein to claim back the installed/delivered equipment’s without any sort of financial and legal liability. In case of any dispute, the reimbursement amount (if any) remains at the company’s discretion.",
  "3. Validity",
  "This quotation is valid for 30 days from the date of this proposal.",
  "4. Response Time",
  "Normal reporting time at the site for a repair call from the customer is about 48 business hours. Parallel efforts will be on to resolve the issue over a telephonic conversation with a competent technical person. If available at the site.",
  "5. Resolution Time",
  "Resolution time shall be majorly dependent on the nature of the problem and shall be resolved within 2-3 days depending on the problem.",
  "6. Delivery Terms",
  "The equipment would be delivered within 4-5 business weeks from the date of acceptance of your technically & commercially clear order along with the advance payment. Delivery duration is subject of ready Stock availability or any delay due to unknown situation like Pandemic, Floods etc.",
  "7. Force Majeure",
  "Adreco Engineering Pvt Ltd., shall take all necessary steps to ensure prompt delivery, installation, commissioning, and maintenance of the infrastructure as mutually agreed upon. However, Adreco Engineering Pvt Ltd, adheres no responsibility for any delays due to natural calamities/disorders like floods, riots etc.",
  "8.Legal Jurisdiction",
  "Both the parties shall submit their entire dispute arising out of or in connection with this proposal/agreement to the exclusive jurisdiction of the Court of Chandigarh only.",
  "9. Warranty Terms",
  "Two-year warranty against any manufacturing defects only from the date of delivery of Heat pump.",
  "10. AMC Terms",
  "AMC is agreed only upon mutual agreement after the commissioning of the heat pumps.",
  "11. Water Hardness",
  "It is the responsibility of the client to provide softened water to the equipment, failed to which the company will not be held responsible for scaling and corrosion of the tanks and heat pumps. The durability of the units will reduce due to hard water. The permissible hardness is less than 300 ppm.",
  "12. T&C Acceptance Clause",
  "Any payment received from the client in response to the final proposal shall hereafter be considered as a legal acceptance of all the above Terms and Conditions.",
  "13. Installation, Testing and Commissioning Visit",
  "Our team will visit the site only twice for installation, testing and commissioning, in case of any additional visit required, client will have to pay the expanse for the same.",
  "Scope of work for the Client",
  "1. Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of Non-Pressurised Tank, plumbing work for air release from the tank.",
  "2. Suitable pedestal construction as suggested by our engineer.",
  "3. Electrical input cable with suitable MCB & Contractor or Electrical control panel within 2.5 to 5 meters of system.",
  "4. Softened water to the tank (if the hardness is more than 300 ppm).",
  "5. Crane operation for Unloading, Shifting, Positioning of tank and heat pumps on the pedestal.",
  "Our Scope of work",
  "1. Supply, installation and commissioning of the above-mentioned materials at site, maintenance for one year from the date of delivery of the materials.",
  "2. Plumbing between the storage tank, heat pumps with insulation alone.",
  "In case of Swimming Pool: Between Filtration Unit and Heat Pump alone.",
  "3. Electrical connection within 5 meters of Hot Water System.",
].join("\n");

// The same document copied from the PDF: each line ends where the page does. (Only the parts that show how lines are
// cut are here; a copy from the PDF also brings the footer of each page, which has to be deleted by hand.)
const FROM_PDF = [
  "1. Payment Terms",
  "50% in advance by DD/ Cheque favouring Adreco Engineering Pvt Ltd, along with technically and",
  "commercially clear Purchase Order, 45% against Performa invoice before delivery and 5% against",
  "installation and commissioning.",
  "2. Advance Payment & Payment delay clause",
  "Any advance payment received will be considered as the complete agreement of all terms and",
  "conditions mentioned below.",
  "Advance payment is non-refundable in case of order cancellation from client side.",
  "Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week,",
  "of the total order value. Payment delay by the client exceeding 90 days will serve unconditional",
  "authority without any prior notification by the company herein to claim back the",
  "installed/delivered equipment’s without any sort of financial and legal liability. In case of any",
  "dispute, the reimbursement amount (if any) remains at the company’s discretion.",
  "3. Validity",
  "This quotation is valid for 30 days from the date of this proposal.",
  "Scope of work for the Client",
  "1. Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of",
  "Non-Pressurised Tank, plumbing work for air release from the tank.",
  "2. Suitable pedestal construction as suggested by our engineer.",
  "3. Electrical input cable with suitable MCB & Contractor or Electrical control panel within 2.5 to 5",
  "meters of system.",
  "4. Softened water to the tank (if the hardness is more than 300 ppm).",
  "Our Scope of work",
  "1. Supply, installation and commissioning of the above-mentioned materials at site, maintenance for",
  "one year from the date of delivery of the materials.",
  "2. Plumbing between the storage tank, heat pumps with insulation alone.",
  "In case of Swimming Pool: Between Filtration Unit and Heat Pump alone.",
  "3. Electrical connection within 5 meters of Hot Water System.",
].join("\n");

// What the document says apart from the Note, as the suggested points have it: straight apostrophes, and "Contactor"
// where the document has "Contractor" next to an MCB.
const asSuggested = (text: string) => text.replace(/’/g, "'").replace("MCB & Contractor", "MCB & Contactor");

describe("a paste of the company's Terms and Conditions document", () => {
  const pasted = rowsFromPastedText(AS_WORD);

  it("makes its 13 terms and two scopes of work into headings, with a point for each paragraph or numbered item", () => {
    // (Its first line, the title, is a heading with nothing under it: it can be deleted with one click.)
    expect(pasted.headings).toBe(16);
    expect(pasted.points).toBe(23);
    expect(pointSections(pasted.rows).map((s) => [s.heading, s.points.length])).toEqual([
      ["Terms and Conditions", 0],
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

  it("takes the numbers off the headings and the points, even where the document has no space after one", () => {
    expect(pasted.rows.some((row) => row.heading && row.text === "Legal Jurisdiction")).toBe(true);
    expect(pasted.rows.every((row) => !/^\d{1,2}\./.test(row.text))).toBe(true);
  });

  it("keeps a line that goes on after a numbered item with that item, as the document does", () => {
    const ours = pointSections(pasted.rows).find((s) => s.heading === "Our Scope of work");
    expect(ours?.points).toEqual([
      "Supply, installation and commissioning of the above-mentioned materials at site, maintenance for one year from the date of delivery of the materials.",
      "Plumbing between the storage tank, heat pumps with insulation alone. In case of Swimming Pool: Between Filtration Unit and Heat Pump alone.",
      "Electrical connection within 5 meters of Hot Water System.",
    ]);
  });

  it("is the suggested list of points, word for word, apart from the Note that comes before it", () => {
    const suggested = starterStandardPoints().slice(6);
    expect(pasted.rows[0]).toEqual({ heading: true, text: "Terms and Conditions" });
    expect(pasted.rows.slice(1).map((row) => ({ heading: row.heading, text: asSuggested(row.text) }))).toEqual(suggested);
    expect(pointCounts(starterStandardPoints())).toEqual({ headings: 16, points: 28 });
  });
});

describe("a paste of the same document copied from the PDF, with its lines cut at the edge of the page", () => {
  const pasted = rowsFromPastedText(FROM_PDF);
  const sections = pointSections(pasted.rows);
  const section = (title: string) => sections.find((s) => s.heading === title)?.points ?? [];

  it("puts a paragraph back together from its lines", () => {
    expect(section("Payment Terms")).toEqual([
      "50% in advance by DD/ Cheque favouring Adreco Engineering Pvt Ltd, along with technically and commercially clear Purchase Order, 45% against Performa invoice before delivery and 5% against installation and commissioning.",
    ]);
    const advance = section("Advance Payment & Payment delay clause");
    expect(advance).toHaveLength(3);
    expect(advance[0]).toBe("Any advance payment received will be considered as the complete agreement of all terms and conditions mentioned below.");
    expect(advance[2]).toMatch(/^Payment delayed by 15 business days .* equipment’s without any sort of financial and legal liability\. In case of any dispute, .* discretion\.$/);
  });

  it("puts a numbered item back together when its second line starts with a capital letter after a word that needs another", () => {
    expect(section("Scope of work for the Client")).toEqual([
      "Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of Non-Pressurised Tank, plumbing work for air release from the tank.",
      "Suitable pedestal construction as suggested by our engineer.",
      "Electrical input cable with suitable MCB & Contractor or Electrical control panel within 2.5 to 5 meters of system.",
      "Softened water to the tank (if the hardness is more than 300 ppm).",
    ]);
  });

  it("keeps the line that sits under a numbered item, before the next number, with that item", () => {
    expect(section("Our Scope of work")).toEqual([
      "Supply, installation and commissioning of the above-mentioned materials at site, maintenance for one year from the date of delivery of the materials.",
      "Plumbing between the storage tank, heat pumps with insulation alone. In case of Swimming Pool: Between Filtration Unit and Heat Pump alone.",
      "Electrical connection within 5 meters of Hot Water System.",
    ]);
  });

  it("finds the same headings as the paste from Word", () => {
    expect(pasted.rows.filter((row) => row.heading).map((row) => row.text)).toEqual([
      "Payment Terms",
      "Advance Payment & Payment delay clause",
      "Validity",
      "Scope of work for the Client",
      "Our Scope of work",
    ]);
  });
});
