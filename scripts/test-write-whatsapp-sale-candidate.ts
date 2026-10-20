import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  writeWhatsappSaleCandidate,
  type TrustedWhatsappSaleCandidateInput,
  type WriteWhatsappSaleCandidateResult,
  type WriteWhatsappSaleCandidateSupabaseClient,
} from "../lib/origem-assistant/writeWhatsappSaleCandidate";

type Check = {
  name: string;
  ok: boolean;
  detail?: string;
};

type LocalSupabaseStatus = {
  API_URL: string;
  SERVICE_ROLE_KEY: string;
};

type Fixture = {
  tenantA: string;
  tenantB: string;
  sourceA: string;
  sourceB: string;
  mappingA: string;
  mappingB: string;
  inboundA: string;
  inboundB: string;
};

const checks: Check[] = [];

function addCheck(name: string, ok: boolean, detail?: string) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function readLocalSupabaseStatus(): LocalSupabaseStatus {
  const output = execSync("npx supabase status", {
    cwd: process.cwd(),
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 60_000,
  });
  const status = JSON.parse(output.trim().split(/\r?\n/)[0] ?? "{}") as Partial<LocalSupabaseStatus>;
  if (!status.API_URL?.startsWith("http://127.0.0.1:") || !status.SERVICE_ROLE_KEY) {
    throw new Error("local supabase status missing local API_URL or SERVICE_ROLE_KEY");
  }
  return { API_URL: status.API_URL, SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY };
}

