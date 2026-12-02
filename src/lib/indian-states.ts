/** The 28 states and 8 union territories of India, spelled as they are shown on screen and saved on a lead. */
export const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
] as const;

export type IndianState = (typeof INDIAN_STATES)[number];

/** Lower-case words with every punctuation mark folded away and "&" read as "and", so "J&K" and "j and k" compare equal. */
function key(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const DADRA_DAMAN: IndianState = "Dadra and Nagar Haveli and Daman and Diu";

/** Other ways people write a state: older names, short forms, a missing space, the postal abbreviations. */
const ALIASES: Record<string, IndianState> = {
  orissa: "Odisha",
  uttaranchal: "Uttarakhand",
  pondicherry: "Puducherry",
  tamilnadu: "Tamil Nadu",
  chattisgarh: "Chhattisgarh",
  chhatisgarh: "Chhattisgarh",
  telengana: "Telangana",
  "new delhi": "Delhi",
  "nct of delhi": "Delhi",
  "delhi ncr": "Delhi",
  "national capital territory of delhi": "Delhi",
  "jammu kashmir": "Jammu and Kashmir",
  "j and k": "Jammu and Kashmir",
  "andaman nicobar islands": "Andaman and Nicobar Islands",
  "andaman and nicobar": "Andaman and Nicobar Islands",
  "andaman nicobar": "Andaman and Nicobar Islands",
  "dadra and nagar haveli": DADRA_DAMAN,
  "dadra nagar haveli": DADRA_DAMAN,
  "daman and diu": DADRA_DAMAN,
  "daman diu": DADRA_DAMAN,
  "dadra nagar haveli daman diu": DADRA_DAMAN,
  ap: "Andhra Pradesh",
  ar: "Arunachal Pradesh",
  as: "Assam",
  br: "Bihar",
  cg: "Chhattisgarh",
  ga: "Goa",
  gj: "Gujarat",
  hr: "Haryana",
  hp: "Himachal Pradesh",
  jh: "Jharkhand",
  ka: "Karnataka",
  kl: "Kerala",
  mp: "Madhya Pradesh",
  mh: "Maharashtra",
  mn: "Manipur",
  ml: "Meghalaya",
  mz: "Mizoram",
  nl: "Nagaland",
  od: "Odisha",
  or: "Odisha",
  pb: "Punjab",
  rj: "Rajasthan",
  sk: "Sikkim",
  tn: "Tamil Nadu",
  ts: "Telangana",
  tg: "Telangana",
  tr: "Tripura",
  up: "Uttar Pradesh",
  uk: "Uttarakhand",
  wb: "West Bengal",
  an: "Andaman and Nicobar Islands",
  ch: "Chandigarh",
  dn: DADRA_DAMAN,
  dd: DADRA_DAMAN,
  dl: "Delhi",
  jk: "Jammu and Kashmir",
  la: "Ladakh",
  ld: "Lakshadweep",
  py: "Puducherry",
};

const BY_KEY = new Map<string, IndianState>();
for (const state of INDIAN_STATES) BY_KEY.set(key(state), state);
for (const [alias, state] of Object.entries(ALIASES)) BY_KEY.set(key(alias), state);

/** The state as it is spelled in `INDIAN_STATES` for whatever was typed ("rajasthan", "RJ", "Orissa"), or null if it is none of them. */
export function normaliseState(value: string | null | undefined): IndianState | null {
  const text = key(value ?? "");
  return text === "" ? null : (BY_KEY.get(text) ?? null);
}
