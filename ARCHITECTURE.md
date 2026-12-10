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
    nucleo/  lógica pura: niveis, config, armazenamento (KV), auditoria, banimentos,
             historico, jogadores, warps, texto
    jogo/    camada do Minecraft: kv_mundo, contexto, ui, punicoes, menus, eventos
    main.ts
packages/contracts/   manifesto de módulo, eventos de anúncio, registro de módulos (puro)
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
