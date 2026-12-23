/* Testes da página de parceiros (jsdom): conteúdo, links, kit do selo, simulador de ganhos e cadastro.
   Não usam rede: o parceiros/index.html e o assets/parceiros.js reais são executados, e o fetch é simulado. */
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const existe = f => fs.existsSync(path.join(RAIZ, f)) && fs.statSync(path.join(RAIZ, f)).size > 0;

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name); }
}
const espera = ms => new Promise(r => setTimeout(r, ms));
const ENDPOINT = 'https://test.worker.example/lead';

console.log('\n[P0] Arquivos gerados em dia com fonte/');
let html, js;
{
  const gerados = ['parceiros/index.html', 'assets/parceiros.js'];
  const antes = gerados.map(ler);
  const r = spawnSync('python3', [path.join(RAIZ, 'fonte', 'build.py')], { encoding: 'utf8' });
  if (r.error || r.status !== 0) console.log('  (python3 indisponível ou build falhou: checagem pulada) ' + (r.stderr || '').trim().split('\n').pop());
  else gerados.forEach((f, i) => check(f + ' igual ao que o build gera', antes[i] === ler(f)));
  html = ler('parceiros/index.html'); js = ler('assets/parceiros.js');
}

function abre(endpoint) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', () => {});
  const fonte = html.replace(/<meta name="lead-endpoint" content="[^"]*">/, '<meta name="lead-endpoint" content="' + endpoint + '">');
  const dom = new JSDOM(fonte, {
    url: 'https://chatbot.prismeapp.com.br/parceiros/', virtualConsole: vc, runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      window.__fetch = []; window.__resposta = { ok: true, status: 200 };
      window.fetch = function (url, opts) { window.__fetch.push({ url, opts }); return Promise.resolve(window.__resposta); };
    }
  });
  let erro = null;
  try { dom.window.eval(js); } catch (e) { erro = e; }
  return { window: dom.window, doc: dom.window.document, $: id => dom.window.document.getElementById(id), erro };
}

