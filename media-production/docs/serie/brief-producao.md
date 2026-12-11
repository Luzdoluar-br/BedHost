# BEDLOAF — Roteiro de produção (versão final do pedido)

Texto copiado da conversa do Kope com o ChatGPT (versão sem 'Academy'). Fonte de verdade para a produção.

1. Roteiro de produção para o Claude Code
BEDLOAF
Direção de produção — Série de tutoriais 2.0.0
Você será responsável por planejar, produzir e organizar uma série profissional de seis vídeos tutoriais sobre o ecossistema Bedloaf, desenvolvido por Kope para Minecraft Bedrock.

O objetivo é apresentar o projeto, demonstrar suas funcionalidades e ensinar sua utilização de maneira visualmente refinada, didática e tecnicamente fiel.

1. Identidade do projeto
Marca: BEDLOAF
Versão: 2.0.0
Desenvolvedor: Kope
Plataforma: Minecraft Bedrock Edition

Bedloaf é o nome do ecossistema de add-ons. Não é uma hospedagem, um painel de hospedagem ou um serviço comercial.

O nome é inspirado no conceito de cat loaf: quando um gato recolhe as patinhas sob o corpo e fica parecendo um pãozinho. Essa ideia representa equilíbrio, organização, personalidade e simpatia.

Identidade visual
Desenvolva uma identidade consistente com:

Azul como cor principal.

Branco para contraste e legibilidade.

Tons escuros para profundidade e sofisticação.

Elementos gráficos discretos inspirados em tecnologia e Minecraft.

Um mascote de gatinho em formato de pãozinho como elemento secundário.

Tipografia moderna e legível.

Animações suaves e transições discretas.

A identidade deve ser amigável, mas não infantilizada. O resultado precisa transmitir a sensação de um projeto de desenvolvimento real.

Assinatura sugerida:

BEDLOAF
Everything in one loaf.

Developed by Kope.

Não invente uma história corporativa para a marca.

2. Objetivo da série
Produzir seis vídeos independentes, conectados visualmente, que apresentem o ecossistema:

Conhecendo e instalando a Bedloaf.

BedPanel: administração e permissões.

Sistemas de jogadores e comunidade.

BedChat: comunicação dentro do Minecraft.

BedBridge e BedNet: integração e comunicação.

Diagnóstico, manutenção e atualizações.

Cada vídeo precisa ter abertura, desenvolvimento e encerramento próprios.

A prioridade é demonstrar os recursos funcionando, e não apenas apresentar listas de funcionalidades.

3. Fidelidade ao Minecraft Bedrock
Esta é uma exigência obrigatória.

As demonstrações precisam parecer Minecraft Bedrock de verdade.

Não crie interfaces falsas utilizando HTML, CSS, React ou componentes web para representar telas do Minecraft.

Utilize, sempre que possível:

ActionFormData;

ModalFormData;

Formulários nativos do Minecraft;

Mensagens reais do chat;

Comandos e respostas;

Inventários e itens;

Jogadores e entidades;

Ambientes reais do jogo;

Resource Packs originais;

Códigos de formatação do Minecraft.

Se alguma demonstração precisar ser simulada, ela deverá respeitar a aparência, a lógica e o comportamento do Bedrock.

Nunca apresente um recurso como funcional se ele não estiver implementado ou não puder ser comprovado.

Quando não houver ambiente disponível para uma gravação real, identifique a demonstração como simulação.

4. Análise obrigatória antes da produção
Antes de criar os vídeos:

Analise o repositório completo.

Leia o README e a documentação.

Examine os arquivos de configuração.

Identifique os módulos e suas responsabilidades.

Confira os comandos, formulários e eventos implementados.

Identifique dependências e requisitos de versão.

Diferencie recursos estáveis de recursos experimentais ou dependentes de APIs Beta.

Identifique funcionalidades que dependam de serviços externos.

Organize as cenas necessárias.

Planeje capturas, narração, elementos gráficos e edição.

Não invente funcionalidades, comandos, configurações ou compatibilidades.

Se encontrar divergências entre documentação e código, priorize o comportamento comprovado pela implementação e registre a divergência.

Não modifique os add-ons apenas para facilitar a produção. Problemas técnicos encontrados devem ser documentados separadamente.

5. Estrutura dos seis vídeos
VÍDEO 01 — Conhecendo e instalando a Bedloaf
Objetivo: apresentar o ecossistema e mostrar como seus componentes se relacionam.

