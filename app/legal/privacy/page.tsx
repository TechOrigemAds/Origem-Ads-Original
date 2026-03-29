import type { Metadata } from "next";
import LegalPageShell from "@/components/legal/LegalPageShell";

export const metadata: Metadata = {
  title: "Política de Privacidade | Origem Ads",
  description:
    "Informações sobre coleta, uso, compartilhamento, retenção e proteção de dados pessoais no Origem Ads.",
};

export default function PrivacyPage() {
  return (
    <LegalPageShell
      title="Política de Privacidade"
      description="Como tratamos dados de cadastro, integrações, eventos de uso e sinais utilizados para operar o Origem Ads, exibir leituras e apoiar o uso do serviço."
      updatedAt="30/03/2026"
    >
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">1. Quem somos</h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Esta Política de Privacidade descreve como{" "}
          <strong>[RAZÃO SOCIAL]</strong>, inscrita no CNPJ sob o nº{" "}
          <strong>[CNPJ]</strong>, com sede em{" "}
          <strong>Santa Cruz do Sul / Rio Grande do Sul</strong>, trata dados
          pessoais no contexto do uso do Origem Ads.
        </p>
        <p className="leading-7 text-[#D5C4AB]/85">
          Para dúvidas, solicitações e assuntos relacionados à privacidade e
          proteção de dados, entre em contato pelo e-mail{" "}
          <strong>contato@origemads.com.br</strong>.
        </p>
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          2. Dados que podemos tratar
        </h2>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#E5E2E1]">
            2.1 Dados de cadastro e conta
          </h3>
          <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
            <li>nome;</li>
            <li>e-mail;</li>
            <li>telefone;</li>
            <li>empresa;</li>
            <li>credenciais e identificadores de autenticação;</li>
            <li>informações sobre plano, assinatura, acesso e histórico básico da conta.</li>
          </ul>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#E5E2E1]">
            2.2 Dados de uso e segurança
          </h3>
          <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
            <li>registros de acesso;</li>
            <li>logs técnicos;</li>
            <li>identificadores de sessão;</li>
            <li>data, hora, IP, navegador, dispositivo e eventos de uso;</li>
            <li>dados necessários para prevenção a fraudes, segurança e suporte.</li>
          </ul>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#E5E2E1]">
            2.3 Dados conectados pelo usuário
          </h3>
          <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
            <li>
              dados provenientes de integrações autorizadas, como plataformas de
              anúncios, campanhas, origens, contas conectadas e sinais necessários
              para a geração de leituras, insights e recomendações.
            </li>
          </ul>
        </div>

        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#E5E2E1]">
            2.4 Dados comerciais e operacionais
          </h3>
          <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
            <li>
              informações relacionadas a campanhas, links rastreáveis, origens,
              conversas, leads, pedidos, vendas, métricas, eventos e demais sinais
              tratados para viabilizar o funcionamento da plataforma.
            </li>
          </ul>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          3. Finalidades do tratamento
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Os dados pessoais podem ser utilizados para:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
          <li>criar, autenticar e manter a conta do usuário;</li>
          <li>viabilizar o uso do Origem Ads;</li>
          <li>processar integrações conectadas pelo usuário;</li>
          <li>exibir leituras, classificações, recomendações, alertas e próximos passos;</li>
          <li>prestar suporte e responder solicitações;</li>
          <li>cumprir obrigações legais, regulatórias e contratuais;</li>
          <li>proteger a segurança da plataforma, prevenir fraudes e investigar incidentes;</li>
          <li>cobrar, faturar e administrar assinaturas;</li>
          <li>melhorar estabilidade, desempenho, confiabilidade e experiência de uso do serviço.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">4. Bases legais</h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          O tratamento de dados pessoais poderá ocorrer, conforme o caso, com
          fundamento em:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
          <li>execução de contrato e procedimentos preliminares relacionados ao contrato;</li>
          <li>cumprimento de obrigação legal ou regulatória;</li>
          <li>exercício regular de direitos;</li>
          <li>legítimo interesse, observados os limites da legislação aplicável;</li>
          <li>consentimento, quando efetivamente exigido e aplicável.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          5. Compartilhamento de dados
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Os dados pessoais poderão ser compartilhados, quando necessário, com:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
          <li>provedores de hospedagem, infraestrutura, banco de dados, autenticação e segurança;</li>
          <li>prestadores de suporte, cobrança, analytics, comunicação e operação do serviço;</li>
          <li>plataformas e integrações conectadas pelo próprio usuário;</li>
          <li>
            autoridades públicas, regulatórias, administrativas ou judiciais, quando
            houver obrigação legal ou requisição válida.
          </li>
        </ul>
        <p className="leading-7 text-[#D5C4AB]/85">
          O Origem Ads não comercializa dados pessoais como produto.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          6. Transferências internacionais
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Alguns provedores e prestadores utilizados pela plataforma podem processar
          dados fora do Brasil. Nessas hipóteses, o tratamento ocorrerá com a adoção
          de medidas compatíveis com a legislação aplicável.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          7. Retenção e descarte
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Os dados pessoais serão armazenados pelo tempo necessário para:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
          <li>cumprir as finalidades descritas nesta Política;</li>
          <li>atender obrigações legais, regulatórias e contratuais;</li>
          <li>resguardar direitos;</li>
          <li>manter trilhas mínimas de segurança, auditoria, prevenção a fraudes e continuidade operacional.</li>
        </ul>
        <p className="leading-7 text-[#D5C4AB]/85">
          Os prazos de retenção poderão variar conforme a natureza dos dados e a
          finalidade do tratamento.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">8. Segurança</h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          O Origem Ads adota medidas técnicas e administrativas razoáveis para
          proteger dados pessoais contra acessos não autorizados, destruição, perda,
          alteração, comunicação ou qualquer forma de tratamento inadequado ou
          ilícito.
        </p>
        <p className="leading-7 text-[#D5C4AB]/85">
          Apesar disso, nenhum ambiente é totalmente imune a incidentes. Por isso, o
          usuário também deve proteger suas credenciais, seus acessos internos e seus
          dispositivos.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          9. Direitos do titular
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Nos termos da legislação aplicável, o titular dos dados poderá solicitar,
          quando cabível:
        </p>
        <ul className="list-disc space-y-2 pl-6 text-[#D5C4AB]/85">
          <li>confirmação da existência de tratamento;</li>
          <li>acesso aos dados;</li>
          <li>correção de dados incompletos, inexatos ou desatualizados;</li>
          <li>anonimização, bloqueio ou eliminação de dados;</li>
          <li>portabilidade, quando aplicável;</li>
          <li>informação sobre compartilhamento;</li>
          <li>revogação do consentimento, quando essa for a base legal do tratamento;</li>
          <li>revisão de decisões automatizadas, quando cabível.</li>
        </ul>
        <p className="leading-7 text-[#D5C4AB]/85">
          Solicitações podem ser encaminhadas para{" "}
          <strong>contato@origemads.com.br</strong>.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          10. Cookies e tecnologias semelhantes
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          O site e a plataforma podem utilizar cookies, pixels e tecnologias
          semelhantes para funcionamento, autenticação, segurança, medição de uso,
          analytics e melhoria de desempenho.
        </p>
        <p className="leading-7 text-[#D5C4AB]/85">
          Quando essas tecnologias envolverem tratamento de dados pessoais, o Origem
          Ads buscará fornecer transparência compatível com o contexto de uso.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          11. Dados de terceiros
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Se o usuário inserir, conectar ou compartilhar dados de terceiros no Origem
          Ads, declara possuir base legítima e autorização adequada, quando exigida,
          para fazê-lo.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">
          12. Alterações desta Política
        </h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Esta Política de Privacidade poderá ser alterada para refletir mudanças
          legais, regulatórias, operacionais, técnicas ou comerciais.
        </p>
        <p className="leading-7 text-[#D5C4AB]/85">
          A versão vigente será disponibilizada no site com a respectiva data de
          atualização.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#E5E2E1] sm:text-2xl">13. Contato</h2>
        <p className="leading-7 text-[#D5C4AB]/85">
          Para dúvidas, solicitações ou temas relacionados à privacidade e proteção
          de dados:
        </p>
        <p className="font-semibold text-[#E5E2E1]">contato@origemads.com.br</p>
      </section>
    </LegalPageShell>
  );
}