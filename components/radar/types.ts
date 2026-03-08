export type RadarItem = {
  ad_account_id?: string | null;
  account_ref?: string | null;
  account_name?: string | null;
  platform?: string | null;
  status?: string | null;
  investment_30d?: number | null;
  revenue_30d?: number | null;
  conversions_30d?: number | null;
  roi_30d?: number | null;
  profit_30d?: number | null;
  decision?: string | null;
  confidence?: string | null;
};

export type ProjectionItem = {
  ad_account_id?: string | null;
  platform?: string | null;
  account_name?: string | null;
  projected_conversions_30d?: number | null;
  projected_revenue_30d?: number | null;
  projected_profit_30d?: number | null;
};

export type InsightItem = {
  ad_id?: string | null;
  ad_name?: string | null;
  platform?: string | null;
  decision?: string | null;
  confidence?: string | null;
  roi_30d?: number | null;
  recommendation?: string | null;
  rationale?: string | null;
  insight_type?: string | null;
  generated_at?: string | null;
};

export type RadarApiResponse = {
  radar?: RadarItem[];
  projection?: ProjectionItem[];
  insights?: InsightItem[];
  error?: string;
};
