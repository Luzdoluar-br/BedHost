"""Gera os recursos visuais do BedPanel a partir da logo da BedHost (assets/marca/logo-original.png).

Saída (commitada no repositório, então quem só quer compilar não precisa de Python):
  assets/marca/logo-transparente.png        logo sem o fundo branco
  products/bedpanel/rp/pack_icon.png        ícone do pack (azul-marinho com a logo)
  products/bedpanel/bp/pack_icon.png
  products/bedpanel/rp/textures/items/bedhost_painel.png   ícone do item "Painel BedHost"
  products/bedpanel/rp/textures/bedhost/ui/*.png           ícones dos botões do menu

Uso: python tools/gerar_assets.py   (precisa de Pillow)
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent
MARCA = RAIZ / "assets" / "marca"
BP = RAIZ / "products" / "bedpanel" / "bp"
RP = RAIZ / "products" / "bedpanel" / "rp"

# Paleta: azul-marinho profundo, azul elétrico e azul claro.
MARINHO = (7, 18, 48)
MARINHO_2 = (13, 33, 82)
ELETRICO = (47, 128, 255)
CLARO = (140, 200, 255)
BRANCO = (235, 245, 255)


def logo_transparente() -> Image.Image:
    """Tira o fundo branco da logo: a opacidade vem de quão longe do branco cada pixel está (mantém o brilho azul suave)."""
    im = Image.open(MARCA / "logo-original.png").convert("RGB")
    saida = Image.new("RGBA", im.size)
    px_in, px_out = im.load(), saida.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b = px_in[x, y]
            alfa = 255 - min(r, g, b)
            if alfa < 6:
                px_out[x, y] = (0, 0, 0, 0)
                continue
            k = 255 / alfa
            px_out[x, y] = tuple(max(0, min(255, round(255 - (255 - c) * k))) for c in (r, g, b)) + (alfa,)
    return saida


def fundo_gradiente(tam: int) -> Image.Image:
    fundo = Image.new("RGBA", (tam, tam))
    d = ImageDraw.Draw(fundo)
    for y in range(tam):
        t = y / (tam - 1)
        cor = tuple(round(MARINHO[i] + (MARINHO_2[i] - MARINHO[i]) * t) for i in range(3))
        d.line([(0, y), (tam, y)], fill=cor + (255,))
    return fundo


def icone_pack(logo: Image.Image, tam: int = 256) -> Image.Image:
    fundo = fundo_gradiente(tam)
    brilho = Image.new("RGBA", (tam, tam), (0, 0, 0, 0))
    ImageDraw.Draw(brilho).ellipse([tam * 0.14, tam * 0.14, tam * 0.86, tam * 0.86], fill=CLARO + (235,))
    fundo.alpha_composite(brilho.filter(ImageFilter.GaussianBlur(tam * 0.05)))
    alvo = int(tam * 0.74)
    l = logo.resize((alvo, alvo), Image.LANCZOS)
    fundo.alpha_composite(l, ((tam - alvo) // 2, (tam - alvo) // 2))
    return fundo


def icone_item(logo: Image.Image, tam: int = 64) -> Image.Image:
    fundo = Image.new("RGBA", (tam, tam), (0, 0, 0, 0))
    d = ImageDraw.Draw(fundo)
    d.rounded_rectangle([2, 2, tam - 3, tam - 3], radius=10, fill=MARINHO + (255,), outline=ELETRICO + (255,), width=2)
    disco = Image.new("RGBA", (tam, tam), (0, 0, 0, 0))
    ImageDraw.Draw(disco).ellipse([8, 8, tam - 9, tam - 9], fill=CLARO + (235,))
    fundo.alpha_composite(disco.filter(ImageFilter.GaussianBlur(1.5)))
    alvo = int(tam * 0.78)
    l = logo.resize((alvo, alvo), Image.LANCZOS)
    fundo.alpha_composite(l, ((tam - alvo) // 2, (tam - alvo) // 2))
    return fundo


# ---------------------------------------------------------------- ícones dos botões (desenhados em 256 e reduzidos para 64)
S = 256
C = S // 2
TRACO = 14


def base() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([6, 6, S - 7, S - 7], fill=MARINHO_2 + (255,), outline=ELETRICO + (255,), width=8)
    return im, d


def g_jogadores(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 28, 62, C + 28, 118], fill=CLARO)
    d.pieslice([C - 62, 124, C + 62, 236], 180, 360, fill=CLARO)
    d.ellipse([C + 34, 78, C + 66, 110], fill=ELETRICO)
    d.pieslice([C + 22, 120, C + 90, 190], 180, 360, fill=ELETRICO)


def g_moderacao(d: ImageDraw.ImageDraw) -> None:
    d.polygon([(C, 52), (C + 62, 78), (C + 56, 150), (C, 204), (C - 56, 150), (C - 62, 78)], fill=CLARO)
    d.polygon([(C, 74), (C + 42, 92), (C + 38, 142), (C, 178), (C - 38, 142), (C - 42, 92)], fill=ELETRICO)
    d.line([(C - 18, 124), (C - 4, 140), (C + 22, 106)], fill=BRANCO, width=TRACO, joint="curve")


def g_mundo(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 66, C - 66, C + 66, C + 66], outline=CLARO, width=TRACO)
    d.ellipse([C - 30, C - 66, C + 30, C + 66], outline=ELETRICO, width=10)
    d.line([(C - 66, C), (C + 66, C)], fill=ELETRICO, width=10)
    d.arc([C - 66, C - 40, C + 66, C + 40], 0, 180, fill=ELETRICO, width=8)


def g_admin(d: ImageDraw.ImageDraw) -> None:
    for i in range(8):
        a = math.radians(i * 45)
        x, y = C + math.cos(a) * 62, C + math.sin(a) * 62
        d.ellipse([x - 17, y - 17, x + 17, y + 17], fill=CLARO)
    d.ellipse([C - 56, C - 56, C + 56, C + 56], fill=CLARO)
    d.ellipse([C - 24, C - 24, C + 24, C + 24], fill=MARINHO_2)


def g_config(d: ImageDraw.ImageDraw) -> None:
    for y, x in ((88, 96), (128, 156), (168, 120)):
        d.line([(60, y), (S - 60, y)], fill=CLARO, width=10)
        d.ellipse([x - 18, y - 18, x + 18, y + 18], fill=ELETRICO, outline=BRANCO, width=4)


def g_chave(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([58, 84, 128, 154], outline=CLARO, width=TRACO)
    d.line([(124, 124), (206, 124)], fill=CLARO, width=TRACO)
    d.line([(176, 124), (176, 152)], fill=ELETRICO, width=TRACO)
    d.line([(198, 124), (198, 148)], fill=ELETRICO, width=TRACO)


def g_historico(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 66, C - 66, C + 66, C + 66], outline=CLARO, width=TRACO)
    d.line([(C, C - 38), (C, C), (C + 36, C + 22)], fill=ELETRICO, width=TRACO, joint="curve")


def g_diagnostico(d: ImageDraw.ImageDraw) -> None:
    d.line([(46, 136), (88, 136), (108, 84), (136, 190), (160, 120), (176, 136), (210, 136)], fill=CLARO, width=TRACO, joint="curve")


def g_modulos(d: ImageDraw.ImageDraw) -> None:
    for i, (x, y) in enumerate(((60, 60), (136, 60), (60, 136), (136, 136))):
        d.rounded_rectangle([x, y, x + 60, y + 60], radius=10, fill=ELETRICO if i == 3 else CLARO)


def g_ajuda(d: ImageDraw.ImageDraw) -> None:
    d.arc([C - 44, 52, C + 44, 140], 180, 400, fill=CLARO, width=TRACO)
    d.line([(C + 38, 108), (C, 150), (C, 160)], fill=CLARO, width=TRACO)
    d.ellipse([C - 11, 186, C + 11, 208], fill=ELETRICO)


def g_buscar(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([58, 58, 156, 156], outline=CLARO, width=TRACO)
    d.line([(146, 146), (208, 208)], fill=ELETRICO, width=18)


def g_equipe(d: ImageDraw.ImageDraw) -> None:
    pts = []
    for i in range(10):
        r = 78 if i % 2 == 0 else 34
        a = math.radians(-90 + i * 36)
        pts.append((C + math.cos(a) * r, C + 6 + math.sin(a) * r))
    d.polygon(pts, fill=CLARO)


def g_aviso(d: ImageDraw.ImageDraw) -> None:
    d.polygon([(C, 52), (C + 76, 186), (C - 76, 186)], fill=CLARO)
    d.line([(C, 100), (C, 144)], fill=MARINHO_2, width=16)
    d.ellipse([C - 9, 156, C + 9, 174], fill=MARINHO_2)


def g_expulsar(d: ImageDraw.ImageDraw) -> None:
    d.rectangle([56, 60, 132, 196], outline=CLARO, width=TRACO)
    d.line([(100, C), (206, C)], fill=ELETRICO, width=TRACO)
    d.polygon([(206, C - 26), (232, C), (206, C + 26)], fill=ELETRICO)


def g_banir(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 70, C - 70, C + 70, C + 70], outline=CLARO, width=TRACO)
    d.line([(C - 50, C + 50), (C + 50, C - 50)], fill=ELETRICO, width=TRACO)


def g_desbanir(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 70, C - 70, C + 70, C + 70], outline=CLARO, width=TRACO)
    d.line([(C - 36, C + 2), (C - 8, C + 32), (C + 40, C - 30)], fill=ELETRICO, width=TRACO + 2, joint="curve")


def g_teleporte(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 70, C - 70, C + 70, C + 70], outline=CLARO, width=TRACO)
    d.ellipse([C - 34, C - 34, C + 34, C + 34], outline=ELETRICO, width=TRACO)
    d.ellipse([C - 8, C - 8, C + 8, C + 8], fill=BRANCO)


def g_hora(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 34, C - 34, C + 34, C + 34], fill=CLARO)
    for i in range(8):
        a = math.radians(i * 45)
        d.line([(C + math.cos(a) * 52, C + math.sin(a) * 52), (C + math.cos(a) * 76, C + math.sin(a) * 76)], fill=ELETRICO, width=10)


def g_clima(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([70, 110, 130, 170], fill=CLARO)
    d.ellipse([100, 80, 170, 150], fill=CLARO)
    d.ellipse([140, 112, 200, 172], fill=CLARO)
    d.rectangle([98, 130, 172, 172], fill=CLARO)
    for x in (92, 128, 164):
        d.line([(x, 186), (x - 10, 212)], fill=ELETRICO, width=9)


def g_spawn(d: ImageDraw.ImageDraw) -> None:
    d.ellipse([C - 46, 50, C + 46, 142], fill=CLARO)
    d.polygon([(C - 40, 120), (C + 40, 120), (C, 206)], fill=CLARO)
    d.ellipse([C - 18, 78, C + 18, 114], fill=MARINHO_2)


def g_mais(d: ImageDraw.ImageDraw) -> None:
    d.line([(C, 66), (C, 190)], fill=CLARO, width=20)
    d.line([(66, C), (190, C)], fill=CLARO, width=20)


def g_voltar(d: ImageDraw.ImageDraw) -> None:
    d.line([(190, C), (76, C)], fill=CLARO, width=TRACO + 2)
    d.line([(118, 86), (76, C), (118, 170)], fill=CLARO, width=TRACO + 2, joint="curve")


ICONES = {
    "jogadores": g_jogadores, "moderacao": g_moderacao, "mundo": g_mundo, "admin": g_admin, "config": g_config,
    "chave": g_chave, "historico": g_historico, "diagnostico": g_diagnostico, "modulos": g_modulos, "ajuda": g_ajuda,
    "buscar": g_buscar, "equipe": g_equipe, "aviso": g_aviso, "expulsar": g_expulsar, "banir": g_banir,
    "desbanir": g_desbanir, "teleporte": g_teleporte, "hora": g_hora, "clima": g_clima, "spawn": g_spawn,
    "mais": g_mais, "voltar": g_voltar,
}


# ---------------------------------------------------------------- texturas do menu estilizado (nine-slice em pixel art)
def caixa(tam: int, fundo, borda, brilho=None, cantos: int = 2) -> Image.Image:
    """Caixa quadrada em pixel art: fundo, borda de 1 px, canto cortado e (opcional) linha de brilho no topo. Pensada para nine-slice."""
    im = Image.new("RGBA", (tam, tam), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, tam - 1, tam - 1], fill=borda + (255,))
    d.rectangle([1, 1, tam - 2, tam - 2], fill=fundo + (255,))
    if brilho:
        d.line([(2, 1), (tam - 3, 1)], fill=brilho + (255,))
    for (x, y) in ((0, 0), (tam - 1, 0), (0, tam - 1), (tam - 1, tam - 1)):
        for k in range(cantos):
            for j in range(cantos - k):
                px = x + (j if x == 0 else -j)
                py = y + (k if y == 0 else -k)
                im.putpixel((px, py), (0, 0, 0, 0))
    return im


def sidecar(caminho: Path, nineslice: int, base: int) -> None:
    caminho.with_suffix(".json").write_text(
        '{\n  "nineslice_size": %d,\n  "base_size": [%d, %d]\n}\n' % (nineslice, base, base), encoding="utf-8"
    )


def texturas_menu(logo: Image.Image) -> None:
    ui = RP / "textures" / "bedhost" / "ui"
    ui.mkdir(parents=True, exist_ok=True)
    A = (4, 12, 34)  # fundo do painel
    # painel e cabeçalho
    caixa(16, A, ELETRICO, brilho=(30, 70, 150)).save(ui / "painel.png")
    sidecar(ui / "painel.png", 4, 16)
    caixa(16, MARINHO_2, ELETRICO, brilho=(60, 110, 200)).save(ui / "cabecalho.png")
    sidecar(ui / "cabecalho.png", 4, 16)
    # botões: normal, hover, pressionado
    estados = {
        "botao": ((10, 26, 66), (33, 90, 190), (35, 70, 140)),
        "botao_hover": ((20, 52, 120), CLARO, (70, 130, 220)),
        "botao_press": ((6, 16, 44), ELETRICO, None),
    }
    for nome, (fundo, borda, brilho) in estados.items():
        caixa(16, fundo, borda, brilho=brilho).save(ui / f"{nome}.png")
        sidecar(ui / f"{nome}.png", 4, 16)
    # botão de fechar (X)
    for nome, (fundo, borda, cor) in {
        "fechar": ((10, 26, 66), (33, 90, 190), CLARO),
        "fechar_hover": ((120, 24, 40), (255, 120, 130), BRANCO),
        "fechar_press": ((70, 12, 24), (255, 80, 90), BRANCO),
    }.items():
        im = caixa(16, fundo, borda)
        d = ImageDraw.Draw(im)
        d.line([(5, 5), (10, 10)], fill=cor + (255,), width=1)
        d.line([(10, 5), (5, 10)], fill=cor + (255,), width=1)
        im.save(ui / f"{nome}.png")
    # logo pequena do cabeçalho
    logo.resize((32, 32), Image.LANCZOS).save(ui / "logo.png")


# ---------------------------------------------------------------- layout "hub": logo no centro, botões dos lados e linhas de conexão
HUB_ALTURA = 182   # altura da área do corpo (5 botões de 30 + 4 espaços de 8)
HUB_META = 50      # largura de cada metade da faixa central (100 / 2)
HUB_Y = [15 + 38 * r for r in range(5)]  # centro vertical de cada linha de botões
HUB_CENTRO_Y = 91


def linha_conexao(y: int, escala: int = 4) -> Image.Image:
    """Linha da borda do botão (x=0, y) até o centro (x=HUB_META, y central), com brilho e um nó em cada ponta. Largura 50, altura 182 (em px de interface)."""
    w, h = HUB_META * escala, HUB_ALTURA * escala
    a = (0, y * escala)
    b = (w, HUB_CENTRO_Y * escala)
    brilho = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(brilho).line([a, b], fill=ELETRICO + (150,), width=int(5 * escala))
    brilho = brilho.filter(ImageFilter.GaussianBlur(1.6 * escala))
    nucleo = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(nucleo)
    d.line([a, b], fill=CLARO + (240,), width=int(1.4 * escala))
    r = 2.6 * escala
    d.ellipse([a[0] - r, a[1] - r, a[0] + r, a[1] + r], fill=BRANCO + (255,))
    brilho.alpha_composite(nucleo)
    return brilho.resize((w // escala * 3, h // escala * 3), Image.LANCZOS)


def no_central(logo: Image.Image, tam: int = 56, escala: int = 6) -> Image.Image:
    T = tam * escala
    im = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    halo = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([T * 0.08, T * 0.08, T * 0.92, T * 0.92], fill=ELETRICO + (170,))
    im.alpha_composite(halo.filter(ImageFilter.GaussianBlur(T * 0.05)))
    d = ImageDraw.Draw(im)
    d.ellipse([T * 0.14, T * 0.14, T * 0.86, T * 0.86], fill=MARINHO + (255,), outline=CLARO + (255,), width=int(1.6 * escala))
    d.ellipse([T * 0.2, T * 0.2, T * 0.8, T * 0.8], fill=CLARO + (235,))
    alvo = int(T * 0.56)
    im.alpha_composite(logo.resize((alvo, alvo), Image.LANCZOS), ((T - alvo) // 2, (T - alvo) // 2))
    return im.resize((tam * 3, tam * 3), Image.LANCZOS)


def aneis(escala: int = 4) -> Image.Image:
    """Anéis e pontos discretos ao redor do nó central (a "rede" de fundo). Largura 100, altura 182."""
    w, h = 2 * HUB_META * escala, HUB_ALTURA * escala
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = w / 2, HUB_CENTRO_Y * escala
    for raio, alfa in ((34, 90), (44, 55), (54, 30)):
        r = raio * escala
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=ELETRICO + (alfa,), width=int(0.9 * escala))
    for ang, raio in ((20, 44), (75, 34), (130, 54), (200, 44), (255, 34), (310, 54), (160, 34), (340, 44)):
        a = math.radians(ang)
        x, y = cx + math.cos(a) * raio * escala, cy + math.sin(a) * raio * escala
        d.ellipse([x - 1.5 * escala, y - 1.5 * escala, x + 1.5 * escala, y + 1.5 * escala], fill=CLARO + (140,))
    return im.resize((w // escala * 3, h // escala * 3), Image.LANCZOS)


def texturas_hub(logo: Image.Image) -> None:
    ui = RP / "textures" / "bedhost" / "ui"
    for r in range(5):
        esq = linha_conexao(HUB_Y[r])
        esq.save(ui / f"liga_{2 * r}.png")  # linha da coluna esquerda (slots pares)
        esq.transpose(Image.FLIP_LEFT_RIGHT).save(ui / f"liga_{2 * r + 1}.png")  # espelhada, coluna direita (slots ímpares)
    no_central(logo).save(ui / "no_central.png")
    aneis().save(ui / "aneis.png")


# ---------------------------------------------------------------- emblemas: uma logo própria para cada menu em hub
OURO = (255, 200, 30)
OURO_ESC = (120, 70, 0)
EMBLEMAS = ["painel", "jogadores", "moderacao", "mundo", "admin", "comunidade", "sistemas", "personalizacao", "integracoes", "jogador"]  # a ordem vira o número do marcador no título (ver ui.ts)


def _disco(acento, escala: int = 6, tam: int = 56):
    T = tam * escala
    im = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    halo = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse([T * 0.08, T * 0.08, T * 0.92, T * 0.92], fill=acento + (175,))
    im.alpha_composite(halo.filter(ImageFilter.GaussianBlur(T * 0.05)))
    d = ImageDraw.Draw(im)
    d.ellipse([T * 0.14, T * 0.14, T * 0.86, T * 0.86], fill=MARINHO + (255,), outline=CLARO + (255,), width=int(1.6 * escala))
    d.ellipse([T * 0.2, T * 0.2, T * 0.8, T * 0.8], fill=MARINHO_2 + (255,))
    return im, d, T


def _raio(d, c, ang_graus, raio, centro):
    a = math.radians(ang_graus)
    return (centro[0] + math.cos(a) * raio, centro[1] + math.sin(a) * raio)


def _raio_bolt(d, cx, cy, r, escala_x=1.0):
    pts = [(0.15, -1), (-0.55, 0.1), (-0.05, 0.1), (-0.2, 1), (0.6, -0.2), (0.05, -0.2)]
    poli = [(cx + x * r * 0.62 * escala_x, cy + y * r) for x, y in pts]
    d.polygon(poli, fill=OURO + (255,), outline=OURO_ESC + (255,))
    d.line(poli + [poli[0]], fill=OURO_ESC + (255,), width=max(2, int(r * 0.06)))


def emb_jogadores():
    """Constelação: cinco pontos ligados em volta de um central, a comunidade conectada."""
    im, d, T = _disco((70, 230, 255))
    c = (T / 2, T / 2)
    nos = [_raio(d, c, -90 + 72 * k, T * 0.24, c) for k in range(5)]
    for i in range(5):
        d.line([nos[i], nos[(i + 1) % 5]], fill=CLARO + (255,), width=int(T * 0.012))
        d.line([nos[i], c], fill=ELETRICO + (255,), width=int(T * 0.012))
    for x, y in nos:
        r = T * 0.036
        d.ellipse([x - r, y - r, x + r, y + r], fill=BRANCO + (255,), outline=ELETRICO + (255,), width=int(T * 0.008))
    r = T * 0.062
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=OURO + (255,), outline=OURO_ESC + (255,), width=int(T * 0.01))
    return im


def emb_moderacao():
    """Escudo com o raio da marca dentro."""
    im, d, T = _disco((90, 150, 255))
    cx, cy, s = T / 2, T / 2 + T * 0.01, T * 0.25
    pts = [(-0.78, -0.78), (0, -1.0), (0.78, -0.78), (0.78, 0.05), (0.45, 0.62), (0, 1.0), (-0.45, 0.62), (-0.78, 0.05)]
    poli = [(cx + x * s, cy + y * s) for x, y in pts]
    d.polygon(poli, fill=CLARO + (255,), outline=BRANCO + (255,))
    d.line(poli + [poli[0]], fill=BRANCO + (255,), width=int(T * 0.014))
    interno = [(cx + x * s * 0.78, cy + y * s * 0.78) for x, y in pts]
    d.polygon(interno, fill=MARINHO_2 + (255,), outline=ELETRICO + (255,))
    _raio_bolt(d, cx, cy, s * 0.6)
    return im


def emb_mundo():
    """Ilhota isométrica flutuando, com uma torre e uma faísca."""
    im, d, T = _disco((70, 220, 170))
    cx, cy, s = T / 2, T / 2 + T * 0.02, T * 0.27
    P = lambda x, y: (cx + x * s, cy + y * s)
    topo = [P(0, -0.55), P(0.85, -0.12), P(0, 0.3), P(-0.85, -0.12)]
    esq = [P(-0.85, -0.12), P(0, 0.3), P(0, 0.78), P(-0.85, 0.36)]
    dire = [P(0, 0.3), P(0.85, -0.12), P(0.85, 0.36), P(0, 0.78)]
    ponta = [P(-0.85, 0.36), P(0, 0.78), P(0.85, 0.36), P(0, 1.05)]
    d.polygon(ponta, fill=(24, 54, 110, 255))
    d.polygon(esq, fill=(38, 92, 170, 255), outline=CLARO + (255,))
    d.polygon(dire, fill=(26, 66, 135, 255), outline=CLARO + (255,))
    d.polygon(topo, fill=(80, 205, 150, 255), outline=BRANCO + (255,))
    # torre
    b_esq = [P(-0.2, -0.22), P(0, -0.12), P(0, -0.52), P(-0.2, -0.62)]
    b_dir = [P(0, -0.12), P(0.2, -0.22), P(0.2, -0.62), P(0, -0.52)]
    b_top = [P(0, -0.72), P(0.2, -0.62), P(0, -0.52), P(-0.2, -0.62)]
    d.polygon(b_esq, fill=(150, 190, 240, 255))
    d.polygon(b_dir, fill=(105, 150, 215, 255))
    d.polygon(b_top, fill=BRANCO + (255,))
    f = P(0, -0.98)
    r = s * 0.09
    d.ellipse([f[0] - r, f[1] - r, f[0] + r, f[1] + r], fill=OURO + (255,))
    return im


def emb_admin():
    """Engrenagem com o raio no centro: a sala de máquinas do painel."""
    im, d, T = _disco((47, 128, 255))
    c = (T / 2, T / 2)
    R, r = T * 0.285, T * 0.215
    pts = []
    dentes = 10
    for i in range(dentes * 4):
        a = 2 * math.pi * i / (dentes * 4)
        raio = R if (i % 4) in (1, 2) else r
        pts.append((c[0] + math.cos(a) * raio, c[1] + math.sin(a) * raio))
    d.polygon(pts, fill=CLARO + (255,), outline=BRANCO + (255,))
    f = T * 0.15
    d.ellipse([c[0] - f, c[1] - f, c[0] + f, c[1] + f], fill=MARINHO + (255,), outline=ELETRICO + (255,), width=int(T * 0.012))
    _raio_bolt(d, c[0], c[1], f * 0.95)
    return im


def emb_comunidade():
    """Três balões de fala sobrepostos: a conversa da comunidade."""
    im, d, T = _disco((255, 120, 190))
    s = T * 0.2
    def balao(cx, cy, cor, borda):
        d.rounded_rectangle([cx - s, cy - s * 0.7, cx + s, cy + s * 0.7], radius=int(s * 0.4), fill=cor + (255,), outline=borda + (255,), width=int(T * 0.012))
        d.polygon([(cx - s * 0.5, cy + s * 0.6), (cx - s * 0.2, cy + s * 0.6), (cx - s * 0.7, cy + s * 1.1)], fill=cor + (255,), outline=borda + (255,))
    balao(T * 0.42, T * 0.42, CLARO, BRANCO)
    balao(T * 0.6, T * 0.58, ELETRICO, BRANCO)
    for k in range(3):
        x = T * (0.36 + 0.06 * k)
        d.ellipse([x - T * 0.012, T * 0.42 - T * 0.012, x + T * 0.012, T * 0.42 + T * 0.012], fill=MARINHO + (255,))
    return im


def emb_sistemas():
    """Moeda dourada com o raio: os Zaps."""
    im, d, T = _disco((255, 200, 30))
    c = (T / 2, T / 2)
    R = T * 0.27
    d.ellipse([c[0] - R, c[1] - R, c[0] + R, c[1] + R], fill=OURO + (255,), outline=OURO_ESC + (255,), width=int(T * 0.016))
    r2 = R * 0.78
    d.ellipse([c[0] - r2, c[1] - r2, c[0] + r2, c[1] + r2], outline=OURO_ESC + (255,), width=int(T * 0.01))
    pts = [(0.15, -1), (-0.55, 0.1), (-0.05, 0.1), (-0.2, 1), (0.6, -0.2), (0.05, -0.2)]
    d.polygon([(c[0] + x * R * 0.5, c[1] + y * R * 0.72) for x, y in pts], fill=MARINHO + (255,))
    return im


def emb_personalizacao():
    """Paleta de pintor com três pingos de cor."""
    im, d, T = _disco((190, 120, 255))
    c = (T / 2, T / 2)
    R = T * 0.27
    d.ellipse([c[0] - R, c[1] - R * 0.82, c[0] + R, c[1] + R * 0.82], fill=CLARO + (255,), outline=BRANCO + (255,), width=int(T * 0.014))
    f = R * 0.22
    d.ellipse([c[0] + R * 0.3 - f, c[1] + R * 0.3 - f, c[0] + R * 0.3 + f, c[1] + R * 0.3 + f], fill=MARINHO_2 + (255,))
    for (ax, ay), cor in zip(((-0.5, -0.2), (-0.1, -0.5), (0.4, -0.25)), ((255, 90, 90), OURO, (90, 230, 150))):
        r = R * 0.17
        x, y = c[0] + ax * R, c[1] + ay * R
        d.ellipse([x - r, y - r, x + r, y + r], fill=cor + (255,), outline=MARINHO + (255,), width=int(T * 0.006))
    return im


def emb_integracoes():
    """Dois nós ligados por um cabo com um conector no meio."""
    im, d, T = _disco((90, 255, 200))
    c = (T / 2, T / 2)
    a, b = (T * 0.33, T * 0.5), (T * 0.67, T * 0.5)
    d.line([a, b], fill=CLARO + (255,), width=int(T * 0.03))
    for x, y in (a, b):
        r = T * 0.075
        d.ellipse([x - r, y - r, x + r, y + r], fill=BRANCO + (255,), outline=ELETRICO + (255,), width=int(T * 0.014))
    w = T * 0.06
    d.rounded_rectangle([c[0] - w, c[1] - w * 1.2, c[0] + w, c[1] + w * 1.2], radius=int(w * 0.5), fill=OURO + (255,), outline=OURO_ESC + (255,), width=int(T * 0.01))
    for dy in (-0.45, 0.45):
        d.line([(c[0] - w * 0.4, c[1] + dy * w * 1.5), (c[0] + w * 0.4, c[1] + dy * w * 1.5)], fill=OURO_ESC + (255,), width=int(T * 0.012))
    return im


def emb_jogador():
    """Estrela de cinco pontas: o menu de quem joga."""
    im, d, T = _disco((255, 220, 90))
    c = (T / 2, T / 2 + T * 0.01)
    R, r = T * 0.29, T * 0.125
    pts = []
    for i in range(10):
        a = -math.pi / 2 + math.pi * i / 5
        rr = R if i % 2 == 0 else r
        pts.append((c[0] + math.cos(a) * rr, c[1] + math.sin(a) * rr))
    d.polygon(pts, fill=OURO + (255,), outline=OURO_ESC + (255,))
    d.line(pts + [pts[0]], fill=OURO_ESC + (255,), width=int(T * 0.012))
    return im


def emb_painel(logo: Image.Image):
    return no_central(logo, 56, 6), None


def texturas_emblemas(logo: Image.Image) -> None:
    ui = RP / "textures" / "bedhost" / "ui"
    feitos = {"painel": no_central(logo), "jogadores": emb_jogadores(), "moderacao": emb_moderacao(), "mundo": emb_mundo(), "admin": emb_admin(), "comunidade": emb_comunidade(), "sistemas": emb_sistemas(), "personalizacao": emb_personalizacao(), "integracoes": emb_integracoes(), "jogador": emb_jogador()}
    for nome in EMBLEMAS:
        im = feitos[nome]
        if im.size != (168, 168):
            im = im.resize((168, 168), Image.LANCZOS)
        im.save(ui / f"emb_{nome}.png")


# ---------------------------------------------------------------- glyphs de rank (fonte do resource pack)
# Etiquetas de texto curtas (2 a 5 letras) em fonte de pixels, cada uma numa plaquinha colorida: bem mais fáceis de ler do que símbolos.
# Folha 512x512 com células de 32, 1 texel = 1 px de GUI (mesma técnica dos glyphs da VULPUS), plaquinha com 9 px de altura,
# encostada à esquerda e centrada na vertical. Código = U+E600 + posição. A ORDEM bate com src/nucleo/glyphs.ts (o build confere).
FONTE_3X5 = {
    "A": [".X.", "X.X", "XXX", "X.X", "X.X"], "B": ["XX.", "X.X", "XX.", "X.X", "XX."], "C": [".XX", "X..", "X..", "X..", ".XX"],
    "D": ["XX.", "X.X", "X.X", "X.X", "XX."], "E": ["XXX", "X..", "XX.", "X..", "XXX"], "F": ["XXX", "X..", "XX.", "X..", "X.."],
    "G": [".XX", "X..", "X.X", "X.X", ".XX"], "H": ["X.X", "X.X", "XXX", "X.X", "X.X"], "I": ["XXX", ".X.", ".X.", ".X.", "XXX"],
    "J": ["..X", "..X", "..X", "X.X", ".X."], "L": ["X..", "X..", "X..", "X..", "XXX"],
    "M": ["X...X", "XX.XX", "X.X.X", "X...X", "X...X"], "N": ["X..X", "XX.X", "X.XX", "X..X", "X..X"],
    "O": [".X.", "X.X", "X.X", "X.X", ".X."], "P": ["XX.", "X.X", "XX.", "X..", "X.."], "R": ["XX.", "X.X", "XX.", "X.X", "X.X"],
    "S": [".XX", "X..", ".X.", "..X", "XX."], "T": ["XXX", ".X.", ".X.", ".X.", ".X."], "U": ["X.X", "X.X", "X.X", "X.X", "XXX"],
    "V": ["X.X", "X.X", "X.X", "X.X", ".X."], "Y": ["X.X", "X.X", ".X.", ".X.", ".X."], "+": ["...", ".X.", "XXX", ".X.", "..."],
}
CLARO_TXT, ESCURO_TXT = (255, 255, 255), (50, 28, 0)
CONTORNO_GLYPH = (14, 10, 28)
# nome: (texto, cor da plaquinha, cor das letras)
GLYPH_ARTE = {
    "dono": ("DONO", (232, 172, 22), ESCURO_TXT),
    "ceo": ("CEO", (40, 100, 230), CLARO_TXT),
    "dir": ("DIR", (130, 60, 210), CLARO_TXT),
    "adm": ("ADM", (210, 40, 50), CLARO_TXT),
    "mod": ("MOD", (20, 150, 190), CLARO_TXT),
    "ajud": ("AJUD", (40, 150, 70), CLARO_TXT),
    "vip": ("VIP", (250, 222, 60), ESCURO_TXT),
    "vipmais": ("VIP+", (238, 120, 20), CLARO_TXT),
    "mvp": ("MVP", (200, 50, 170), CLARO_TXT),
    "dev": ("DEV", (30, 145, 125), CLARO_TXT),
    "staff": ("STAFF", (90, 105, 130), CLARO_TXT),
    "build": ("BUILD", (150, 100, 50), CLARO_TXT),
    "yt": ("YT", (220, 30, 30), CLARO_TXT),
    "pro": ("PRO", (30, 60, 150), CLARO_TXT),
    "jog": ("JOG", (120, 125, 135), CLARO_TXT),
    "novo": ("NOVO", (115, 205, 95), ESCURO_TXT),
    # símbolos (texto "@forma", cor principal): vão ao lado do [CARGO] no chat
    "iespada": ("@espada", (60, 130, 240), None),
    "icoroa": ("@coroa", (240, 190, 40), None),
    "idiamante": ("@diamante", (60, 200, 230), None),
    "iestrela": ("@estrela", (150, 80, 225), None),
    "iescudo": ("@escudo", (220, 55, 60), None),
    "imartelo": ("@martelo", (60, 170, 215), None),
    "icoracao": ("@coracao", (70, 190, 90), None),
    "iouro": ("@estrela", (245, 200, 50), None),
    "iraio": ("@raio", (250, 215, 60), None),
    "ichama": ("@chama", (235, 110, 30), None),
    "ilivro": ("@livro", (120, 80, 200), None),
    "ispada": ("@espada", (210, 215, 225), None),
    "membro": ("MEMBRO", (60, 130, 240), CLARO_TXT),
}
GLYPH_CELULA = 32

# Símbolos (9x9, com contorno): K contorno, M cor principal, L brilho, D sombra, Y ouro, B madeira.
ICONE_FORMAS = {
    "espada": ["......KLM", ".....KLMK", ".K..KLMK.", "KDKKLMK..", ".KDLMK...", "..KDK....", ".KDKDK...", "KDK.KDK..", "DK...K..."],  # diagonal, toda azul (guarda e cabo na sombra)
    "coroa": [".........", "K...K...K", "KK.KYK.KK", "KYKKYKKYK", "KYYYYYYYK", "KYLYYYLYK", "KYYYYYYYK", "KDDDDDDDK", "KKKKKKKKK"],
    "diamante": [".........", "..KKKKK..", ".KLMMMMK.", "KLMMLMMMK", "KKKKKKKKK", ".KMMMMMK.", "..KMMMK..", "...KMK...", "....K...."],
    "estrela": ["....K....", "...KMK...", "...KMK...", "KKKKLMKKK", "KMMMMMMMK", ".KMMMMMK.", ".KMMKMMK.", "KMMK.KMMK", "KKK...KKK"],
    "escudo": ["KKKKKKKKK", "KMMMLMMMK", "KMMMLMMMK", "KLLLLLLLK", "KMMMLMMDK", ".KMMLMDK.", "..KMLDK..", "...KDK...", "....K...."],
    "martelo": [".........", "KKKKKKKKK", "KLLMMMMDK", "KLMMMMMDK", "KKKKBKKKK", "...KBK...", "...KBK...", "...KBK...", "...KKK..."],
    "coracao": [".........", ".KKK.KKK.", "KLLMKMMMK", "KLMMMMMMK", "KMMMMMMDK", ".KMMMMDK.", "..KMMDK..", "...KDK...", "....K...."],
    "raio": ["....KKK..", "...KMMK..", "..KMMK...", ".KMMMMK..", "KKKKMMK..", "...KMMK..", "...KMK...", "..KMK....", "..KK....."],
    "chama": ["....K....", "...KMK...", "..KKMMK..", ".KMMLMMK.", ".KMLLLMK.", "KMLLLLLMK", "KMMLLLMMK", ".KMMMMMK.", "..KKKKK.."],
    "livro": [".........", ".KKKKKKK.", "KMMMKLLLK", "KMLMKLLLK", "KMMMKLLLK", "KMMMKLLLK", "KDDDKDDDK", ".KKKKKKK.", "........."],
}


def icone_celula(forma, principal):
    brilho = tuple(min(255, int(c + (255 - c) * 0.55)) for c in principal)
    sombra = tuple(int(c * 0.6) for c in principal)
    cores = {"K": CONTORNO_GLYPH, "M": principal, "L": brilho, "D": sombra, "Y": (250, 214, 60), "B": (140, 90, 45)}
    mapa = ICONE_FORMAS[forma]
    im = Image.new("RGBA", (9, 9), (0, 0, 0, 0))
    for y, linha in enumerate(mapa):
        assert len(linha) == 9, f"ícone {forma} linha {y} tem {len(linha)} colunas"
        for x, ch in enumerate(linha):
            if ch != ".":
                im.putpixel((x, y), cores[ch] + (255,))
    cel = Image.new("RGBA", (GLYPH_CELULA, GLYPH_CELULA), (0, 0, 0, 0))
    cel.alpha_composite(im, (0, (GLYPH_CELULA - 9) // 2))
    return cel


def glyph_celula(texto, fill, fg):
    if texto.startswith("@"):
        return icone_celula(texto[1:], fill)
    letras = [FONTE_3X5[c] for c in texto]
    larg_texto = sum(len(l[0]) for l in letras) + (len(letras) - 1)
    folga = 3 if larg_texto + 6 <= GLYPH_CELULA else 2  # contorno 1 + folga 2 de cada lado (1 se a palavra for longa)
    w, h = larg_texto + 2 * folga, 9
    assert w <= GLYPH_CELULA, f"etiqueta {texto} larga demais"
    im = Image.new("RGBA", (w, h), CONTORNO_GLYPH + (255,))
    d = ImageDraw.Draw(im)
    d.rectangle([1, 1, w - 2, h - 2], fill=fill + (255,))
    # cantos arredondados: tira o pixel de cada canto
    for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        im.putpixel((x, y), (0, 0, 0, 0))
    x0 = folga
    for l in letras:
        for y, linha in enumerate(l):
            for x, ch in enumerate(linha):
                if ch == "X":
                    im.putpixel((x0 + x, 2 + y), fg + (255,))
        x0 += len(l[0]) + 1
    cel = Image.new("RGBA", (GLYPH_CELULA, GLYPH_CELULA), (0, 0, 0, 0))
    cel.alpha_composite(im, (0, (GLYPH_CELULA - h) // 2))
    return cel


def folha_glyphs():
    folha = Image.new("RGBA", (16 * GLYPH_CELULA, 16 * GLYPH_CELULA), (0, 0, 0, 0))
    for i, (nome, (texto, fill, fg)) in enumerate(GLYPH_ARTE.items()):
        l, c = divmod(i, 16)
        folha.alpha_composite(glyph_celula(texto, fill, fg), (c * GLYPH_CELULA, l * GLYPH_CELULA))
    return folha


def texturas_glyphs() -> None:
    pasta = RP / "font"
    pasta.mkdir(parents=True, exist_ok=True)
    folha_glyphs().save(pasta / "glyph_E6.png")


def main() -> None:
    logo = logo_transparente()
    logo.save(MARCA / "logo-transparente.png")
    for pasta in (BP, RP):
        pasta.mkdir(parents=True, exist_ok=True)
        icone_pack(logo).save(pasta / "pack_icon.png")
    (RP / "textures" / "items").mkdir(parents=True, exist_ok=True)
    icone_item(logo).save(RP / "textures" / "items" / "bedhost_painel.png")
    ui = RP / "textures" / "bedhost" / "ui"
    ui.mkdir(parents=True, exist_ok=True)
    texturas_menu(logo)
    texturas_hub(logo)
    texturas_emblemas(logo)
    texturas_glyphs()
    for nome, desenhar in ICONES.items():
        im, d = base()
        desenhar(d)
        im.resize((64, 64), Image.LANCZOS).save(ui / f"{nome}.png")
    print(f"ok: logo transparente, 2 ícones de pack, 1 ícone de item, {len(ICONES)} ícones de botão")


if __name__ == "__main__":
    main()
