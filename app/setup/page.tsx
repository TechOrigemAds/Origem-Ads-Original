import { cookies } from "next/headers";

const APP_DOMAIN = process.env.NEXT_PUBLIC_APP_DOMAIN || "";

function getRequiredPublicEnv(name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_ANON_KEY") {
  const value = process.env[name];

  if (value && value.trim().length > 0) {
    return value;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("Missing SUPABASE env vars");
  }

  return null;
}

async function getTenantFromSession() {
  // Reaproveita o supabase client público + RPC existente no app/page
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  const supabaseUrl = getRequiredPublicEnv("NEXT_PUBLIC_SUPABASE_URL");
  const supabaseAnonKey = getRequiredPublicEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (!supabaseUrl || !supabaseAnonKey) return null;

  const { createClient } = await import("@supabase/supabase-js");

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Cookie: cookieHeader,
      },
    },
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) return null;

  const { data: tenantId } = await supabase.rpc("get_user_tenant");
  if (!tenantId) return null;

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, webhook_secret, platform, store_domain")
    .eq("id", tenantId)
    .single();

  return tenant ?? null;
}

export default async function SetupPage() {
  const tenant = await getTenantFromSession();

  // Fallback simples: se não achar tenant, mostra instrução genérica
  const effectiveTenantId = tenant?.id ?? "TENANT_ID_AQUI";

  const appBase =
    APP_DOMAIN && APP_DOMAIN.length > 0
      ? `https://${APP_DOMAIN}`
      : "";

  const pixelSnippet = `<script>
(function(w,d,s,u,o){
  w[o]=w[o]||function(){(w[o].q=w[o].q||[]).push(arguments)};
  var js=d.createElement(s);js.async=1;js.src=u;
  var f=d.getElementsByTagName(s)[0];f.parentNode.insertBefore(js,f);
})(window,document,'script','${appBase || ""}/pixel.js','op');
op('init','${effectiveTenantId}');
</script>`;

  const webhookShopify = `${appBase || ""}/api/webhooks/sale?provider=shopify`;
  const secretToken = tenant?.webhook_secret ?? "WEBHOOK_SECRET_AQUI";
  const webhookNuvemshop = `${appBase || ""}/api/webhooks/sale?provider=nuvemshop&token=${secretToken}`;
  const webhookLojaIntegrada = `${appBase || ""}/api/webhooks/sale?provider=lojaintegrada&token=${secretToken}`;
  const webhookHotmart = `${appBase || ""}/api/webhooks/sale?provider=hotmart&token=${secretToken}`;

  return (
    <div className="min-h-screen bg-gray-50 px-6 py-10">
      <h1 className="text-2xl font-semibold mb-6">Configuração rápida</h1>

      <div className="space-y-8 max-w-3xl">
        <section className="bg-white border rounded-xl p-6">
          <h2 className="text-lg font-medium mb-2">1. Pixel da loja</h2>
          <p className="text-sm text-gray-600 mb-4">
            Cole este código no cabeçalho (head) do seu tema da loja.
          </p>
          <pre className="bg-gray-900 text-gray-100 text-xs rounded-lg p-4 overflow-x-auto">
            {pixelSnippet}
          </pre>
        </section>

        <section className="bg-white border rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-medium">2. Webhook de vendas</h2>

          <div>
            <h3 className="text-sm font-medium mb-1">Shopify</h3>
            <p className="text-xs text-gray-600 mb-2">
              Em <strong>Settings &gt; Notifications &gt; Webhooks</strong>, crie um webhook de
              &quot;Order paid&quot; apontando para esta URL:
            </p>
            <div className="bg-gray-100 text-sm px-3 py-2 rounded-lg break-all">
              {webhookShopify}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-1">Nuvemshop</h3>
            <p className="text-xs text-gray-600 mb-2">
              Em <strong>Configurações &gt; Eventos / Webhooks</strong>, crie um webhook de pedido pago
              apontando para esta URL:
            </p>
            <div className="bg-gray-100 text-sm px-3 py-2 rounded-lg break-all">
              {webhookNuvemshop}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-1">Loja Integrada</h3>
            <p className="text-xs text-gray-600 mb-2">
              Em <strong>Configurações &gt; Webhooks / Integrações</strong>, use esta URL para o evento de
              pedido pago:
            </p>
            <div className="bg-gray-100 text-sm px-3 py-2 rounded-lg break-all">
              {webhookLojaIntegrada}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium mb-1">Hotmart</h3>
            <p className="text-xs text-gray-600 mb-2">
              Em <strong>Ferramentas &gt; Webhooks / Postback</strong>, configure a URL para eventos de venda
              aprovada:
            </p>
            <div className="bg-gray-100 text-sm px-3 py-2 rounded-lg break-all">
              {webhookHotmart}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

