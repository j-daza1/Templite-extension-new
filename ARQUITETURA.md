# 🏗️ Arquitetura e funcionamento da TempLite

Documento para quem vai ler, auditar ou dar manutenção no código. Explica como
a extensão funciona, por que cada decisão foi tomada e como os dados fluem.

## Visão geral

Extensão Chrome **Manifest V3** com 4 peças que trabalham juntas:

```
┌─────────────────────────────────────────────────────────┐
│ background.js (service worker)                          │
│ → o "cozinheiro": faz TODAS as chamadas de rede         │
│   (Jira e Sumo) e gerencia a janela da extensão         │
└──────────┬──────────────────────┬───────────────────────┘
           │ chrome.runtime       │ chrome.scripting /
           │ .sendMessage         │ chrome.tabs
┌──────────▼──────────┐  ┌────────▼──────────────────────┐
│ Janela da TempLite  │  │ Content scripts               │
│ (main.html +        │  │ (injetados nas páginas do     │
│ sumo-paste.js +     │  │ Jira, PLM, Log Tool e Sumo)   │
│ index-modal.js)     │  │ → injetam botões e capturam   │
│ → UI que o usuário  │  │   dados das linhas            │
│   vê                │  └───────────────────────────────┘
└─────────────────────┘
```

**Princípio central**: a UI (janela) nunca fala direto com a rede — ela pede ao
service worker via `chrome.runtime.sendMessage`, e o worker responde na hora
(`{started: true}`) e entrega o resultado depois via `chrome.storage` (padrão
usado porque o canal de mensagens do MV3 cai quando o service worker adormece).

## Os 3 fluxos principais

### 1. Registro de bug no Jira (`jiraFetch`)

- O formulário (bundle React em `index-modal.js`) coleta os campos
- O worker chama a API REST do Jira usando o token que o usuário configura em
  Opções (fica no `chrome.storage.sync`)
- Cria a issue com todos os campos customizados do projeto (Severity,
  Occurrence Frequency, Phase Step, Reproduction Steps, Priority...) e devolve
  o link

### 2. Busca no Sumo Explorer (`sumoSearch`)

Quando o usuário busca, o worker tenta **em cascata**:

1. **Aba do Sumo já aberta**: injeta uma função via `chrome.scripting.executeScript`
   que faz o fetch **dentro da aba** — usa os cookies/XSRF da própria sessão do
   site, então autentica exatamente como o site autentica
2. **Aba suspensa**: recarrega e tenta de novo
3. **Sem aba**: abre uma automaticamente
4. **Fallback direto**: fetch do contexto da extensão com cookies + a chave de
   acesso do usuário (registrada via POST no `/api/auth` do Sumo)

Dois detalhes importantes de engenharia:

- **Endpoint correto por tipo de busca**: frase/Request ID vão para `/utterance`
  (com todos os parâmetros, inclusive os vazios — igual o frontend do site);
  **Conversation ID** vai para `/detail` (o mesmo endpoint do detalhe da
  conversa). Replicado do bundle do site oficial do Sumo
- **Compactação da resposta**: o `/utterance` retorna logs brutos OTLP de
  **vários MB**. A função `compactBodyTab` compacta **dentro da aba**, antes dos
  dados cruzarem a fronteira do `executeScript`/`storage` — só os campos usados
  pela UI (conversationId, utterance, device, timestamp, requestId +
  agentMessages) atravessam. Sem isso, a resposta estourava limites e a busca
  "nunca terminava"

### 3. Resposta da Bixby (`sumoDetail`)

- Endpoint `/detail?conversationId=...` → o compactador extrai os eventos
  `$type === 'AgentMessage'` → a UI mostra 🤖 texto e 🗣 fala

## Segurança e privacidade

| Pergunta | Resposta |
|---|---|
| **Para onde vão os dados?** | Só para onde o usuário já tem acesso: API do Jira corporativa e Sumo Explorer interno (`sumologic.bixbydev.com`). Zero telemetria, zero servidores externos, zero analytics |
| **Onde ficam as credenciais?** | Token do Jira: `chrome.storage.sync`; chaves do Sumo: `chrome.storage.local`. **Nada é versionado no repositório** — o código não contém nenhuma credencial |
| **Por que a permissão `cookies`?** | Para ler o cookie `XSRF-TOKEN` do domínio `bixbydev.com` e autenticar o fallback direto no Sumo. Restrita ao domínio da API que a extensão usa |
| **Por que `scripting`/`activeTab`/`tabs`?** | `scripting` + `host_permissions` injetam os botões no Jira/PLM/Sumo e executam a busca dentro da aba (mesma origem = mesma autenticação). `tabs.query` filtra só abas `sumologic.bixbydev.com/*` |
| **Por que rodar código na página do Sumo?** | É o mesmo modelo do próprio site: a busca roda na sessão logada do usuário, sem a extensão armazenar senhas |
| **Permissões mínimas?** | Sim — `webRequest` e `declarativeNetRequest` (diagnóstico) foram removidas. A lista atual (`storage, clipboardWrite, windows, activeTab, scripting, cookies`) é o mínimo para as 4 funções |

## Limitações conhecidas / próximos passos

- `sumo-paste.js` manipula DOM com template strings e `innerHTML` — funciona,
  mas um framework pequeno ou templates clonados seria mais defensivo (o
  formulário é React)
- Sem testes automatizados (existe um mock em `test/mock-sumo.html` para teste
  manual)
- Os endpoints do Sumo foram descobertos por engenharia reversa do bundle do
  site — se a API mudar, quebra (mitigado pelo fallback em cascata)
- Melhorias de usabilidade já mapeadas: persistir o último resultado da busca,
  lembrar Search by/Time range, destacar os campos preenchidos no formulário,
  abas/accordion para separar busca e formulário

## Resumo em uma frase

> Extensão interna MV3 que automatiza o registro de bugs da Bixby: o usuário
> cola uma frase/ID, a extensão busca a conversa no Sumo usando a própria
> sessão do navegador (compactando respostas de MBs para KBs no processo),
> preenche o formulário, mostra a resposta da Bixby e cria a issue no Jira via
> API — tudo com dados do usuário apenas no navegador dele e comunicação
> restrita aos serviços internos Samsung.