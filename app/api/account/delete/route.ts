import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  ACCOUNT_DELETION_CONFIRMATION,
  buildAccountDeletionPlan,
  executeAccountDeletionPlan,
} from "@/lib/account-deletion";

type DeleteAccountRequest = {
  confirmation?: string;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as DeleteAccountRequest | null;
  const confirmation = body?.confirmation?.trim() ?? "";

  if (confirmation !== ACCOUNT_DELETION_CONFIRMATION) {
    return NextResponse.json(
      { error: `Confirme digitando exatamente: ${ACCOUNT_DELETION_CONFIRMATION}` },
      { status: 400 }
    );
  }

  const plan = await buildAccountDeletionPlan(user.id);

  if (!plan.supported) {
    return NextResponse.json(
      {
        error: plan.supportMessage,
        plan,
      },
      { status: 409 }
    );
  }

  try {
    await executeAccountDeletionPlan(plan);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Nao foi possivel excluir a conta agora.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    redirectTo: "/",
    plan: {
      mode: plan.mode,
      tenantId: plan.tenantId,
    },
  });
}
