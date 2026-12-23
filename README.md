# Prisme.chatbot: landing page

Landing page da plataforma de atendimento omnichannel **Prisme.chatbot**.

- **Produção:** https://chatbot.prismeapp.com.br (GitHub Pages + domínio via `CNAME`)
- **Stack:** HTML estático gerado por um script (`fonte/build.py`), CSS próprio, JS sem framework.
  Fontes, imagens, áudios e a cena 3D ficam no próprio repositório.
- **Backend de leads:** Cloudflare Worker + Resend (e-mail). Ver [worker/](worker/)

---

## Regra número um: o `index.html` é gerado

Quem manda é a pasta [`fonte/`](fonte/). O `index.html`, o `assets/site.js` e o `assets/imagens.css`
da raiz são **saída do build**: o que for editado direto neles se perde na próxima geração.

```bash
python3 fonte/build.py                 # produção: regrava index.html, parceiros/index.html e assets/
python3 fonte/build.py --unico /tmp/x  # prévia: um index.html só (e /tmp/x/parceiros/index.html), com tudo embutido, sem rastreamento
npm test                               # 136 checagens da página + 52 da página de parceiros + 47 do Worker
```

Editou um arquivo de `fonte/` direto pelo GitHub? Não precisa rodar nada: o Action `site`
regera a página e commita o resultado sozinho depois do push na `main`.

---

## Estrutura

```
index.html               # GERADO: a página (marcação + CSS)
parceiros/index.html     # GERADO: página do programa de parceiros (chatbot.prismeapp.com.br/parceiros/)
parceiros/kit/           # selo Partner Prisme (SVG, PNG, JPEG, claro e escuro), manual em PDF e o ZIP. Gerado por fonte/selo/gerar.py
assets/parceiros.js      # GERADO: personagem Eve + script da página de parceiros
assets/site.js           # GERADO: personagem Eve + script da página
assets/imagens.css       # GERADO: fotos dos balões e ilustrações, em um download só
assets/fonts/            # Bricolage Grotesque e DM Sans variáveis (licença OFL)
assets/img/              # logo, selos da Meta, imagem de coexistência, fotos do canal
assets/audio/            # os quatro áudios da Eve (coexistência, na prática, custos, planos)
assets/3d/               # cena 3D do bloco "Foi feito pra mim?" (three.js empacotado + modelos)

fonte/build.py                  # monta tudo
fonte/pagina.src.html           # página principal: topo, bloco 3D, visões por porte, custos, planos
fonte/diferenciais.src.*        # seção "Coisas que só a Prisme tem"
fonte/rodape-agenda.src.*       # rodapé e popup de agendamento (o rodapé também vai para a página de parceiros)
fonte/parceiros.src.html        # página de parceiros: como funciona, faixas de ganho, simulador, selo, dúvidas, cadastro
fonte/cabecalho-parceiros.html  # <head> de produção da página de parceiros (sem pixel de anúncios)
fonte/selo/                     # gerar.py desenha o selo e monta o manual (manual.src.html) e o ZIP
fonte/cabecalho-producao.html   # <head> de produção: SEO, Open Graph, pixel, dados estruturados
fonte/rastreamento.js           # trackEvent e clique em WhatsApp
fonte/eve-character.js          # a Eve (SVG animado)
fonte/dados/                    # fotos, emojis, fontes e imagens de origem
fonte/3d/                       # código da cena 3D (ver fonte/3d/README.md)

test/                    # testes automatizados (jsdom + Worker)
worker/                  # Cloudflare Worker que recebe o lead e envia por e-mail
demo/                    # demonstrações antigas (Flow, Concatenador, Modo Híbrido), independentes
og-image-v2.jpg         # imagem de compartilhamento (WhatsApp, redes), gerada por test/qa/imagem-compartilhamento.mjs
og-image.png, favicon*   # imagem de compartilhamento anterior (mantida para links antigos) e favicons
logo.webp, 1.webp, *.avif na raiz  # imagens da versão anterior, mantidas para não quebrar links externos
robots.txt / sitemap.xml / CNAME
llms.txt                 # resumo em texto para robôs de IA (ChatGPT, Claude, Perplexity). Mudou preço ou plano? Atualize aqui também
fonte/prerender.cjs      # grava no HTML o conteúdo da visão padrão, para quem não executa JavaScript
```

---

## Onde mexer em cada coisa

