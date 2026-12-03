/* ============================================================
   Linha 1 · NYC por cima e por baixo
   Automação: aceleração, travagem, paragens, portas, passageiros
   e transição automática entre túnel (Manhattan) e viaduto (Bronx).
   ============================================================ */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const PX_POR_METRO = 0.28;
  const V_MAX = 15;          // m/s (~54 km/h)
  const ACEL = 1.1;          // m/s²
  const FREIO = 1.35;        // m/s²
  const CAPACIDADE = 190;

  const FASES = {
    em_estacao: 'Em estação',
    abrindo_portas: 'A abrir portas',
    fechando_portas: 'A fechar portas',
    em_movimento: 'Em movimento',
    fim: 'Fim do percurso'
  };

  // distancia = metros até à estação seguinte · paragem = segundos · fluxo = passageiros
  const ESTACOES = [
    { nome: 'South Ferry–Whitehall St', distancia: 350,  paragem: 22, fluxo: 16, nivel: 'baixo' },
    { nome: 'Wall St',                   distancia: 420,  paragem: 18, fluxo: 12, nivel: 'baixo' },
    { nome: 'Brooklyn Bridge–City Hall', distancia: 520,  paragem: 20, fluxo: 15, nivel: 'baixo' },
    { nome: 'W 4 St–Washington Sq',      distancia: 620,  paragem: 22, fluxo: 18, nivel: 'baixo' },
    { nome: '14 St',                     distancia: 480,  paragem: 24, fluxo: 20, nivel: 'baixo' },
    { nome: '33 St',                     distancia: 720,  paragem: 18, fluxo: 13, nivel: 'baixo' },
    { nome: '42 St–Times Sq',            distancia: 430,  paragem: 28, fluxo: 26, nivel: 'baixo' },
    { nome: '59 St–Columbus Circle',     distancia: 680,  paragem: 22, fluxo: 18, nivel: 'baixo' },
    { nome: '86 St',                     distancia: 850,  paragem: 20, fluxo: 14, nivel: 'baixo' },
    { nome: '116 St',                    distancia: 900,  paragem: 18, fluxo: 11, nivel: 'baixo' },
    { nome: '125 St',                    distancia: 420,  paragem: 20, fluxo: 13, nivel: 'baixo' },
    { nome: '137 St–City College',       distancia: 560,  paragem: 16, fluxo: 9,  nivel: 'cima'  },
    { nome: '168 St',                    distancia: 880,  paragem: 18, fluxo: 10, nivel: 'cima'  },
    { nome: '191 St',                    distancia: 720,  paragem: 16, fluxo: 7,  nivel: 'cima'  },
    { nome: 'Dyckman St',                distancia: 520,  paragem: 16, fluxo: 7,  nivel: 'cima'  },
    { nome: '207 St',                    distancia: 480,  paragem: 18, fluxo: 9,  nivel: 'cima'  },
    { nome: '225 St',                    distancia: 660,  paragem: 16, fluxo: 6,  nivel: 'cima'  },
    { nome: 'Van Cortlandt Park–242 St', distancia: 0,    paragem: 24, fluxo: 4,  nivel: 'cima'  }
  ];

  let acumulado = 0;
  ESTACOES.forEach((estacao) => {
    estacao.posicao = acumulado;
    acumulado += estacao.distancia;
  });
  const DISTANCIA_TOTAL = acumulado;

  const el = {
    palco: $('cenaGeral').parentElement,
    cenaGeral: $('cenaGeral'),
    panoramaCima: $('panoramaCima'),
    panoramaBaixo: $('panoramaBaixo'),
    estacoesCima: $('estacoesCima'),
    estacoesBaixo: $('estacoesBaixo'),
    predios: $('predios'),
    comboioCima: $('comboioCima'),
    comboioBaixo: $('comboioBaixo'),
    comboios: [$('comboioCima'), $('comboioBaixo')],
    relogio: $('relogio'),
    zonaAtual: $('zonaAtual'),
    pontoZona: $('pontoZona'),
    estadoPortas: $('estadoPortas'),
    estacaoAtual: $('estacaoAtual'),
    proximaEstacao: $('proximaEstacao'),
    velocidade: $('velocidade'),
    passageiros: $('passageiros'),
    fase: $('fase'),
    distancia: $('distancia'),
    botaoPlay: $('botaoPlay'),
    botaoProxima: $('botaoProxima'),
    botaoLimpar: $('botaoLimpar'),
    som: $('som'),
    progressoTexto: $('progressoTexto'),
    barraPreenchimento: $('barraPreenchimento'),
    pontos: $('pontos'),
    registo: $('registo')
  };

  const estado = {
    indice: 0,
    fase: 'em_estacao',
    faseTempo: ESTACOES[0].paragem,
    velocidade: 0,
    restante: ESTACOES[0].distancia,
    percorrido: 0,
    relogio: 8 * 3600,
    passageiros: 42,
    emExecucao: false,
    fator: 1,
    cruzouRio: false
  };

  let larguraCena = el.cenaGeral.clientWidth || 900;
  let indiceDesenhado = -1;
  let nivelDesenhado = null;
  let audio = null;

  /* ---------- Construção da cena ---------- */

  function htmlComboio() {
    return `
      <div class="roda roda-esq"></div><div class="roda roda-dir"></div>
      <div class="caixa">
        <div class="farol"></div>
        <div class="teto"></div>
        <div class="faixa-vermelha"></div>
        <div class="janelas">${'<span class="janela"></span>'.repeat(4)}</div>
        <div class="portas">
          <span class="porta porta-esq"></span><span class="porta porta-dir"></span>
          <span class="porta-vidro porta-vidro-esq"></span><span class="porta-vidro porta-vidro-dir"></span>
        </div>
        <div class="letreiro bateria">1</div>
        <div class="letreiro destino"></div>
        <div class="risca"></div>
      </div>
      <div class="feixe"></div>`;
  }

  function construirCena() {
    el.comboios.forEach((comboio) => { comboio.innerHTML = htmlComboio(); });

    const larguraTotal = (DISTANCIA_TOTAL + 500) * PX_POR_METRO;

    // Prédios do lado de cima (vista do viaduto)
    el.predios.style.width = `${larguraTotal}px`;
    let x = 0;
    while (x < larguraTotal) {
      const largura = 55 + Math.random() * 75;
      const predio = document.createElement('div');
      predio.className = 'predio';
      predio.style.left = `${x}px`;
      predio.style.width = `${largura}px`;
      predio.style.height = `${45 + Math.random() * 70}%`;
      predio.style.filter = `brightness(${(0.6 + Math.random() * 0.55).toFixed(2)})`;
      el.predios.appendChild(predio);
      x += largura + 6 + Math.random() * 18;
    }

    // Plataformas em ambas as vistas, na mesma posição
    ESTACOES.forEach((estacao) => {
      const esquerda = estacao.posicao * PX_POR_METRO - 125;
      const nome = estacao.nome.toUpperCase();

      const blocoBaixo = document.createElement('div');
      blocoBaixo.className = 'estacao';
      blocoBaixo.style.left = `${esquerda}px`;
      blocoBaixo.innerHTML = `
        <div class="plataforma"></div><div class="coluna"></div>
        <div class="letreiro-estacao"><small>LINHA 1 · TÚNEL</small>${nome}</div>`;
      el.estacoesBaixo.appendChild(blocoBaixo);

      const blocoCima = document.createElement('div');
      blocoCima.className = 'estacao';
      blocoCima.style.left = `${esquerda}px`;
      blocoCima.innerHTML = `
        <div class="plataforma"></div><div class="coluna"></div><div class="marquesina"></div>
        <div class="letreiro-estacao"><small>LINHA 1 · VIADUTO</small>${nome}</div>`;
      el.estacoesCima.appendChild(blocoCima);
    });

    // Pontos do percurso
    ESTACOES.forEach((estacao, i) => {
      const ponto = document.createElement('span');
      ponto.className = `ponto${estacao.nivel === 'cima' ? ' cima' : ''}`;
      ponto.title = `${i + 1}. ${estacao.nome} · ${estacao.nivel === 'cima' ? 'elevada' : 'subterrânea'}`;
      el.pontos.appendChild(ponto);
    });
  }

  /* ---------- Lógica da automação ---------- */

  function hora() {
    const t = Math.floor(estado.relogio);
    const hh = String(Math.floor(t / 3600) % 24).padStart(2, '0');
    const mm = String(Math.floor(t / 60) % 60).padStart(2, '0');
    const ss = String(t % 60).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function registar(texto, tag = '') {
    const item = document.createElement('li');
    const tempo = document.createElement('time');
    tempo.textContent = hora();
    item.appendChild(tempo);
    const descricao = document.createElement('span');
    descricao.textContent = texto;
    item.appendChild(descricao);
    if (tag) {
      const etiqueta = document.createElement('span');
      etiqueta.className = 'tag';
      etiqueta.textContent = tag;
      item.appendChild(etiqueta);
    }
    el.registo.prepend(item);
    while (el.registo.children.length > 14) el.registo.lastElementChild.remove();
  }

  function tocarSom(tipo) {
    if (!el.som.checked) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audio) audio = new Ctx();
      if (audio.state === 'suspended') audio.resume();
      const notas = tipo === 'abrir' ? [660, 880] : [880, 590];
      notas.forEach((frequencia, i) => {
        const osc = audio.createOscillator();
        const ganho = audio.createGain();
        const inicio = audio.currentTime + i * 0.16;
        osc.type = 'sine';
        osc.frequency.value = frequencia;
        ganho.gain.setValueAtTime(0.0001, inicio);
        ganho.gain.exponentialRampToValueAtTime(0.09, inicio + 0.02);
        ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.2);
        osc.connect(ganho).connect(audio.destination);
        osc.start(inicio);
        osc.stop(inicio + 0.22);
      });
    } catch (_) { /* som é opcional */ }
  }

  function portas(abertas) {
    el.comboios.forEach((comboio) => comboio.classList.toggle('portas-abertas', abertas));
    el.estadoPortas.textContent = abertas ? 'PORTAS ABERTAS' : 'PORTAS FECHADAS';
  }

  function mover(dt) {
    const atual = ESTACOES[estado.indice];
    const seguinte = ESTACOES[estado.indice + 1];
    if (!seguinte) return;

    // Velocidade alvo compatível com a distância que falta para travar
    const alvo = Math.min(V_MAX, Math.sqrt(2 * FREIO * Math.max(0, estado.restante - 2)));
    estado.velocidade = estado.velocidade < alvo
      ? Math.min(alvo, estado.velocidade + ACEL * dt)
      : Math.max(alvo, estado.velocidade - FREIO * dt);

    if (!estado.cruzouRio && atual.nivel !== seguinte.nivel && estado.restante < atual.distancia * 0.5) {
      estado.cruzouRio = true;
      registar('Travessia do rio Harlem: saída do túnel para o viaduto', 'SUPERFÍCIE');
    }

    if (estado.restante < 1.2) {
      estado.percorrido += estado.restante;
      estado.restante = 0;
      estado.velocidade = 0;
      chegar();
      return;
    }

    const passo = Math.min(estado.velocidade * dt, estado.restante);
    estado.percorrido += passo;
    estado.restante -= passo;
  }

  function chegar() {
    estado.indice += 1;
    estado.fase = 'abrindo_portas';
    estado.faseTempo = 1.6;
    estado.velocidade = 0;
    estado.restante = 0;
    estado.cruzouRio = false;

    const estacao = ESTACOES[estado.indice];
    portas(true);
    el.comboios.forEach((comboio) => comboio.classList.remove('em-movimento'));

    const saida = Math.round(estado.passageiros * (0.07 + Math.random() * 0.11));
    const entrada = Math.round(estacao.fluxo * (0.6 + Math.random() * 0.9));
    estado.passageiros = Math.max(0, Math.min(CAPACIDADE, estado.passageiros - saida + entrada));

    registar(`Chegada a ${estacao.nome} · ${entrada} entraram, ${saida} saíram`,
      estacao.nivel === 'cima' ? 'ELEVADA' : 'TÚNEL');
    tocarSom('abrir');
  }

  function fecharPortas(silencioso = false) {
    estado.fase = 'fechando_portas';
    estado.faseTempo = 2.2;
    portas(false);
    if (!silencioso) {
      const destino = ESTACOES[estado.indice + 1];
      registar(`Portas fechadas · partida para ${destino ? destino.nome : 'depósito'}`);
      tocarSom('fechar');
    }
  }

  function partir() {
    estado.fase = 'em_movimento';
    estado.faseTempo = 0;
    estado.restante = ESTACOES[estado.indice].distancia;
    estado.cruzouRio = false;
    el.comboios.forEach((comboio) => comboio.classList.add('em-movimento'));
  }

  function terminar() {
    estado.fase = 'fim';
    estado.emExecucao = false;
    estado.velocidade = 0;
    el.botaoPlay.textContent = '↻ Reiniciar';
    registar('Serviço terminado em Van Cortlandt Park–242 St', 'FIM');
  }

  function reiniciar() {
    Object.assign(estado, {
      indice: 0,
      fase: 'em_estacao',
      faseTempo: ESTACOES[0].paragem,
      velocidade: 0,
      restante: ESTACOES[0].distancia,
      percorrido: 0,
      relogio: 8 * 3600,
      passageiros: 42,
      cruzouRio: false
    });
    portas(true);
    el.comboios.forEach((comboio) => comboio.classList.remove('em-movimento'));
    registar('Serviço reiniciado em South Ferry–Whitehall St');
  }

  function atualizar(dt) {
    estado.relogio += dt;
    switch (estado.fase) {
      case 'em_estacao':
        estado.faseTempo -= dt;
        if (estado.faseTempo <= 0) {
          if (estado.indice === ESTACOES.length - 1) terminar();
          else fecharPortas();
        }
        break;
      case 'abrindo_portas':
        estado.faseTempo -= dt;
        if (estado.faseTempo <= 0) {
          estado.fase = 'em_estacao';
          estado.faseTempo = ESTACOES[estado.indice].paragem;
        }
        break;
      case 'fechando_portas':
        estado.faseTempo -= dt;
        if (estado.faseTempo <= 0) partir();
        break;
      case 'em_movimento':
        mover(dt);
        break;
    }
  }

  function nivelAtual() {
    const atual = ESTACOES[estado.indice];
    const seguinte = ESTACOES[estado.indice + 1];
    if (estado.fase === 'em_movimento' && seguinte && atual.nivel !== seguinte.nivel) {
      return estado.restante < atual.distancia * 0.5 ? seguinte.nivel : atual.nivel;
    }
    return atual.nivel;
  }

  function atualizarIndice() {
    if (indiceDesenhado === estado.indice) return;
    indiceDesenhado = estado.indice;
    const atual = ESTACOES[estado.indice];
    const proxima = ESTACOES[estado.indice + 1];
    el.estacaoAtual.textContent = atual.nome;
    el.proximaEstacao.textContent = proxima ? proxima.nome : 'Fim do percurso';
    el.progressoTexto.textContent = `Estação ${estado.indice + 1} de ${ESTACOES.length}`;
    el.comboios.forEach((comboio) => {
      comboio.querySelector('.destino').textContent = (proxima || atual).nome.toUpperCase();
    });
    Array.from(el.pontos.children).forEach((ponto, i) => {
      ponto.classList.toggle('passada', i < estado.indice);
      ponto.classList.toggle('atual', i === estado.indice);
    });
  }

  function atualizarNivel() {
    const nivel = nivelAtual();
    if (nivel === nivelDesenhado) return;
    nivelDesenhado = nivel;
    el.panoramaCima.classList.toggle('inativo', nivel !== 'cima');
    el.panoramaBaixo.classList.toggle('inativo', nivel !== 'baixo');
    el.pontoZona.classList.toggle('elevado', nivel === 'cima');
    el.zonaAtual.textContent = nivel === 'cima' ? 'Zona: elevada (Bronx)' : 'Zona: subterrânea (Manhattan)';
  }

  function desenhar() {
    const deslocamento = -estado.percorrido * PX_POR_METRO;
    const base = larguraCena / 2 + deslocamento;
    el.estacoesCima.style.transform = `translateX(${base}px)`;
    el.estacoesBaixo.style.transform = `translateX(${base}px)`;
    el.predios.style.transform = `translateX(${base}px)`;
    document.documentElement.style.setProperty('--scroll', `${deslocamento}px`);

    el.relogio.textContent = hora();
    el.velocidade.innerHTML = `${Math.round(estado.velocidade * 3.6)} <small>km/h</small>`;
    el.passageiros.innerHTML = `${estado.passageiros} <small>/ ${CAPACIDADE}</small>`;
    el.fase.textContent = FASES[estado.fase];
    el.distancia.innerHTML = `${Math.round(estado.restante)} <small>m</small>`;
    el.barraPreenchimento.style.width = `${Math.min(100, estado.percorrido / DISTANCIA_TOTAL * 100)}%`;

    atualizarIndice();
    atualizarNivel();
  }

  /* ---------- Controlos ---------- */

  function alternarExecucao() {
    if (estado.fase === 'fim') reiniciar();
    estado.emExecucao = !estado.emExecucao;
    el.botaoPlay.textContent = estado.emExecucao ? '⏸ Pausar' : '▶ Continuar';
  }

  function saltarParaProxima() {
    if (estado.fase === 'fim' || estado.indice >= ESTACOES.length - 1) return;
    if (estado.fase !== 'em_movimento') fecharPortas(true);
    estado.percorrido = ESTACOES[estado.indice + 1].posicao;
    chegar();
  }

  function definirFator(valor) {
    estado.fator = valor;
    document.querySelectorAll('[data-fator]').forEach((botao) => {
      botao.classList.toggle('ativo', Number(botao.dataset.fator) === valor);
    });
  }

  function ligarControlos() {
    el.botaoPlay.addEventListener('click', alternarExecucao);
    el.botaoProxima.addEventListener('click', saltarParaProxima);
    el.botaoLimpar.addEventListener('click', () => { el.registo.replaceChildren(); });

    document.querySelectorAll('[data-fator]').forEach((botao) => {
      botao.addEventListener('click', () => definirFator(Number(botao.dataset.fator)));
    });

    document.querySelectorAll('[data-vista]').forEach((botao) => {
      botao.addEventListener('click', () => {
        const vista = botao.dataset.vista;
        el.palco.classList.toggle('vista-cima', vista === 'cima');
        el.palco.classList.toggle('vista-baixo', vista === 'baixo');
        document.querySelectorAll('[data-vista]').forEach((b) => b.classList.toggle('ativo', b === botao));
      });
    });

    el.som.addEventListener('change', () => { if (el.som.checked) tocarSom('abrir'); });

    document.addEventListener('keydown', (evento) => {
      if (evento.target instanceof Element && evento.target.closest('button, input')) return;
      if (evento.code === 'Space') { evento.preventDefault(); alternarExecucao(); }
      else if (evento.key.toLowerCase() === 'n') saltarParaProxima();
      else if (evento.key === '+' || evento.key === '=') definirFator(Math.min(4, estado.fator * 2));
      else if (evento.key === '-') definirFator(Math.max(0.5, estado.fator / 2));
    });

    window.addEventListener('resize', () => { larguraCena = el.cenaGeral.clientWidth || 900; });
  }

  /* ---------- Arranque ---------- */

  construirCena();
  ligarControlos();
  portas(true);
  registar('Serviço iniciado em South Ferry–Whitehall St', 'LINHA 1');
  desenhar();

  let ultimoQuadro = performance.now();
  function quadro(agora) {
    const dt = Math.min((agora - ultimoQuadro) / 1000, 0.1);
    ultimoQuadro = agora;
    if (estado.emExecucao) atualizar(dt * estado.fator);
    desenhar();
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);
})();
