import type { PaystubInput, Profile, ShiftInput } from "@/lib/schema";

/** SAMPLE — made-up teen. Maya, 15, cashier at "Burger Place" (made up). School week Jan 11–17, 2027. Federal rules only. */
export const MAYA_PROFILE: Profile = { age_band: "14-15", state: "", school_in_session: true };

export const MAYA_NAME = "Maya";
export const MAYA_EMPLOYER = "Burger Place";

export const MAYA_SHIFTS: ShiftInput[] = [
  { id: "maya-mon", date: "2027-01-11", start: "16:00", end: "19:00", tasks: ["cashier"], sample: true },
  { id: "maya-tue", date: "2027-01-12", start: "16:00", end: "23:30", tasks: ["cashier"], sample: true },
  { id: "maya-thu", date: "2027-01-14", start: "15:30", end: "18:30", tasks: ["cashier"], sample: true },
  { id: "maya-fri", date: "2027-01-15", start: "17:00", end: "21:00", tasks: ["cashier"], sample: true },
  { id: "maya-sat", date: "2027-01-16", start: "10:00", end: "18:00", tasks: ["cashier", "cleaning"], sample: true },
  { id: "maya-sun", date: "2027-01-17", start: "11:00", end: null, tasks: ["cashier"], sample: true },
];

export const MAYA_PAYSTUB: PaystubInput = {
  period_start: "2027-01-11",
  period_end: "2027-01-17",
  rate: 7.25,
  hours: 22,
  ot_hours: 0,
  gross: 159.5,
  deductions: [
    { label: "Social Security", amount: 9.89 },
    { label: "Medicare", amount: 2.31 },
    { label: "Uniform", amount: 15 },
  ],
  net: 132.3,
  employer: MAYA_EMPLOYER,
};