| O quê | Onde |
|---|---|
| Textos de cada porte (dor, exemplos, módulos, custo) | `fonte/pagina.src.html`, objeto `VISOES` |
| Lista "Também disponível" e as cores por família | `fonte/pagina.src.html`, `TODOS` e `FAMILIAS` |
| Planos, preços e balões de cada item | `fonte/pagina.src.html`, seção `#planos` (atributos `data-dica`) |
| Diferenciais (Flows, suporte, relatório, comunidade) | `fonte/diferenciais.src.js` (`FLOWS`, `SUP`, `REL`, `FALAS`) |
| Rodapé e perguntas do agendamento | `fonte/rodape-agenda.src.html` e `.js` (`PERG`, `AGENDAS`) |
| Página de parceiros (textos, faixas, dúvidas, cadastro) | `fonte/parceiros.src.html` |
| Valores do simulador de ganhos | `fonte/parceiros.src.html`, objeto `PLANOS` e `CORTE` (a tabela "Quanto rende cada plano" tem de bater: o teste confere) |
| Selo Partner Prisme e manual da marca | `fonte/selo/gerar.py` e `fonte/selo/manual.src.html`, depois `python3 fonte/selo/gerar.py` |
| Botão Parceiros do menu e do rodapé | `fonte/pagina.src.html` (`.hx-parc`) e `fonte/rodape-agenda.src.html` (`.rp-parc`) |
| Botões amarelos do portal e da Escola FazQVende | `fonte/diferenciais.src.html` (`.com-fz`, no cartão do canal) e `fonte/rodape-agenda.src.html` (`.rp-fz`). O sino é `fonte/dados/img/sino-fazqvende.webp`, o mesmo do portal |
| Áudios da Eve (arquivo, transcrição, reações) | `fonte/pagina.src.html`, objeto `AUD` |
| Título, descrição, Open Graph, pixel | `fonte/cabecalho-producao.html` |
| URL do Worker | `fonte/cabecalho-producao.html`, `<meta name="lead-endpoint">` |

### Áudios da Eve

Cada seção com áudio tem uma entrada em `AUD`, com o mp3 e os trechos
`[início, fim, bloco, texto, reação]`. Os tempos vêm das pausas da gravação
(`ffmpeg -af silencedetect`), e `env` é o volume a cada 50 ms, que move as ondas atrás dela.
O áudio só é baixado quando a pessoa toca na Eve e volta ao começo quando a seção sai da tela.

---

## Página de parceiros

`/parceiros/` é uma segunda página do mesmo site, para agências, consultorias e empresas de software que indicam o chatbot.

- **Fonte:** `fonte/parceiros.src.html`. O build grava `parceiros/index.html` e `assets/parceiros.js`.
- **Só na prévia:** tudo entre `<!--PREVIA-->` e `<!--/PREVIA-->` aparece na prévia (`--unico`) e sai da produção.
  É onde ficam os avisos de regra ainda não confirmada e blocos sugeridos que esperam decisão.
- **Selo e manual:** os arquivos de `parceiros/kit/` são gerados por `python3 fonte/selo/gerar.py` e ficam no repositório.
  O build do site não roda esse script (ele precisa de `fonttools`, `brotli`, `uharfbuzz`, `Pillow`, `rsvg-convert` e Chrome com `playwright`).
  O texto do selo vira contorno, então os arquivos não dependem de fonte instalada.
- **Cadastro:** vai para o mesmo Worker de leads, com `tipo: "parceiro"`. O Worker manda um e-mail próprio
  ("Novo parceiro: ...") e não dispara conversão de anúncio. Enquanto o Worker novo não for publicado
  (`npx wrangler deploy`), o cadastro chega no e-mail antigo de lead, com o resumo no campo "Agenda escolhida".
- **Sem pixel:** a página não carrega o pixel da OpenAI Ads nem a Tag Klicou. Cadastro de parceiro não é conversão de campanha.
- **Rodapé:** é o do site, com as âncoras apontando para a página principal e sem o link de Tráfego Pago
  (quem lê a página é agência).

---

## Fluxo de agendamento (qualificação)

Todo botão com `data-agendar` abre o popup (`window.toggleScheduler`), que qualifica o lead
antes de liberar a agenda. Lógica em `fonte/rodape-agenda.src.js`.

1. **É o decisor (dono)?** Se **não**, bloqueia e explica que a call é uma apresentação
   e só ocorre com o decisor (oferece WhatsApp para dúvidas).
2. **Urgência:** o mais rápido possível, em breve ou ainda pensando.
3. **Já tem chatbot?** Sim ou não.
4. **Com quem a call?**
   - **Time de Especialistas:** agenda **gratuita**.
   - **Nattan Lima:** tela de **confirmação de custo** (R$ 197,90, abatido na
     implementação em caso de fechamento, não reembolsável).
5. **Contato** (nome, WhatsApp, e-mail, empresa): envia o lead ao Worker e abre a
   **agenda do Google** correspondente (cada opção tem a sua, embutida por iframe,
   com um link para abrir em outra aba).

As respostas alimentam os eventos de analytics (`agendamento_qualificado`, `lead_enviado` etc.).

---

## Rastreamento de conversão (OpenAI Ads Pixel)

