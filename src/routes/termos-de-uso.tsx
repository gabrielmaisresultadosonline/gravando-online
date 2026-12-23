import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/site/LegalPage";

export const Route = createFileRoute("/termos-de-uso")({
  head: () => legalHead("Termos de Uso", "Condições de uso do treinamento GRAVE & GANHE."),
  component: () => (
    <LegalPage title="Termos de Uso">
      <p>Ao se cadastrar e comprar o treinamento GRAVE &amp; GANHE em gravando.online, você concorda com as condições abaixo.</p>
      <h2>1. O que é o produto</h2>
      <p>O GRAVE &amp; GANHE é um treinamento digital educacional. Ele explica como funcionam projetos de coleta de vídeos e dados para inteligência artificial, apresenta plataformas independentes que oferecem esses projetos e ensina como se cadastrar, gravar e enviar tarefas.</p>
      <h2>2. Sem garantia de ganhos</h2>
      <p>O treinamento não é uma oferta de trabalho e não garante renda, ganhos, aprovação em plataformas ou disponibilidade de projetos. Os resultados dependem de cada plataforma, do país, do idioma, do perfil e da dedicação de cada participante.</p>
      <h2>3. Plataformas de terceiros</h2>
      <p>As plataformas apresentadas são empresas independentes, sem vínculo com o GRAVE &amp; GANHE. Regras, valores, prazos e disponibilidade são definidos por elas e podem mudar sem aviso.</p>
      <h2>4. Cadastro e acesso</h2>
      <ul>
        <li>O acesso é pessoal e intransferível.</li>
        <li>Você é responsável por manter sua senha em sigilo.</li>
        <li>O acesso é liberado automaticamente após a confirmação do pagamento.</li>
        <li>O compartilhamento de conta ou a reprodução do conteúdo pode levar à suspensão do acesso.</li>
      </ul>
      <h2>5. Pagamento e reembolso</h2>
      <p>O pagamento é processado pela InfinitePay. Você pode pedir o cancelamento e o reembolso em até 7 dias após a compra, conforme o Código de Defesa do Consumidor, pelos canais da página de Contato.</p>
      <h2>6. Propriedade intelectual</h2>
      <p>Textos, vídeos e materiais do treinamento são protegidos por direitos autorais e destinados ao uso individual do aluno.</p>
      <h2>7. Alterações</h2>
      <p>Estes termos podem ser atualizados. A versão vigente estará sempre disponível nesta página.</p>
    </LegalPage>
  ),
});
