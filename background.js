let winId = null;
 
chrome.action.onClicked.addListener(async () => {
  await openTempliteWindow();
});
 
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "jiraFetch") {
    (async () => {
      try {
        const r = await fetch(message.url, message.opts);
        const body = await r.text();
        sendResponse({ ok: r.ok, status: r.status, body });
      } catch (err) {
        sendResponse({ ok: false, status: 0, body: "", error: String((err && err.message) || err) });
      }
    })();
    return true;
  }
  // Autenticação stateless: o login do Sumo não cria cookie/sessão (HTTP 200 sem
  // Set-Cookie), então a chave precisa ir em CADA requisição de busca.
  // Como o formato exato que a API aceita é desconhecido, envia a chave nas
  // formas mais comuns de uma vez (header padrão, variações e query param).
  async function buildAuthHeaders() {
    const headers = {};
    try {
      const st = await chrome.storage.local.get(["sumoAuthKeys", "sumoToken"]);
      const keys = st.sumoAuthKeys || {};
      const dev = keys.devAuthKey || "";
      const prod = keys.prodAuthKey || "";
      const key = st.sumoToken || dev || prod || "";
      if (key) {
        headers["Authorization"] = "Bearer " + key;
        headers["X-Auth-Key"] = key;
        headers["X-Api-Key"] = key;
        headers["Auth-Key"] = key;
        headers["X-Dev-Auth-Key"] = dev || key;
        headers["devAuthKey"] = dev || key;
      }
      if (prod) headers["X-Prod-Auth-Key"] = prod;
    } catch (e) {}
    return headers;
  }

  // Fetch direto do contexto da extensão (rápido quando os cookies são aceitos).
  // Envia X-XSRF-TOKEN lido via chrome.cookies (pega até cookies HttpOnly,
  // que document.cookie na aba não vê) + a chave de acesso no header.
  // Compacta o corpo cru do Sumo (logs OTLP enormes) para o que a UI usa.
  // Sem isso, o resultado (MBs) pode estourar o limite do resultado do
  // executeScript / a cota do storage.local e a busca "nunca termina".
  function compactSumoBody(url, body) {
    try {
      const d = JSON.parse(body);
      if (!Array.isArray(d)) return body;
      if (/\/utterance\?/.test(url)) {
        return JSON.stringify(d.map(function (item) { return compactUtteranceItem(item); }));
      }
      if (/\/detail\?/.test(url)) {
        // item duplo-função: serve ao 👁 (agentMessages) E à busca por
        // Conversation ID (o site usa /detail para a página /:server/conversation)
        return JSON.stringify(d.map(function (item) {
          return Object.assign(compactUtteranceItem(item), {
            requestId: String(deepFindField(item, /^requestId$/i, 0) || ''),
            agentMessages: compactEventList(item)
          });
        }));
      }
    } catch (e) {}
    return body;
  }
  function deepFindField(o, re, d) {
    if (d > 9 || o === null || o === undefined) return undefined;
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { return undefined; } }
    if (typeof o !== 'object') return undefined;
    for (const k in o) if (re.test(k) && typeof o[k] === 'string' && o[k].trim()) return o[k];
    for (const k in o) { const v = deepFindField(o[k], re, d + 1); if (v !== undefined) return v; }
    return undefined;
  }
  function compactUtteranceItem(item) {
    // no /utterance a frase vem em `utterance`; no /detail, em requestPage.nl
    const utt0 = deepFindField(item, /utterance|^intent$|^nl$|phrase|query/i, 0) || '';
    const mU = String(utt0).match(/^[a-zA-Z]{2,3}\(([\s\S]+)\)$/);
    let conv = deepFindField(item, /conversationId/i, 0) || '';
    if (!conv) {
      const m = JSON.stringify(item).match(/tr-\d{8}T\d{6}\.\d{3}Z-[a-zA-Z0-9_.\-]*/);
      conv = m ? m[0] : '';
    }
    const device = deepFindField(item, /^canType$/i, 0) || deepFindField(item, /^canTypeId$/i, 0) ||
      deepFindField(item, /^deviceModel$/i, 0) || deepFindField(item, /^svcId$/i, 0) ||
      deepFindField(item, /^deviceId$/i, 0) || '';
    return {
      conversationId: conv,
      intent: (mU ? mU[1] : String(utt0)).trim(),
      canType: String(device),
      timestamp: item.timestamp || item.messageTime || item.receiptTime || '',
      sourceName: item.sourceName || ''
    };
  }
  function collectAgentEvents(o, out, d) {
    if (d > 6 || o === null || o === undefined) return;
    if (typeof o === 'string') {
      if (o.length > 1 && (o.charAt(0) === '{' || o.charAt(0) === '[')) {
        try { collectAgentEvents(JSON.parse(o), out, d + 1); } catch (e) {}
      }
      return;
    }
    if (typeof o !== 'object') return;
    if (o.$type === 'AgentMessage' || o.$type === 'TtsResult') out.push(o);
    for (const k in o) collectAgentEvents(o[k], out, d + 1);
  }
  function compactEventList(item) {
    const evs = [];
    collectAgentEvents(item, evs, 0);
    return evs.map(function (ev) {
      let t = ev.text;
      if (typeof t === 'string') {
        try { const p = JSON.parse(t); t = (p && typeof p === 'object') ? p : { text: t }; }
        catch (e) { t = { text: t }; }
      }
      if (!t || typeof t !== 'object') return null;
      let text = '';
      if (Array.isArray(t.blocks)) {
        text = t.blocks.filter(function (b) { return b && b.type === 'Text'; })
          .map(function (b) { return typeof b.value === 'string' ? b.value : ''; }).join(' ').trim();
      }
      if (!text && t.textChannel) {
        if (typeof t.textChannel === 'string') text = t.textChannel;
        else if (t.textChannel.string) text = t.textChannel.string;
      }
      if (!text && typeof t.text === 'string') text = t.text;
      let speech = '';
      if (t.speechChannel) {
        if (typeof t.speechChannel === 'string') speech = t.speechChannel;
        else if (t.speechChannel.string) speech = t.speechChannel.string;
      }
      if (!speech && typeof ev.speech === 'string') speech = ev.speech;
      return (text || speech) ? { $type: ev.$type, text: text.trim(), speech: (speech || '').trim() } : null;
    }).filter(Boolean);
  }

  async function sumoDirectFetch(url) {
    try {
      const headers = { "Accept": "application/json" };
      try {
        if (chrome.cookies && chrome.cookies.getAll) {
          const ck = await chrome.cookies.getAll({ domain: "sumologic.bixbydev.com", name: "XSRF-TOKEN" });
          if (ck.length && ck[0].value) headers["X-XSRF-TOKEN"] = decodeURIComponent(ck[0].value);
        }
      } catch (e) {}
      Object.assign(headers, await buildAuthHeaders());
      const r = await fetch(url, {
        credentials: "include",
        headers: headers,
        signal: AbortSignal.timeout(180000)
      });
      const body = await r.text();
      return { ok: r.ok, status: r.status, body: compactSumoBody(url, body) };
    } catch (e) {
      return { ok: false, status: 0, body: "", error: String((e && e.message) || e) };
    }
  }

  // Executado DENTRO da aba do Sumo (mesma origem: cookies + XSRF garantidos)
  function sumoFetchInTab(fetchUrl, authHeaders, timeoutMs) {
    const xsrf = (document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || "";
    const headers = { "Accept": "application/json", "X-TempLite-Client": "1" };
    if (xsrf) headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrf);
    if (authHeaders && typeof authHeaders === "object") Object.assign(headers, authHeaders);
    try {
      const r = await0(fetchUrl, headers);
      return r;
    } catch (e) {
      return { ok: false, status: 0, body: "", error: String((e && e.message) || e) };
    }
    // cópias locais (funções do background não existem neste contexto):
    // compactam o corpo cru DENTRO da aba — o resultado do executeScript tem
    // limite de tamanho e o corpo cru dos logs é enorme (MBs)
    function deepFindFieldTab(o, re, d) {
      if (d > 9 || o === null || o === undefined) return undefined;
      if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { return undefined; } }
      if (typeof o !== 'object') return undefined;
      for (const k in o) if (re.test(k) && typeof o[k] === 'string' && o[k].trim()) return o[k];
      for (const k in o) { const v = deepFindFieldTab(o[k], re, d + 1); if (v !== undefined) return v; }
      return undefined;
    }
    function compactUtteranceItemTab(item) {
      // no /utterance a frase vem em `utterance`; no /detail, em requestPage.nl
      const utt0 = deepFindFieldTab(item, /utterance|^intent$|^nl$|phrase|query/i, 0) || '';
      const mU = String(utt0).match(/^[a-zA-Z]{2,3}\(([\s\S]+)\)$/);
      let conv = deepFindFieldTab(item, /conversationId/i, 0) || '';
      if (!conv) {
        const m = JSON.stringify(item).match(/tr-\d{8}T\d{6}\.\d{3}Z-[a-zA-Z0-9_.\-]*/);
        conv = m ? m[0] : '';
      }
      const device = deepFindFieldTab(item, /^canType$/i, 0) || deepFindFieldTab(item, /^canTypeId$/i, 0) ||
        deepFindFieldTab(item, /^deviceModel$/i, 0) || deepFindFieldTab(item, /^svcId$/i, 0) ||
        deepFindFieldTab(item, /^deviceId$/i, 0) || '';
      return {
        conversationId: conv,
        intent: (mU ? mU[1] : String(utt0)).trim(),
        canType: String(device),
        timestamp: item.timestamp || item.messageTime || item.receiptTime || '',
        sourceName: item.sourceName || ''
      };
    }
    function collectAgentEventsTab(o, out, d) {
      if (d > 6 || o === null || o === undefined) return;
      if (typeof o === 'string') {
        if (o.length > 1 && (o.charAt(0) === '{' || o.charAt(0) === '[')) {
          try { collectAgentEventsTab(JSON.parse(o), out, d + 1); } catch (e) {}
        }
        return;
      }
      if (typeof o !== 'object') return;
      if (o.$type === 'AgentMessage' || o.$type === 'TtsResult') out.push(o);
      for (const k in o) collectAgentEventsTab(o[k], out, d + 1);
    }
    function compactEventListTab(item) {
      const evs = [];
      collectAgentEventsTab(item, evs, 0);
      return evs.map(function (ev) {
        let t = ev.text;
        if (typeof t === 'string') {
          try { const p = JSON.parse(t); t = (p && typeof p === 'object') ? p : { text: t }; }
          catch (e) { t = { text: t }; }
        }
        if (!t || typeof t !== 'object') return null;
        let text = '';
        if (Array.isArray(t.blocks)) {
          text = t.blocks.filter(function (b) { return b && b.type === 'Text'; })
            .map(function (b) { return typeof b.value === 'string' ? b.value : ''; }).join(' ').trim();
        }
        if (!text && t.textChannel) {
          if (typeof t.textChannel === 'string') text = t.textChannel;
          else if (t.textChannel.string) text = t.textChannel.string;
        }
        if (!text && typeof t.text === 'string') text = t.text;
        let speech = '';
        if (t.speechChannel) {
          if (typeof t.speechChannel === 'string') speech = t.speechChannel;
          else if (t.speechChannel.string) speech = t.speechChannel.string;
        }
        if (!speech && typeof ev.speech === 'string') speech = ev.speech;
        return (text || speech) ? { $type: ev.$type, text: text.trim(), speech: (speech || '').trim() } : null;
      }).filter(Boolean);
    }
    function compactBodyTab(u, body) {
      try {
        const d = JSON.parse(body);
        if (!Array.isArray(d)) return body;
        if (/\/utterance\?/.test(u)) return JSON.stringify(d.map(function (item) { return compactUtteranceItemTab(item); }));
        if (/\/detail\?/.test(u)) {
          // igual ao compactSumoBody: item com dados do request + agentMessages
          return JSON.stringify(d.map(function (item) {
            return Object.assign(compactUtteranceItemTab(item), {
              requestId: String(deepFindFieldTab(item, /^requestId$/i, 0) || ''),
              agentMessages: compactEventListTab(item)
            });
          }));
        }
      } catch (e) {}
      return body;
    }
    async function await0(u, h) {
      const r = await fetch(u, {
        credentials: "same-origin",
        headers: h,
        signal: AbortSignal.timeout(timeoutMs || 12000)
      });
      const body = await r.text();
      return {
        ok: r.ok,
        status: r.status,
        body: compactBodyTab(u, body),
        href: location.href.slice(0, 120)
      };
    }
  }

  // Aceita array no nível raiz OU array embrulhado em objeto (ex.: {"results":[...]}).
  // Se vier embrulhado, devolve o body reescrito como o array puro.
  function extractArray(r) {
    if (!r || !r.ok) return null;
    try {
      const data = JSON.parse(r.body);
      if (Array.isArray(data)) return data;
      if (data && typeof data === "object") {
        const arr = Object.values(data).find(function (v) { return Array.isArray(v); });
        if (arr) return arr;
      }
    } catch (e) {}
    return null;
  }

  function isSumoJson(r) {
    return !!extractArray(r);
  }

  // Espera a aba terminar de carregar (até timeout ms). Devolve a aba ou null.
  async function waitTabComplete(tabId, timeout) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try {
        const t = await chrome.tabs.get(tabId);
        if (t.status === "complete" && !t.discarded && !t.frozen) return t;
      } catch (e) { return null; }
      await new Promise(function (res) { setTimeout(res, 500); });
    }
    return null;
  }

  // Tenta a busca em cada aba saudável (contexto idêntico ao do site)
  async function tryTabs(tabs, url, authHeaders) {
    let tentativa = null;
    for (const tab of tabs.slice(0, 2)) {
      const inj = await Promise.race([
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: sumoFetchInTab,
          args: [url, authHeaders, 120000]
        }),
        new Promise(function (res) { setTimeout(function () { res(null); }, 180000); })
      ]);
      const res = (inj && inj[0] && inj[0].result)
        ? inj[0].result
        : { ok: false, status: -2, body: "", error: "aba do Sumo sem resposta (180s)" };
      res.via = 'aba: ' + String(res.href || tab.url || '').slice(0, 80);
      if (isSumoJson(res)) return res;
      tentativa = res;
    }
    return tentativa;
  }

  // Busca completa; o resultado é entregue via chrome.storage (sem canal de
  // mensagens aberto — o service worker pode até ser reciclado sem quebrar a UI)
  async function runSumoSearch(url, requestId) {
    const keepAlive = setInterval(function () { chrome.runtime.getPlatformInfo(function () {}); }, 15000);
    const t0 = Date.now();
    const authHeaders = await buildAuthHeaders();
    let r;
    let via = 'direto';
    try {
      // 1) PRIMEIRO pela aba do Sumo — é o MESMO contexto em que a busca no site
      //    funciona (mesmos cookies, mesma origem). Se o site busca bem, aqui também.
      let tabs = await chrome.tabs.query({ url: "https://sumologic.bixbydev.com/*" });
      const saudaveis = tabs.filter(function (t) { return !t.discarded && !t.frozen && t.status === "complete"; });
      if (saudaveis.length) {
        via = 'aba-do-sumo';
        r = await tryTabs(saudaveis, url, authHeaders);
      }
      // 2) sem aba saudável: recarrega (ou cria) e tenta na mesma rodada
      if (!isSumoJson(r)) {
        if (tabs.length) {
          await chrome.tabs.update(tabs[0].id, { active: true }).catch(function () {});
          await chrome.tabs.reload(tabs[0].id).catch(function () {});
          const t = await waitTabComplete(tabs[0].id, 30000);
          if (t) { via = 'aba-do-sumo'; r = await tryTabs([t], url, authHeaders); }
          if (!isSumoJson(r)) r = r || { ok: false, status: -3, body: "", error: "tab-suspended" };
        } else {
          const created = await chrome.tabs.create({ url: "https://sumologic.bixbydev.com/", active: true });
          const t = await waitTabComplete(created.id, 30000);
          if (t) { via = 'aba-do-sumo'; r = await tryTabs([t], url, authHeaders); }
          if (!isSumoJson(r)) r = r || { ok: false, status: -1, body: "", error: "no-tab" };
        }
      }
      // 3) fallback: direto do contexto da extensão
      if (!isSumoJson(r)) {
        const prev = r;
        via = 'direto';
        r = await sumoDirectFetch(url);
        if (!isSumoJson(r)) {
          r.tabStatus = prev && prev.status;
          r.tabVia = prev && prev.via;
        }
      }
    } catch (e) {
      r = { ok: false, status: -2, body: "", error: String((e && e.message) || e) };
    } finally {
      clearInterval(keepAlive);
    }
    if (r) r.elapsedSec = ((Date.now() - t0) / 1000).toFixed(1);
    // se o array veio embrulhado em objeto, reescreve o body como array puro
    const arr = extractArray(r);
    if (arr) r.body = JSON.stringify(arr);
    await chrome.storage.local.set({
      sumoSearchResult: {
        requestId: requestId,
        via: via,
        ok: r.ok, status: r.status, body: r.body, error: r.error || "",
        href: r.href || "",
        tabStatus: (r.tabStatus === undefined ? "" : r.tabStatus)
      }
    }).catch(function (e) {
      // se gravar falhou (ex.: cota), grava um erro PEQUENO para o popup não esperar para sempre
      return chrome.storage.local.set({
        sumoSearchResult: { requestId: requestId, via: via, ok: false, status: -5, body: '', error: 'falha ao gravar o resultado: ' + String((e && e.message) || e) }
      }).catch(function () {});
    });
  }

  if (message.action === "sumoSearch") {
    // responde NA HORA (sem canal assíncrono); resultado chega via storage
    sendResponse({ started: true });
    runSumoSearch(message.url, message.requestId);
    return;
  }
  // POST executado DENTRO da aba do Sumo (mesma origem: cookies + XSRF)
  function sumoPostInTab(fetchUrl, bodyJson) {
    const xsrf = (document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1] || "";
    const headers = { "Accept": "application/json", "Content-Type": "application/json" };
    if (xsrf) headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrf);
    try {
      return await1(fetchUrl, headers, bodyJson);
    } catch (e) {
      return Promise.resolve({ ok: false, status: 0, body: "", error: String((e && e.message) || e) });
    }
    async function await1(u, h, b) {
      const r = await fetch(u, {
        method: "POST",
        credentials: "same-origin",
        headers: h,
        body: b,
        signal: AbortSignal.timeout(20000)
      });
      return { ok: r.ok, status: r.status, body: await r.text() };
    }
  }

  if (message.action === "sumoDetail") {
    // Busca o detail da conversa (contém os eventos AgentMessage = resposta da Bixby).
    // Mesma mecânica da busca: primeiro DENTRO da aba (mesmos cookies do site),
    // depois fallback direto do contexto da extensão.
    (async () => {
      const url = String(message.url || "");
      let r = null;
      try {
        const tabs = await chrome.tabs.query({ url: "https://sumologic.bixbydev.com/*" });
        const saudaveis = tabs.filter(function (t) { return !t.discarded && !t.frozen && t.status === "complete"; });
        for (const tab of saudaveis.slice(0, 2)) {
          try {
            const inj = await Promise.race([
              chrome.scripting.executeScript({ target: { tabId: tab.id }, func: sumoFetchInTab, args: [url, {}] }),
              new Promise(function (res) { setTimeout(function () { res(null); }, 30000); })
            ]);
            if (inj && inj[0] && inj[0].result) {
              r = inj[0].result;
              if (r.ok) break;
            }
          } catch (e) {}
        }
      } catch (e) {}
      if (!r || !r.ok) {
        try {
          const resp = await fetch(url, {
            credentials: "include",
            headers: { "Accept": "application/json" },
            signal: AbortSignal.timeout(30000)
          });
          r = { ok: resp.ok, status: resp.status, body: await resp.text() };
        } catch (e) {
          r = r || { ok: false, status: 0, body: "", error: String((e && e.message) || e) };
        }
      }
      sendResponse(r);
    })();
    return true;
  }
  if (message.action === "sumoLogin") {
    (async () => {
      const bodyJson = JSON.stringify(message.keys || {});
      // limpa cookies caseiros de versões anteriores (podem conflitar com os
      // cookies que o servidor grava na resposta)
      try {
        if (chrome.cookies && chrome.cookies.remove) {
          await chrome.cookies.remove({ url: "https://sumologic.bixbydev.com/", name: "devAuthKey" }).catch(function () {});
          await chrome.cookies.remove({ url: "https://sumologic.bixbydev.com/", name: "prodAuthKey" }).catch(function () {});
        }
      } catch (e) {}
      let r = null;
      // 1) POST DENTRO da aba do Sumo — replica EXATAMENTE o site (same-origin,
      //    sessão SSO + XSRF). O frontend do Sumo guarda as chaves em COOKIES
      //    criados por esse POST, então o contexto certo é essencial.
      try {
        const tabs = await chrome.tabs.query({ url: "https://sumologic.bixbydev.com/*" });
        const saudaveis = tabs.filter(function (t) { return !t.discarded && !t.frozen && t.status === "complete"; });
        if (saudaveis.length) {
          const inj = await chrome.scripting.executeScript({
            target: { tabId: saudaveis[0].id },
            func: sumoPostInTab,
            args: ["https://sumologic.bixbydev.com/api/auth", bodyJson]
          });
          if (inj && inj[0] && inj[0].result) r = inj[0].result;
        }
      } catch (e) {}
      // 2) fallback: POST direto do contexto da extensão
      if (!r || !r.ok) {
        try {
          const resp = await fetch("https://sumologic.bixbydev.com/api/auth", {
            method: "POST",
            credentials: "include",
            headers: { "Accept": "application/json", "Content-Type": "application/json" },
            body: bodyJson,
            signal: AbortSignal.timeout(20000)
          });
          r = { ok: resp.ok, status: resp.status, body: await resp.text() };
        } catch (e) {
          r = { ok: false, status: 0, body: "", error: String((e && e.message) || e) };
        }
      }
      // autenticação stateless: procura um token de sessão no corpo da resposta
      // e guarda os nomes dos campos retornados (para o diagnóstico da UI)
      try {
        const j = JSON.parse(r.body);
        if (j && typeof j === "object" && !Array.isArray(j)) {
          r.fieldNames = Object.keys(j);
          for (const [k, v] of Object.entries(j)) {
            if (typeof v === "string" && v.length > 8 &&
                /token|session|jwt|bearer/i.test(k) && !/authkey/i.test(k)) {
              await chrome.storage.local.set({ sumoToken: v });
              r.tokenDetected = k;
              break;
            }
          }
        }
      } catch (e) {}
      // ATENÇÃO: não criamos cookies caseiros aqui — o servidor grava o(s)
      // cookie(s) de chave na resposta do POST /api/auth e sobrescrever com
      // valores brutos quebra a autenticação das buscas.
      sendResponse(r);
    })();
    return true;
  }
  if (message.action === "sumoOpenLogin") {
    // abre/ativa a aba do Sumo (ou da tela de login SSO) para o usuário
    // entrar com a Samsung Account — sem isso o registro das chaves falha
    (async () => {
      try {
        let tabs = await chrome.tabs.query({ url: ["https://sumologic.bixbydev.com/*", "https://bixbydev.com/*"] });
        let tab = tabs[0];
        if (!tab) {
          tab = await chrome.tabs.create({ url: "https://sumologic.bixbydev.com/", active: true });
        } else {
          await chrome.tabs.update(tab.id, { active: true }).catch(function () {});
        }
        try { await chrome.windows.update(tab.windowId, { focused: true }); } catch (e) {}
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, error: String((e && e.message) || e) });
      }
    })();
    return true;
  }
  if (message.action === "openTemplite") {
    openTempliteWindow(new URLSearchParams(message.payload || {}).toString());
  }
});
 
