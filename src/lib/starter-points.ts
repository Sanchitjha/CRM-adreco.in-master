import type { PointRow } from "@/lib/quotation-points";

/**
 * Ready-made quotation points to start from, so that nobody has to type a whole set of terms: the terms most heat pump
 * suppliers put on a quotation, and, for each machine, the site requirements that come with it. They are only a starting
 * point. Nothing here is saved or put on a quotation by itself: an administrator loads them into the list, reads them,
 * changes what differs from the company's own terms (the payment, delivery and warranty periods above all) and saves.
 * After that they are the company's own points, changed in the same places as any others.
 */

const heading = (text: string): PointRow => ({ heading: true, text });
const point = (text: string): PointRow => ({ heading: false, text });

/** The terms and conditions every new quotation starts with, once an administrator has loaded and saved them. */
export function starterStandardPoints(): PointRow[] {
  return [
    heading("Prices and taxes"),
    point("Prices are ex-works and exclusive of GST, which is charged extra as applicable on the date of invoice."),
    point("Transport, loading, unloading and transit insurance are extra unless a transport charge is shown on this quotation."),
    point("Prices are for the items and quantities listed here; a change in quantity or specification will be quoted again."),
    heading("Validity"),
    point("This quotation is valid until the validity date shown on it; after that, prices and availability are to be confirmed."),
    heading("Payment"),
    point("50% advance with the purchase order."),
    point("50% balance against the proforma invoice, before dispatch."),
    point("Payment is by RTGS, NEFT or cheque in favour of the company."),
    heading("Delivery"),
    point("Delivery within 4 to 6 weeks from the later of the confirmed purchase order and the advance payment."),
    point("Delivery is ex-works; the dates are an estimate and can move for reasons beyond the company's control."),
    heading("Scope of supply and site"),
    point(
      "The supply is limited to the items listed in this quotation. Any work or item not listed, such as civil work, platform, hot water storage tank, piping, valves, insulation, electrical panel and cabling, is in the customer's scope.",
    ),
    point(
      "The customer keeps the site ready before the engineers arrive, with access and a safe place to work. A repeat visit caused by a site that is not ready is charged extra.",
    ),
    heading("Installation and commissioning"),
    point("Installation and commissioning, where they are included in this quotation, are done by the company's engineers."),
    point("Commissioning includes a test run and handing over the machine with a short operator briefing."),
    heading("Warranty"),
    point(
      "The warranty period is as stated for each machine; where none is stated it is 12 months from the date of commissioning, or 18 months from the date of dispatch, whichever ends first.",
    ),
    point("The warranty covers manufacturing defects in the parts supplied by the company, which are repaired or replaced at the company's choice."),
    point(
      "It does not cover damage from misuse, an unstable or wrong power supply, poor water quality or scaling, repair by anyone else, damage in transport after delivery, or natural calamities.",
    ),
    heading("General"),
    point("An order cannot be cancelled or changed after it is confirmed without the company's written agreement."),
    point("The goods remain the property of the company until the full payment is received."),
    point("The company is not liable for delay or failure caused by events beyond its control."),
    point("Any dispute is subject to the jurisdiction of the courts at the company's registered office."),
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
 * The points a machine brings to a quotation when nobody has written its own: what the customer has to provide for it
 * (power, water, a place to stand it) and how to read its performance figures. It starts with a heading that names the
 * machine, so that several machines on one quotation each keep their own block. The machine's own figures are put in
 * where they are known and left out where they are not, and nothing is claimed that the product's details do not say.
 */
export function starterMachinePoints(machine: StarterMachine): PointRow[] {
  const name = (machine.name ?? "").trim() || "Heat pump";
  const capacity = figure(machine.heatingCapacityKw);
  const power = figure(machine.inputPowerKw);
  const cop = figure(machine.cop);

  const electrical = power
    ? `Electrical supply: the customer provides a stable power supply with a dedicated breaker and earthing up to the machine. Its rated input power is ${power} kW; the cable and breaker are sized as per the machine's nameplate and the local code.`
    : "Electrical supply: the customer provides a stable power supply with a dedicated breaker and earthing up to the machine; the cable and breaker are sized as per the machine's nameplate and the local code.";

  const figures = [capacity ? `${capacity} kW heating capacity` : null, cop ? `COP ${cop}` : null].filter((part): part is string => part !== null);
  const performance =
    figures.length > 0
      ? `Performance: ${figures.join(" and ")} ${figures.length === 1 ? "is" : "are"} at the rated conditions in the machine's datasheet; the actual output varies with the temperature of the air and of the water.`
      : "Performance: the figures are at the rated conditions in the machine's datasheet; the actual output varies with the temperature of the air and of the water.";

  return [
    heading(`${name}: installation notes`),
    point(electrical),
    point("Water: clean, treated or soft water is to be used; hard or untreated water scales the heat exchanger."),
    point("Water: the customer provides the water inlet, outlet and drain points at the machine's location."),
    point(
      "Location: the machine stands outdoors or in a well-ventilated space, with free air flow around it and clear access for service, on a level platform that can carry its weight, provided by the customer.",
    ),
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
