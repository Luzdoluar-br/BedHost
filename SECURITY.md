# Segurança

## Como reportar uma falha

Não abra uma issue pública para vulnerabilidades. Procure a equipe responsável pelo projeto (veja [SUPPORT.md](SUPPORT.md)) e descreva: versão, passos para reproduzir e o impacto. Respondemos o mais rápido possível e publicamos a correção no [CHANGELOG](CHANGELOG.md).

## Modelo de ameaças do BedPanel 1.0

O jogador é um **cliente não confiável**; o painel roda no servidor.

| Ameaça | Mitigação | Onde |
| --- | --- | --- |
| Jogador comum abre ou usa o painel | Toda ação confere o cargo no servidor (`exigir`/`pode`), não só no menu | `jogo/contexto.ts` |
| Menu aberto enquanto o cargo muda | A permissão é conferida **de novo** depois de cada formulário e antes de executar | `jogo/punicoes.ts`, menus |
| Escalada de privilégio por cargos | Só age sobre cargo menor; só concede cargo menor que o próprio; operador não é rebaixado pelo painel; ações de configuração/permissão são fixas no Dono | `nucleo/niveis.ts` |
| Dono se trancar para fora | Desligar "operadores são Donos" exige antes a tag `bedhost:dono` | `jogo/menu_admin.ts` |
| Injeção de texto (códigos de cor, quebras de linha, aspas em comandos) | `sanitizar` e `paraComando` em todo texto digitado; nomes e motivos são limitados em tamanho | `nucleo/texto.ts` |
| Chave de armazenamento forjada (ex.: `../`) | IDs só aceitam `[-A-Za-z0-9_]{1,40}` antes de virar chave | `nucleo/banimentos.ts` |
| Dados corrompidos ou de versão errada | Leitura tolerante (volta ao padrão), migração versionada, nunca apaga dado de versão mais nova | `nucleo/armazenamento.ts` |
| Estouro do limite de propriedade | Recusa gravar acima de 30 000 caracteres; registro e histórico têm teto | `nucleo/armazenamento.ts`, `auditoria.ts` |
| Módulo falso anunciando capacidades | Manifesto validado (formato, tamanho); só aceita `sendScriptEvent` de scripts, não de jogador | `packages/contracts`, `jogo/eventos.ts` |
| Ação sem rastro | Registro da equipe (quem, o quê, em quem, quando) | `nucleo/auditoria.ts` |
| Dependências de build comprometidas | Poucas dependências, só de desenvolvimento (TypeScript, esbuild, fflate, tsx); `@minecraft/*` não é empacotado; Dependabot, CodeQL e build reprodutível com SHA-256 | `.github/`, `tools/build.mjs` |

## O que o BedPanel não guarda

Nenhuma senha, token ou credencial. O 1.0 não usa rede nem serviço externo. (Quando o BedChat existir, o token do Discord ficará num serviço de ponte separado, nunca dentro de um addon distribuído.)

## Limites honestos

- O painel confia no que o Minecraft informa (nome, ID, tags). Quem tem **cheats/operador** no mundo pode dar tags a si mesmo: dê operador só a quem é Dono.
- Dados ficam nas propriedades dinâmicas do mundo e **não são criptografados**; quem tem acesso aos arquivos do mundo lê banimentos e histórico.
- Nenhum scanner "prova" segurança. Audite o código-fonte e confira os hashes de cada release.
