import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Termos de Uso | Origem Ads",
  description:
    "Regras de uso, planos, acesso, limites e responsabilidades do serviço Origem Ads.",
};

export default function TermsPage() {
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
              Termos de Uso
            </h1>

            <p className="max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
              Regras aplicáveis ao acesso e uso do Origem Ads, incluindo cadastro,
              planos, limites, responsabilidade do usuário e condições gerais do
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
              <h2 className="text-xl font-bold text-white">1. Apresentação</h2>
              <p className="leading-7 text-slate-300">
                Estes Termos de Uso regulam o acesso e o uso da plataforma{" "}
                <strong>Origem Ads</strong>, operada por{" "}
                <strong>[RAZÃO SOCIAL]</strong>, inscrita no CNPJ sob o nº{" "}
                <strong>[CNPJ]</strong>, com sede em{" "}
                <strong>Santa Cruz do Sul / Rio Grande do Sul</strong> e contato
                pelo e-mail <strong>contato@origemads.com.br</strong>.
              </p>
              <p className="leading-7 text-slate-300">
                Ao criar uma conta, acessar ou utilizar o Origem Ads, você declara
                que leu, compreendeu e concorda com estes Termos.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                2. O que é o Origem Ads
              </h2>
              <p className="leading-7 text-slate-300">
                O Origem Ads é uma plataforma digital destinada a organizar sinais,
                dados conectados, leituras operacionais, insights e recomendações
                para apoiar a análise de campanhas, origens, conversas, vendas e
                decisões relacionadas à gestão de anúncios.
              </p>
              <p className="leading-7 text-slate-300">
                As informações exibidas pela plataforma têm finalidade de apoio à
                decisão. O Origem Ads não substitui análise profissional contábil,
                financeira, jurídica, tributária, estratégica ou de mídia paga.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">3. Cadastro e acesso</h2>
              <p className="leading-7 text-slate-300">
                Para utilizar o serviço, você deve:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>informar dados verdadeiros, completos e atualizados;</li>
                <li>manter a confidencialidade de suas credenciais;</li>
                <li>
                  restringir o acesso da conta a pessoas autorizadas pelo seu
                  negócio;
                </li>
                <li>
                  comunicar prontamente qualquer suspeita de uso indevido, acesso
                  não autorizado ou incidente relacionado à segurança da conta.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                Você é responsável pelas atividades realizadas em sua conta,
                inclusive por atos praticados com o uso de suas credenciais ou por
                usuários autorizados por você.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">4. Uso permitido</h2>
              <p className="leading-7 text-slate-300">
                Você declara possuir capacidade legal para contratar o serviço em
                nome próprio ou em nome da empresa que representa.
              </p>
              <p className="leading-7 text-slate-300">
                É proibido utilizar a plataforma para:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>violar leis, regulamentos ou direitos de terceiros;</li>
                <li>inserir dados falsos, enganosos ou obtidos de forma irregular;</li>
                <li>contornar limites técnicos, comerciais ou de segurança do serviço;</li>
                <li>
                  realizar engenharia reversa, scraping não autorizado, automação
                  abusiva ou interferência no funcionamento da plataforma;
                </li>
                <li>
                  utilizar o serviço para fins ilícitos, fraudulentos, ofensivos ou
                  que violem direitos de terceiros.
                </li>
              </ul>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                5. Leituras, insights e recomendações
              </h2>
              <p className="leading-7 text-slate-300">
                O Origem Ads pode apresentar leituras, classificações, alertas,
                recomendações, próximos passos, estimativas, sinais de confiança e
                outros elementos de apoio operacional.
              </p>
              <p className="leading-7 text-slate-300">Essas leituras:</p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>
                  dependem da qualidade, integridade, atualidade e disponibilidade
                  dos dados conectados;
                </li>
                <li>
                  podem variar conforme alterações em integrações, campanhas,
                  fontes externas, janelas de análise e critérios internos do
                  produto;
                </li>
                <li>
                  não constituem promessa, garantia ou compromisso de faturamento,
                  lucro, performance, redução de custo ou retorno sobre
                  investimento.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                A decisão final de aumentar, ajustar, pausar, observar ou manter
                campanhas, criativos, origens ou investimentos é sempre do usuário.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                6. Planos, cobrança e renovação
              </h2>
              <p className="leading-7 text-slate-300">
                Os recursos disponíveis, limites de uso, períodos de teste,
                renovações, cobranças, upgrades, downgrades e cancelamentos seguem
                as condições exibidas ao usuário no momento da contratação do plano.
              </p>
              <p className="leading-7 text-slate-300">
                Salvo disposição expressa em contrário:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>
                  planos pagos podem ser renovados automaticamente pelo mesmo
                  período contratado;
                </li>
                <li>
                  o cancelamento impede cobranças futuras após sua efetivação, mas
                  não gera reembolso automático de valores já faturados ou
                  consumidos, salvo quando exigido por lei ou pela oferta
                  apresentada;
                </li>
                <li>
                  funcionalidades, capacidades, limites e disponibilidade de
                  recursos podem variar conforme o plano ativo.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                Quando houver teste gratuito, período promocional ou condição
                especial, valerá exclusivamente o que estiver informado na oferta
                correspondente.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                7. Integrações e serviços de terceiros
              </h2>
              <p className="leading-7 text-slate-300">
                O funcionamento do Origem Ads pode depender de integrações, APIs,
                plataformas, provedores e serviços de terceiros, inclusive para
                autenticação, hospedagem, banco de dados, cobrança, analytics,
                anúncios e mensageria.
              </p>
              <p className="leading-7 text-slate-300">
                Você declara que possui autorização legítima para conectar contas,
                fontes e dados utilizados no serviço.
              </p>
              <p className="leading-7 text-slate-300">
                O Origem Ads não se responsabiliza por indisponibilidade, alteração
                de API, limitação, bloqueio, perda de compatibilidade, atraso, erro
                ou descontinuação de serviços de terceiros.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                8. Propriedade intelectual
              </h2>
              <p className="leading-7 text-slate-300">
                A plataforma, sua estrutura, interface, código, marca, identidade
                visual, textos, elementos gráficos e demais materiais relacionados
                ao Origem Ads são protegidos pela legislação aplicável.
              </p>
              <p className="leading-7 text-slate-300">
                Estes Termos não transferem ao usuário qualquer direito de
                propriedade intelectual sobre o Origem Ads, exceto a licença
                limitada, revogável, não exclusiva e intransferível de uso da
                plataforma conforme estes Termos e o plano contratado.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                9. Suspensão e encerramento
              </h2>
              <p className="leading-7 text-slate-300">
                O Origem Ads poderá suspender, restringir ou encerrar o acesso ao
                serviço, inclusive sem aviso prévio quando permitido por lei, em
                caso de:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>inadimplência;</li>
                <li>indícios de fraude, abuso ou uso irregular;</li>
                <li>risco à segurança da plataforma, da operação ou de terceiros;</li>
                <li>violação destes Termos;</li>
                <li>determinação legal, regulatória, judicial ou administrativa.</li>
              </ul>
              <p className="leading-7 text-slate-300">
                O usuário também poderá encerrar o uso da plataforma conforme os
                mecanismos disponibilizados no produto ou pelos canais de
                atendimento.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                10. Limitação de responsabilidade
              </h2>
              <p className="leading-7 text-slate-300">
                Na máxima extensão permitida pela legislação aplicável:
              </p>
              <ul className="list-disc space-y-2 pl-6 text-slate-300">
                <li>o serviço é disponibilizado conforme sua disponibilidade operacional;</li>
                <li>
                  não garantimos funcionamento ininterrupto, livre de erros ou
                  plenamente compatível com qualquer sistema externo;
                </li>
                <li>
                  não nos responsabilizamos por danos indiretos, lucros cessantes,
                  perda de receita, perda de oportunidade, perda de dados,
                  paralisação comercial ou prejuízos decorrentes de decisões tomadas
                  pelo usuário com base nas leituras da plataforma, salvo nos casos
                  em que a responsabilidade não possa ser legalmente afastada.
                </li>
              </ul>
              <p className="leading-7 text-slate-300">
                Nada nestes Termos exclui responsabilidade que não possa ser
                limitada ou excluída pela legislação aplicável.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                11. Alterações do serviço e dos Termos
              </h2>
              <p className="leading-7 text-slate-300">
                O Origem Ads poderá alterar funcionalidades, fluxos, integrações,
                planos, limites e estes Termos para refletir mudanças operacionais,
                comerciais, técnicas, legais ou regulatórias.
              </p>
              <p className="leading-7 text-slate-300">
                A versão vigente será sempre disponibilizada no site com a
                respectiva data de atualização.
              </p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">12. Contato</h2>
              <p className="leading-7 text-slate-300">
                Dúvidas sobre estes Termos podem ser encaminhadas para:
              </p>
              <p className="font-semibold text-white">contato@origemads.com.br</p>
            </section>

            <section className="mt-8 space-y-4">
              <h2 className="text-xl font-bold text-white">
                13. Lei aplicável e foro
              </h2>
              <p className="leading-7 text-slate-300">
                Estes Termos são regidos pelas leis da República Federativa do
                Brasil.
              </p>
              <p className="leading-7 text-slate-300">
                Fica eleito o foro da comarca de{" "}
                <strong>Santa Cruz do Sul / Rio Grande do Sul</strong>, salvo
                hipótese de competência obrigatória prevista em lei.
              </p>
            </section>
          </div>
        </article>
      </div>
    </main>
  );
}