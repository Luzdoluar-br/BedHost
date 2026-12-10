# Roadmap

Só o **BedPanel 1.0** existe. O resto é plano, sem data, e pode mudar. O escopo completo da Central de Administração (um único addon, Zap como moeda, classificação nativo/condicional/externo e fases) está em [CENTRAL.md](CENTRAL.md).

| Módulo | Para quê | Observação |
| --- | --- | --- |
| BedRanks | Cargos próprios com cor, glyph e herança | O BedPanel passaria a mostrar o cargo do BedRanks (capacidade `ranks.identity`), sem depender dele |
| BedChat | Chat formatado e ponte com o Discord | Precisa de APIs Beta (evento de chat e `@minecraft/server-net`, só servidor dedicado); o token do bot ficaria num **serviço de ponte externo**, nunca no addon. Traria "silenciar" |
| BedOptimizer | Diagnóstico e ajustes de desempenho | Só métricas que a Script API realmente fornece |
| BedLink | Descoberta e contratos entre módulos | Hoje existe o mínimo em `packages/contracts` |
| BedGuide | Orientação e tutoriais | |

Do BedPanel ficam para depois, e opcionais: economia e loja, kits, recompensas diárias, missões e conquistas.

Antes de cada módulo novo: confirmar com a BedHost quais APIs a hospedagem permite.