O pixel da **OpenAI Ads** (`oaiq`, ID `Fm75B5NPoYhY18xKckDYmW`) fica no `<head>` e mede
conversões de anúncios no ChatGPT. Mapeamento (função `trackEvent`, em `fonte/rastreamento.js`):

| Momento na página | Evento interno | Evento OpenAI |
|---|---|---|
| Carregamento da página | (nenhum) | `page_viewed` |
| **Cadastro preenchido para agendar a call** (conversão principal) | `cadastro_concluido` | `checkout_started` |
| Agenda do Google exibida após qualificação | `agendamento_qualificado` | `appointment_scheduled` |
| Clique em link de WhatsApp | `contato_whatsapp` | `lead_created` |

- O `checkout_started` gera um `event_id` que segue no payload do lead; o Worker pode
  reenviar o mesmo evento pela **Conversions API** e a OpenAI **deduplica**
  pelo par evento + `event_id`. Ativação opcional: `wrangler secret put OPENAI_ADS_API_KEY`.
- Honeypot preenchido (bot) **não** conta conversão.
- GA4 e Meta Pixel são opcionais: basta carregar o `gtag` ou o `fbq` na página
  que eles passam a receber os mesmos eventos internos.
- A **Tag Klicou** (atribuição de origem, workspace FAZQVENDE) entra no fim da página.
- A prévia (`--unico`) sai **sem** pixel e sem envio de lead, de propósito.

---

## Pipeline de leads (seguro para site estático)

O GitHub Pages é estático e público, então **nenhuma chave de API fica no front-end**.
O site só faz um `POST` com os dados do lead; quem fala com o Resend é o Worker.

```
Navegador (chatbot.prismeapp.com.br)
      │  POST JSON (sem segredo)
      ▼
Cloudflare Worker (https://lead.prismesales.com.br)
      │  Authorization: Bearer RESEND_API_KEY  (secret no Cloudflare)
      ▼
Resend  →  call@prismesales.com.br  →  nattan.lima@prismeapp.com.br
```

- Se a `<meta name="lead-endpoint">` estiver vazia, o site não envia nada e segue direto para a agenda.
- Proteções no Worker: CORS restrito à origem do site, honeypot anti-spam, limite de
  tamanho por campo. Detalhes e deploy em [worker/README.md](worker/README.md).
- O Worker só aceita chamadas de `https://chatbot.prismeapp.com.br` (`ALLOWED_ORIGINS`).
  Para testar o formulário em outro endereço, inclua a origem ali e faça o deploy do Worker.

---

## Deploy

### Site (GitHub Pages)
`commit` + `push` na branch `main`. O GitHub Pages publica em `chatbot.prismeapp.com.br`
em um ou dois minutos. Os arquivos de `assets/` saem com `?v=` do próprio conteúdo,
então ninguém fica com versão antiga em cache.

**Voltar atrás:** reverta o commit (ou o merge) na `main`. A página anterior volta no mesmo prazo.

### Worker (Cloudflare)
Passo a passo em [worker/README.md](worker/README.md). Resumo:
```bash
cd worker
npx wrangler login
npx wrangler deploy
npx wrangler secret put RESEND_API_KEY
```

---

## Testes

```bash
npm install
node test/test.cjs            # página: agendamento, envio do lead, pixel, dependências, conteúdo (136 checagens)
node test/parceiros.test.cjs  # página de parceiros: texto, links, kit do selo, simulador e cadastro (52 checagens)
node test/worker.test.mjs     # Worker: CORS, Resend, honeypot, OpenAI CAPI, cadastro de parceiro (47 checagens)
```

Os testes não usam rede: o `jsdom` executa o `index.html` e o `assets/site.js` reais,
e o `fetch`/Resend são simulados. A primeira checagem roda o build e confere se os
arquivos gerados estão em dia com `fonte/`.

---

## Notas de manutenção

- **Redesenho de 11/2026:** a página foi refeita na estética nova (tema claro, Bricolage Grotesque
  e DM Sans, a Eve como guia). O Tailwind, os ícones Lucide e a fonte Inter saíram do projeto.
  A versão anterior está no histórico do git.
- **Imagens:** nada de imagem de terceiros. Tudo fica no repositório. As miniaturas dos vídeos do
  canal usam a logo do canal; para usar as capas reais, salve-as em `fonte/dados/img/`.
- **Texto:** a página não usa travessão e não cita a Prisme Lite. Os testes conferem os dois.
- **Animações:** nenhuma cena pode aumentar a página. O palco tem altura travada e o conteúdo rola por dentro.
- **Áreas de toque:** botões e links têm pelo menos 44 px de altura.
- **Domínios:** o site é `*.prismeapp.com.br`; o e-mail sai de `*.prismesales.com.br`
  (domínio verificado no Resend).
- **Pendências de conteúdo e licença** antes de anunciar a página: ver a descrição do PR do redesenho.
