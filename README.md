# BedHost

Ferramentas para servidores **Minecraft Bedrock**, feitas para serem simples de usar e fáceis de auditar.

> **Estado do projeto:** versão 2.0.0 com tudo implementado e coberto por testes automáticos (`npm test`). **Ainda não foi validado dentro do Minecraft**: use a lista de [docs/TESTES.md](docs/TESTES.md). Estrutura em [ARCHITECTURE.md](ARCHITECTURE.md); plano em [docs/CENTRAL.md](docs/CENTRAL.md).

| Módulo | O que é | Precisa de |
| --- | --- | --- |
| **BedPanel** (`BedPanel_BP` + `BedPanel_RP` opcional) | Painel da equipe, menu do jogador, Zaps, kits, loja, clãs, eventos, missões, votações, tickets, ranks, proteção, backup, desempenho, ajuda | API estável, nada de Beta |
| **BedChat** (`BedChat-2.0.0.mcpack`, opcional) | Chat com rank, clã, canais, privado, filtro, anti-spam, silêncio | "APIs Beta" ligadas no mundo |
| **BedBridge** (`BedBridge-2.0.0.mcpack`, opcional) + serviço `services/bedbridge` | Chat e eventos para o Discord e de volta; entrega de pagamentos | Beta; para falar com o serviço: **BedNet** (`BedNet-2.0.0.mcpack`), servidor dedicado, permissão `@minecraft/server-net` e o serviço Node rodando |

Cada módulo funciona sem os outros. Instalação dos opcionais: [docs/MODULOS.md](docs/MODULOS.md).

## BedPanel

Painel de administração dentro do jogo, com formulários nativos do Minecraft, em português do Brasil e tema azul-marinho.

| Área | O que faz |
| --- | --- |
| **Jogadores** | Lista de quem está online, busca por nome (inclusive de quem está offline), perfil com tempo jogado, mortes, entradas, posição, advertências e banimento, equipe. |
| **Moderação** | Advertir, expulsar, banir (1 hora, 1 dia, 7 dias, 30 dias ou permanente) e desbanir, com histórico de punições por jogador e confirmação nas ações pesadas. O ban bloqueia a entrada mesmo depois de o jogador sair. |
| **Mundo** | Hora do dia, clima, spawn do mundo e **warps** (criar, teleportar, apagar). Ir até um jogador ou trazê-lo. |
| **Administração** | Cargos da equipe, permissões por ação, configurações, registro de tudo o que a equipe fez, diagnóstico e lista de módulos BedHost instalados. |

Funciona **sozinho**: não precisa de nenhum outro módulo. Quando outros módulos BedHost existirem, o painel os reconhece (veja [ARCHITECTURE.md](ARCHITECTURE.md)).

### Requisitos

- Minecraft Bedrock **1.26.50 ou mais novo** (desenvolvido contra a Script API `@minecraft/server` **2.10.0** e `@minecraft/server-ui` **2.2.0**, versões estáveis: **não** precisa ligar experimentos nem APIs Beta).
- Pensado para mundo normal e servidor dedicado (ainda não validado em partida real: veja [docs/TESTES.md](docs/TESTES.md)).

### Instalação

