/** The choices in the forms. Kept apart so that a page can load them without the checks. */
export const PAY = { year: ["a year", 1], month: ["a month", 12], twoweeks: ["every two weeks", 26], week: ["a week", 52] } as const;
export const SENT = { email: "By email", fax: "By fax", mail: "By mail", portal: "On the hospital's website", hand: "By hand" } as const;
export const DECIDED = { free: "Took the whole bill off", part: "Took part of it off", no: "Did not approve it", withdrawn: "The patient took the application back" } as const;
export type Pay = keyof typeof PAY;
