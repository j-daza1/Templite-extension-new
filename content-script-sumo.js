// TempLite — extrator para a página de resultados do Sumo Logic
// (sumologic.bixbydev.com) — envia conversationId + utterance para o TempLite
setTimeout(function () {

  const DBG = '[TempLite-Sumo]';
  console.log(DBG, 'content script ativo em', window.location.href);

  const BTN_CLASS = 'export-templite-sumo';

  // conversationId em log cru: "conversationId": "abc-123" | conversationId=abc-123 | _conversationId: abc123
  const RE_CONV_ID = /conversation[_\s-]?id["'\s:=]{1,4}([A-Za-z0-9][A-Za-z0-9._-]{4,})/i;
  // utterance/frase em log cru: "utterance": "quantos..." | utterance=quantos...
  const RE_UTTERANCE = /["']?(?:utterance|phrase|query|frase|pergunta)["']?\s*[:=]\s*["']?([^",}\r\n"']{2,300})/i;

  function headerIndexes(table) {
    const headRow = table && table.tHead && table.tHead.rows[0];
    if (!headRow) return { conv: -1, utt: -1 };
    const headers = Array.from(headRow.cells).map(function (c) {
      return (c.innerText || '').trim().toLowerCase();
    });
    const find = function (re) {
      return headers.findIndex(function (h) { return re.test(h); });
    };
    return {
      conv: find(/conversation/),
      utt: find(/utterance|phrase|query|frase|pergunta/)
    };
  }

  function extractSumoRowData(row) {
    let conversationId = '';
    let utterance = '';

    // Caso A: tabela com cabeçalho — extração direta pelas colunas
    const idx = headerIndexes(row.closest('table'));
    const cells = Array.from(row.cells || []);
    if (idx.conv > -1) conversationId = (cells[idx.conv]?.innerText || '').trim();
    if (idx.utt > -1) utterance = (cells[idx.utt]?.innerText || '').trim();

    // Caso B: fallback por regex no texto da linha (log cru / mensagem JSON)
    if (!conversationId || !utterance) {
      const text = row.innerText || '';
      if (!conversationId) {
        const m = text.match(RE_CONV_ID);
        if (m) conversationId = m[1];
      }
      if (!utterance) {
        const m = text.match(RE_UTTERANCE);
        if (m) utterance = m[1].trim();
      }
    }

    return { conversationId: conversationId, utterance: utterance };
  }

  document.addEventListener('click', function (event) {
    const btn = event.target.closest('.' + BTN_CLASS);
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();

    const row = btn.closest('tr, [role="row"]');
    if (!row) return;

    const data = extractSumoRowData(row);
    if (!data.conversationId && !data.utterance) {
      alert('TempLite: não encontrei Conversation ID nem utterance nesta linha.');
      return;
    }
    chrome.runtime.sendMessage({ action: 'openTemplite', payload: data });
  }, true);

  // Uma linha é candidata se tem colunas de tabela OU o texto casa com conversationId
  function isCandidateRow(row) {
    if (row.querySelector('.' + BTN_CLASS)) return false;
    if (row.closest('thead')) return false;
    if (row.cells && row.cells.length >= 2) return true;
    return RE_CONV_ID.test(row.innerText || '');
  }

  function makeButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = BTN_CLASS;
    btn.textContent = 'TempLite';
    btn.title = 'Enviar conversationId e utterance para o TempLite';
    btn.style.cssText =
      'font-size:11px;padding:2px 8px;cursor:pointer;border:1px solid #4e5ba6;' +
      'border-radius:4px;background:#fff;color:#4e5ba6;font-weight:600;';
    btn.addEventListener('mouseenter', function () {
      btn.style.background = '#4e5ba6'; btn.style.color = '#fff';
    });
    btn.addEventListener('mouseleave', function () {
      btn.style.background = '#fff'; btn.style.color = '#4e5ba6';
    });
    return btn;
  }

  function injectButtons() {
    // Tabelas <table> (resultados agregados/raw)
    document.querySelectorAll('table tbody tr').forEach(function (row) {
      if (!isCandidateRow(row)) return;
      const cell = document.createElement('td');
      cell.appendChild(makeButton());
      row.appendChild(cell);
    });
    // Grids virtualizadas do Sumo (linhas em div com role="row")
    document.querySelectorAll('div[role="row"]').forEach(function (row) {
      if (!isCandidateRow(row)) return;
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;align-items:center;padding:0 4px;';
      cell.appendChild(makeButton());
      row.appendChild(cell);
    });
    // Diagnóstico: quantas linhas com cara de resultado existem na página
    let tables = 0, gridRows = 0, comConvId = 0;
    document.querySelectorAll('table tbody tr').forEach(function (r) {
      tables++;
      if (RE_CONV_ID.test(r.innerText || '')) comConvId++;
    });
    document.querySelectorAll('div[role="row"]').forEach(function () { gridRows++; });
    if (window.__tlDebugCount !== tables + '-' + gridRows + '-' + comConvId) {
      window.__tlDebugCount = tables + '-' + gridRows + '-' + comConvId;
      console.log(DBG, 'linhas <table>:', tables, '| div[role=row]:', gridRows,
        '| com conversationId:', comConvId);
      if (!tables && !gridRows) {
        console.log(DBG, 'nenhuma <table> ou [role=row] encontrada. ' +
          'Seletor do Sumo precisa ser ajustado — mande o outerHTML de uma linha de resultado.');
      }
    }
  }

  // Resultados do Sumo carregam de forma assíncrona e a tabela é virtualizada:
  // observa mutações + intervalo de segurança para (re)injetar os botões
  let debounce = null;
  const observer = new MutationObserver(function () {
    clearTimeout(debounce);
    debounce = setTimeout(injectButtons, 400);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  injectButtons();
  setInterval(injectButtons, 2000);

}, 3000);
