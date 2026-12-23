-- Conteúdo inicial: ofertas, páginas, curso, plataformas e configurações.
INSERT INTO products (slug, name, description, price_cents, page) VALUES
('oferta-19', 'Treinamento GRAVE & GANHE — Acesso Essencial', 'Acesso ao treinamento completo com o passo a passo organizado.', 1990, $j${
  "headline": "Aprenda a ganhar dinheiro gravando vídeos pelo celular!",
  "subheadline": "O passo a passo para participar de projetos remunerados de gravação de vídeos para inteligência artificial.",
  "presentation": "Conheça as plataformas que oferecem projetos remunerados de gravação de vídeos e coleta de dados para inteligência artificial. Aprenda como se cadastrar, realizar as tarefas e aproveitar as oportunidades disponíveis.",
  "button_text": "QUERO COMPRAR AGORA",
  "offer_description": "Acesso imediato à área de membros com todos os módulos do treinamento.",
  "guarantee": "Garantia de 7 dias: se o treinamento não for o que você esperava, peça o reembolso dentro do prazo.",
  "show_controls": true,
  "cta_delay_seconds": 0,
  "faq": [
    {"q": "Preciso de experiência?", "a": "Não. O treinamento começa do zero e mostra cada etapa."},
    {"q": "Preciso de equipamento profissional?", "a": "Não. Você usa o seu próprio celular. Alguns projetos pedem acessórios simples, que explicamos nas aulas."},
    {"q": "Os ganhos são garantidos?", "a": "Não. A disponibilidade de projetos e os valores dependem de cada plataforma, do seu país e do seu perfil. O treinamento ensina o caminho, mas não promete resultados."},
    {"q": "Como recebo o acesso?", "a": "Assim que o pagamento é confirmado, o acesso é liberado automaticamente com o e-mail e a senha do seu cadastro."}
  ],
  "testimonials": []
}$j$::jsonb),
('oferta-29', 'Treinamento GRAVE & GANHE — Acesso Completo', 'Acesso ao treinamento completo com o passo a passo organizado.', 2900, $j${
  "headline": "Aprenda a ganhar dinheiro gravando vídeos pelo celular!",
  "subheadline": "O passo a passo para participar de projetos remunerados de gravação de vídeos para inteligência artificial.",
  "presentation": "Conheça as plataformas que oferecem projetos remunerados de gravação de vídeos e coleta de dados para inteligência artificial. Aprenda como se cadastrar, realizar as tarefas e aproveitar as oportunidades disponíveis.",
  "button_text": "QUERO COMPRAR AGORA",
  "offer_description": "Acesso imediato à área de membros com todos os módulos do treinamento.",
  "guarantee": "Garantia de 7 dias: se o treinamento não for o que você esperava, peça o reembolso dentro do prazo.",
  "show_controls": true,
  "cta_delay_seconds": 0,
  "faq": [
    {"q": "Preciso de experiência?", "a": "Não. O treinamento começa do zero e mostra cada etapa."},
    {"q": "Preciso de equipamento profissional?", "a": "Não. Você usa o seu próprio celular. Alguns projetos pedem acessórios simples, que explicamos nas aulas."},
    {"q": "Os ganhos são garantidos?", "a": "Não. A disponibilidade de projetos e os valores dependem de cada plataforma, do seu país e do seu perfil. O treinamento ensina o caminho, mas não promete resultados."},
    {"q": "Como recebo o acesso?", "a": "Assim que o pagamento é confirmado, o acesso é liberado automaticamente com o e-mail e a senha do seu cadastro."}
  ],
  "testimonials": []
}$j$::jsonb),
('oferta-97', 'Treinamento GRAVE & GANHE — Acesso Premium', 'Acesso ao treinamento completo com o passo a passo organizado.', 9700, $j${
  "headline": "Aprenda a ganhar dinheiro gravando vídeos pelo celular!",
  "subheadline": "O passo a passo para participar de projetos remunerados de gravação de vídeos para inteligência artificial.",
  "presentation": "Conheça as plataformas que oferecem projetos remunerados de gravação de vídeos e coleta de dados para inteligência artificial. Aprenda como se cadastrar, realizar as tarefas e aproveitar as oportunidades disponíveis.",
  "button_text": "QUERO COMPRAR AGORA",
  "offer_description": "Acesso imediato à área de membros com todos os módulos do treinamento.",
  "guarantee": "Garantia de 7 dias: se o treinamento não for o que você esperava, peça o reembolso dentro do prazo.",
  "show_controls": true,
  "cta_delay_seconds": 0,
  "faq": [
    {"q": "Preciso de experiência?", "a": "Não. O treinamento começa do zero e mostra cada etapa."},
    {"q": "Preciso de equipamento profissional?", "a": "Não. Você usa o seu próprio celular. Alguns projetos pedem acessórios simples, que explicamos nas aulas."},
    {"q": "Os ganhos são garantidos?", "a": "Não. A disponibilidade de projetos e os valores dependem de cada plataforma, do seu país e do seu perfil. O treinamento ensina o caminho, mas não promete resultados."},
    {"q": "Como recebo o acesso?", "a": "Assim que o pagamento é confirmado, o acesso é liberado automaticamente com o e-mail e a senha do seu cadastro."}
  ],
  "testimonials": []
}$j$::jsonb);

