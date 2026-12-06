import { machineFromForm, starterMachinePoints, starterStandardPoints } from "@/lib/starter-points";
import type { SuggestedPoints } from "@/components/quotations/points-editor";

/**
 * The ready-made lists the points editor can offer (see lib/starter-points). Loading one only fills the box: the person
 * reads it, changes what differs from their own terms and saves, and from then on the points are the company's own.
 */

/** Under Settings: typical terms for a heat pump supplier. */
export const SUGGESTED_STANDARD_POINTS: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: () => starterStandardPoints(),
  note: "These are typical terms for a heat pump supplier. Read them, change what differs from your own terms (the payment, delivery and warranty periods above all), then press Save standard points.",
};

/** On a quotation, for an administrator while the company has no standard points yet: the same terms, then saved from the form. */
export const SUGGESTED_FOR_QUOTATION: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: () => starterStandardPoints(),
  note: "These are typical terms for a heat pump supplier. Read them and change what differs from your own terms (the payment, delivery and warranty periods above all). Press Save these as the standard points to keep them for every new quotation.",
};

/**
 * On a product's form: installation notes for the machine, with the details typed on that form (capacity, input power, COP)
 * put in. They are read from the form the button sits in, as they stand when it is pressed.
 */
export const SUGGESTED_MACHINE_POINTS: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: (button) => {
    const form = button.closest("form");
    return starterMachinePoints(form ? machineFromForm(new FormData(form)) : {});
  },
  note: "These are typical installation notes for a heat pump, with this machine's capacity, input power and COP put in. Read them, change what you need, then press Save changes.",
};
