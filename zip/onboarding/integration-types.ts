export type IntegrationReadinessInput = {
  has_ad_account: boolean;
  has_pixel: boolean;
  has_whatsapp_sales: boolean;
  has_order_tracking: boolean;
  has_admin_access: boolean;
};

export type IntegrationStatus = "not_ready" | "partial" | "ready";
