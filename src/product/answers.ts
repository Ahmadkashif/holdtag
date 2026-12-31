/** What can be typed into a hospital's own form. */
export const ANSWERS = { name: "Patient's name", born: "Date of birth", phone: "Phone", address: "Address", ref: "Account number", balance: "Balance", people: "People in the household", year: "Income for a year", month: "Income for a month", insured: "Has insurance (yes or no)", today: "Today's date" } as const;
export type Slot = keyof typeof ANSWERS;