INSERT INTO settings (key, value) VALUES
('home', $j${
  "hero_title": "Descubra uma nova forma de participar do treinamento das inteligências artificiais.",
  "hero_subtitle": "Conheça como atividades simples do cotidiano podem fazer parte de projetos de coleta de vídeos e dados para inteligência artificial.",
  "hero_button": "EU QUERO!",
  "video_id": null,
  "external_video_url": "",
  "cover_url": "",
  "show_controls": true,
  "cta_delay_seconds": 0,
  "show_content_below": true,
  "content_title": "Aprenda a ganhar dinheiro gravando vídeos pelo celular!",
  "content_description": "Conheça as plataformas que oferecem projetos remunerados de gravação de vídeos e coleta de dados para inteligência artificial. Aprenda como se cadastrar, realizar as tarefas e aproveitar as oportunidades disponíveis.",
  "cta_button": "QUERO COMEÇAR AGORA",
  "cta_offer": "oferta-29"
}$j$::jsonb),
('site', $j${
  "contact_email": "",
  "contact_whatsapp": "",
  "infinitepay_handle": "paguemro",
  "max_upload_mb": 4096,
  "company_name": "GRAVE & GANHE"
}$j$::jsonb),
('meta', $j${"enabled": false, "pixel_id": "", "token_enc": "", "test_event_code": "", "environment": "producao"}$j$::jsonb),
('faq', $j$[
  {"q": "Não encontrei projetos disponíveis. E agora?", "a": "A oferta de projetos muda com frequência e depende do país, do idioma e do perfil. Mantenha seu cadastro completo em mais de uma plataforma e consulte as oportunidades regularmente."},
  {"q": "Preciso pagar para me cadastrar nas plataformas?", "a": "Não. Plataformas sérias não cobram para você participar. Desconfie de qualquer site que peça pagamento para liberar tarefas."},
  {"q": "Em quanto tempo recebo pelos projetos?", "a": "Cada plataforma tem o próprio prazo de aprovação e pagamento. Consulte sempre as regras do projeto antes de começar."},
  {"q": "Minha gravação foi recusada. O que fazer?", "a": "Leia o motivo informado, revise as instruções do projeto e grave novamente quando for permitido. A aula sobre envio de tarefas explica os erros mais comuns."},
  {"q": "Esqueci minha senha.", "a": "Na tela de login, toque em Esqueci minha senha e siga as instruções."}
]$j$::jsonb);

INSERT INTO courses (id, title, description) VALUES
('00000000-0000-4000-8000-000000000001', 'Treinamento GRAVE & GANHE', 'Passo a passo para participar de projetos de gravação de vídeos e coleta de dados para inteligência artificial.');

