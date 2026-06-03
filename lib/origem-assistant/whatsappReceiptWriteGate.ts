export const WHATSAPP_RECEIPT_WRITES_FLAG =
  "ORIGEM_ASSISTANT_WHATSAPP_RECEIPT_WRITES_ENABLED" as const;

export type WhatsappReceiptWriteGate =
  | {
      enabled: false;
      code:
        | "whatsapp_receipt_writes_disabled_env_missing"
        | "whatsapp_receipt_writes_disabled_env_false"
        | "whatsapp_receipt_writes_disabled_env_unexpected";
    }
  | {
      enabled: true;
      code: "whatsapp_receipt_writes_enabled_but_no_write_path_authorized";
    };

export type WhatsappReceiptWriteGateEnv = Partial<NodeJS.ProcessEnv>;

export function evaluateWhatsappReceiptWriteGate(
  env: WhatsappReceiptWriteGateEnv = process.env
): WhatsappReceiptWriteGate {
  const rawValue = env[WHATSAPP_RECEIPT_WRITES_FLAG];

  if (rawValue === "true") {
    return {
      enabled: true,
      code: "whatsapp_receipt_writes_enabled_but_no_write_path_authorized",
    };
  }

  if (rawValue === "false") {
    return {
      enabled: false,
      code: "whatsapp_receipt_writes_disabled_env_false",
    };
  }

  if (rawValue == null || rawValue === "") {
    return {
      enabled: false,
      code: "whatsapp_receipt_writes_disabled_env_missing",
    };
  }

  return {
    enabled: false,
    code: "whatsapp_receipt_writes_disabled_env_unexpected",
  };
}