Cenas
1. Abertura

Apresentação da identidade Bedloaf.

Logo e assinatura visual.

Animação curta inspirada no conceito de cat loaf.

Título: "Conhecendo a Bedloaf".

2. Apresentação do ecossistema

Apresentar os componentes:

BedPanel: administração e gerenciamento.

BedChat: comunicação e ferramentas de chat.

BedBridge: camada de comunicação e integração.

BedNet: recursos de comunicação e integração de rede.

Explicar cada responsabilidade com base no código real.

3. Visão geral

Mostrar a estrutura dos pacotes e como eles se relacionam.

Utilizar diagramas técnicos simples e animações explicativas.

4. Instalação

Demonstrar o processo correto de instalação da versão 2.0.0.

Mostrar os arquivos, a organização dos pacotes, os requisitos e as dependências.

5. Primeiro acesso

Entrar no Minecraft e apresentar o ambiente funcionando.

6. Encerramento

Apresentar os próximos vídeos da série.

VÍDEO 02 — BedPanel: administração e permissões
Objetivo: demonstrar os recursos administrativos.

Cenas
1. Introdução

Apresentar o BedPanel como o componente administrativo da Bedloaf.

2. Acesso ao painel

Mostrar a abertura do painel utilizando a interface nativa do Minecraft.

3. Cargos e permissões

Demonstrar:

Hierarquia de cargos.

Permissões.

Acesso administrativo.

Diferentes níveis de autorização.

Utilizar contas de demonstração com permissões distintas.

4. Moderação

Demonstrar os recursos realmente disponíveis:

Advertências.

Banimentos.

Ações administrativas.

Consulta de registros.

Auditoria.

5. Administração do mundo

Apresentar os recursos disponíveis, como spawn, homes e warps, conforme a implementação.

6. Diagnóstico e segurança

Mostrar ferramentas de diagnóstico, registros e mecanismos de proteção existentes.

7. Encerramento

Resumir o papel do BedPanel.

VÍDEO 03 — Sistemas de jogadores e comunidade
Objetivo: apresentar os sistemas de interação e progressão dos jogadores.

Cenas
1. Introdução

Mostrar jogadores interagindo em um mundo de demonstração.

2. Economia

Demonstrar o sistema de Zaps, incluindo saldo e operações disponíveis.

Não inventar valores, comandos ou funcionalidades.

3. Kits e loja

Mostrar como os jogadores acessam os kits e a loja, incluindo os formulários e itens correspondentes.

4. Recompensas e missões

Demonstrar recompensas diárias e missões, caso estejam disponíveis e funcionais.

5. Clãs e eventos

Mostrar a criação, consulta ou gerenciamento de clãs e eventos, conforme os recursos implementados.

6. Interação comunitária

Apresentar votação, tickets e sugestões.

7. Encerramento

Mostrar como os recursos contribuem para a experiência dos jogadores.

VÍDEO 04 — BedChat: comunicação dentro do Minecraft
Objetivo: apresentar o sistema de comunicação.

Cenas
1. Introdução

Mostrar uma conversa entre jogadores.

2. Canais

Demonstrar a seleção e utilização dos canais disponíveis.

3. Mensagens privadas

Apresentar a comunicação direta entre jogadores.

4. Respostas

Demonstrar os comandos reais disponíveis, incluindo:

/bedchat:msg

/bedchat:r

/bedchat:canais

Confirmar todos os comandos no código.

5. Moderação

Mostrar os recursos de controle de comunicação existentes.

6. Formatação

Demonstrar cores, códigos de formatação e apresentação das mensagens.

7. Encerramento

Resumir o papel do BedChat.

VÍDEO 05 — BedBridge e BedNet: integração e comunicação
Objetivo: explicar a arquitetura de integração.

Cenas
1. Introdução

Apresentar a necessidade de comunicação entre o Minecraft e serviços externos.

2. Arquitetura

Criar um diagrama técnico animado baseado na arquitetura real.

Fluxo inicialmente previsto:

Minecraft → BedBridge → BedNet → serviço externo.

Ajustar o diagrama caso a análise do código indique outro fluxo.

3. BedBridge

Explicar eventos, filas, comunicação e processamento de mensagens conforme a implementação.

4. BedNet

Apresentar suas responsabilidades reais na integração.

