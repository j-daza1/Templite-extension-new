# TempLite — Extensão Chrome para registro de issues no Jira

Extensão que automatiza o registro de bugs no Jira (projeto BXBNG, tipo "Story Bug"): gera o template do bug e cria a issue automaticamente via API REST do Jira, com todos os campos customizados (Severity, Occurrence Frequency, Phase Step, Reproduction Steps, Priority etc.).

> 📦 **Vai instalar ou usar?** → leia o **[GUIA-INSTALACAO.md](GUIA-INSTALACAO.md)** (passo a passo completo para o time)
> 🏗️ **Vai ler ou dar manutenção no código?** → leia o **[ARQUITETURA.md](ARQUITETURA.md)** (fluxos, segurança, privacidade)

## 📜 A história da TempLite

A TempLite nasceu de um incômodo simples: registrar um bug da Bixby no Jira
exigia preencher **à mão** sempre os mesmos campos — device, agent/function,
utterance, severity, priority, reproduction steps... — copiando e colando
informações espalhadas entre o Log Tool, o Sumo e o Jira. Era lento, sujeito a
erro e a todo momento a gente se pegava pensando: "isso podia ser automático".

**A primeira versão** era só isso: um formulário que montava o template do bug
formatado e copiava para a área de transferência. Mesmo assim, já economizava
vários minutos por issue — e o formulário passou a ser usado pelo time no dia
a dia.

**A partir daí, cada iteração atacou o próximo gargalo do fluxo:**

- **Criação direta da issue** — deixou de ser só template: a extensão passou a
  chamar a API REST do Jira e criar a issue de verdade, com todos os campos
  customizados do projeto (Severity, Occurrence Frequency, Phase Step...),
  abrindo o link pronto ao final.
- **Preenchimento a partir da fonte** — surgiram os botões injetados no
  **Jira**, no **PLM** e no **Bixby Log Tool**: em vez de copiar conversation
  ID e utterance à mão, um clique exporta a linha direto para o formulário.
- **Integração com o Sumo** — veio a pergunta óbvia: "por que preciso abrir o
  Sumo para achar a conversa?". Primeiro a extensão passou a extrair dados das
  páginas do Sumo Explorer; e depois o passo natural: **o Sumo dentro da
  TempLite**.

**Hoje (v3.1)**, a TempLite é praticamente a jornada completa do registro de um
bug de Bixby em uma janela só: você cola a **frase**, o **Conversation ID** ou
o **Request ID**, a busca roda no Sumo Explorer na sessão do seu navegador, a
lista de conversas aparece com **device** e **horário**, um clique preenche o
formulário, o botão **👁** mostra a **resposta da Bixby** (o que apareceu na
tela e o que ela falou) — e a issue é criada no Jira com tudo preenchido.

O que começou como um copiador de template virou uma ferramenta de busca,
conferência e registro — construída a partir de problemas reais do time, um
gargalo de cada vez. E deve continuar assim. 🚀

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

## Uso no Sumo Explorer (busca dentro do TempLite)

A janela do TempLite tem um **Sumo Explorer** integrado — não precisa abrir o site do Sumo separadamente:

1. Cole no campo de pesquisa a **frase**, um **Conversation ID** (`tr-...`) ou um **Request ID** (13 dígitos) — o tipo de busca é detectado automaticamente (ou escolha no painel **Advanced**: tipo de busca + faixa de tempo, igual ao site)
2. Clique em **Buscar** — a extensão executa a busca na sessão do navegador (abre/reaproveita uma aba do Sumo automaticamente) e lista os resultados com **device 📱**, **hora 🕐** e Conversation ID
3. Clique num resultado → **Utterance** e **Conversation ID** são preenchidos no formulário automaticamente
4. O botão **👁** num resultado mostra a **resposta da Bixby** naquela conversa (🤖 texto / 🗣 fala)

> Busca por frase usa a janela de tempo escolhida (padrão: última hora); busca por Conversation ID consulta a conversa inteira pelo endpoint `detail`, como no site.

### Login do Sumo (uma vez por sessão)

A busca usa a sessão SSO (Samsung Account) do navegador. Se der **HTTP 401**:

1. Clique em **1. Entrar no site (Samsung Account)** e faça o login
2. Em **Login do Sumo (chaves de acesso)**, cole a **Dev Auth Key** e clique em **2b. Registrar a chave no Sumo**
3. Busque de novo — o TempLite também tenta refazer o login sozinho com a chave salva

O ✕ dentro do campo de pesquisa limpa a frase e os resultados (Esc também funciona).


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
background.js       # Service worker: proxy das chamadas à API do Jira (jiraFetch) + buscas no Sumo (sumoSearch/sumoDetail/sumoLogin)
content-script.js   # Injeta o botão TempLite nas páginas do Jira/Log Tool
content-script-sumo.js # Extrai conversationId/utterance das linhas de resultado do Sumo Explorer
sumo-paste.js       # Sumo Explorer integrado na janela do TempLite (busca, resultados, preenchimento do formulário)
test/mock-sumo.html # Página mock do Sumo para teste local (127.0.0.1:5000)
index-modal.js      # UI do modal (React, bundle) + lógica de criação da issue
index-scoped.css    # Estilos do modal
main.html           # Página do popup/janela
options.html/js     # Página de configuração do token
agents_report.json  # Lista de agents/functions do Bixby (para os selects)
```
