# BEDLOAF — série de tutoriais 2.0.0

Seis vídeos sobre o ecossistema Bedloaf (BedPanel, BedChat, BedBridge e BedNet), por Kope. Marca: **BEDLOAF**, "Everything in one loaf.", "Developed by Kope".

## Arquivos

| O quê | Onde |
|---|---|
| Roteiro de produção (o pedido original) | `brief-producao.md` |
| Narração do Kope (não reescrever) | `narracao-kope.md` e `../../src/narracao.json` |
| Definição dos 6 vídeos (cenas, clipes, textos de tela) | `../../src/serie.ts` |
| Gerador de cenas e identidade | `../../src/Gerador.tsx`, `../../src/Marca.tsx` |
| Clipes gravados no jogo | `../../public/clipes/` |
| Lista de funcionalidades por vídeo | `funcionalidades.md` |
| Limitações e divergências | `limitacoes.md` |
| Vídeos prontos | `../../out/bedloaf-0N.mp4` |

## Como o vídeo é montado

- A **legenda** de cada cena é o texto exato da narração do Kope. A duração da cena é estimada pelo número de palavras (2,3 palavras/s); ao gravar a voz, ajuste `minimo` ou o texto em `serie.ts` e rode de novo.
- Cenas com **Minecraft** usam clipes reais (`tipo: "clipe"`), gravados com o BedHost instalado no mundo "BedHost Teste". Não há telas do jogo desenhadas em HTML.
- **Diagramas e cartões de texto** (arquitetura, instalação, segurança) são gráficos da série, não do jogo. A "Demonstração" do vídeo 05 está marcada como simulação.
- Áudio: coloque a voz em `public/locucao-bedloaf-0N.mp3` e a música em `public/musica.ogg` (opcionais; o vídeo usa se existirem).

## Passos

1. `npm install` (uma vez).
2. `npm run studio` para ver e ajustar; `npx remotion render src/index.ts bedloaf-01 out/bedloaf-01.mp4` para renderizar (ids `bedloaf-01` a `bedloaf-06`).
3. Revisão antes de publicar: legibilidade, sincronia com a voz, comandos mostrados, ausência de dados sensíveis, clipes todos gravados (o gerador mostra "ainda não gravado" no lugar de um clipe ausente).

## Clipes

Gravados: `bedpanel-hub`, `bedpanel-sistemas`, `bedpanel-copia`, `bedchat-config`, `bedchat-chat` (a partir de 19 s), `bedbridge-status`.
A gravar: `bedpanel-cargos`, `bedpanel-moderacao`, `bedpanel-mundo`, `bedpanel-diagnostico`, `jogadores-economia`, `jogadores-missoes`, `jogadores-clas-eventos`, `jogadores-comunidade`, `bedchat-canais`, `bedchat-privadas`, `bedchat-comandos`.