5. Configuração

Mostrar os arquivos e parâmetros relevantes, incluindo, caso confirmados no repositório:

variables.json

secrets.json

bridge_url

bridge_auth

6. Segurança

Explicar:

Proteção de tokens.

Proteção de credenciais.

Uso de HTTPS em produção, quando aplicável.

Validação de respostas externas.

Cuidados ao compartilhar configurações.

Nunca mostrar valores reais de autenticação.

7. Demonstração

Executar um fluxo completo de comunicação utilizando dados de demonstração.

8. Requisitos

Explicar requisitos de ambiente, servidor dedicado e APIs Beta, quando necessários.

9. Encerramento

Resumir como os componentes se complementam.

VÍDEO 06 — Diagnóstico, manutenção e atualizações
Objetivo: ensinar a manter o ecossistema em boas condições.

Cenas
1. Introdução

Apresentar a importância da manutenção.

2. Diagnóstico

Mostrar ferramentas disponíveis para verificar os componentes.

3. Logs e erros

Demonstrar como identificar mensagens importantes e investigar falhas.

4. Backups

Mostrar os mecanismos existentes e os procedimentos recomendados.

Não afirmar que existe backup automático se isso não estiver implementado.

5. Atualizações

Demonstrar como preparar e instalar uma atualização, preservando configurações e dados.

6. Recuperação

Apresentar procedimentos seguros de recuperação conforme os recursos disponíveis.

7. Encerramento da série

Reunir a identidade visual Bedloaf e apresentar o ecossistema como um conjunto.

6. Direção de edição
Todos os vídeos devem compartilhar:

Abertura curta.

Identidade visual Bedloaf.

Títulos de capítulos.

Transições consistentes.

Legendas.

Destaques visuais.

Zooms e recortes úteis.

Diagramas técnicos quando necessários.

Encerramento padronizado.

Evitar:

Excesso de efeitos.

Transições exageradas.

Textos enormes.

Narração robótica.

Música que atrapalhe a compreensão.

Imagens genéricas de banco de imagens.

Interfaces falsas.

Aparência de apresentação corporativa genérica.

O Minecraft deve ser o protagonista das demonstrações.

A identidade Bedloaf deve complementar o conteúdo, não competir com ele.

7. Narração
O desenvolvedor fornecerá um roteiro de narração em primeira pessoa.

A edição deve respeitar esse roteiro e sincronizar cada trecho com a demonstração correspondente.

Não transformar a narração em propaganda.

Não acrescentar afirmações técnicas que não estejam comprovadas.

Se uma cena precisar ser alterada por limitação técnica, adaptar a sequência visual sem distorcer o conteúdo explicado.

8. Qualidade e organização
Antes de finalizar cada vídeo:

Verificar resolução e qualidade.

Conferir a legibilidade dos textos.

Revisar legendas.

Conferir a sincronização da narração.

Validar os comandos exibidos.

Validar os formulários e elementos do Minecraft.

Confirmar que as funcionalidades realmente existem.

Remover informações sensíveis.

Conferir a consistência visual.

Produzir os vídeos em qualidade adequada para publicação no YouTube.

Organizar cada vídeo em uma pasta própria, separando:

Roteiro.

Narração.

Capturas.

Elementos gráficos.

Projeto de edição.

Áudio.

Vídeo final.

Criar um README explicando a organização e o processo de produção.

9. Entregáveis
Entregar:

Seis vídeos completos.

Projetos de edição organizados.

Arquivos de narração e legendas.

Capturas e elementos gráficos utilizados.

README de produção.

Lista de funcionalidades demonstradas em cada vídeo.

Registro de limitações técnicas encontradas.

Identidade visual consistente.

Um vídeo não está finalizado apenas porque foi renderizado. É necessário revisar sua qualidade técnica e visual.

10. Diretriz final
A Bedloaf é um projeto desenvolvido por uma pessoa que deseja apresentar seu próprio trabalho com qualidade.

Não transforme a série em uma propaganda exagerada. O objetivo é demonstrar o que foi construído, explicar como funciona e ensinar outras pessoas a utilizar os recursos.

A produção precisa transmitir cuidado, domínio técnico e personalidade.

A Bedloaf deve ser apresentada como um ecossistema real de desenvolvimento para Minecraft Bedrock, com demonstrações autênticas e uma identidade própria.

