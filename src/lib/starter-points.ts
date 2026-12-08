import type { PointRow } from "@/lib/quotation-points";

/**
 * Ready-made quotation points to start from, so that nobody has to type a whole set of terms: Adreco's standard Terms and
 * Conditions document (its 13 terms, the scope of work for the client and Adreco's own scope of work), and, for each
 * machine, the notes that belong to that machine alone. Nothing here is saved or put on a quotation by itself: an
 * administrator loads them into the list, reads them and saves. After that they are the company's own points, changed in
 * the same places as any others.
 */

const heading = (text: string): PointRow => ({ heading: true, text });
const point = (text: string): PointRow => ({ heading: false, text });

/**
 * The terms and conditions every new quotation starts with, once an administrator has loaded and saved them. They follow
 * the company's Terms and Conditions document heading by heading and in its order, in its own words: a long clause is split
 * into one point for each of its sentences, and only slips of spelling and grammar are put right. Anything else about the
 * terms (the periods, the percentages, the penalty) is the company's to change and is changed in the list, not here.
 *
 * Every point ends with a full stop (or a bracket), so that reading the list back from pasted text never takes a point for
 * a heading (see rowsFromPastedText).
 */
export function starterStandardPoints(): PointRow[] {
  return [
    heading("Payment Terms"),
    point("50% in advance by DD/cheque favouring Adreco Engineering Pvt Ltd, along with a technically and commercially clear Purchase Order."),
    point("45% against Proforma invoice before delivery."),
    point("5% against installation and commissioning."),

    heading("Advance Payment & Payment Delay Clause"),
    point("Any advance payment received will be considered as the complete agreement of all terms and conditions mentioned below."),
    point("Advance payment is non-refundable in case of order cancellation from client side."),
    point("Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week, of the total order value."),
    point(
      "Payment delay by the client exceeding 90 days will serve unconditional authority without any prior notification by the company herein to claim back the installed/delivered equipment without any sort of financial and legal liability.",
    ),
    point("In case of any dispute, the reimbursement amount (if any) remains at the company's discretion."),

    heading("Validity"),
    point("This quotation is valid for 30 days from the date of this proposal."),

    heading("Response Time"),
    point("Normal reporting time at the site for a repair call from the customer is about 48 business hours."),
    point("Parallel efforts will be on to resolve the issue over a telephonic conversation with a competent technical person, if available at the site."),

    heading("Resolution Time"),
    point("Resolution time shall be majorly dependent on the nature of the problem and shall be resolved within 2-3 days depending on the problem."),

    heading("Delivery Terms"),
    point(
      "The equipment would be delivered within 4-5 business weeks from the date of acceptance of your technically & commercially clear order along with the advance payment.",
    ),
    point("Delivery duration is subject to ready stock availability or any delay due to unknown situation like Pandemic, Floods etc."),

    heading("Force Majeure"),
    point(
      "Adreco Engineering Pvt Ltd shall take all necessary steps to ensure prompt delivery, installation, commissioning, and maintenance of the infrastructure as mutually agreed upon.",
    ),
    point("However, Adreco Engineering Pvt Ltd accepts no responsibility for any delays due to natural calamities/disorders like floods, riots etc."),

    heading("Legal Jurisdiction"),
    point(
      "Both the parties shall submit their entire dispute arising out of or in connection with this proposal/agreement to the exclusive jurisdiction of the Court of Chandigarh only.",
    ),

    heading("Warranty Terms"),
    point("Two-year warranty against any manufacturing defects only from the date of delivery of Heat pump."),

    heading("AMC Terms"),
    point("AMC is agreed only upon mutual agreement after the commissioning of the heat pumps."),

    heading("Water Hardness"),
    point(
      "It is the responsibility of the client to provide softened water to the equipment, failing which the company will not be held responsible for scaling and corrosion of the tanks and heat pumps.",
    ),
    point("The durability of the units will reduce due to hard water. The permissible hardness is less than 300 ppm."),

    heading("T&C Acceptance Clause"),
    point("Any payment received from the client in response to the final proposal shall hereafter be considered as a legal acceptance of all the above Terms and Conditions."),

    heading("Installation, Testing and Commissioning Visit"),
    point(
      "Our team will visit the site only twice for installation, testing and commissioning. In case of any additional visit required, the client will have to pay the expense for the same.",
    ),

    heading("Scope of work for the Client"),
    point(
      "Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of Non-Pressurised Tank, plumbing work for air release from the tank.",
    ),
    point("Suitable pedestal construction as suggested by our engineer."),
    point("Electrical input cable with suitable MCB & Contactor or Electrical control panel within 2.5 to 5 meters of system."),
    point("Softened water to the tank (if the hardness is more than 300 ppm)."),
    point("Crane operation for Unloading, Shifting, Positioning of tank and heat pumps on the pedestal."),

    heading("Our Scope of work"),
    point("Supply, installation and commissioning of the above-mentioned materials at site, maintenance for one year from the date of delivery of the materials."),
    point("Plumbing between the storage tank, heat pumps with insulation alone. In case of Swimming Pool: Between Filtration Unit and Heat Pump alone."),
    point("Electrical connection within 5 meters of Hot Water System."),
  ];
}

