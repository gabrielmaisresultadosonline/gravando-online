import { createFileRoute } from "@tanstack/react-router";
import { LegalPage, legalHead } from "@/components/site/LegalPage";

export const Route = createFileRoute("/politica-de-privacidade")({
  head: () => legalHead("Política de Privacidade", "Como o GRAVE & GANHE trata os seus dados pessoais."),
  component: () => (
    <LegalPage title="Política de Privacidade">
      <p>Esta política explica como o GRAVE &amp; GANHE trata os dados pessoais de visitantes e alunos, de acordo com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <h2>1. Dados que coletamos</h2>
      <ul>
        <li>Cadastro: nome, telefone, e-mail e senha (armazenada apenas de forma criptografada).</li>
        <li>Compra: oferta escolhida, valor, situação e identificador do pagamento. Não armazenamos dados de cartão.</li>
        <li>Navegação: páginas visitadas, cliques nos botões de compra, endereço IP e identificador de sessão.</li>
        <li>Uso do treinamento: aulas concluídas e data do último acesso.</li>
      </ul>
      <h2>2. Para que usamos</h2>
      <ul>
        <li>Criar sua conta e liberar o acesso ao treinamento.</li>
        <li>Processar e confirmar pagamentos.</li>
        <li>Prestar suporte e proteger a plataforma contra fraudes.</li>
        <li>Medir o desempenho das páginas e das campanhas.</li>
      </ul>
      <h2>3. Compartilhamento</h2>
      <p>Compartilhamos dados apenas com a InfinitePay, para processar o pagamento, e com a Meta, para medição de anúncios. Os identificadores pessoais enviados à Meta são protegidos por hash (SHA-256). Não vendemos dados pessoais.</p>
      <h2>4. Seus direitos</h2>
      <p>Você pode pedir acesso, correção ou exclusão dos seus dados pelos canais da página de Contato.</p>
      <h2>5. Segurança</h2>
      <p>Usamos conexão criptografada (HTTPS), senhas com hash seguro, sessões protegidas e controle de acesso aos dados.</p>
    </LegalPage>
  ),
});