async function openTempliteWindow(params = "") {
  if (winId) {
    try {
      await chrome.windows.update(winId, { focused: true });
      if (params) {
        const [tab] = await chrome.tabs.query({ windowId: winId });
        if (tab && tab.id != null) {
          chrome.tabs.update(tab.id, { url: `main.html?${params}` });
        }
      }
      return;
    } catch {
      winId = null;
    }
  }
 
  const { templiteBounds } = await chrome.storage.local.get("templiteBounds");
  // Só reaproveita a posição salva se ela for válida (evita janela abrir fora da tela)
  const boundsOk =
    templiteBounds &&
    typeof templiteBounds.left === "number" && templiteBounds.left >= 0 &&
    typeof templiteBounds.top === "number" && templiteBounds.top >= 0 &&
    typeof templiteBounds.width === "number" && templiteBounds.width >= 300 &&
    typeof templiteBounds.height === "number" && templiteBounds.height >= 300;
  // Sem left/top: o navegador centraliza a janela na tela (funciona em qualquer monitor)
  const createOpts = {
    url: `main.html${params ? "?" + params : ""}`,
    type: "popup",
    focused: true,
    width: 750,
    height: 760,
    ...(boundsOk ? templiteBounds : {})
  };
 
  const win = await chrome.windows.create(createOpts);
  winId = win.id;
 
  const onRemoved = (id) => {
    if (id === winId) {
      winId = null;
      chrome.windows.onRemoved.removeListener(onRemoved);
    }
  };
  chrome.windows.onRemoved.addListener(onRemoved);
 
  if (chrome.windows.onBoundsChanged) {
    const onBoundsChanged = async (id) => {
      if (id !== winId) return;
      try {
        const w = await chrome.windows.get(winId);
        if (w.state === "normal") {
          await chrome.storage.local.set({
            templiteBounds: {
              left: w.left,
              top: w.top,
              width: w.width,
              height: w.height
            }
          });
        }
      } catch {
        winId = null;
      }
    };
    chrome.windows.onBoundsChanged.addListener(onBoundsChanged);
  }
}