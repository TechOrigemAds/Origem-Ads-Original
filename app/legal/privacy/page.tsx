import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Política de Privacidade | Origem Ads",
  description:
    "Informações sobre coleta, uso, compartilhamento, retenção e proteção de dados pessoais no Origem Ads.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#08101c] text-white">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-10 sm:px-8 lg:px-10">
        <header className="rounded-[28px] border border-white/10 bg-white/[0.04] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-8">
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
            <Link href="/" className="transition-colors hover:text-white">
              Voltar para o site
            </Link>
            <span className="text-slate-500">/</span>
            <Link href="/help" className="transition-colors hover:text-white">
              Ir para ajuda
            </Link>
          </div>

          <div className="mt-6 space-y-3">
            <span className="inline-flex rounded-full border border-[#05d4f0]/20 bg-[#05d4f0]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#9eefff]">
              Documento público
            </span>

            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              Política de Privacidade
            </h1>

            <p className="max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
              Como tratamos dados de cadastro, integrações, eventos de uso e sinais
              utilizados para operar o Origem Ads, exibir leituras e apoiar o uso do
              serviço.
            </p>

            <p className="text-sm text-slate-400">
              Última atualização: 30/03/2026
            </p>
          </div>
        </header>

        <article className="rounded-[28px] border border-white/10 bg-[rgba(8,16,28,0.86)] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:p-8">
          <div className="prose prose-invert max-w-none">
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-white">1. Quem somos</h2>
              <p className="leading-7 text-slate-300">
                Esta Política de Privacidade descreve como{" "}
                <strong>[RAZÃO SOCIAL]</strong>, inscrita no CNPJ sob o nº{" "}
                <strong>[CNPJ]</strong>, com sede em{" "}
                <strong>Santa Cruz do Sul / Rio Grande do Sul</strong>, trata
                dados pessoais no contexto do uso do Origem Ads.
              </p>
              <p className="leading-7 text-slate-300">
                Para dúvidas, solicitações e assuntos relacionados à privacidade e
                proteção de dados, entre em contato pelo e-mail{" "}
                <strong>contato@origemads.com.br</strong>.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                2. Dados que podemos tratar
              </h2>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  2.1 Dados de cadastro e conta
                </h3>
                <ul className="list-disc space-y-2 pl-6 text-slate-300">
                  <li>nome;</li>
                  <li>e-mail;</li>
                  <li>telefone;</li>
                  <li>empresa;</li>
                  <li>credenciais e identificadores de autenticação;</li>
                  <li>
                    informações sobre plano, assinatura, acesso e histórico básico
                    da conta.
                  </li>
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  2.2 Dados de uso e segurança
                </h3>
                <ul className="list-disc space-y-2 pl-6 text-slate-300">
                  <li>registros de acesso;</li>
                  <li>logs técnicos;</li>
                  <li>identificadores de sessão;</li>
                  <li>data, hora, IP, navegador, dispositivo e eventos de uso;</li>
                  <li>
                    dados necessários para prevenção a fraudes, segurança e suporte.
                  </li>
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  2.3 Dados conectados pelo usuário
                </h3>
                <ul className="list-disc space-y-2 pl-6 text-slate-300">
                  <li>
                    dados provenientes de integrações autorizadas, como plataformas
                    de anúncios, campanhas, origens, contas conectadas e sinais
                    necessários para a geração de leituras, insights e recomendações.
                  </li>
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white">
                  2.4 Dados comerciais e operacionais
                </h3>
                <ul className="list-disc space-y-2 pl-6 text-slate-300">
                  <li>
                    informações relacionadas a campanhas, links rastreáveis, origens,
                    conversas, leads, pedidos, vendas, métricas, eventos e demais
                    sinais tratados para viabilizar o funcionamento da plataforma.
                  </li>
                </ul>
              </div>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                3. Finalidades do tratamento
              </h2>
              <p className="leading-7 text-slate-300">
                Os dados pessoais podem ser utilizados para:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>criar, autenticar e manter a conta do usuário;</li>
                <li>viabilizar o uso do Origem Ads;</li>
                <li>processar integrações conectadas pelo usuário;</li>
                <li>
                  exibir leituras, classificações, recomendações, alertas e próximos
                  passos;
                </li>
                <li>prestar suporte e responder solicitações;</li>
                <li>cumprir obrigações legais, regulatórias e contratuais;</li>
                <li>
                  proteger a segurança da plataforma, prevenir fraudes e investigar
                  incidentes;
                </li>
                <li>cobrar, faturar e administrar assinaturas;</li>
                <li>
                  melhorar estabilidade, desempenho, confiabilidade e experiência de
                  uso do serviço.
                </li>
              </ul>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">4. Bases legais</h2>
              <p className="leading-7 text-slate-300">
                O tratamento de dados pessoais poderá ocorrer, conforme o caso, com
                fundamento em:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>execução de contrato e procedimentos preliminares relacionados ao contrato;</li>
                <li>cumprimento de obrigação legal ou regulatória;</li>
                <li>exercício regular de direitos;</li>
                <li>
                  legítimo interesse, observados os limites da legislação aplicável;
                </li>
                <li>consentimento, quando efetivamente exigido e aplicável.</li>
              </ul>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                5. Compartilhamento de dados
              </h2>
              <p className="leading-7 text-slate-300">
                Os dados pessoais poderão ser compartilhados, quando necessário, com:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>
                  provedores de hospedagem, infraestrutura, banco de dados,
                  autenticação e segurança;
                </li>
                <li>
                  prestadores de suporte, cobrança, analytics, comunicação e operação
                  do serviço;
                </li>
                <li>
                  plataformas e integrações conectadas pelo próprio usuário;
                </li>
                <li>
                  autoridades públicas, regulatórias, administrativas ou judiciais,
                  quando houver obrigação legal ou requisição válida.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                O Origem Ads não comercializa dados pessoais como produto.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                6. Transferências internacionais
              </h2>
              <p className="leading-7 text-slate-300">
                Alguns provedores e prestadores utilizados pela plataforma podem
                processar dados fora do Brasil. Nessas hipóteses, o tratamento
                ocorrerá com a adoção de medidas compatíveis com a legislação
                aplicável.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                7. Retenção e descarte
              </h2>
              <p className="leading-7 text-slate-300">
                Os dados pessoais serão armazenados pelo tempo necessário para:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>cumprir as finalidades descritas nesta Política;</li>
                <li>atender obrigações legais, regulatórias e contratuais;</li>
                <li>resguardar direitos;</li>
                <li>
                  manter trilhas mínimas de segurança, auditoria, prevenção a
                  fraudes e continuidade operacional.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                Os prazos de retenção poderão variar conforme a natureza dos dados e
                a finalidade do tratamento.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">8. Segurança</h2>
              <p className="leading-7 text-slate-300">
                O Origem Ads adota medidas técnicas e administrativas razoáveis para
                proteger dados pessoais contra acessos não autorizados, destruição,
                perda, alteração, comunicação ou qualquer forma de tratamento
                inadequado ou ilícito.
              </p>
              <p className="leading-7 text-slate-300">
                Apesar disso, nenhum ambiente é totalmente imune a incidentes. Por
                isso, o usuário também deve proteger suas credenciais, seus acessos
                internos e seus dispositivos.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                9. Direitos do titular
              </h2>
              <p className="leading-7 text-slate-300">
                Nos termos da legislação aplicável, o titular dos dados poderá
                solicitar, quando cabível:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>confirmação da existência de tratamento;</li>
                <li>acesso aos dados;</li>
                <li>correção de dados incompletos, inexatos ou desatualizados;</li>
                <li>anonimização, bloqueio ou eliminação de dados;</li>
                <li>portabilidade, quando aplicável;</li>
                <li>informação sobre compartilhamento;</li>
                <li>
                  revogação do consentimento, quando essa for a base legal do
                  tratamento;
                </li>
                <li>revisão de decisões automatizadas, quando cabível.</li>
              </ul>
              <p className="leading-7 text-slate-300">
                Solicitações podem ser encaminhadas para{" "}
                <strong>contato@origemads.com.br</strong>.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                10. Cookies e tecnologias semelhantes
              </h2>
              <p className="leading-7 text-slate-300">
                O site e a plataforma podem utilizar cookies, pixels e tecnologias
                semelhantes para funcionamento, autenticação, segurança, medição de
                uso, analytics e melhoria de desempenho.
              </p>
              <p className="leading-7 text-slate-300">
                Quando essas tecnologias envolverem tratamento de dados pessoais, o
                Origem Ads buscará fornecer transparência compatível com o contexto
                de uso.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                11. Dados de terceiros
              </h2>
              <p className="leading-7 text-slate-300">
                Se o usuário inserir, conectar ou compartilhar dados de terceiros no
                Origem Ads, declara possuir base legítima e autorização adequada,
                quando exigida, para fazê-lo.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                12. Alterações desta Política
              </h2>
              <p className="leading-7 text-slate-300">
                Esta Política de Privacidade poderá ser alterada para refletir
                mudanças legais, regulatórias, operacionais, técnicas ou comerciais.
              </p>
              <p className="leading-7 text-slate-300">
                A versão vigente será disponibilizada no site com a respectiva data
                de atualização.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">13. Contato</h2>
              <p className="leading-7 text-slate-300">
                Para dúvidas, solicitações ou temas relacionados à privacidade e
                proteção de dados:
              </p>
              <p className="font-semibold text-white">contato@origemads.com.br</p>
            </section>
          </div>
        </article>
      </div>
    </main>
  );
}