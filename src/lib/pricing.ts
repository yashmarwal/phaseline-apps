// The price shown on the gym landing page. The real charge lives in the Razorpay plan (RAZORPAY_PLAN_ID), so this number
// must be changed together with that plan. Nothing else in the app hard-codes a price.
export const GYM_PRICE_RUPEES = 999;
export const GYM_PRICE_LABEL = `₹${GYM_PRICE_RUPEES.toLocaleString("en-IN")}`;
