import { parseMerchantReply } from "../lib/origem-assistant/parseMerchantReply";

type Expected = {
  status: "parsed" | "ambiguous" | "invalid";
  itemIndex?: number;
  shortRef?: string;
  action: "sale" | "appointment" | "no_sale" | "unknown";
  amount?: number;
  currency?: "BRL";
  externalOrderId?: string;
  absent?: Array<"itemIndex" | "shortRef" | "amount" | "externalOrderId" | "currency">;
};

type TestCase = {
  name: string;
  input: string;
  expected: Expected;
};

const cases: TestCase[] = [
  {
    name: "sale_simple",
    input: "1 venda 1200",
    expected: {
      status: "parsed",
      itemIndex: 1,
      action: "sale",
      amount: 1200,
      currency: "BRL",
    },
  },
  {
    name: "sale_brl_comma",
    input: "1 venda R$ 1.200,50",
    expected: {
      status: "parsed",
      action: "sale",
      amount: 1200.5,
      currency: "BRL",
    },
  },
  {
    name: "sale_with_order",
    input: "1 venda 1200 pedido 8891",
    expected: {
      status: "parsed",
      action: "sale",
      amount: 1200,
      externalOrderId: "8891",
    },
  },
  {
    name: "short_ref_sale",
    input: "OA-7F3KM venda 1200",
    expected: {
      status: "parsed",
      shortRef: "OA-7F3KM",
      action: "sale",
      amount: 1200,
    },
  },
  {
    name: "short_ref_sale_with_order",
    input: "OA-7F3KM venda 1200 pedido 8891",
    expected: {
      status: "parsed",
      shortRef: "OA-7F3KM",
      action: "sale",
      amount: 1200,
      externalOrderId: "8891",
    },
  },
  {
    name: "appointment",
    input: "2 agendou",
    expected: {
      status: "parsed",
      itemIndex: 2,
      action: "appointment",
      absent: ["amount"],
    },
  },
  {
    name: "no_sale_accent",
    input: "3 não",
    expected: {
      status: "parsed",
      itemIndex: 3,
      action: "no_sale",
      absent: ["amount"],
    },
  },
  {
    name: "no_sale_ascii",
    input: "3 nao",
    expected: {
      status: "parsed",
      itemIndex: 3,
      action: "no_sale",
      absent: ["amount"],
    },
  },
  {
    name: "invalid_zero_amount",
    input: "1 venda 0",
    expected: {
      status: "invalid",
      action: "sale",
    },
  },
  {
    name: "ambiguous_missing_amount",
    input: "1 venda",
    expected: {
      status: "ambiguous",
      action: "sale",
      itemIndex: 1,
      absent: ["amount"],
    },
  },
  {
    name: "ambiguous_sale_free_text",
    input: "acho que vendeu",
    expected: {
      status: "ambiguous",
      action: "sale",
      absent: ["amount", "itemIndex", "shortRef"],
    },
  },
  {
    name: "ambiguous_unknown_free_text",
    input: "talvez fechou",
    expected: {
      status: "ambiguous",
      action: "unknown",
      absent: ["amount"],
    },
  },
  {
    name: "ambiguous_order_without_amount",
    input: "1 venda pedido 8891",
    expected: {
      status: "ambiguous",
      action: "sale",
      itemIndex: 1,
      externalOrderId: "8891",
      absent: ["amount"],
    },
  },
  {
    name: "invalid_short_ref_shape",
    input: "OA-7F3K venda 1200",
    expected: {
      status: "ambiguous",
      action: "unknown",
      absent: ["shortRef", "amount", "itemIndex"],
    },
  },
];

function formatValue(value: unknown): string {
  return JSON.stringify(value);
}

function assertCase(testCase: TestCase): string[] {
  const result = parseMerchantReply(testCase.input);
  const failures: string[] = [];

  for (const [key, expectedValue] of Object.entries(testCase.expected)) {
    if (key === "absent") continue;

    const actualValue = result[key as keyof typeof result];
    if (actualValue !== expectedValue) {
      failures.push(
        `${key}: expected ${formatValue(expectedValue)}, got ${formatValue(actualValue)}`
      );
    }
  }

  for (const absentKey of testCase.expected.absent ?? []) {
    if (result[absentKey] !== undefined) {
      failures.push(`${absentKey}: expected absent, got ${formatValue(result[absentKey])}`);
    }
  }

  return failures;
}

let passed = 0;
let failed = 0;

for (const testCase of cases) {
  const failures = assertCase(testCase);

  if (failures.length === 0) {
    passed += 1;
    console.log(`✓ ${testCase.name}`);
  } else {
    failed += 1;
    console.error(`✗ ${testCase.name}`);
    for (const failure of failures) {
      console.error(`  - ${failure}`);
    }
  }
}

if (failed > 0) {
  console.error(`FAIL ${failed}/${cases.length} failed, ${passed}/${cases.length} passed`);
  process.exit(1);
}

console.log(`PASS ${passed}/${cases.length} passed`);
