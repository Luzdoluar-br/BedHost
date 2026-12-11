# Funcionalidades demonstradas em cada vídeo

Cada item foi conferido no código (`products/`) ou na tela real do jogo. Situação do clipe entre parênteses.

## 01 · Conhecendo e instalando a Bedloaf
- Os quatro componentes e suas funções (BedPanel, BedChat, BedBridge, BedNet).
- Pastas e packs da versão 2.0.0, ativação em `world_behavior_packs.json` / `world_resource_packs.json`, requisitos (Beta, servidor dedicado).
- Primeiro acesso: item do painel e `/bedhost:painel` (clipe `bedpanel-hub`: gravado).

## 02 · BedPanel: administração e permissões
- Painel principal com 10 áreas e abertura pelo item ou `/bedhost:painel` (gravado).
- Cargos e permissões: Ranks e etiquetas, Grupos de permissão, Permissões por ação (a gravar).
- Moderação: punir jogador, silenciar no chat, banidos, histórico de punições, registro da equipe, denúncias (a gravar).
- Mundo: hora, clima, spawn, warps, proteção, desempenho (a gravar). Homes existem no menu do jogador (`/bedhost:menu`).

## 03 · Jogadores e comunidade
- Economia (Zaps), Kits e Loja (Loja e Sistemas: gravado; economia a gravar).
- Recompensa diária e missões, clãs e eventos, votações, tickets e sugestões (a gravar).

## 04 · BedChat
- Conversa com rank, símbolo e placa (gravado).
- Canais (`/bedchat:canais`), mensagens privadas (`/bedchat:msg`, `/bedchat:r`) (a gravar).
- Configurar o chat: formato global, por rank e por jogador, canais; Silenciar jogador (gravado em parte).

## 05 · BedBridge e BedNet
- Arquitetura Minecraft → BedBridge → BedNet → serviço Node → Discord/pagamentos (diagrama).
- Tela do BedBridge: ponte, rede, latência, Discord, último erro, enviar mensagem de teste (gravado).
- Configuração (`variables.json` com `bridge_url`; `secrets.json` com `bridge_auth`), segurança e requisitos (cartões de texto).
- Demonstração do fluxo: **simulação** com dados de demonstração.

## 06 · Diagnóstico, manutenção e atualizações
- Diagnóstico e Módulos instalados (a gravar); último erro explicado no BedBridge (gravado).
- Cópias de segurança do BedPanel (gravado): guarda as 3 últimas cópias dos dados dentro do mundo; **não é automática** e não substitui o backup da hospedagem.
- Atualização e recuperação: cartões de texto.