INSERT INTO modules (id, course_id, title, description, position) VALUES
('00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000001', 'Comece por aqui', 'Entenda o mercado de coleta de dados e como funcionam os projetos remunerados.', 1),
('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000001', 'Conheça as plataformas', 'Onde encontrar projetos e como fazer seu cadastro.', 2),
('00000000-0000-4000-8000-000000000103', '00000000-0000-4000-8000-000000000001', 'Como gravar os vídeos', 'Posicionamento, iluminação, enquadramento e organização.', 3),
('00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000001', 'Como realizar e enviar as tarefas', 'Da escolha da tarefa até a aprovação.', 4),
('00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000001', 'Como receber os pagamentos', 'Métodos, prazos, saque e cuidados com taxas.', 5),
('00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-000000000001', 'Estratégias para encontrar mais tarefas', 'Organização e rotina para aproveitar melhor as oportunidades.', 6);

INSERT INTO lessons (module_id, title, position, content) VALUES
('00000000-0000-4000-8000-000000000101', 'O mercado de coleta de dados', 1, $t$## O que é coleta de dados para inteligência artificial

Sistemas de inteligência artificial aprendem a partir de exemplos. Para reconhecer uma pessoa lavando louça, abrindo uma porta ou falando uma frase, o sistema precisa ter visto milhares de exemplos reais dessas situações.

Empresas de tecnologia contratam plataformas especializadas para reunir esses exemplos. Essas plataformas, por sua vez, convidam pessoas comuns para gravar vídeos, áudios e fotos seguindo instruções específicas.

## Onde você entra

- Você se cadastra em plataformas que organizam esses projetos.
- Quando existe um projeto compatível com o seu perfil, você recebe as instruções.
- Você grava, envia e aguarda a análise.
- Gravações aprovadas são remuneradas conforme as regras do projeto.

> Importante: a disponibilidade de projetos varia conforme o país, o idioma e o perfil de cada participante. Nenhuma plataforma garante projetos o tempo todo.$t$),
('00000000-0000-4000-8000-000000000101', 'Por que as empresas precisam de vídeos reais', 2, $t$## Vídeos reais ensinam melhor

Vídeos gravados por pessoas diferentes, em casas diferentes, com iluminação e objetos variados, ajudam a inteligência artificial a funcionar bem no mundo real.

Por isso os projetos costumam pedir:

- Atividades do dia a dia, como cozinhar, arrumar a casa ou organizar objetos.
- Movimentos do corpo e das mãos.
- Gravações em primeira pessoa, com a câmera na altura da cabeça ou do peito.
- Ambientes e objetos variados.

## Como funciona o treinamento de IA

1. A empresa define o que o sistema precisa aprender.
2. A plataforma cria um projeto com instruções detalhadas.
3. Participantes enviam as gravações.
4. Uma equipe revisa a qualidade.
5. O material aprovado é usado no treinamento do sistema.

> Seguir as instruções com exatidão é o que mais pesa na aprovação.$t$),
('00000000-0000-4000-8000-000000000101', 'Como funcionam os projetos remunerados', 3, $t$## Estrutura de um projeto

Cada projeto informa:

- O que deve ser gravado.
- Quanto tempo cada gravação deve durar.
- Requisitos técnicos, como resolução e posição do celular.
- O valor pago por tarefa, por hora ou por lote aprovado.
- O prazo de análise e de pagamento.

## O que esperar

- Alguns projetos têm vagas limitadas e encerram rápido.
- O pagamento só acontece para gravações aprovadas.
- Os valores e prazos são definidos pela plataforma, não por este treinamento.

> Leia sempre as regras completas do projeto antes de começar a gravar.$t$),
('00000000-0000-4000-8000-000000000102', 'Como escolher uma plataforma', 1, $t$## Antes de se cadastrar

Na seção **Plataformas** da área de membros você encontra o catálogo com link oficial, requisitos e observações de cada uma.

Ao avaliar uma plataforma, confira:

- Se ela atende o seu país.
- Que tipos de tarefa ela oferece.
- Como e quando ela paga.
- Quais documentos ela pede.

## Cuidados

- Use sempre o link oficial.
- Nunca pague para se cadastrar ou para liberar tarefas.
- Não compartilhe senhas com terceiros.

> As plataformas listadas são independentes deste treinamento. A oferta de projetos pode mudar sem aviso.$t$),
('00000000-0000-4000-8000-000000000102', 'Fazendo o cadastro passo a passo', 2, $t$## Passo a passo geral

1. Acesse o site oficial da plataforma.
2. Crie a conta com um e-mail que você usa de verdade.
3. Preencha o perfil completo: idiomas, país, dispositivos e disponibilidade.
4. Faça os testes ou qualificações solicitados.
5. Configure a forma de recebimento.
6. Ative as notificações por e-mail.

## Dicas

- Perfis completos recebem mais convites.
- Responda com sinceridade: informações incorretas podem bloquear a conta.
- Cadastre-se em mais de uma plataforma para ter mais opções.$t$),
('00000000-0000-4000-8000-000000000103', 'Posicionamento do celular e suporte', 1, $t$## Posição da câmera

Cada projeto define a posição. As mais comuns são:

- Celular apoiado em um tripé, de frente para a atividade.
- Celular preso ao peito.
- Celular preso à cabeça com um suporte, para gravações em primeira pessoa.

## Suporte de cabeça

Use apenas quando o projeto pedir. Verifique:

- Se o celular está firme e não balança.
- Se a câmera aponta para as suas mãos e para o que você está fazendo.
- Se a lente está limpa.

> Faça uma gravação de teste de 10 segundos e assista antes de gravar a tarefa inteira.$t$),
('00000000-0000-4000-8000-000000000103', 'Iluminação, imagem e enquadramento', 2, $t$## Iluminação

- Prefira luz natural ou ambientes bem iluminados.
- Evite gravar contra a janela.
- Evite sombras fortes sobre as mãos e os objetos.

## Qualidade de imagem

- Use a resolução pedida pelo projeto.
- Limpe a lente antes de gravar.
- Deixe espaço livre no celular.

## Enquadramento

- Mantenha a atividade inteira dentro da imagem.
- Não cubra a lente com os dedos.
- Evite mostrar documentos, telas com dados pessoais e pessoas que não autorizaram a gravação.$t$),
('00000000-0000-4000-8000-000000000103', 'Tarefas domésticas, movimentos e objetos', 3, $t$## Tarefas domésticas

Projetos costumam pedir atividades como lavar louça, dobrar roupas, varrer ou preparar alimentos. Faça os movimentos de forma natural, no seu ritmo.

## Movimentos

- Siga a ordem dos movimentos indicada.
- Repita quantas vezes o projeto pedir.
- Não corte a gravação no meio do movimento.

## Objetos

- Use os objetos indicados nas instruções.
- Mostre o objeto inteiro quando solicitado.

## Organização dos arquivos

- Crie uma pasta para cada projeto.
- Dê nomes claros aos arquivos, como projeto-tarefa-data.
- Guarde os originais até a aprovação.$t$),
('00000000-0000-4000-8000-000000000104', 'Selecionando a tarefa e seguindo as instruções', 1, $t$## Como selecionar uma tarefa

1. Entre na plataforma e abra a lista de projetos disponíveis.
2. Leia a descrição completa.
3. Confirme se você atende aos requisitos.
4. Aceite a tarefa somente se puder concluir dentro do prazo.

## Seguindo as instruções

- Leia tudo antes de gravar.
- Anote duração, posição da câmera e ambiente exigidos.
- Em caso de dúvida, consulte o suporte da própria plataforma.$t$),
('00000000-0000-4000-8000-000000000104', 'Envio, aprovação e correções', 2, $t$## Como realizar o envio

1. Confira o vídeo do início ao fim.
2. Use uma conexão estável, de preferência Wi-Fi.
3. Envie pelo aplicativo ou site indicado no projeto.
4. Aguarde a confirmação de recebimento.

## Acompanhando a aprovação

O status aparece no painel da plataforma. O prazo de análise varia de projeto para projeto.

## Gravações recusadas

Os motivos mais comuns são:

- Duração diferente da pedida.
- Imagem escura ou tremida.
- Atividade diferente da solicitada.
- Câmera na posição errada.

> Leia o motivo da recusa, corrija e reenvie quando o projeto permitir.$t$),
('00000000-0000-4000-8000-000000000105', 'Métodos de pagamento e prazos', 1, $t$## Métodos de pagamento

Cada plataforma define como paga. Os métodos mais comuns são carteiras digitais internacionais e transferência bancária.

## Prazo de aprovação

O valor só entra no saldo depois que a gravação é aprovada. Em seguida, cada plataforma segue seu próprio calendário de pagamento.

## Requisitos para saque

- Valor mínimo definido pela plataforma.
- Dados de recebimento corretos e no seu nome.
- Em alguns casos, envio de documentos.$t$),
('00000000-0000-4000-8000-000000000105', 'Taxas, conversões e acompanhamento', 2, $t$## Acompanhe seus valores

Mantenha uma planilha simples com: plataforma, projeto, data de envio, status e valor.

## Taxas e conversões internacionais

- Pagamentos em moeda estrangeira passam por conversão.
- Carteiras digitais e bancos cobram taxas.
- Compare o valor final recebido, não apenas o valor anunciado.

> Consulte as regras fiscais do seu país sobre rendimentos recebidos do exterior.$t$),
('00000000-0000-4000-8000-000000000106', 'Rotina para encontrar novas oportunidades', 1, $t$## Como procurar novas oportunidades

- Reserve um horário fixo para conferir as plataformas.
- Mantenha as notificações ativadas.
- Atualize o perfil sempre que algo mudar.

## Organizando o tempo

1. Liste os projetos abertos.
2. Ordene por prazo.
3. Grave primeiro os que encerram antes.

## Identificando projetos mais interessantes

Compare tempo necessário, complexidade, valor e prazo de pagamento. Projetos com instruções claras costumam ter menos recusas.

> Não existe garantia de volume de tarefas. Estar em mais de uma plataforma aumenta as chances de encontrar projetos.$t$);

