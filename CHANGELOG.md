# Histórico de versões

Segue [versionamento semântico](https://semver.org/lang/pt-BR/).

## 2.0.0 - 2026-12-10
Central de Administração completa (fases 2 a 5 do [plano](docs/CENTRAL.md)). BedPanel, BedChat e BedBridge passam todos para 2.0.0.

**BedPanel**
- **Menu do jogador** (`/bedhost:menu`, e atalhos `/bedhost:carteira`, `loja`, `kits`, `diaria`, `cla`, `homes`, `ticket`): qualquer pessoa usa, sem cargo.
- **Zaps** (moeda): carteira, extrato, envio entre jogadores (taxa e limite configuráveis, transferência à prova de queda do servidor), ranking dos mais ricos, ajuste pela equipe.
- **Kits** (criados a partir do inventário; espera, preço, rank mínimo, uso único) e **recompensa diária** com sequência de até 14 dias e kit de bônus.
- **Loja**: produtos que entregam kit ou rank (permanente ou por dias), categorias, cupons (desconto, usos, validade), compras registradas. **Ranks com validade** (VIP temporário).
- **Clãs**: criar, convidar (24 h), pedir entrada, papéis (Recruta, Membro, Oficial, Vice-líder, Líder), expulsar, passar a liderança, banco com XP e nível, aliados e rivais, histórico; tag `bedhost:cla:<id>` e tabela para outros módulos.
- **Eventos** agendados (inscrição, aviso 10 min antes, início, premiação em Zaps), **missões** (diárias, semanais, conquistas: matar, minerar, minutos jogados), **votações** com encerramento automático.
- **Atendimento**: tickets de suporte (conversa entre jogador e equipe) e sugestões com votos.
- **Mundo/Sistemas**: homes (3 por jogador, espera de 5 s), proteção do spawn, explosões sem destruir blocos, liga/desliga PvP, mensagens automáticas e boas-vindas, desempenho (TPS medido, entidades, itens soltos, limpeza com confirmação).
- **Administração**: grupos de permissão (cargo base + ações extras), cópias de segurança dos dados (3 últimas, com verificação de integridade e restauração), ajuda **BedGuide** (primeiros passos montado a partir do estado real, como usar, perguntas frequentes, limitações).
- **Menu principal em 10 categorias** com 10 logos próprias (novas: Comunidade, Sistemas, Personalização, Integrações, Jogador). **Jogador de teste** (NPC com a placa de rank) e prévia do chat em Personalização.
- Integrações: tela com o estado do BedChat e do BedBridge (nada inventado: sem resposta aparece "sem resposta").

**BedChat (novo, módulo opcional, API Beta)**: formato por variáveis (`{player}`, `{rank}`, `{glyph}`, `{clan}`...) global, por rank e por jogador; canais por prefixo (`!` global, `~` local, `#` clã, `$` equipe, `+` VIP, `?` ajuda, `*` anúncio); mensagens privadas (`/bedchat:msg`, `/bedchat:r`); menções; filtro de palavras; anti-spam e modo lento; silenciar com prazo; histórico. Configurado pelo painel.

**BedBridge (novo, módulo opcional, só servidor dedicado)** + **serviço** `services/bedbridge`: chat e eventos do jogo para o Discord e do Discord para o jogo; webhook de pagamento assinado (HMAC) que entrega kit ou rank sem duplicar; diagnóstico de conexão no painel.

### Todos os módulos conversam entre si (ainda 2.0.0)
- **BedNet (novo pack)**: passou a ser a única peça que usa `@minecraft/server-net`/`server-admin` (só servidor dedicado). O **BedBridge** não depende mais deles e **carrega em qualquer mundo** com Beta ligado; pede as chamadas HTTP ao BedNet por script event (`bedhost:http_req`/`http_res`, em partes de ~600 caracteres, só rotas `/mc/*`). A configuração `bridge_url`/`bridge_auth` agora fica no BedNet.
- Sem o BedNet, o BedBridge diz "sem rede" no painel em vez de falhar o carregamento.
- Painel → Integrações mostra quais módulos estão presentes e quem fala com quem.
- Instalador: `--com-rede` instala o BedNet.
- **Correção:** o BedBridge respondia à pergunta "quem está aí?" com outra pergunta (laço infinito que travava o carregamento do mundo). Corrigido e coberto por testes com um jogo falso (`tests/barramento*.test.ts`: módulos juntos, cadeia Discord→BedNet→BedBridge→painel, chat com rank, fumaça com jogadores, regra de execução antecipada).
- Mensagens grandes entre módulos (tabela de ranks/clãs, configuração e histórico do chat) agora são divididas em partes quando passam de ~1400 caracteres, para não estourar o limite do script event.
- `/bedchat:canais` não lista mais o canal VIP para quem não é VIP.

### Correções da varredura geral (ainda 2.0.0)
- Chat: canal da equipe e VIP só para quem pode.
- Kits: itens que não empilham até 64 (espada, pérola) entregues e copiados do inventário corretamente.
- Loja: renovar rank soma ao tempo restante; kit sem itens válidos devolve os Zaps.
- Pagamento: a ponte só confirma ao serviço depois de o painel gravar (`bedhost:entrega_ok`); fila do serviço agora em disco (`DADOS_DIR`); ids de pagamento iguais nos dois lados.
- Zaps: taxa de transferência arredondada para cima. Clãs: sem XP infinito e sem convite velho valendo para clã novo; tag do clã aparece em até 5 s.
- Detalhes e riscos que ficaram em `docs/VARREDURA.md`.

## BedPanel 1.2.0 - 2026-12-10
Fase 2 da [Central de Administração](docs/CENTRAL.md): BedRanks.

- **Ranks próprios** (menu **Ranks** no painel): criar, editar, duplicar, apagar e ordenar a hierarquia; nome, cor, etiqueta (glyph) e prefixo, com pré-visualização antes de aplicar. Vêm 8 exemplos (Dono, CEO, Diretor, Administrador, Moderador, Ajudante, VIP, Jogador), todos editáveis. O rank padrão (Jogador) vale para quem não tem rank e não pode ser apagado.
- **Etiquetas (glyphs) de 2 a 5 letras** em pixel art, na fonte do resource pack (16 prontas: DONO, CEO, DIR, ADM, MOD, AJUD, VIP, VIP+, MVP, DEV, STAFF, BUILD, YT, PRO, JOG, NOVO). Precisam do BedPanel_RP; dá para desligar nas configurações.
- **Placa de nome** sobre a cabeça mostra a etiqueta, o prefixo e o nome na cor do rank (liga/desliga nas configurações).
- **Alterar rank** no perfil do jogador (online ou offline). Só ranks do seu nível ou abaixo, a não ser que seja Dono; não mexe em quem tem rank acima do seu.
- Para outros módulos (BedChat): tag `bedhost:rank:<id>` em cada jogador com rank e a tabela dos ranks publicada no script event `bedhost:ranks_tabela`. Capacidade `ranks.identity`.
- Novas permissões: `ranks.gerenciar` e `ranks.atribuir` (Administrador por padrão).

## BedPanel 1.1.0 - 2026-12-10
Fase 1 da [Central de Administração](docs/CENTRAL.md).

- **Visão geral** (primeira tela do painel): jogadores online e registrados, recorde, tempo do mundo ativo, banidos, central de atenção e atividade recente da equipe.
- **Entradas e saídas**: histórico das últimas 60 entradas e saídas de jogadores.
- **Denúncias**: qualquer jogador usa `/bedhost:denunciar` (escolhe o jogador e explica); a equipe é avisada e analisa no painel (resolver ou rejeitar, com registro na auditoria). Limites contra abuso: 3 abertas por jogador e 10 min entre denúncias ao mesmo alvo.
- Logo própria no centro de cada menu em hub: Painel (marca), Jogadores (constelação), Moderação (escudo), Mundo (ilhota isométrica) e Administração (engrenagem).
- Novas permissões: `denuncias.ver` e `denuncias.resolver` (Moderador por padrão, ajustáveis).

## BedPanel 1.0.0 - 2026-12-10
Primeira versão.

- Painel em formulários nativos (item **Painel BedHost** e comando `/bedhost:painel`), em português.
- Visual azul-marinho próprio (pack opcional BedPanel_RP): painel com cabeçalho e logo, botões com ícone e destaque, rolagem. Saída de emergência: tag `bedhost:visual_off` ou o ajuste nas configurações.
- Layout "hub" nos menus principais (Painel, Jogadores, Moderação, Mundo, Administração): logo no centro, botões dos dois lados e linhas de conexão azuis que pulsam (animação de brilho em laço). Listas longas continuam em lista rolável.
- Jogadores: online, busca por nome (inclusive offline), perfil, equipe, ir até/trazer.
- Moderação: advertir, expulsar, banir com duração, desbanir, histórico de punições; o ban bloqueia a entrada.
- Mundo: hora, clima, spawn, warps.
- Administração: cargos da equipe por tag, permissões por ação, configurações, registro de ações da equipe, diagnóstico, módulos detectados, ajuda.
- Núcleo com 18 testes automatizados; build reprodutível com SHA-256.
- Conhecido: sem "silenciar" (precisa de APIs Beta); ainda **não testado dentro do jogo** (veja [docs/TESTES.md](docs/TESTES.md)).
