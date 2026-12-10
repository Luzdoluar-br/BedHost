# Histórico de versões

Segue [versionamento semântico](https://semver.org/lang/pt-BR/).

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
