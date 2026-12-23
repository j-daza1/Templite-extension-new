// TempLite — Sumo Explorer dentro da janela do TempLite
// Busca no sumologic.bixbydev.com (usando a sessão do navegador), lista os
// resultados e, ao clicar num resultado, preenche Utterance + Conversation ID.
// Mantém também a caixa "colar" como alternativa (log cru / só a frase / link).
(function () {
  const SUMO_BASE = 'https://sumologic.bixbydev.com';
  const PERIODS = [
    { v: 'last10Minutes', label: 'Últimos 10 minutos', ms: 10 * 60e3 },
    { v: 'lastAnHour', label: 'Última hora', ms: 60 * 60e3 },
    { v: 'last3Hours', label: 'Últimas 3 horas', ms: 3 * 60 * 60e3 },
    { v: 'lastADay', label: 'Último dia', ms: 24 * 60 * 60e3 },
    { v: 'lastAWeek', label: 'Última semana', ms: 7 * 24 * 60 * 60e3 },
    { v: 'lastAMonth', label: 'Último mês', ms: 30 * 24 * 60 * 60e3 },
    { v: 'last3Months', label: 'Últimos 3 meses', ms: 90 * 24 * 60 * 60e3 }
  ];
  const DEFAULT_SERVER = 'bixby4Eng14US';

  // Estado do painel Advanced (como no site): tipo de busca + faixa de tempo
  let sumoSearchByMode = 'auto';   // auto | partialUtterance | fullUtterance | conversationId | requestId | svcId | accountId | deviceId
  let sumoTimeMode = 'lastAnHour'; // um PERIODS[].v ou 'custom'
  const SEARCH_BY_OPTIONS = [
    ['auto', 'Auto'],
    ['partialUtterance', 'Utterance'],
    ['fullUtterance', 'Full utterance'],
    ['conversationId', 'Conversation ID'],
    ['requestId', 'Request ID'],
    ['svcId', 'SVC ID'],
    ['accountId', 'Account ID'],
    ['deviceId', 'Device ID']
  ];
  // Converte o ID tr-AAAAMMDDTHHMMSS.mmmZ-... no timestamp embutido (como fO no site)
  function convIdToTime(id) {
    const m = String(id || '').match(/[a-z]+-(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(?:\.(\d{1,3}))?Z-/i);
    if (!m) return NaN;
    return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], Number((m[7] || '0').padEnd(3, '0')));
  }

  function setStatus(msg, isErr) {
    const el = document.getElementById('sumoPasteStatus');
    if (!el) return;
    el.textContent = msg;
    el.style.color = isErr ? '#b02a37' : '#198754';
  }

  // Input controlado pelo React: set nativo + evento input para o estado atualizar
  function setReactInput(input, value) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function $(id) { return document.getElementById(id); }

  function fillFields(conversationId, utterance) {
    let els = Array.from(document.querySelectorAll('#root input, #root textarea'));
    if (!els.length) els = Array.from(document.querySelectorAll('input, textarea')); // fallback: documento todo
    const byName = function (n) { return els.find(function (i) { return i.name === n; }); };
    const filled = [];
    if (conversationId) {
      const el = byName('conversationId');
      if (el) { setReactInput(el, conversationId); filled.push('Conversation ID'); }
    }
    if (utterance) {
      let el = byName('utterance');
      if (!el) el = els.find(function (i) { return /utterance/i.test(i.placeholder || '') || /utterance/i.test(i.id || ''); });
      if (el) { setReactInput(el, utterance); filled.push('Utterance'); }
    }
    return filled;
  }

  // o app React pode estar montando — tenta por até 10s antes de desistir
  async function fillFieldsWithRetry(conversationId, utterance) {
    for (let i = 0; i < 20; i++) {
      const filled = fillFields(conversationId, utterance);
      if (filled.length) return filled;
      await new Promise(function (r) { setTimeout(r, 500); });
    }
    return [];
  }

  // Server: automático — usa o do formulário do TempLite; se ainda não carregou,
  // usa o default. Sem select visível.
  function getServerFromForm() {
    const sel = document.querySelector('#root select[name="server"]');
    return sel ? sel.value : '';
  }

  function resolveServer() {
    return getServerFromForm() || DEFAULT_SERVER;
  }

  function fmtTimestamp(ts) {
    if (!ts) return '';
    try {
      const d = new Date(typeof ts === 'number' && String(ts).length <= 15 ? ts : ts);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleString();
    } catch (e) { return String(ts); }
  }

  // ---------- Login do Sumo (chaves de acesso) ----------

  async function handleLogin() {
    const dev = ($('sumoKeyDev').value || '').trim();
    if (!dev) {
      setStatus('Cole a Dev Auth Key (a mesma do login do site).', true);
      return;
    }
    const keys = { devAuthKey: dev };
    const btn = $('sumoLoginBtn');
    btn.disabled = true;
    setStatus('Registrando a chave no Sumo...');
    try {
      const resp = await chrome.runtime.sendMessage({ action: 'sumoLogin', keys: keys });
      if (resp && resp.ok) {
        await chrome.storage.local.set({ sumoAuthKeys: keys });
        setStatus('Chave registrada ✓ (HTTP ' + resp.status + '). Agora clique Buscar. Se der 401, refaça o Passo 1 (login no site) e registre a chave de novo.');
      } else {
        setStatus('Registro recusado (HTTP ' + (resp ? resp.status : '?') + '): ' + String(resp && resp.body || '').slice(0, 120) + '. Verifique se fez o Passo 1 (login no site).', true);
      }
    } catch (e) {
      setStatus('Falha no registro: ' + (e && e.message ? e.message : e), true);
    } finally {
      btn.disabled = false;
    }
  }

  // ---------- Busca no Sumo ----------

  async function doSearch(isRetry) {
    const queryEl = $('sumoQuery');
    const btn = $('sumoSearchBtn');
    const results = $('sumoResults');
    if (!queryEl || !btn || !results) return;

    const q = queryEl.value.trim();
    if (!q) { setStatus('Digite uma palavra ou frase para pesquisar.', true); return; }
    const server = resolveServer() === 'prod' ? 'prod' : 'stg';
    // O site só aceita estes servidores (index-BpvqCqvF.js: PE={stg:`STG`,prod:`PROD`};
    // rO=e=>e&&PE[e]?e:`stg`). Qualquer outro nome (ex.: bixby4Eng14US) faz o backend
    // não achar a chave registrada e responder 401 "Auth key is required".
    // devAuthKey casa com `stg`; prodAuthKey com `prod`.

    // Período: chip do painel Advanced ('custom' usa as datas) — como no site
    let startTs, endTs, period = null;
    const startEl = $('sumoStart'), endEl = $('sumoEnd');
    if (sumoTimeMode === 'custom' && startEl && endEl && startEl.value && endEl.value) {
      startTs = Date.parse(startEl.value);
      endTs = Date.parse(endEl.value);
      if (!Number.isFinite(startTs) || !Number.isFinite(endTs) || endTs <= startTs) {
        setStatus('Período personalizado inválido — o fim deve ser depois do início.', true);
        return;
      }
    } else {
      period = PERIODS.find(function (p) { return p.v === sumoTimeMode; }) || PERIODS[1];
      endTs = Date.now();
      startTs = endTs - period.ms;
    }
    // Tipo de busca: chip escolhido ou auto-detecção (igual ao modo "Auto" do site)
    const isConvAuto = /tr-\d{8}T\d{6}\.\d{3}Z-[a-zA-Z0-9_.\-]/.test(q);
    const isReqAuto = /^\d{13}$/.test(q);
    let by = sumoSearchByMode;
    if (by === 'auto') by = isConvAuto ? 'conversationId' : (isReqAuto ? 'requestId' : 'partialUtterance');
    const vals = {
      partialUtterance: '', fullUtterance: '', conversationId: '',
      requestId: '', deviceId: '', svcId: '', accountId: ''
    };
    if (vals.hasOwnProperty(by)) vals[by] = q; else vals.partialUtterance = q;
    setStatus('Buscando por ' + by + ' no ' + server + '...');
    // URL: igual ao site (SD no bundle) — Conversation ID usa OUTRO endpoint:
    // a página /:server/conversation chama /detail?conversationId=...&offset=0
    // (o /utterance ignora o ID e devolve só a janela de tempo)
    let url;
    if (by === 'conversationId') {
      url = SUMO_BASE + '/api/sumo/' + server + '/detail?conversationId=' + encodeURIComponent(q) + '&offset=0';
    } else {
      // mesmos parâmetros do frontend do Sumo (index-BpvqCqvF.js: xz) — TODOS os
      // params, inclusive os vazios (o qs.stringify do site inclui strings vazias;
      // sem eles o backend não entra no caminho da busca por utterance e trava)
      const params = new URLSearchParams({
        partialUtterance: vals.partialUtterance,
        fullUtterance: vals.fullUtterance,
        conversationId: vals.conversationId,
        requestId: vals.requestId,
        deviceId: vals.deviceId,
        svcId: vals.svcId,
        accountId: vals.accountId,
        startTimestamp: String(startTs),
        endTimestamp: String(endTs)
      });
      url = SUMO_BASE + '/api/sumo/' + server + '/utterance?' + params.toString();
    }

    btn.disabled = true;
    results.innerHTML = '';
    setStatus('Buscando no Sumo (' + (period ? period.label.toLowerCase() : 'período personalizado') + ')...');

    try {
      // dispara a busca (background responde na hora) e aguarda o resultado
      // via chrome.storage — sem canal de mensagens aberto
      const requestId = String(Date.now()) + '-' + Math.floor(Math.random() * 100000);
      await chrome.storage.local.set({ sumoSearchResult: null });
      await chrome.runtime.sendMessage({ action: 'sumoSearch', url: url, requestId: requestId });

      let resp = null;
      // cronômetro ao vivo enquanto espera
      const t0 = Date.now();
      const tick = setInterval(function () {
        setStatus('Buscando no Sumo... ' + Math.round((Date.now() - t0) / 1000) + 's (períodos longos demoram mais)');
      }, 1000);
      // background pode levar até ~6min (busca no stg é lenta: aba 120s × 2 + direto 180s)
      try {
        for (let i = 0; i < 800 && !resp; i++) {
          await new Promise(function (res) { setTimeout(res, 500); });
          const st = await chrome.storage.local.get('sumoSearchResult');
          const r = st.sumoSearchResult;
          if (r && r.requestId === requestId) resp = r;
        }
      } finally {
        clearInterval(tick);
      }
      if (!resp) resp = { ok: false, status: -4, body: '', error: 'timeout' };

      if (resp.status === -1) {
        setStatus('Abri o Sumo Explorer numa aba ao lado — faça login lá e busque de novo aqui.', true);
        return;
      }
      if (resp.status === -2) {
        setStatus('Não consegui falar com a aba do Sumo (' + (resp.error || '?') + (resp.href ? ' — via: ' + resp.href : '') + (resp.tabStatus !== '' && resp.tabStatus !== undefined ? ' — a aba tinha respondido HTTP ' + resp.tabStatus : '') + '). Recarregue a aba do Sumo (F5) e tente de novo.', true);
        return;
      }
      if (resp.status === -3) {
        setStatus('A aba do Sumo estava suspensa — recarreguei ela. Aguarde carregar (alguns segundos) e busque de novo.', true);
        return;
      }
      if (resp.status === -4) {
        setStatus('A busca demorou demais (140s). Tente um período menor (ex.: Última hora) ou o Server do device certo no formulário.', true);
        return;
      }
      if (resp.status === 401 || resp.status === 403) {
        // tenta re-login automático com as chaves salvas (apenas 1 vez)
        if (!isRetry) {
          const st = await chrome.storage.local.get('sumoAuthKeys');
          const keys = st.sumoAuthKeys;
          if (keys) {
            setStatus('Sessão expirada — refazendo login com as chaves salvas...');
            const login = await chrome.runtime.sendMessage({ action: 'sumoLogin', keys: keys });
            if (login && login.ok) {
              await chrome.storage.local.set({ sumoSearchResult: null });
              return doSearch(true);
            }
          }
        }
        setStatus('HTTP 401 — a sessão/chave foi recusada pelo Sumo. Faça o Passo 1 (entrar no site com a Samsung Account), repita o Passo 2 (registrar as chaves) e busque de novo.', true);
        return;
      }
      if (!resp.ok) throw new Error('HTTP ' + resp.status +
        (resp.via ? ' — via: ' + resp.via : '') +
        (resp.elapsedSec ? ' — ' + resp.elapsedSec + 's' : '') +
        (resp.tabStatus !== '' && resp.tabStatus !== undefined ? ' (a aba tinha respondido ' + resp.tabStatus + ')' : '') +
        (resp.error ? ' — ' + resp.error : '') +
        (resp.body ? ' — ' + String(resp.body).slice(0, 120) : ''));

      let data;
      try { data = JSON.parse(resp.body); }
      catch (e) {
        setStatus('Resposta do Sumo não é JSON (HTTP ' + resp.status + '): "' + String(resp.body).slice(0, 120) + '". Faça login no Sumo e tente de novo.', true);
        return;
      }
      if (!Array.isArray(data)) throw new Error('formato inesperado da resposta');

      // Conversation ID: o /detail devolve TODOS os logs da conversa (eventos,
      // respostas etc.) — a maioria sem frase. Mostra só as linhas com a frase
      // (uma por request — dedupe por requestId), como a lista do site.
      if (by === 'conversationId') {
        const comFrase = data.filter(function (it) { return it && it.intent; });
        if (comFrase.length) {
          const seen = {};
          data = comFrase.filter(function (it) {
            const k = it.requestId || it.conversationId || it.intent;
            if (seen[k]) return false;
            seen[k] = 1;
            return true;
          });
        }
      }

      if (!data.length) {
        if (by === 'conversationId') {
          setStatus('Nenhuma conversa encontrada com o ID ' + q + ' no servidor ' + server + '. Confira se o servidor está certo (stg/prod) no painel Advanced.');
        } else {
          setStatus('Nenhum resultado para "' + q + '" no servidor ' + server + ' (' + (period ? period.label.toLowerCase() : 'período personalizado') + ').');
        }
        return;
      }

      renderResults(results, data, server, startTs, endTs);
      const okMsg = data.length + ' resultado(s) em ' + (resp.elapsedSec || '?') + 's — clique num resultado para preencher os campos.';
      setStatus(okMsg);
    } catch (e) {
      const msg = e && e.message ? e.message : String(e);
      if (/message channel closed/i.test(msg)) {
        setStatus('A comunicação com a extensão caiu. Feche e reabra a janela do TempLite e tente de novo.', true);
      } else if (/Extension context invalidated|Receiving end does not exist/i.test(msg)) {
        setStatus('A extensão foi recarregada com esta janela aberta. Feche e reabra a janela do TempLite.', true);
      } else {
        setStatus('Falha na busca: ' + msg, true);
      }
    } finally {
      btn.disabled = false;
    }
  }

  // A API /utterance devolve LOGS BRUTOS do Sumo (formato OTLP:
  // view/source/sourceName/messageTime/...), com os dados da utterance
  // embutidos (às vezes como JSON dentro de campos de texto). Este extrator
  // procura utterance e conversationId em qualquer profundidade, inclusive
  // parseando strings que contêm JSON — e cai no regex de conversationId
  // que o próprio site usa (tr-AAAAMMDDTHHMMSS.mmmZ-...).
  function extractUtteranceInfo(item) {
    const deep = function (o, re, d) {
      if (d > 9 || o === null || o === undefined) return undefined;
      if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { return undefined; } }
      if (typeof o !== 'object') return undefined;
      for (const k in o) {
        if (re.test(k) && typeof o[k] === 'string' && o[k].trim()) return o[k];
      }
      for (const k in o) {
        const v = deep(o[k], re, d + 1);
        if (v !== undefined) return v;
      }
      return undefined;
    };
    const utt0 = deep(item, /utterance|^intent$|phrase|query/i, 0) || '';
    // remove o embrulho de idioma: "nl(hoy entre...)" → "hoy entre..."
    // (padrão lang(utterance) nos logs da Bixby; aceita códigos de 2-3 letras)
    const mUtt = String(utt0).match(/^[a-zA-Z]{2,3}\(([\s\S]+)\)$/);
    const utt = (mUtt ? mUtt[1] : String(utt0)).trim();
    let conv = deep(item, /conversationId/i, 0) || '';
    if (!conv) {
      const m = JSON.stringify(item).match(/tr-\d{8}T\d{6}\.\d{3}Z-[a-zA-Z0-9_.\-]*/);
      conv = m ? m[0] : '';
    }
    // device: canType é o "device" que o site mostra como chip na linha;
    // cai para svcId → deviceId se o log não tiver canType
    const device = deep(item, /^canType$/i, 0) || deep(item, /^deviceModel$/i, 0) ||
      deep(item, /^svcId$/i, 0) || deep(item, /^deviceId$/i, 0) || '';
    return { conv: conv, utt: utt, device: String(device) };
  }

  // ---------- Resposta da Bixby (endpoint detail) ----------
  // O detail (/api/sumo/stg/detail?conversationId=...) devolve a linha do tempo
  // da conversa; a resposta da Bixby são os eventos com $type === 'AgentMessage'
  // (campo text = o que aparece na tela; speech = o que a Bixby fala).
  function extractAgentMessages(body) {
    let data;
    try { data = JSON.parse(body); } catch (e) { return []; }
    const events = [];
    const walk = function (o, d) {
      if (d > 6 || o === null || o === undefined) return;
      if (typeof o === 'string') {
        if (o.length > 1 && (o.charAt(0) === '{' || o.charAt(0) === '[')) {
          try { walk(JSON.parse(o), d + 1); } catch (e) {}
        }
        return;
      }
      if (typeof o !== 'object') return;
      if (o.$type === 'AgentMessage' || o.$type === 'TtsResult') events.push(o);
      for (const k in o) walk(o[k], d + 1);
    };
    if (Array.isArray(data)) data.forEach(function (it) { walk(it, 0); });
    else walk(data, 0);
    const msgs = [];
    events.forEach(function (ev) {
      let t = ev.text;
      if (typeof t === 'string') {
        try { const p = JSON.parse(t); t = (p && typeof p === 'object') ? p : { text: t }; }
        catch (e) { t = { text: t }; }
      }
      if (!t || typeof t !== 'object') return;
      let text = '';
      if (Array.isArray(t.blocks)) {
        text = t.blocks.filter(function (b) { return b && b.type === 'Text'; })
          .map(function (b) { return typeof b.value === 'string' ? b.value : ''; }).join(' ').trim();
      }
      if (!text && t.textChannel) {
        if (typeof t.textChannel === 'string') text = t.textChannel;
        else if (t.textChannel && t.textChannel.string) text = t.textChannel.string;
      }
      if (!text && typeof t.text === 'string') text = t.text;
      let speech = '';
      if (t.speechChannel) {
        if (typeof t.speechChannel === 'string') speech = t.speechChannel;
        else if (t.speechChannel && t.speechChannel.string) speech = t.speechChannel.string;
      }
      if (!speech && typeof ev.speech === 'string') speech = ev.speech;
      if (text || speech) msgs.push({ text: text.trim(), speech: (speech || '').trim() });
    });
    return msgs;
  }

  function renderResults(container, items, server, startTs, endTs) {
    items.slice(0, 50).forEach(function (item) {
      const info = extractUtteranceInfo(item);
      const conv = info.conv;
      const utt = info.utt;
      // device para conferência rápida: canType > deviceModel > svcId > deviceId > sourceName
      const device = info.device || item.canType || item.sourceName ||
        (item.deviceId ? String(item.deviceId).slice(0, 16) + '…' : '');
      const row = document.createElement('div');
      row.style.cssText =
        'position:relative;padding:6px 30px 6px 8px;border:1px solid #e3e5ea;border-radius:6px;margin-top:6px;' +
        'cursor:pointer;background:#fff;';
      row.addEventListener('mouseenter', function () { row.style.background = '#eef0fa'; });
      row.addEventListener('mouseleave', function () { row.style.background = '#fff'; });

      const line1 = document.createElement('div');
      line1.style.cssText = 'font-size:13px;font-weight:600;color:#20242b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      line1.textContent = utt || '(sem utterance)';
      line1.title = utt || JSON.stringify(item).slice(0, 300);

      // Os 2 pontos de verificação: device (destaque — conferir se a frase é do device certo) e hora
      const timeStr = fmtTimestamp(item.timestamp || item.messageTime || item.receiptTime);
      const line2 = document.createElement('div');
      line2.style.cssText = 'font-size:12px;color:#374151;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      const parts = [];
      if (device) {
        const b = document.createElement('b');
        b.textContent = '📱 ' + device;
        line2.appendChild(b);
        parts.push(device);
      }
      if (timeStr) {
        const s = document.createElement('span');
        s.textContent = (device ? '  ·  ' : '') + '🕐 ' + timeStr;
        line2.appendChild(s);
        parts.push('🕐 ' + timeStr);
      }
      if (!parts.length) line2.textContent = '(sem data/device)';
      line2.title = parts.join('  ·  ');

      const line3 = document.createElement('div');
      line3.style.cssText = 'font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
      line3.textContent = conv;
      line3.title = conv;

      row.appendChild(line1);
      row.appendChild(line2);
      row.appendChild(line3);

      // Botão 👁: busca e mostra a resposta da Bixby (detail da conversa)
      const respBox = document.createElement('div');
      respBox.style.cssText = 'display:none;margin-top:6px;padding:6px 8px;border:1px dashed #c3c9d4;border-radius:6px;background:#f7f8fa;font-size:12px;color:#20242b;white-space:pre-wrap;overflow-wrap:anywhere;max-height:160px;overflow-y:auto;';
      const btnResp = document.createElement('button');
      btnResp.type = 'button';
      btnResp.textContent = '👁';
      btnResp.title = 'Ver a resposta da Bixby nesta conversa';
      btnResp.style.cssText =
        'position:absolute;top:6px;right:6px;border:0;background:transparent;cursor:pointer;' +
        'font-size:14px;line-height:1;padding:2px 4px;border-radius:4px;';
      let respLoaded = false;
      btnResp.addEventListener('click', async function (ev) {
        ev.stopPropagation();
        if (respBox.style.display !== 'none') { respBox.style.display = 'none'; return; }
        respBox.style.display = 'block';
        if (respLoaded) return;
        respLoaded = true;
        respBox.textContent = 'Buscando a resposta da Bixby...';
        btnResp.disabled = true;
        try {
          const qs = new URLSearchParams({
            conversationId: conv,
            offset: '0',
            startTimestamp: String(startTs || ''),
            endTimestamp: String(endTs || '')
          });
          const detailUrl = SUMO_BASE + '/api/sumo/' + (server || 'stg') + '/detail?' + qs.toString();
          const resp = await chrome.runtime.sendMessage({ action: 'sumoDetail', url: detailUrl });
          if (!resp || !resp.ok) {
            respBox.textContent = 'Não consegui buscar a conversa (HTTP ' + (resp ? resp.status : '?') +
              (resp && resp.error ? ' — ' + resp.error : '') + '). Verifique se a aba do Sumo está aberta e logada.';
            return;
          }
          const msgs = extractAgentMessages(resp.body);
          if (!msgs.length) {
            respBox.textContent = 'Nenhum evento de resposta (AgentMessage) encontrado nesta conversa.';
            return;
          }
          respBox.textContent = '';
          msgs.slice(0, 5).forEach(function (m) {
            const d = document.createElement('div');
            d.style.cssText = 'margin:2px 0;';
            d.textContent = '🤖 ' + m.text + (m.speech && m.speech !== m.text ? '   🗣 ' + m.speech : '');
            respBox.appendChild(d);
          });
        } catch (e) {
          respBox.textContent = 'Falha ao buscar a resposta: ' + (e && e.message ? e.message : e);
        } finally {
          btnResp.disabled = false;
        }
      });
      row.appendChild(respBox);
      row.appendChild(btnResp);

      row.addEventListener('click', async function () {
        setStatus('Preenchendo os campos...', false);
        const filled = await fillFieldsWithRetry(conv, utt);
        if (filled.length) setStatus('Preenchido: ' + filled.join(' e ') + '.');
        else if (!conv && !utt) {
          // item sem nada reconhecível — mostra o conteúdo real para ajustar o extrator
          setStatus('Item sem conversationId/utterance. Conteúdo: ' + JSON.stringify(item).slice(0, 250), true);
        } else {
          setStatus('O formulário do TempLite não carregou nesta janela — aperte F5 na janela do TempLite, aguarde o formulário aparecer e busque de novo.', true);
        }
      });
      container.appendChild(row);
    });
  }

  // ---------- Montagem da UI ----------

  function buildUI(host) {
    host.innerHTML =
      '<label class="bold" style="display:block;margin-bottom:4px;">Sumo Explorer:</label>' +
      '<div style="display:flex;gap:6px;">' +
        '<div style="position:relative;flex:1;min-width:0;">' +
          '<input id="sumoQuery" class="form-control" type="text" placeholder="Frase pesquisada, conversation ID (tr-...) ou request ID" style="width:100%;padding-right:28px;" />' +
          '<button id="sumoClearBtn" type="button" title="Limpar (Esc também limpa)" style="display:none;position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:#6b7280;font-size:13px;line-height:1;cursor:pointer;padding:2px 4px;border-radius:4px;">✕</button>' +
        '</div>' +
        '<button id="sumoAdvBtn" type="button" class="btn btn-outline-secondary" style="white-space:nowrap;">Advanced ▾</button>' +
        '<button id="sumoSearchBtn" type="button" class="btn btn-outline-primary" style="white-space:nowrap;">Buscar</button>' +
      '</div>' +
      '<div id="sumoAdvPanel" style="display:none;border:1px solid #e3e5ea;border-radius:6px;padding:8px;margin-top:4px;background:#fafbfc;">' +
        '<div style="font-size:11px;font-weight:600;color:#6b7280;">Search by</div>' +
        '<div id="sumoSearchBy" style="display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 10px;"></div>' +
        '<div style="font-size:11px;font-weight:600;color:#6b7280;">Time range</div>' +
        '<div id="sumoTimeRange" style="display:flex;flex-wrap:wrap;gap:4px;margin:4px 0;"></div>' +
        '<div id="sumoCustomRange" style="display:none;align-items:center;gap:6px;margin-top:6px;">' +
          '<label style="font-size:11px;color:#6b7280;">Início <input id="sumoStart" type="datetime-local" class="form-control" style="font-size:12px;display:inline-block;width:auto;" /></label>' +
          '<span style="color:#6b7280;">~</span>' +
          '<label style="font-size:11px;color:#6b7280;">Fim <input id="sumoEnd" type="datetime-local" class="form-control" style="font-size:12px;display:inline-block;width:auto;" /></label>' +
        '</div>' +
        '<div id="sumoConvNote" style="display:none;font-size:11px;color:#00796b;margin-top:6px;">A conversa é buscada pelo horário embutido no ID (±1h) — como no site.</div>' +
      '</div>' +
      '<div id="sumoResults" style="max-height:300px;overflow-y:auto;margin-bottom:4px;"></div>' +
      '<details style="margin-top:2px;">' +
        '<summary style="font-size:12px;color:#6b7280;cursor:pointer;">Login do Sumo (chaves de acesso)</summary>' +
        '<div style="font-size:11px;color:#6b7280;margin-top:4px;">' +
          '<b>Passo 1:</b> entre no site com a Samsung Account (cria a sessão). ' +
          '<b>Passo 2:</b> cole a Dev Auth Key e registre-a. ' +
          '<b>Passo 3:</b> Buscar.' +
        '</div>' +
        '<button id="sumoSiteLoginBtn" type="button" class="btn btn-outline-secondary btn-sm mt-1" style="font-size:12px;">' +
          '1. Entrar no site (Samsung Account)</button>' +
        '<input id="sumoKeyDev" class="form-control mt-1" type="password" placeholder="2a. Dev Auth Key (a mesma do login do site)" style="font-size:12px;" />' +
        '<button id="sumoLoginBtn" type="button" class="btn btn-outline-primary btn-sm mt-1">2b. Registrar a chave no Sumo</button>' +
      '</details>' +
      '<div id="sumoPasteStatus" style="font-size:12px;margin-top:4px;"></div>';

    $('sumoSearchBtn').addEventListener('click', doSearch);
    $('sumoQuery').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doSearch();
      if (e.key === 'Escape') {
        $('sumoQuery').value = '';
        syncClear();
        $('sumoResults').innerHTML = '';
        setStatus('');
      }
    });
    // ✕ dentro do campo: aparece só quando há texto; limpa tudo e volta o foco
    const syncClear = function () { $('sumoClearBtn').style.display = $('sumoQuery').value ? 'block' : 'none'; };
    $('sumoQuery').addEventListener('input', syncClear);
    $('sumoQuery').addEventListener('change', syncClear);
    $('sumoQuery').addEventListener('blur', syncClear);
    $('sumoClearBtn').addEventListener('click', function () {
      $('sumoQuery').value = '';
      syncClear();
      $('sumoResults').innerHTML = '';
      setStatus('');
      $('sumoQuery').focus();
    });
    // Painel Advanced — chips Search by / Time range (como no site)
    const chipStyle = function (sel) {
      return 'border:1px solid ' + (sel ? '#00897b' : '#d7dae0') + ';background:' + (sel ? '#e0f2f1' : '#fff') +
        ';color:' + (sel ? '#00695c' : '#374151') + ';border-radius:999px;padding:2px 10px;font-size:12px;cursor:pointer;';
    };
    const sbWrap = $('sumoSearchBy');
    SEARCH_BY_OPTIONS.forEach(function (kv) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = kv[1];
      b.style.cssText = chipStyle(kv[0] === sumoSearchByMode);
      b.addEventListener('click', function () {
        sumoSearchByMode = kv[0];
        Array.prototype.forEach.call(sbWrap.children, function (c) {
          c.style.cssText = chipStyle(c.textContent === kv[1]);
        });
        $('sumoConvNote').style.display = kv[0] === 'conversationId' ? 'block' : 'none';
      });
      sbWrap.appendChild(b);
    });
    const trWrap = $('sumoTimeRange');
    const timeOptions = PERIODS.map(function (p) { return [p.v, p.label.replace(/^Últim[oa]s?\s*/, '')]; });
    timeOptions.push(['custom', 'Custom']);
    timeOptions.forEach(function (kv) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = kv[1];
      b.style.cssText = chipStyle(kv[0] === sumoTimeMode);
      b.addEventListener('click', function () {
        sumoTimeMode = kv[0];
        Array.prototype.forEach.call(trWrap.children, function (c) {
          c.style.cssText = chipStyle(c.textContent === kv[1]);
        });
        $('sumoCustomRange').style.display = kv[0] === 'custom' ? 'flex' : 'none';
      });
      trWrap.appendChild(b);
    });
    $('sumoAdvBtn').addEventListener('click', function () {
      const p = $('sumoAdvPanel');
      const open = p.style.display !== 'none';
      p.style.display = open ? 'none' : 'block';
      $('sumoAdvBtn').textContent = open ? 'Advanced ▾' : 'Advanced ▴';
    });
    $('sumoLoginBtn').addEventListener('click', handleLogin);
    $('sumoSiteLoginBtn').addEventListener('click', async function () {
      setStatus('Abrindo o site do Sumo — faça o login com a Samsung Account e volte aqui...');
      try {
        await chrome.runtime.sendMessage({ action: 'sumoOpenLogin' });
      } catch (e) {
        setStatus('Falha ao abrir o site: ' + (e && e.message ? e.message : e), true);
      }
    });

    // pré-preenche a chave salva
    chrome.storage.local.get('sumoAuthKeys').then(function (st) {
      const keys = st.sumoAuthKeys;
      if (keys && keys.devAuthKey) $('sumoKeyDev').value = keys.devAuthKey;
    }).catch(function () {});
  }

  function init() {
    const host = $('sumo-paste');
    if (!host) return;
    buildUI(host);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
