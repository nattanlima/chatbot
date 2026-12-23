"""Gera o selo "Partner Prisme" que os parceiros baixam na página /parceiros/.

    python3 fonte/selo/gerar.py

Saída em parceiros/kit/: SVG, PNG (fundo transparente) e JPEG (fundo chapado) nas duas versões
(claro e escuro). O texto vira contorno, então os arquivos não dependem de fonte instalada.

Roda só quando o selo muda: o build do site (fonte/build.py) não chama este script.
Precisa de: fonttools, brotli, uharfbuzz, Pillow e o programa rsvg-convert.
"""
import io, os, re, subprocess
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
FONTE = os.path.dirname(AQUI)
RAIZ = os.path.dirname(FONTE)
SAIDA = RAIZ + '/parceiros/kit'
DM = FONTE + '/dados/fontes/dm-sans-latin-wght-normal.woff2'

VERDE, TINTA = '#16C172', '#151716'
ALTURA = 120          # unidades do desenho; a largura sai do texto
ESCALA_PNG = 4        # PNG e JPEG saem com 4x (cerca de 1200 px de largura)
MARGEM_JPG = 28       # respiro em volta do selo no JPEG, em unidades do desenho
TRACO = 3.5           # espessura do contorno em degradê


def fonte(peso):
    """Instância estática da DM Sans no peso pedido: (TTFont, hb.Font)."""
    f = instantiateVariableFont(TTFont(DM), {'wght': peso})
    f.flavor = None
    buf = io.BytesIO(); f.save(buf)
    return f, hb.Font(hb.Face(buf.getvalue()))


def texto(txt, peso, corpo, x, base, espac=0.0):
    """Texto em contorno: devolve (d do path, largura). `base` é a linha de base; `espac` em em."""
    f, hbf = fonte(peso)
    b = hb.Buffer(); b.add_str(txt); b.guess_segment_properties()
    hb.shape(hbf, b, {'kern': True, 'liga': False})
    upm = f['head'].unitsPerEm
    s = corpo / upm
    glifos, ordem = f.getGlyphSet(), f.getGlyphOrder()
    pen = SVGPathPen(glifos, ntos=lambda v: ('%.2f' % v).rstrip('0').rstrip('.'))
    cx = 0.0
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        t = (s, 0, 0, -s, x + (cx + pos.x_offset) * s, base - pos.y_offset * s)
        glifos[ordem[info.codepoint]].draw(TransformPen(pen, t))
        cx += pos.x_advance + espac * upm
    return pen.getCommands(), (cx - espac * upm) * s


def simbolo():
    svg = open(FONTE + '/dados/logo-simbolo.svg', encoding='utf-8').read()
    return ' '.join(re.findall(r'<path d="([^"]+)"', svg))


def selo(versao):
    claro = versao == 'claro'
    fundo = '#FFFFFF' if claro else TINTA
    cor_nome, cor_rotulo = (TINTA, '#5C5F5D') if claro else ('#FFFFFF', '#B9BDBB')
    lado, x0 = 66, 27
    xt = x0 + lado + 15
    d_rot, w_rot = texto('Partner', 500, 21.5, xt + 1.2, 47.5, 0.005)
    d_nome, w_nome = texto('Prisme', 700, 45, xt, 89.5, -0.022)
    larg = round(xt + max(w_rot, w_nome) + 30)
    k = lado / 368.0
    # contorno em degradê: do azul da Eve ao verde da Prisme, o mesmo do título do site (--hx-ia)
    t = TRACO
    corpo = (
        '<defs><linearGradient id="pp-traco" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="%d" y2="%d">'
        '<stop offset="0" stop-color="#1766D8"/><stop offset=".5" stop-color="#22B3E0"/><stop offset="1" stop-color="#16C172"/></linearGradient></defs>'
        '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" stroke="url(#pp-traco)" stroke-width="%s"/>'
        '<path fill="%s" transform="translate(%s %s) scale(%.5f) translate(-66 -66)" d="%s"/>'
        '<path fill="%s" d="%s"/><path fill="%s" d="%s"/>'
    ) % (larg, ALTURA, t / 2, t / 2, larg - t, ALTURA - t, 30 - t / 2, fundo, t, VERDE, x0, (ALTURA - lado) / 2, k, simbolo(), cor_rotulo, d_rot, cor_nome, d_nome)
    return larg, corpo, fundo


