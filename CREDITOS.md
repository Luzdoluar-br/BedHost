# Créditos e componentes de terceiros

## Marca
- **Logo da BedHost** (`assets/marca/logo-original.png`): fornecida pela BedHost/equipe do projeto. A versão sem fundo e os ícones de pack e de item são derivados dela por `tools/gerar_assets.py`. O nome e a logo continuam sendo de seus titulares.

## Código e arte próprios
- Todo o código em `products/` e `packages/`, os testes e as ferramentas foram escritos para este projeto, do zero. **Nenhum código de outro projeto foi copiado.**
- A técnica de JSON UI usada no visual (marcador no título + `server_form_factory`) é conhecida na comunidade de addons; o código e as texturas do `BedPanel_RP` foram escritos do zero para a BedHost.
- Os 22 ícones dos botões do menu são desenhados por código em `tools/gerar_assets.py` (formas geométricas simples, sem material de terceiros).

## Dependências (somente desenvolvimento; nada disso vai dentro dos packs)
| Pacote | Uso | Licença |
| --- | --- | --- |
| `@minecraft/server`, `@minecraft/server-ui` | tipos da Script API (o jogo fornece o código em tempo de execução) | ver o pacote no npm (Microsoft) |
| TypeScript | checagem de tipos | Apache-2.0 |
| esbuild | empacota o script | MIT |
| fflate | gera os arquivos `.mcpack` / `.mcaddon` | MIT |
| tsx | roda os testes em TypeScript | MIT |
| Pillow (opcional) | gera os ícones | HPND |

Confira as licenças exatas com `npm ls` e nos pacotes instalados antes de qualquer redistribuição.
