# TempLite — Extensão Chrome para registro de issues no Jira

Extensão que automatiza o registro de bugs no Jira (projeto BXBNG, tipo "Story Bug"): gera o template do bug e cria a issue automaticamente via API REST do Jira, com todos os campos customizados (Severity, Occurrence Frequency, Phase Step, Reproduction Steps, Priority etc.).

## Instalação (primeira vez)

1. Clone o repositório (ou baixe o zip e extraia) em uma **pasta fixa** do computador — a pasta não pode ser apagada depois
2. Abra o Chrome e acesse `chrome://extensions`
3. Ative o **Modo do desenvolvedor** (canto superior direito)
4. Clique em **Carregar sem compactação** (Load unpacked) e selecione a pasta `Extension`
5. Fixe a extensão na barra: ícone de puzzle → 📌 TempLite

## Atualização (quando sair versão nova)

1. `git pull` dentro da pasta do repositório
2. `chrome://extensions` → TempLite → botão **⟳ (Recarregar)**

## Configuração do token do Jira (uma vez por usuário)

1. Clique com o botão direito no ícone da TempLite → **Opções**
2. Cole seu **token do Jira** e clique em **Save**

> O token fica salvo apenas no seu navegador (`chrome.storage.sync`) — nunca é versionado no repositório.

## Uso

1. Na página do Jira (Zephyr) ou do Log Tool, clique no botão **TempLite**
2. Preencha o formulário (device — seleção única, agent/function, utterance, severity, priority, story/task etc.)
3. Marque **Create Issue** (opcional) e clique em **Gerar Template**
4. O template é copiado para a área de transferência e a issue é criada no Jira — o link abre automaticamente

## Solução de problemas

| Sintoma | O que fazer |
|---|---|
| Aviso "createmeta do Jira indisponível" | Verifique o token (Opções da extensão) e a permissão de acesso ao site (chrome://extensions → TempLite → Detalhes → Acesso ao site) |
| Aviso "campos ... NAO foram preenchidos" | A mensagem traz o erro exato do Jira entre colchetes. Se for "not on the appropriate screen", é configuração do projeto no Jira (abrir chamado com o admin) |
| Botão TempLite não aparece na página | Recarregue a extensão e a página; confira se o site está na lista de `content_scripts` do `manifest.json` |
| Falha de conexão | O `background.js` faz as chamadas à API do Jira; verifique se o Chrome está na rede corporativa/VPN |

## Estrutura do projeto

```
manifest.json       # Configuração da extensão (Manifest V3)
background.js       # Service worker: proxy das chamadas à API do Jira (jiraFetch)
content-script.js   # Injeta o botão TempLite nas páginas do Jira/Log Tool
index-modal.js      # UI do modal (React, bundle) + lógica de criação da issue
index-scoped.css    # Estilos do modal
main.html           # Página do popup/janela
options.html/js     # Página de configuração do token
agents_report.json  # Lista de agents/functions do Bixby (para os selects)
```