/** What the suggestion for a machine is built from: its details as they are kept on the product, or typed on its form. */
export type StarterMachine = {
  name?: string | null;
  heatingCapacityKw?: number | string | null;
  inputPowerKw?: number | string | null;
  cop?: number | string | null;
};

/** A figure from the product's form or record as short text ("37", "8.3"), or null when it is empty or not a positive number. */
function figure(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const number = typeof value === "number" ? value : Number(String(value).trim().replace(",", "."));
  return Number.isFinite(number) && number > 0 ? String(Number(number.toFixed(2))) : null;
}

/**
 * The points a machine brings to a quotation when nobody has written its own: only what belongs to that machine, which is
 * the load its electrical supply is sized for and how to read its performance figures. What the customer provides at the
 * site (water, pedestal, electrical feed, crane) is the client's scope of work in the standard points, so it is not said
 * again here in other words. The list starts with a heading that names the machine, so that several machines on one
 * quotation each keep their own block. The machine's own figures are put in where they are known and left out where they
 * are not, and nothing is claimed that the product's details do not say.
 */
export function starterMachinePoints(machine: StarterMachine): PointRow[] {
  const name = (machine.name ?? "").trim() || "Heat pump";
  const capacity = figure(machine.heatingCapacityKw);
  const power = figure(machine.inputPowerKw);
  const cop = figure(machine.cop);

  const electrical = power
    ? `Electrical: the machine's rated input power is ${power} kW, so the input cable, MCB and contactor are to be sized for that load, as per the machine's nameplate and the local code.`
    : "Electrical: the input cable, MCB and contactor are to be sized as per the machine's nameplate and the local code.";

  const figures = [capacity ? `${capacity} kW heating capacity` : null, cop ? `COP ${cop}` : null].filter((part): part is string => part !== null);
  const performance =
    figures.length > 0
      ? `Performance: ${figures.join(" and ")} ${figures.length === 1 ? "is" : "are"} at the rated conditions in the machine's datasheet; the actual output varies with the temperature of the air and of the water.`
      : "Performance: the figures are at the rated conditions in the machine's datasheet; the actual output varies with the temperature of the air and of the water.";

  return [
    heading(`${name}: installation notes`),
    point(electrical),
    point(performance),
  ];
}

/** The machine's details out of a product form's fields (they are named as on the product), for the suggestion button. */
export function machineFromForm(data: { get(name: string): unknown }): StarterMachine {
  const text = (field: string) => {
    const value = data.get(field);
    return typeof value === "string" ? value : null;
  };
  return {
    name: text("name"),
    heatingCapacityKw: text("heatingCapacityKw"),
    inputPowerKw: text("inputPowerKw"),
    cop: text("cop"),
  };
}
