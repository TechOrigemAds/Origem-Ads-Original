const REF_PLACEHOLDER = "{ref}";

function hasRefMarker(message: string): boolean {
  return /\[ref:\s*[A-Za-z0-9]{6,}\]/i.test(message);
}

export function composePrefillMessage(prefillMessage: string | null | undefined, refCode: string): string {
  const baseMessage = (prefillMessage ?? "").trim();

  if (!baseMessage) {
    return `[ref: ${refCode}]`;
  }

  const replacedMessage = baseMessage.includes(REF_PLACEHOLDER)
    ? baseMessage.split(REF_PLACEHOLDER).join(refCode)
    : baseMessage;

  if (hasRefMarker(replacedMessage)) {
    return replacedMessage;
  }

  return `${replacedMessage} [ref: ${refCode}]`;
}
