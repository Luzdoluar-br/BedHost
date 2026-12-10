# Histórico de versões

Segue [versionamento semântico](https://semver.org/lang/pt-BR/).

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
