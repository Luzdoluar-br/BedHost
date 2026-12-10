# Manual do BedPanel 1.0

## Abrir o painel
- Item **Painel BedHost**: `/give @s bedhost:painel`, depois use o item (botão direito ou segurar o toque).
- Comando: `/bedhost:painel`.
- Quem não é da equipe vê "O painel é só para a equipe do servidor".
- Se o chat estiver aberto, o formulário espera até você fechá-lo (tenta por cerca de 9 segundos).

## Visual
Os menus de botões usam o visual azul do pack **BedPanel_RP**. Telas de confirmação e de digitar usam o padrão do jogo. Se o menu aparecer em branco: `/tag @s add bedhost:visual_off` (só para você) ou *Configurações > Visual azul personalizado*. Só um pack por mundo pode mudar `ui/server_form.json`.

## Cargos
Dados por tag. Vale o maior cargo que a pessoa tiver.

| Cargo | Tag | Padrão |
| --- | --- | --- |
| Ajudante | `bedhost:ajudante` | vê jogadores, adverte, usa warps |
| Moderador | `bedhost:moderador` | + expulsa, teleporta jogadores |
| Administrador | `bedhost:administrador` | + bane/desbane, hora, clima, spawn, warps, cargos, registro, diagnóstico |
| Dono | `bedhost:dono` | tudo, inclusive configurações e permissões |

**Operadores do mundo** contam como Dono (desligável em *Configurações*). Pelo painel (*perfil do jogador > Alterar cargo*) você só concede e retira cargos **menores que o seu**, e só de jogadores **online**. Para tirar a tag de alguém offline use `/tag NOME remove bedhost:moderador` quando ele entrar.

## Ações e nível mínimo padrão
(o Dono pode mudar as não fixas em *Administração > Permissões por ação*)

| Ação | Descrição | Padrão |
| --- | --- | --- |
| `painel.abrir` | Abrir o painel | Ajudante (fixa) |
| `jogadores.ver` | Ver jogadores e perfis | Ajudante |
| `jogadores.teleportar` | Ir até um jogador ou trazê-lo | Moderador |
| `mod.advertir` | Advertir | Ajudante |
| `mod.expulsar` | Expulsar | Moderador |
| `mod.banir` | Banir | Administrador |
| `mod.desbanir` | Desbanir | Administrador |
| `mundo.hora` | Mudar a hora | Administrador |
| `mundo.clima` | Mudar o clima | Administrador |
| `mundo.spawn` | Definir o spawn | Administrador |
| `mundo.warps.usar` | Teleportar para warps | Ajudante |
| `mundo.warps.gerenciar` | Criar/apagar warps | Administrador |
| `admin.cargos` | Dar/tirar cargos | Administrador |
| `admin.auditoria` | Ver o registro da equipe | Administrador |
| `admin.diagnostico` | Ver o diagnóstico | Administrador |
| `admin.config` | Configurações | Dono (fixa) |
| `admin.permissoes` | Permissões por ação | Dono (fixa) |

## Regras que valem para todos
- Só se age sobre quem tem **cargo menor** que o seu (ninguém age sobre si mesmo).
- Punições pedem **motivo** (mínimo de 3 letras) e **confirmação** (expulsar, banir, desbanir, trazer, apagar warp, definir spawn).
- Banimento: 1 hora, 1 dia, 7 dias, 30 dias ou permanente. Vence sozinho; o painel remove ao consultar. O jogador banido é expulso ao entrar (e na hora, se estiver online e a opção estiver marcada).
- O histórico guarda as últimas 40 punições por jogador; o registro da equipe guarda de 20 a 300 ações (configurável) e nunca passa do limite de armazenamento.

## Warps
Nome de 2 a 24 letras, números, espaço, `-` ou `_`; sem repetir; até 60 warps. Ficam na posição de quem criou, na dimensão atual (Overworld, Nether ou End).

## Dados guardados
Propriedades dinâmicas do mundo, prefixo `bp:` (ver [ARCHITECTURE.md](../ARCHITECTURE.md)). Para limpar tudo, apague os dados do mundo ou remova os packs e use um mundo novo; não há comando de "apagar tudo" de propósito.
