-- Adreco's own Terms and Conditions become the starting points of every new quotation, so that nobody has to load them
-- by hand: a new quotation opens with the Note, the payment terms, the warranty terms and the rest already on it, each of
-- which can still be removed or changed on that quotation.
--
-- This is done only while the company has no standard points of its own (never saved, or emptied). Whatever an
-- administrator has saved under Settings, Standard quotation points is left exactly as it is, and so is a company
-- profile that already has points. The text is the CRM's built-in suggestion as it stood on 2026-12-11
-- (src/lib/starter-points.ts): 16 headings and 28 points, one to a line, a heading written "# Heading", the way
-- points are kept. If the company profile row does not exist yet it is made, with the same name the CRM gives it on its
-- first save.

INSERT INTO "CompanyProfile" ("id", "legalName", "standardPoints", "updatedAt")
VALUES (
  'singleton',
  'Adreco Engineering Pvt Ltd',
  $adreco_terms$# Note
Unloading, Shifting and Placement of above system is at client scope and not added in above commercials.
Transportation charges have to be paid by client at actuals.
Any Civil work required is under client scope.
Building Plumbing Line for FCU's is under client scope.
Accommodation and Food for installation engineers has to be provided by Client.
# Payment Terms
50% in advance by DD/ Cheque favouring Adreco Engineering Pvt Ltd, along with technically and commercially clear Purchase Order, 45% against Performa invoice before delivery and 5% against installation and commissioning.
# Advance Payment & Payment delay clause
Any advance payment received will be considered as the complete agreement of all terms and conditions mentioned below.
Advance payment is non-refundable in case of order cancellation from client side.
Payment delayed by 15 business days of the agreed timeline will incur a penalty of 0.5% per week, of the total order value. Payment delay by the client exceeding 90 days will serve unconditional authority without any prior notification by the company herein to claim back the installed/delivered equipment's without any sort of financial and legal liability. In case of any dispute, the reimbursement amount (if any) remains at the company's discretion.
# Validity
This quotation is valid for 30 days from the date of this proposal.
# Response Time
Normal reporting time at the site for a repair call from the customer is about 48 business hours. Parallel efforts will be on to resolve the issue over a telephonic conversation with a competent technical person. If available at the site.
# Resolution Time
Resolution time shall be majorly dependent on the nature of the problem and shall be resolved within 2-3 days depending on the problem.
# Delivery Terms
The equipment would be delivered within 4-5 business weeks from the date of acceptance of your technically & commercially clear order along with the advance payment. Delivery duration is subject of ready Stock availability or any delay due to unknown situation like Pandemic, Floods etc.
# Force Majeure
Adreco Engineering Pvt Ltd., shall take all necessary steps to ensure prompt delivery, installation, commissioning, and maintenance of the infrastructure as mutually agreed upon. However, Adreco Engineering Pvt Ltd, adheres no responsibility for any delays due to natural calamities/disorders like floods, riots etc.
# Legal Jurisdiction
Both the parties shall submit their entire dispute arising out of or in connection with this proposal/agreement to the exclusive jurisdiction of the Court of Chandigarh only.
# Warranty Terms
Two-year warranty against any manufacturing defects only from the date of delivery of Heat pump.
# AMC Terms
AMC is agreed only upon mutual agreement after the commissioning of the heat pumps.
# Water Hardness
It is the responsibility of the client to provide softened water to the equipment, failed to which the company will not be held responsible for scaling and corrosion of the tanks and heat pumps. The durability of the units will reduce due to hard water. The permissible hardness is less than 300 ppm.
# T&C Acceptance Clause
Any payment received from the client in response to the final proposal shall hereafter be considered as a legal acceptance of all the above Terms and Conditions.
# Installation, Testing and Commissioning Visit
Our team will visit the site only twice for installation, testing and commissioning, in case of any additional visit required, client will have to pay the expanse for the same.
# Scope of work for the Client
Feed water supply and hot water outlet with suitable NRV to and from the storage tank. In case of Non-Pressurised Tank, plumbing work for air release from the tank.
Suitable pedestal construction as suggested by our engineer.
Electrical input cable with suitable MCB & Contactor or Electrical control panel within 2.5 to 5 meters of system.
Softened water to the tank (if the hardness is more than 300 ppm).
Crane operation for Unloading, Shifting, Positioning of tank and heat pumps on the pedestal.
# Our Scope of work
Supply, installation and commissioning of the above-mentioned materials at site, maintenance for one year from the date of delivery of the materials.
Plumbing between the storage tank, heat pumps with insulation alone. In case of Swimming Pool: Between Filtration Unit and Heat Pump alone.
Electrical connection within 5 meters of Hot Water System.$adreco_terms$,
  (now() AT TIME ZONE 'utc')
)
ON CONFLICT ("id") DO UPDATE
SET "standardPoints" = EXCLUDED."standardPoints", "updatedAt" = EXCLUDED."updatedAt"
WHERE "CompanyProfile"."standardPoints" IS NULL OR "CompanyProfile"."standardPoints" ~ '^\s*$';
