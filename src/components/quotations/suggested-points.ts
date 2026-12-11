import { machineFromForm, starterMachinePoints, starterStandardPoints } from "@/lib/starter-points";
import type { SuggestedPoints } from "@/components/quotations/points-editor";

/**
 * The ready-made lists the points editor can offer (see lib/starter-points). Loading one only fills the box: the person
 * reads it, changes what differs from their own terms and saves, and from then on the points are the company's own.
 */

/** Under Settings: the Note of Adreco's quotations and its standard Terms and Conditions, with the scope of work for the client and for Adreco. */
export const SUGGESTED_STANDARD_POINTS: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: () => starterStandardPoints(),
  note: "These are Adreco's standard Terms and Conditions: the Note that closes its quotations, the 13 terms, the scope of work for the client and our own scope of work. Read them, change anything that has changed since, then press Save standard points.",
};

/** On a quotation, for an administrator while the company has no standard points yet: the same terms, then saved from the form. */
export const SUGGESTED_FOR_QUOTATION: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: () => starterStandardPoints(),
  note: "These are Adreco's standard Terms and Conditions: the Note that closes its quotations, the 13 terms, the scope of work for the client and our own scope of work. Read them and change anything that has changed since. Press Save these as the standard points to keep them for every new quotation.",
};

/**
 * On a product's form: the notes that belong to the machine alone (the load its electrical supply is sized for and how to
 * read its performance), with the details typed on that form (capacity, input power, COP) put in. They are read from the
 * form the button sits in, as they stand when it is pressed.
 */
export const SUGGESTED_MACHINE_POINTS: SuggestedPoints = {
  label: "Fill with suggested points",
  rows: (button) => {
    const form = button.closest("form");
    return starterMachinePoints(form ? machineFromForm(new FormData(form)) : {});
  },
  note: "These are the notes for this machine alone, with its capacity, input power and COP put in. What the client provides at the site is in the standard points. Read them, change what you need, then press Save changes.",
};
