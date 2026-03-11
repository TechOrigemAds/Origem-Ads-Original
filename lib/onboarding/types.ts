export type PrimaryGoal = "scale_profit" | "increase_sales" | "reduce_waste";

export type BusinessGoalInput = {
  primary_goal: PrimaryGoal;
  baseline_roas?: number;
  target_roas?: number;
  avg_order_value?: number;
  monthly_ad_spend?: number;
};