function runSql(sql: string): string {
  const tempDir = mkdtempSync(join(tmpdir(), "w2c3-candidate-writer-"));
  const queryPath = join(tempDir, "query.sql");

  try {
    writeFileSync(queryPath, sql, "utf8");
    const quotedPath = `"${queryPath.replace(/"/g, '\\"')}"`;
    try {
      return execSync(`npx supabase db query --local --file ${quotedPath}`, {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 60_000,
      });
    } catch (error) {
      const stderr =
        error instanceof Error && "stderr" in error
          ? String((error as { stderr?: Buffer | string }).stderr ?? "").trim()
          : "";
      const stdout =
        error instanceof Error && "stdout" in error
          ? String((error as { stdout?: Buffer | string }).stdout ?? "").trim()
          : "";
      throw new Error([stderr, stdout].filter(Boolean).join("\n") || (error instanceof Error ? error.message : String(error)));
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

function sqlString(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function sqlRows<T>(output: string): T[] {
  const parsed = JSON.parse(output.trim()) as { rows?: T[] };
  return parsed.rows ?? [];
}

function candidateInput(
  fixture: Fixture,
  patch: Partial<TrustedWhatsappSaleCandidateInput> = {}
): TrustedWhatsappSaleCandidateInput {
  return {
    tenantId: fixture.tenantA,
    mappingId: fixture.mappingA,
    salesSourceId: fixture.sourceA,
    providerMessageId: `wamid.w2c3.${fixture.tenantA}.candidate`,
    inboundEventId: fixture.inboundA,
    candidateStatus: "candidate_created",
    decisionCode: "candidate_created_structured",
    evidenceLevel: "structured",
    ...patch,
  };
}

async function cleanup(fixture: Fixture | null) {
  if (!fixture) return;
  const tenantList = [fixture.tenantA, fixture.tenantB].map(sqlString).join(", ");
  runSql(`
    do $$
    begin
    delete from public.whatsapp_sale_candidates where tenant_id in (${tenantList});
    delete from public.whatsapp_inbound_events where tenant_id in (${tenantList});
    delete from public.whatsapp_phone_number_mappings where tenant_id in (${tenantList});
    delete from public.sales_sources where tenant_id in (${tenantList});
    delete from public.tenants where id in (${tenantList});
    end
    $$;
  `);
}

async function seedFixtures(): Promise<Fixture> {
  const fixture: Fixture = {
    tenantA: randomUUID(),
    tenantB: randomUUID(),
    sourceA: randomUUID(),
    sourceB: randomUUID(),
    mappingA: randomUUID(),
    mappingB: randomUUID(),
    inboundA: randomUUID(),
    inboundB: randomUUID(),
  };

  await cleanup(fixture);

  runSql(`
    do $$
    begin
    insert into public.tenants (id, name)
    values
      (${sqlString(fixture.tenantA)}, 'W2C3 Candidate Writer Smoke A'),
      (${sqlString(fixture.tenantB)}, 'W2C3 Candidate Writer Smoke B');

    insert into public.sales_sources (
      id,
      tenant_id,
      source_type,
      provider,
      name,
      status,
      health_status,
      auth_type,
      token_lookup_key,
      secret_hash
    )
    values
      (
        ${sqlString(fixture.sourceA)},
        ${sqlString(fixture.tenantA)},
        'custom',
        'whatsapp_assistant',
        'W2C3 WhatsApp Source A',
        'active',
        'healthy',
        'hmac_header',
        ${sqlString(`w2c3_candidate_a_${fixture.tenantA.slice(0, 8)}`)},
        ${sqlString("a".repeat(64))}
      ),
      (
        ${sqlString(fixture.sourceB)},
        ${sqlString(fixture.tenantB)},
        'custom',
        'whatsapp_assistant',
        'W2C3 WhatsApp Source B',
        'active',
        'healthy',
        'hmac_header',
        ${sqlString(`w2c3_candidate_b_${fixture.tenantB.slice(0, 8)}`)},
        ${sqlString("b".repeat(64))}
      );

    insert into public.whatsapp_phone_number_mappings (
      id,
      tenant_id,
      sales_source_id,
      phone_number_id,
      business_account_id,
      status
    )
    values
      (
        ${sqlString(fixture.mappingA)},
        ${sqlString(fixture.tenantA)},
        ${sqlString(fixture.sourceA)},
        ${sqlString(`w2c3_phone_a_${fixture.tenantA.slice(0, 8)}`)},
        ${sqlString(`w2c3_waba_a_${fixture.tenantA.slice(0, 8)}`)},
        'active'
      ),
      (
        ${sqlString(fixture.mappingB)},
        ${sqlString(fixture.tenantB)},
        ${sqlString(fixture.sourceB)},
        ${sqlString(`w2c3_phone_b_${fixture.tenantB.slice(0, 8)}`)},
        ${sqlString(`w2c3_waba_b_${fixture.tenantB.slice(0, 8)}`)},
        'active'
      );

    insert into public.whatsapp_inbound_events (
      id,
      tenant_id,
      sales_source_id,
      mapping_id,
      phone_number_id,
      business_account_id,
      provider_message_id,
      message_type
    )
    values
      (
        ${sqlString(fixture.inboundA)},
        ${sqlString(fixture.tenantA)},
        ${sqlString(fixture.sourceA)},
        ${sqlString(fixture.mappingA)},
        ${sqlString(`w2c3_phone_a_${fixture.tenantA.slice(0, 8)}`)},
        ${sqlString(`w2c3_waba_a_${fixture.tenantA.slice(0, 8)}`)},
        ${sqlString(`wamid.w2c3.${fixture.tenantA}.candidate`)},
        'text'
      ),
      (
        ${sqlString(fixture.inboundB)},
        ${sqlString(fixture.tenantB)},
        ${sqlString(fixture.sourceB)},
        ${sqlString(fixture.mappingB)},
        ${sqlString(`w2c3_phone_b_${fixture.tenantB.slice(0, 8)}`)},
        ${sqlString(`w2c3_waba_b_${fixture.tenantB.slice(0, 8)}`)},
        ${sqlString(`wamid.w2c3.${fixture.tenantA}.candidate`)},
        'text'
      );
    end
    $$;
  `);

  return fixture;
}

async function countCandidates(
  filters: { tenantId: string; mappingId?: string; providerMessageId?: string }
): Promise<number> {
  const where = [
    `tenant_id = ${sqlString(filters.tenantId)}::uuid`,
    ...(filters.mappingId ? [`mapping_id = ${sqlString(filters.mappingId)}::uuid`] : []),
    ...(filters.providerMessageId ? [`provider_message_id = ${sqlString(filters.providerMessageId)}`] : []),
  ].join(" and ");
  const output = runSql(`select count(*)::int as count from public.whatsapp_sale_candidates where ${where};`);
  const rows = sqlRows<{ count: number }>(output);
  return rows[0]?.count ?? 0;
}

async function loadCandidate(candidateId: string) {
  const output = runSql(`
    select coalesce(json_agg(row_to_json(t)), '[]'::json) as rows
    from (
      select id, sales_source_id, inbound_event_id, candidate_status, decision_code, evidence_level, updated_at
      from public.whatsapp_sale_candidates
      where id = ${sqlString(candidateId)}::uuid
    ) t;
  `);
  const rows = sqlRows<{ rows: Array<Record<string, unknown>> }>(output)[0]?.rows ?? [];
  return rows[0] ?? null;
}

function clientWithCandidateUniqueCollision(
  admin: SupabaseClient
): WriteWhatsappSaleCandidateSupabaseClient {
  return {
    from(table: string) {
      return {
        insert(_payload: Record<string, unknown>) {
          void _payload;
          const builder = {
            select(_columns: string) {
              void _columns;
              return builder;
            },
            async single<T>() {
              return {
                data: null as T | null,
                error: { code: "23505", message: "simulated unique violation" },
              };
            },
          };
          return builder;
        },
        select(columns: string) {
          let query = admin.from(table).select(columns);
          const builder = {
            select(nextColumns: string) {
              query = admin.from(table).select(nextColumns);
              return builder;
            },
            eq(column: string, value: string) {
              query = query.eq(column, value);
              return builder;
            },
            maybeSingle<T>() {
              return query.maybeSingle<T>();
            },
          };
          return builder;
        },
      };
    },
  };
}

async function countTenantRows(
  table: "orders" | "tracking_events" | "attribution_results",
  tenantIds: string[]
): Promise<number> {
  const tenantList = tenantIds.map((tenantId) => `${sqlString(tenantId)}::uuid`).join(", ");
  const saleFilter = table === "tracking_events" ? " and event_type = 'sale'" : "";
  const output = runSql(`select count(*)::int as count from public.${table} where tenant_id in (${tenantList})${saleFilter};`);
  const rows = sqlRows<{ count: number }>(output);
  return rows[0]?.count ?? 0;
}

function isOperationalStatus(result: WriteWhatsappSaleCandidateResult, status: string): boolean {
  return result.status === status;
}

function inspectSources() {
  const writerSource = readFileSync("lib/origem-assistant/writeWhatsappSaleCandidate.ts", "utf8");
  const smokeSource = readFileSync("scripts/test-write-whatsapp-sale-candidate.ts", "utf8");
  const payloadKeys = [...writerSource.matchAll(/^\s+([a-z_]+): input\./gm)].map((match) => match[1]);
  const expectedKeys = [
    "tenant_id",
    "mapping_id",
    "sales_source_id",
    "provider_message_id",
    "inbound_event_id",
    "candidate_status",
    "decision_code",
    "evidence_level",
  ];
  const hasOnlyExpectedPayloadKeys = payloadKeys.every((key) => expectedKeys.includes(key));

  addCheck("source_writer_payload_keys_are_minimal", hasOnlyExpectedPayloadKeys, payloadKeys.join(","));
  addCheck("source_writer_has_no_webhook_import", !/webhooks\/whatsapp|route\.ts|fetch\(/.test(writerSource));
  addCheck("source_writer_has_no_receipt_or_sale_api", !/writeReceiptCore|\/api\/receipt|\/api\/sale/.test(writerSource));
  addCheck(
    "source_writer_has_no_downstream_tables",
    !/orders|tracking_events|attribution_results|ad_profit_radar/.test(writerSource)
  );
  addCheck(
    "source_writer_uses_insert_not_upsert",
    writerSource.includes(".insert(") && !writerSource.includes(".upsert(")
  );
  addCheck(
    "source_smoke_downstream_only_delta_zero",
    /orders/.test(smokeSource) && /tracking_events/.test(smokeSource) && /attribution_results/.test(smokeSource)
  );
}

async function run() {
  let fixture: Fixture | null = null;
  const status = readLocalSupabaseStatus();
  addCheck("local_supabase_status", true, status.API_URL);

  const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  try {
    fixture = await seedFixtures();
    const writerClient = admin as unknown as WriteWhatsappSaleCandidateSupabaseClient;
    const tenantIds = [fixture.tenantA, fixture.tenantB];
    const downstreamBefore = {
      orders: await countTenantRows("orders", tenantIds),
      trackingSales: await countTenantRows("tracking_events", tenantIds),
      attribution: await countTenantRows("attribution_results", tenantIds),
    };

    const base = candidateInput(fixture);
    const inserted = await writeWhatsappSaleCandidate(writerClient, base);
    addCheck("insert_valid_status", isOperationalStatus(inserted, "inserted"));
    const candidateId = "candidateId" in inserted ? inserted.candidateId : "";
    addCheck("insert_valid_candidate_id", Boolean(candidateId));
    addCheck(
      "insert_valid_single_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1
    );
    const original = candidateId ? await loadCandidate(candidateId) : null;

    const duplicate = await writeWhatsappSaleCandidate(writerClient, base);
    addCheck(
      "retry_equivalent_duplicate",
      duplicate.status === "duplicate" && duplicate.candidateId === candidateId
    );
    addCheck(
      "retry_equivalent_single_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1
    );
    addCheck("retry_equivalent_no_update", JSON.stringify(await loadCandidate(candidateId)) === JSON.stringify(original));

    const retryWithoutInbound: TrustedWhatsappSaleCandidateInput = {
      tenantId: base.tenantId,
      mappingId: base.mappingId,
      salesSourceId: base.salesSourceId,
      providerMessageId: base.providerMessageId,
      candidateStatus: base.candidateStatus,
      decisionCode: base.decisionCode,
      evidenceLevel: base.evidenceLevel,
    };
    const duplicateWithoutInbound = await writeWhatsappSaleCandidate(writerClient, retryWithoutInbound);
    addCheck(
      "retry_without_inbound_id_duplicate_same_candidate",
      duplicateWithoutInbound.status === "duplicate" && duplicateWithoutInbound.candidateId === candidateId
    );
    addCheck(
      "retry_without_inbound_id_single_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1
    );
    const afterDuplicateWithoutInbound = await loadCandidate(candidateId);
    addCheck(
      "retry_without_inbound_id_preserves_original_row",
      JSON.stringify(afterDuplicateWithoutInbound) === JSON.stringify(original) &&
        afterDuplicateWithoutInbound?.inbound_event_id === fixture.inboundA
    );

    const explicitInboundMismatch = await writeWhatsappSaleCandidate(
      clientWithCandidateUniqueCollision(admin),
      { ...base, inboundEventId: randomUUID() }
    );
    addCheck(
      "retry_explicit_inbound_id_mismatch_conflict",
      explicitInboundMismatch.status === "conflict" &&
        explicitInboundMismatch.candidateId === candidateId &&
        explicitInboundMismatch.reason === "duplicate_identity_payload_mismatch"
    );
    addCheck(
      "retry_explicit_inbound_id_mismatch_preserves_original_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1 &&
        JSON.stringify(await loadCandidate(candidateId)) === JSON.stringify(original)
    );

    const inconsistentInboundEventId = fixture.inboundB;
    const { data: realCandidate, error: realCandidateReadError } = await admin
      .from("whatsapp_sale_candidates")
      .select("id, tenant_id, mapping_id, sales_source_id, provider_message_id, inbound_event_id")
      .eq("id", candidateId)
      .maybeSingle();
    const { data: mismatchedInboundRow, error: inconsistentInboundReadError } = await admin
      .from("whatsapp_inbound_events")
      .select("id, tenant_id, mapping_id, sales_source_id, provider_message_id")
      .eq("id", inconsistentInboundEventId)
      .maybeSingle();
    const realDbFixtureIsInconsistent =
      !realCandidateReadError &&
      !inconsistentInboundReadError &&
      realCandidate?.id === candidateId &&
      realCandidate.tenant_id === base.tenantId &&
      realCandidate.mapping_id === base.mappingId &&
      realCandidate.sales_source_id === base.salesSourceId &&
      realCandidate.provider_message_id === base.providerMessageId &&
      realCandidate.inbound_event_id === fixture.inboundA &&
      mismatchedInboundRow?.id === inconsistentInboundEventId &&
      mismatchedInboundRow.tenant_id === fixture.tenantB &&
      mismatchedInboundRow.mapping_id === fixture.mappingB &&
      mismatchedInboundRow.sales_source_id === fixture.sourceB &&
      mismatchedInboundRow.provider_message_id === base.providerMessageId &&
      inconsistentInboundEventId !== fixture.inboundA &&
      mismatchedInboundRow.tenant_id !== base.tenantId;
    addCheck("retry_inconsistent_inbound_id_real_db_fixture", realDbFixtureIsInconsistent);

    const actualExplicitInboundMismatch = await writeWhatsappSaleCandidate(writerClient, {
      ...base,
      inboundEventId: inconsistentInboundEventId,
    });
    addCheck(
      "retry_inconsistent_inbound_id_real_db_error",
      realDbFixtureIsInconsistent && actualExplicitInboundMismatch.status === "error",
      `status=${actualExplicitInboundMismatch.status}`
    );
    addCheck(
      "retry_inconsistent_inbound_id_real_db_preserves_original_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1 &&
        JSON.stringify(await loadCandidate(candidateId)) === JSON.stringify(original)
    );

    const conflict = await writeWhatsappSaleCandidate(writerClient, {
      ...base,
      candidateStatus: "candidate_review_required",
      decisionCode: "candidate_review_required_ambiguous_text",
      evidenceLevel: "weak",
    });
    addCheck(
      "retry_divergent_conflict",
      conflict.status === "conflict" &&
        conflict.candidateId === candidateId &&
        conflict.reason === "duplicate_identity_payload_mismatch"
    );
    addCheck(
      "retry_divergent_single_row",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: base.providerMessageId,
      })) === 1
    );
    addCheck("retry_divergent_no_update", JSON.stringify(await loadCandidate(candidateId)) === JSON.stringify(original));

    const otherTenant = await writeWhatsappSaleCandidate(
      writerClient,
      candidateInput(fixture, {
        tenantId: fixture.tenantB,
        mappingId: fixture.mappingB,
        salesSourceId: fixture.sourceB,
        inboundEventId: fixture.inboundB,
      })
    );
    addCheck("same_provider_other_tenant_mapping_inserted", otherTenant.status === "inserted");

    const crossTenant = await writeWhatsappSaleCandidate(
      writerClient,
      candidateInput(fixture, {
        providerMessageId: `wamid.w2c3.${fixture.tenantA}.cross-tenant`,
        mappingId: fixture.mappingB,
        salesSourceId: fixture.sourceB,
        inboundEventId: null,
      })
    );
    addCheck("cross_tenant_inconsistent_error", crossTenant.status === "error");
    addCheck(
      "cross_tenant_inconsistent_not_persisted",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingB,
        providerMessageId: `wamid.w2c3.${fixture.tenantA}.cross-tenant`,
      })) === 0
    );

    const noInboundProviderMessageId = `wamid.w2c3.${fixture.tenantA}.no-inbound`;
    const noInbound = await writeWhatsappSaleCandidate(
      writerClient,
      candidateInput(fixture, {
        providerMessageId: noInboundProviderMessageId,
        inboundEventId: null,
      })
    );
    addCheck("inbound_absent_inserted", noInbound.status === "inserted");

    const inconsistentInboundProviderMessageId = `wamid.w2c3.${fixture.tenantA}.bad-inbound`;
    const inconsistentInbound = await writeWhatsappSaleCandidate(
      writerClient,
      candidateInput(fixture, {
        providerMessageId: inconsistentInboundProviderMessageId,
        inboundEventId: fixture.inboundB,
      })
    );
    addCheck("inbound_inconsistent_error", inconsistentInbound.status === "error");
    addCheck(
      "inbound_inconsistent_not_persisted",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: inconsistentInboundProviderMessageId,
      })) === 0
    );

    const invalidStatusProviderMessageId = `wamid.w2c3.${fixture.tenantA}.invalid-status`;
    const invalidStatus = await writeWhatsappSaleCandidate(
      writerClient,
      candidateInput(fixture, {
        providerMessageId: invalidStatusProviderMessageId,
        inboundEventId: null,
        candidateStatus: "confirmed" as TrustedWhatsappSaleCandidateInput["candidateStatus"],
      })
    );
    addCheck("candidate_status_forbidden_error", invalidStatus.status === "error");
    addCheck(
      "candidate_status_forbidden_not_persisted",
      (await countCandidates({
        tenantId: fixture.tenantA,
        mappingId: fixture.mappingA,
        providerMessageId: invalidStatusProviderMessageId,
      })) === 0
    );
    addCheck("non_idempotent_error_not_duplicate", crossTenant.status === "error");

    const downstreamAfter = {
      orders: await countTenantRows("orders", tenantIds),
      trackingSales: await countTenantRows("tracking_events", tenantIds),
      attribution: await countTenantRows("attribution_results", tenantIds),
    };
    addCheck("orders_delta_zero", downstreamAfter.orders === downstreamBefore.orders);
    addCheck("tracking_events_sale_delta_zero", downstreamAfter.trackingSales === downstreamBefore.trackingSales);
    addCheck("attribution_results_delta_zero", downstreamAfter.attribution === downstreamBefore.attribution);

    inspectSources();
  } finally {
    await cleanup(fixture);
  }

  const failed = checks.filter((check) => !check.ok);
  console.log(`TOTAL PASS ${checks.length - failed.length}`);
  console.log(`TOTAL FAIL ${failed.length}`);

  if (failed.length > 0) {
    console.error("BLOCKERS");
    for (const check of failed) {
      console.error(`- ${check.name}${check.detail ? `: ${check.detail}` : ""}`);
    }
    console.error("ESTADO FINAL FAIL");
    process.exit(1);
  }

  console.log("BLOCKERS none");
  console.log("ESTADO FINAL PASS");
}

void run().catch((error) => {
  console.error(`FAIL unexpected_error - ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