(async () => {
  const p = abre(ENDPOINT);
  const { doc, $, window } = p;

  console.log('\n[P1] Página carrega e o script roda');
  check('script da página roda sem erro', p.erro === null);
  check('a Eve foi montada no topo e no simulador', $('ppEveTopo').children.length === 1 && $('ppEveSim').children.length === 1);
  check('canonical aponta para /parceiros/', doc.querySelector('link[rel="canonical"]').href === 'https://chatbot.prismeapp.com.br/parceiros/');
  check('não carrega o pixel de anúncios nem a tag de atribuição', !html.includes("oaiq('init'") && !html.includes('bzrcdn.openai.com') && !/klicou/.test(html));

  console.log('\n[P2] Texto: regras do repositório');
  check('sem travessão', !html.includes('\u2014') && !js.includes('\u2014'));
  check('não cita a Prisme Lite', !/prisme\s*lite/i.test(html));
  check('nenhum marcador sobrando', !html.includes('{{') && !js.includes('{{'));
  check('avisos e blocos só de prévia não vão para a produção', doc.querySelectorAll('.pp-so-previa, .pp-seu').length === 0 && !/a confirmar/.test(doc.body.textContent));
  check('promete "em até 7 dias", nunca prazo garantido', /em até 7 dias/i.test(doc.body.textContent) && !/garantid/i.test(doc.body.textContent));
  check('não usa "maior comissão" nem "vitalícia"', !/maior comiss|vital[ií]ci/i.test(doc.body.textContent));

  console.log('\n[P3] Links e âncoras');
  const ancoras = Array.from(doc.querySelectorAll('a[href^="#"]')).map(a => a.getAttribute('href').slice(1));
  check('toda âncora interna tem destino (' + ancoras.length + ')', ancoras.length > 8 && ancoras.every(id => id && $(id)));
  check('logo do topo leva ao site', doc.querySelector('.pp-logo').getAttribute('href') === '../');
  check('rodapé aponta as soluções para a página principal', ['../#coex', '../#na-pratica', '../#modulos'].every(h => doc.querySelector('.rp a[href="' + h + '"]')));
  check('rodapé desta página não divulga o tráfego pago da Prisme', !doc.querySelector('.rp a[href*="performance.prismeapp"]'));
  const principal = ler('index.html');
  check('menu do site tem o botão Parceiros', /<a class="hx-parc" href="parceiros\/">Parceiros<\/a>/.test(principal));
  check('rodapé do site tem o botão Seja parceiro e o link do selo', /<a class="rp-parc" href="parceiros\/">Seja parceiro<\/a>/.test(principal) && principal.includes('href="parceiros/#selo"'));
  check('página de parceiros está no sitemap', ler('sitemap.xml').includes('https://chatbot.prismeapp.com.br/parceiros/'));

  console.log('\n[P4] Kit do selo');
  const kit = Array.from(doc.querySelectorAll('[data-kit]')).map(a => a.getAttribute('href'));
  check('8 arquivos para baixar (kit, manual e 6 versões do selo)', kit.length === 8);
  check('todo arquivo oferecido existe em parceiros/kit/', kit.every(h => h.startsWith('kit/') && existe('parceiros/' + h)));
  check('o selo aparece nas versões clara e escura', existe('parceiros/kit/selo-partner-prisme-claro.svg') && existe('parceiros/kit/selo-partner-prisme-escuro.svg'));
  const svg = ler('parceiros/kit/selo-partner-prisme-claro.svg');
  check('selo tem o contorno em degradê azul e verde', svg.includes('linearGradient') && svg.includes('#1766D8') && svg.includes('#16C172'));
  check('selo não depende de fonte instalada (texto em contorno)', !svg.includes('<text'));
  const codigo = $('ppCodigo').textContent;
  check('código para o site usa o endereço público do selo e linka a Prisme', codigo.includes('https://chatbot.prismeapp.com.br/parceiros/kit/selo-partner-prisme-claro.png') && codigo.includes('href="https://chatbot.prismeapp.com.br/"'));

  console.log('\n[P5] Simulador de ganhos');
  const rg = $('ppN');
  const move = n => { rg.value = String(n); rg.dispatchEvent(new window.Event('input', { bubbles: true })); };
  const planoBt = nome => Array.from(doc.querySelectorAll('.pp-seg button')).find(b => b.textContent === nome);
  check('abre com 8 clientes no Essencial: R$ 2.400 de bônus', $('ppUnico').textContent === 'R$ 2.400');
  check('8 clientes no Essencial: R$ 400 por mês', $('ppMes').textContent === 'R$ 400 por mês' && $('ppMesS').textContent.startsWith('R$ 4.800 em 12 meses'));
  move(5);
  check('5 clientes: bônus de R$ 1.500 e nenhuma recorrência', $('ppUnico').textContent === 'R$ 1.500' && $('ppMes').textContent === 'R$ 0 por mês');
  check('5 clientes: avisa que falta 1 para a recorrência', $('ppMesS').textContent.startsWith('Falta 1 cliente ativo') && $('ppMesCx').classList.contains('trava'));
  move(6);
  check('6 clientes: recorrência sobre a carteira inteira (6 x R$ 50)', $('ppMes').textContent === 'R$ 300 por mês' && !$('ppMesCx').classList.contains('trava'));
  move(10); planoBt('IA Power').click();
  check('10 clientes no IA Power: R$ 5.000 e R$ 1.000 por mês', $('ppUnico').textContent === 'R$ 5.000' && $('ppMes').textContent === 'R$ 1.000 por mês');
  check('10 clientes no IA Power: R$ 12.000 em 12 meses', $('ppMesS').textContent.startsWith('R$ 12.000 em 12 meses'));
  planoBt('Integrador').click();
  check('10 clientes no Integrador: R$ 4.000 e R$ 750 por mês', $('ppUnico').textContent === 'R$ 4.000' && $('ppMes').textContent === 'R$ 750 por mês');
  check('só um plano fica marcado', doc.querySelectorAll('.pp-seg button[aria-pressed="true"]').length === 1);
  const linhas = Array.from(doc.querySelectorAll('.pp-planos tbody tr')).map(tr => Array.from(tr.children).map(c => c.textContent));
  check('tabela por plano bate com o simulador', JSON.stringify(linhas) === JSON.stringify([['Essencial', 'R$ 300', 'R$ 50'], ['Integrador', 'R$ 400', 'R$ 75'], ['IA Power', 'R$ 500', 'R$ 100']]));
  check('topo e faixas repetem os valores combinados', /até R\$ 500 por cliente indicado/.test(doc.body.textContent) && /R\$ 50 a R\$ 100/.test(doc.body.textContent));

  console.log('\n[P6] Cadastro: validação');
  const form = $('ppForm');
  const envia = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
  const poe = (id, v) => { $(id).value = v; };
  envia();
  check('vazio: mostra erro e não envia', !$('ppErro').hidden && window.__fetch.length === 0);
  poe('pp-nome', 'Paulo Lima'); poe('pp-empresa', 'Agência Norte'); poe('pp-whatsapp', '2499'); envia();
  check('WhatsApp curto: erro no campo', /WhatsApp/.test($('ppErro').textContent) && $('pp-whatsapp').getAttribute('aria-invalid') === 'true' && window.__fetch.length === 0);
  poe('pp-whatsapp', '(24) 98888-7777'); poe('pp-email', 'paulo@'); envia();
  check('e-mail inválido: erro', /e-mail/.test($('ppErro').textContent) && window.__fetch.length === 0);
  poe('pp-email', 'paulo@agencia.com'); envia();
  check('sem o tipo de empresa: erro', /empresa faz/.test($('ppErro').textContent) && window.__fetch.length === 0);

  console.log('\n[P7] Cadastro: envio');
  poe('pp-perfil', 'Agência de tráfego pago'); poe('pp-clientes', 'De 6 a 20'); poe('pp-presenca', '@agencianorte'); envia();
  await espera(20);
  check('envia uma vez para o endereço do Worker', window.__fetch.length === 1 && window.__fetch[0].url === ENDPOINT);
  const corpo = JSON.parse(window.__fetch[0].opts.body);
  check('vai com tipo "parceiro"', corpo.tipo === 'parceiro');
  check('leva nome, WhatsApp, e-mail e empresa', corpo.nome === 'Paulo Lima' && corpo.whatsapp === '(24) 98888-7777' && corpo.email === 'paulo@agencia.com' && corpo.empresa === 'Agência Norte');
  check('leva perfil, clientes e site', corpo.perfil === 'Agência de tráfego pago' && corpo.clientes === 'De 6 a 20' && corpo.presenca === '@agencianorte');
  check('resumo legível mesmo no Worker antigo', corpo.agenda === 'Parceiro: Agência de tráfego pago, atende de 6 a 20 clientes, @agencianorte');
  check('origem é a página de parceiros', corpo.origem === 'https://chatbot.prismeapp.com.br/parceiros/');
  check('mostra a confirmação e esconde o formulário', form.hidden && !$('ppOk').hidden);
  check('confirmação não diz que é prévia', !/Prévia/.test($('ppOkP').textContent));
  check('confirmação oferece o WhatsApp', /wa\.me\/5524992592320/.test($('ppOk').querySelector('a').href));

  console.log('\n[P8] Cadastro: falha no envio e modo sem endereço');
  const q = abre(ENDPOINT);
  q.window.__resposta = { ok: false, status: 502 };
  const preenche = x => { x.$('pp-nome').value = 'Ana'; x.$('pp-empresa').value = 'Consultoria Sul'; x.$('pp-whatsapp').value = '11988887777'; x.$('pp-email').value = 'ana@sul.com'; x.$('pp-perfil').value = 'Consultoria'; };
  preenche(q); q.$('ppForm').dispatchEvent(new q.window.Event('submit', { bubbles: true, cancelable: true }));
  await espera(20);
  check('erro do servidor: avisa, mantém o formulário e libera o botão', !q.$('ppErro').hidden && !q.$('ppForm').hidden && q.$('ppOk').hidden && !q.$('ppEnviar').disabled);
  check('o que a pessoa digitou continua no formulário', q.$('pp-nome').value === 'Ana');
  const s = abre('');
  preenche(s); s.$('ppForm').dispatchEvent(new s.window.Event('submit', { bubbles: true, cancelable: true }));
  await espera(20);
  check('sem endereço configurado: não chama a rede', s.window.__fetch.length === 0 && !s.$('ppOk').hidden);

  console.log('\n========================================');
  console.log(`PARCEIROS: ${pass} passou, ${fail} falhou`);
  console.log('========================================');
  process.exit(fail === 0 ? 0 : 1);
})();