INSERT INTO platforms (name, description, official_url, countries, task_type, signup_steps, requirements, how_to_find, payment_information, notes, position) VALUES
('TELUS Digital AI', 'Comunidade global de colaboradores para projetos de dados usados no treinamento de inteligência artificial.', 'https://www.telusdigital.com/solutions/data-and-ai-solutions/contributor-community', 'Vários países. Consulte a disponibilidade para o seu.', 'Coleta de vídeos, áudios e imagens, avaliação e anotação de dados.', 'Acesse o site oficial, crie sua conta de colaborador, preencha o perfil e candidate-se aos projetos disponíveis.', 'Maioridade, celular ou computador compatível e conexão estável. Cada projeto tem requisitos próprios.', 'Dentro da conta, na área de oportunidades disponíveis.', 'Definido em cada projeto. Consulte as regras na própria plataforma.', 'A disponibilidade de projetos muda com frequência.', 1),
('DataForce', 'Comunidade da TransPerfect para coleta e anotação de dados de inteligência artificial.', 'https://www.transperfect.com/dataforce/join', 'Vários países. Consulte a disponibilidade para o seu.', 'Coleta de vídeos, áudios, fotos e textos.', 'Cadastre-se na comunidade pelo site oficial, complete o perfil e candidate-se aos projetos abertos.', 'Maioridade e dispositivos compatíveis com cada projeto.', 'Na lista de projetos da comunidade e por e-mail.', 'Definido em cada projeto. Consulte as regras na própria plataforma.', 'Projetos costumam ter vagas limitadas.', 2),
('OneForma', 'Plataforma de trabalhos remotos em dados para inteligência artificial.', 'https://www.oneforma.com', 'Vários países. Consulte a disponibilidade para o seu.', 'Coleta de dados, gravações, transcrição e avaliação.', 'Crie a conta no site oficial, complete o perfil e faça as certificações indicadas.', 'Maioridade. Alguns projetos exigem testes de qualificação.', 'Na área de vagas da plataforma.', 'Definido em cada projeto. Consulte as regras na própria plataforma.', 'Mantenha o perfil atualizado para receber convites.', 3),
('CrowdGen by Appen', 'Plataforma de colaboradores da Appen para projetos de dados de inteligência artificial.', 'https://crowdgen.com', 'Vários países. Consulte a disponibilidade para o seu.', 'Coleta de dados, gravações e avaliação.', 'Cadastre-se no site oficial, preencha o perfil e candidate-se aos projetos.', 'Maioridade e dispositivos compatíveis com cada projeto.', 'Na lista de projetos disponíveis dentro da conta.', 'Definido em cada projeto. Consulte as regras na própria plataforma.', 'A oferta de projetos varia conforme o perfil.', 4);