1. Baixe `BedPanel-2.0.0.mcaddon` (veja [como conferir o arquivo](#verificando-os-arquivos)).
2. Dê dois cliques: o Minecraft importa os dois packs (**BedPanel_BP** é o painel; **BedPanel_RP** são os ícones e é opcional).
3. No mundo, ative os dois packs (em servidor dedicado, copie para `behavior_packs/` e `resource_packs/` e liste no `world_behavior_packs.json` e `world_resource_packs.json`).

### Visual azul (BedPanel_RP)

O pack **BedPanel_RP** troca os menus de botões por um painel azul-marinho com cabeçalho, logo, ícones e botões com destaque ao passar o mouse. Ele é **opcional**: sem ele o painel funciona igual, com a tela padrão do jogo.

- Só **um** pack pode sobrescrever `ui/server_form.json` (a tela dos formulários). Se outro addon do mesmo mundo também faz isso, o que ficar por cima vence e o outro volta ao padrão. Nesse caso instale só o BedPanel_BP, ou desligue o visual em *Administração > Configurações*.
- Se o menu aparecer em branco ou estranho: `/tag @s add bedhost:visual_off` (só para você volta ao padrão) ou desligue "Visual azul personalizado" nas configurações.
- A conferência automática (`npm run build`) valida o JSON, as texturas e as referências do visual, mas **só olhar no jogo confirma** como ficou (veja [docs/TESTES.md](docs/TESTES.md)).

### Primeiros passos

1. **Operadores do mundo já entram como Dono.** Para outra pessoa, dê um cargo com uma tag:

   ```
   /tag NomeDoJogador add bedhost:moderador
   ```

   Cargos: `bedhost:ajudante`, `bedhost:moderador`, `bedhost:administrador`, `bedhost:dono`.
2. Abra o painel com o item **Painel BedHost** (`/give @s bedhost:painel`) ou com o comando `/bedhost:painel`.
3. Se o chat estiver aberto quando o menu for pedido, ele aparece assim que você fechar o chat.

### Regras de segurança do painel

- Cada ação tem um **cargo mínimo** (ajustável pelo Dono em *Administração > Permissões*).
- Ninguém age sobre quem tem **o mesmo cargo ou um maior**, nem concede um cargo igual ou maior que o próprio.
- A permissão é conferida de novo **no momento de executar** (o menu pode ter ficado aberto enquanto o cargo mudou).
- Tudo o que a equipe faz fica no **registro** (quem, o quê, em quem, quando).
- Textos digitados (motivos, nomes de warp, buscas) são limpos: sem códigos de cor, quebras de linha nem aspas em comandos.

Detalhes e modelo de ameaças: [SECURITY.md](SECURITY.md).

### Limitações da 1.0 (reais)

- **Não há "silenciar jogador".** O evento de chat só existe nas APIs Beta, e o BedPanel usa só a API estável. Fica para o BedChat.
- O **tempo jogado** conta só a partir da instalação do painel; o painel só **conhece** quem entrou depois dela.
- O ban é do painel (o Bedrock não tem ban na Script API): ele expulsa com o comando `kick` do jogo quando a pessoa entra. Se o jogo recusar o comando (por exemplo, em alguns mundos de um só jogador), o painel avisa a equipe online.
- O diagnóstico mostra contagens e tamanhos medidos de verdade. **Não** mede TPS nem consumo do servidor, porque a Script API não fornece isso.
- Só os menus de botões têm o visual azul personalizado. Confirmações (Sim/Não) e formulários de digitar (motivo, nome da warp, configurações) usam a tela padrão do jogo.

### Compilar e testar

```
npm install
npm run check    # tipos (TypeScript estrito)
npm test         # testes automatizados do núcleo e dos contratos
npm run build    # gera dist/ (BedPanel-2.0.0.mcaddon, .mcpack e SHA256SUMS.txt)
node tools/instalar-dev.mjs "NomeDoMundo"   # copia os packs para um mundo do Windows para testar
```

Os ícones são gerados por `python tools/gerar_assets.py` (precisa de Pillow) e já estão commitados. O resultado do build é **reprodutível**: o mesmo código gera arquivos com os mesmos hashes.

### Verificando os arquivos

Cada release traz um `SHA256SUMS.txt`. No Windows (PowerShell):

```
Get-FileHash BedPanel-2.0.0.mcaddon -Algorithm SHA256
```

O valor precisa ser idêntico ao do `SHA256SUMS.txt` da mesma release. Para conferir se o instalado é o do release, compare o `scripts/main.js` do pack com o do arquivo baixado. Você também pode **gerar os arquivos você mesmo** com `npm run build` e comparar os hashes.

Ferramentas independentes que recomendamos (nenhuma "prova" segurança absoluta; o ideal é auditar também o código-fonte):

- [VirusTotal](https://www.virustotal.com/): envie o `.mcaddon`.
- [GitHub CodeQL](https://codeql.github.com/) (já configurado em `.github/workflows/codeql.yml`) e [Dependabot](https://docs.github.com/en/code-security/dependabot) (`.github/dependabot.yml`).
- [OSV](https://osv.dev/) e [`npm audit`](https://docs.npmjs.com/cli/commands/npm-audit) para as dependências de desenvolvimento.

### Licença e créditos

O código está sob licença **proprietária provisória** ([LICENSE](LICENSE)): a titularidade e os termos finais ainda serão definidos por escrito entre os responsáveis. Veja [CREDITOS.md](CREDITOS.md).

### Documentação

- [Manual do BedPanel](docs/bedpanel.md) (todas as ações e cargos)
- [Arquitetura](ARCHITECTURE.md) · [Segurança](SECURITY.md) · [Testes](docs/TESTES.md) · [Roadmap](docs/ROADMAP.md)
- [Como contribuir](CONTRIBUTING.md) · [Suporte](SUPPORT.md) · [Histórico de versões](CHANGELOG.md)