def grava(versao):
    larg, corpo, fundo = selo(versao)
    base = '%s/selo-partner-prisme-%s' % (SAIDA, versao)
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img" aria-label="Partner Prisme">'
           '<title>Partner Prisme</title>%s</svg>\n') % (larg, ALTURA, larg, ALTURA, corpo)
    open(base + '.svg', 'w', encoding='utf-8').write(svg)
    subprocess.run(['rsvg-convert', '-z', str(ESCALA_PNG), '-o', base + '.png', base + '.svg'], check=True)
    # JPEG não tem transparência: o selo vai sobre um fundo chapado da mesma cor, com respiro em volta
    m = MARGEM_JPG
    tela = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d"><rect width="100%%" height="100%%" fill="%s"/>'
            '<g transform="translate(%d %d)">%s</g></svg>') % (larg + 2 * m, ALTURA + 2 * m, larg + 2 * m, ALTURA + 2 * m, fundo, m, m, corpo)
    tmp = base + '.tmp.svg'
    open(tmp, 'w', encoding='utf-8').write(tela)
    subprocess.run(['rsvg-convert', '-z', str(ESCALA_PNG), '-o', base + '.tmp.png', tmp], check=True)
    Image.open(base + '.tmp.png').convert('RGB').save(base + '.jpg', quality=94, subsampling=0)
    os.remove(tmp); os.remove(base + '.tmp.png')
    w, h = Image.open(base + '.png').size
    print('%s: %dx%d (desenho %dx%d)' % (os.path.basename(base), w, h, larg, ALTURA))
    return larg


def manual():
    """Manual de uso em PDF: monta fonte/selo/manual.src.html e imprime pelo Chrome (playwright)."""
    import base64
    from playwright.sync_api import sync_playwright
    uri = lambda mime, arq: 'data:%s;base64,%s' % (mime, base64.b64encode(open(arq, 'rb').read()).decode())
    h = open(AQUI + '/manual.src.html', encoding='utf-8').read()
    for marca, mime, arq in (
        ('{{FONT_DISPLAY}}', 'font/woff2', FONTE + '/dados/fontes/bricolage-grotesque-latin-wdth-normal.woff2'),
        ('{{FONT_BODY}}', 'font/woff2', DM),
        ('{{LOGO}}', 'image/svg+xml', FONTE + '/dados/logo-simbolo.svg'),
        ('{{SELO_CLARO}}', 'image/svg+xml', SAIDA + '/selo-partner-prisme-claro.svg'),
        ('{{SELO_ESCURO}}', 'image/svg+xml', SAIDA + '/selo-partner-prisme-escuro.svg'),
        ('{{SELO_PNG_CLARO}}', 'image/png', SAIDA + '/selo-partner-prisme-claro.png'),
    ):
        h = h.replace(marca, uri(mime, arq))
    assert '{{' not in h and chr(0x2014) not in h
    tmp = AQUI + '/manual.tmp.html'
    open(tmp, 'w', encoding='utf-8').write(h)
    destino = SAIDA + '/manual-do-selo-partner-prisme.pdf'
    with sync_playwright() as p:
        nav = p.chromium.launch(channel='chrome')
        pg = nav.new_page()
        pg.goto('file://' + tmp)
        pg.evaluate('document.fonts.ready')
        pg.pdf(path=destino, prefer_css_page_size=True, print_background=True)
        nav.close()
    os.remove(tmp)
    print(os.path.basename(destino), os.path.getsize(destino) // 1024, 'KB')


def pacote():
    """ZIP com tudo o que o parceiro baixa de uma vez."""
    import zipfile
    nomes = sorted(n for n in os.listdir(SAIDA) if n.startswith('selo-partner-prisme-') or n.endswith('.pdf'))
    destino = SAIDA + '/kit-partner-prisme.zip'
    with zipfile.ZipFile(destino, 'w', zipfile.ZIP_DEFLATED) as z:
        for n in nomes:
            z.write(SAIDA + '/' + n, 'kit-partner-prisme/' + n)
    print(os.path.basename(destino), os.path.getsize(destino) // 1024, 'KB,', len(nomes), 'arquivos')


if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    for v in ('claro', 'escuro'):
        grava(v)
    manual()
    pacote()
