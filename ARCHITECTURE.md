# Arquitetura

## Princípios

1. **Autonomia.** Cada produto funciona sozinho. Nenhum exige outro para iniciar ou para fazer o essencial.
2. **Integração opcional por capacidades.** Quando dois produtos estão instalados, eles se descobrem pelo que sabem fazer (`panel.administration`, `ranks.identity`...), nunca pelo nome do arquivo.
3. **Núcleo puro, jogo fino.** A lógica (permissões, banimentos, histórico, auditoria, warps, configuração) não conhece o Minecraft e é testada fora do jogo. A camada do jogo só liga eventos, formulários e comandos a ela.
4. **Contratos públicos.** Um módulo nunca lê a implementação interna de outro: só o manifesto e as interfaces versionadas de `packages/contracts`.
5. **Dados versionados.** Tudo o que é gravado leva a versão do formato (`{ v, d }`) e passa por migrações. Dado de versão mais nova que o código nunca é apagado nem reinterpretado.

## Estrutura

```
products/bedpanel/
  bp/        pack de comportamento (manifest, item "Painel BedHost")
  rp/        pack de recursos (ícones, textura do item) - opcional
  src/
    nucleo/  lógica pura (sem Minecraft, testada com um KV em memória): niveis, config, armazenamento (KV),
             auditoria, banimentos, historico, jogadores, warps, texto, ranks, glyphs, comum (Resultado, Limitador),
             zap, kits, diario, homes, grupos, cla, loja, eventos, missoes, votacoes, atendimento, backup,
             protecao, automaticas
    jogo/    camada do Minecraft: kv_mundo, contexto, ui, util, punicoes, menu_* (um arquivo por área),
             sistemas_jogo (missões, proteção, agendador, entregas, clãs em tags), eventos (comandos e ligações)
    main.ts
products/bedchat/     módulo opcional (API Beta): src/nucleo (config, formato, canais, filtro, antispam, silencio, chat)
                      puro e testado; src/main.ts liga ao evento de chat. Reaproveita texto/armazenamento do BedPanel.
products/bedbridge/   módulo opcional (Beta + server-net/server-admin): src/nucleo/ponte.ts (fila, validação, diagnóstico)
                      e src/main.ts (HTTP). Tipos mínimos dos módulos Beta em src/modulos_beta.d.ts.
services/bedbridge/   serviço Node fora do jogo: servidor HTTP (token Bearer), adaptador Discord (discord.js opcional),
                      webhook de pagamento com assinatura HMAC; fila com confirmação (ack) e deduplicação por id.
packages/contracts/   manifesto de módulo, eventos entre módulos, tags, registro de módulos (puro)
tools/                build.mjs, instalar-dev.mjs, gerar_assets.py
tests/                testes automatizados (node:test)
```

## Fluxo de dados

- **Armazenamento:** propriedades dinâmicas do mundo (`world.setDynamicProperty`), com prefixo curto `bp:` e uma chave por jogador/banimento (limite do Minecraft: 32 767 bytes por valor; o código recusa gravar acima de 30 000 em vez de truncar).
  - `bp:c` configuração · `bp:a` registro da equipe · `bp:w` warps · `bp:j:<id>` ficha do jogador · `bp:b:<id>` banimento · `bp:h:<id>` histórico de punições
- **Tempo jogado:** gravado a cada minuto e na saída; uma queda do servidor perde no máximo 1 minuto.
- **Permissões:** `nivelEfetivo` (tags `bedhost:*` + operador do mundo) → `permitido(nivel, acao, sobrescritas)`. Ver [docs/bedpanel.md](docs/bedpanel.md).

## Descoberta de módulos (BedLink mínimo)

Cada módulo, ao carregar o mundo, envia `system.sendScriptEvent("bedhost:anuncio", <manifesto JSON>)`. O BedPanel escuta, valida (`lerManifesto`: tamanho, formato, listas limitadas) e guarda no registro. `bedhost:quem_esta_ai` pede que todos se anunciem de novo. Só mensagens enviadas por scripts são aceitas (um jogador digitando `/scriptevent` não consegue se passar por módulo). Um módulo com contrato mais novo é apenas listado, sem integração.

Hoje o BedPanel só **lista** os módulos encontrados; nenhuma integração depende deles.

## Decisões e alternativas descartadas

- **Sem bundle de bibliotecas:** só o código próprio vai no pack; `@minecraft/*` é fornecido pelo jogo.
- **Visual por marcador no título:** os menus de botões levam um marcador invisível (`MARCA_VISUAL`, só códigos de formatação) no título; o `BedPanel_RP` esconde a tela padrão quando o vê e desenha a azul. Sem o pack o marcador não aparece e tudo segue padrão. Limite: só um pack por mundo pode sobrescrever `ui/server_form.json`, então há saída de emergência (tag `bedhost:visual_off` e ajuste `visual`). `tools/verificar-ui.mjs` confere JSON, texturas, referências e o marcador no build.
- **Sem "silenciar":** exige o evento de chat, que só existe em APIs Beta. Previsto no BedChat.

## Os 3 módulos conversam só por script events

Nenhum módulo importa o código de execução de outro. Os eventos e tags estão em `packages/contracts/src/index.ts`:
- BedPanel publica `bedhost:ranks_tabela` e `bedhost:clas_tabela` (e as tags `bedhost:rank:<id>`, `bedhost:cla:<id>` em cada jogador); o BedChat lê.
- BedPanel envia `bedhost:chat_mutar`, `bedhost:chat_config` / `chat_config_nova` e `bedhost:chat_historico`; o BedChat responde com `chat_config_atual`, `chat_historico_res` e `chat_status`. A tela de configuração do chat fica no painel (API estável de formulários), o chat só guarda e valida.
- BedChat envia `bedhost:chat_msg`; BedPanel e BedChat enviam `bedhost:ponte_evento`; o BedBridge leva ao serviço e devolve `bedhost:discord_msg`, `bedhost:entrega` e `bedhost:ponte_status`.
- Todos aceitam apenas script events de origem `Server` (outro script), nunca de um jogador digitando `/scriptevent`, e **validam tudo de novo** ao receber.

Dentro do BedPanel, cada sistema é um arquivo de `nucleo/` que só recebe um `KV`, o tempo (`agora`) e dados simples, e devolve `Resultado` (`ok/valor` ou `motivo`). O jogo só faz a parte de Minecraft (menus, itens, teleporte). Isso permite testar tudo sem abrir o jogo.

## Dados novos (propriedades dinâmicas do mundo)
`bp:z:<id>` saldo · `bp:zt:<id>` extrato · `bp:zj` diário da transferência em andamento · `bp:kt` kits · `bp:cl:<id>` clãs · `bp:ev` eventos · `bp:mi` missões · `bp:vo` votações · `bp:tk` tickets · `bp:sg` sugestões · `bp:hm:<id>` homes · `bp:gr` grupos · `bk:*` cópias de segurança (3 últimas). BedChat usa `bc:cfg`, `bc:mudo`, `bc:hist` (cada pack tem as suas propriedades).
