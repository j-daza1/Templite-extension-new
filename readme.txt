
## 📌 O que é a TempLite?

É uma extensão do navegador que ajuda a **registrar issues da Bixby**.
Com ela você pode:

- Abrir um formulário de registro clicando no ícone da extensão;
- Usar um botão "TempLite" direto nas páginas do **Jira** e do **PLM**;
- Exportar dados de conversas do **Bixby Log Tool** (conversation ID + utterance)
  direto para o formulário, sem digitar nada;
- **Buscar no Sumo Explorer dentro da própria TempLite**: cola a frase, o
  Conversation ID ou o Request ID e a lista de conversas aparece pronta para
  preencher o formulário — com device, horário e a resposta da Bixby.

---

# PARTE 1 — Baixar a TempLite

Escolha **uma** das duas formas abaixo.

## Opção A — Com Git instalado (recomendado: atualiza fácil)

1. Abra o **Prompt de Comando** ou o **PowerShell**.
2. Navegue até a pasta onde quer guardar o projeto (ex.: `cd C:\Ferramentas`).
3. Clone o repositório:
   ```
   git clone https://github.com/j-daza1/Templite-extension-new.git
   ```
   (com acesso por SSH, use a URL SSH do repositório)
4. Ao final, entre na pasta `Templite-extension-new` e depois na subpasta
   `Extension` — é lá que está o `manifest.json`.

> Para atualizar depois: entre na pasta do repositório e rode `git pull`.

## Opção B — Baixar o ZIP do GitHub (sem Git)

1. Abra a página do repositório:
   `https://github.com/j-daza1/Templite-extension-new`
2. Clique no botão verde **`<> Code`** → **`Download ZIP`**.
3. Extraia o ZIP: **botão direito** → **"Extrair Tudo..."** → **Extrair**.
4. Entre na pasta extraída, depois na pasta `Extension`, até ver os arquivos
   da extensão — incluindo o **`manifest.json`** e o ícone **`TempLite.png`**.

> ⚠️ **ATENÇÃO — passo muito importante:**
> Às vezes o ZIP cria uma pasta dentro de outra pasta
> (ex.: `Extraídos\Templite-extension-new-main\Templite-extension-new-main\...`).
> Você precisa da pasta que **contém o `manifest.json`
> diretamente dentro dela**. Anote esse caminho — vai usar na Parte 2.

> ⚠️ **A pasta não pode ser apagada** depois de instalada — o Chrome carrega a
> extensão diretamente dela. Escolha um lugar fixo (ex.: `C:\Ferramentas\Templite`).

---

# PARTE 2 — Instalar a extensão no navegador

### Passo 2.1 — Abra o gerenciador de extensões
1. Abra o navegador **Google Chrome** (ou **Edge**).
2. Clique na barra de endereço (onde você digita os sites), apague o que
   estiver lá e digite exatamente:
   ```
   chrome://extensions
   ```
   (No Edge, digite `edge://extensions`)
3. Pressione **Enter**.

### Passo 2.2 — Ative o "Modo do desenvolvedor"
1. Na tela de extensões, procure o botão/switch chamado
   **"Modo do desenvolvedor"** (em inglês: *Developer mode*).
   Ele fica no **canto superior direito** da página.
2. Clique nele para **ativar** (o switch fica azul/verde).

### Passo 2.3 — Clique em "Carregar sem compactação"
1. Com o modo desenvolvedor ativo, vão aparecer **3 botões novos** no topo:
   - "Carregar sem compactação" (*Load unpacked*)
   - "Empacotar extensão" (*Pack extension*)
   - "Atualizar" (*Update*)
2. Clique em **"Carregar sem compactação"**.

### Passo 2.4 — Selecione a pasta do projeto
1. Uma janela do Windows vai abrir pedindo para escolher uma pasta.
2. Navegue até a pasta que você extraiu na **Parte 1** — aquela que contém o
   arquivo **`manifest.json`** diretamente dentro.
3. Selecione a pasta e clique em **"Selecionar pasta"**.

### Passo 2.5 — Confirme que instalou ✅
- A **TempLite** vai aparecer como um cartão na lista de extensões.
- Se aparecer algum **erro em vermelho**, verifique se você selecionou a pasta
  certa (a que tem o `manifest.json` dentro), remova a extensão
  (botão "Remover") e refaça os passos 2.3 a 2.5.

### Passo 2.6 — Fixe o ícone na barra do navegador (recomendado)
1. No canto superior direito do navegador, clique no ícone de
   **"peça de quebra-cabeça"** 🧩.
2. Na lista que abrir, localize **TempLite**.
3. Clique no **pin 📌** ao lado do nome dela.
4. O ícone da TempLite agora aparece fixo na barra do navegador.

---

# PARTE 3 — Configurações de primeira vez (uma vez por pessoa)

## 3.A — Token do Jira (para criar issues automaticamente)

1. Clique com o **botão direito** no ícone da TempLite → **Opções**
   (ou `chrome://extensions` → TempLite → **Detalhes** → **Opções da extensão**).
2. Cole seu **API Token** do Jira e clique em **Save**.
3. A mensagem **"Saved!"** confirma que foi gravado.

> O token fica salvo apenas no seu navegador — nada é versionado ou enviado para fora.

## 3.B — Login do Sumo (para a busca no Sumo Explorer)

A busca no Sumo usa a sessão SSO (Samsung Account) do **seu** navegador:

1. Na janela da TempLite, abra o painel **Login do Sumo (chaves de acesso)**.
2. Clique em **1. Entrar no site (Samsung Account)** e faça o login no site do Sumo.
3. Cole a sua **Dev Auth Key** e clique em **2b. Registrar a chave no Sumo**.
4. Pronto — a busca já funciona. Se um dia der **HTTP 401**, refaça esses passos
   (a TempLite também tenta refazer o login sozinha com a chave salva).

> Cada pessoa faz isso **uma vez no seu próprio computador**. Nada disso
> viaja com o código.

---

# PARTE 4 — Como usar no dia a dia

### ✅ Modo 1 — Pelo ícone da extensão
1. Clique no **ícone da TempLite** na barra do navegador.
2. Uma **janela com o formulário** será aberta.
3. A posição e o tamanho dessa janela são **memorizados** para as próximas vezes.

### ✅ Modo 2 — Botão dentro do Jira ou PLM
1. Abra uma página do **Jira** (`jira-la.secext.samsung.net`) ou do
   **PLM** (`splm.sec.samsung.net`).
2. **Aguarde ~5 segundos** depois da página carregar (o botão é injetado
   automaticamente).
3. Clique no botão **"TempLite 🐛"** que aparece no topo da página.
4. O modal de registro abre direto na página.

### ✅ Modo 3 — Buscar a conversa no Sumo Explorer (dentro da TempLite)
1. Na janela da TempLite, localize o campo **Sumo Explorer**.
2. Cole no campo uma das três coisas:
   - a **frase** que o usuário disse (ex.: `play some music`);
   - o **Conversation ID** (começa com `tr-`, ex.: `tr-20261223T223117.163Z-q4ltp2ok`);
   - o **Request ID** (número de 13 dígitos).
   O tipo de busca é detectado sozinho — ou escolha no painel **Advanced**
   (tipo de busca + faixa de tempo, igual ao site).
3. Clique em **Buscar**. A TempLite abre/reaproveita uma aba do Sumo
   automaticamente e lista as conversas com **📱 device**, **🕐 horário** e
   Conversation ID. (O ✕ dentro do campo limpa tudo — Esc também funciona.)
4. **Clique no resultado** desejado → **Utterance** e **Conversation ID** são
   preenchidos no formulário automaticamente.
5. Botão **👁** no resultado mostra a **resposta da Bixby** naquela conversa
   (🤖 o que apareceu na tela / 🗣 o que a Bixby falou).

> Sem resultado? Aumente a faixa de tempo em **Advanced → Time range** (ou use
> **Custom** com data/hora específicas) e busque de novo.

### ✅ Modo 4 — Exportar uma linha do Bixby Log Tool (DA/TV)
1. Abra uma página do Log Tool (URL contém `/DA` ou `/TV`).
2. Na tabela de resultados, clique no botão **"export-templite"** da linha que
   você quer registrar.
3. A janela da TempLite abre **já preenchida** com:
   - **conversationId** (coluna 1 da tabela)
   - **utterance** (coluna 4 na página **DA** / coluna 3 na página **TV**)

---

# PARTE 5 — Atualizar quando sair versão nova

- **Se clonou com Git (Opção A)**: entre na pasta do repositório e rode
  `git pull`. Depois vá em `chrome://extensions` e clique no botão
  **🔄 (Atualizar)** no cartão da TempLite. Se a versão mudou (veja no cartão),
  recarregue (F5) as páginas do Jira/Log Tool abertas.
- **Se baixou ZIP (Opção B)**: baixe o ZIP de novo (Parte 1), extraia por cima
  (ou apague a pasta antiga e extraia a nova), e clique em **🔄 (Atualizar)**
  em `chrome://extensions`.

> ⚠️ Sempre clique em **Atualizar** depois de trocar os arquivos — só trocar a
> pasta não atualiza a extensão.

---

# PARTE 6 — Problemas comuns e soluções

| ❌ Problema | ✅ Solução |
|---|---|
| O botão "TempLite" não aparece no Jira/PLM | Aperte **F5** para recarregar a página e espere ~5 segundos. Confirme que a URL é `jira-la.secext.samsung.net` ou `splm.sec.samsung.net` |
| "Carregar sem compactação" não aparece | O **Modo do desenvolvedor** não está ativado (volte ao Passo 2.2) |
| Deu erro vermelho ao instalar | Você escolheu a pasta errada — precisa ser a pasta que contém o `manifest.json` diretamente. Remova a extensão e repita os passos 2.3–2.5 |
| A busca no Sumo dá **HTTP 401** | Sua sessão/chave expirou: refaça a **Parte 3.B** (login no site + registrar a chave) e busque de novo |
| A busca no Sumo fica "Buscando..." muito tempo | Períodos longos demoram mais. Tente uma faixa menor (**Advanced → Time range → Última hora**). Se travar sempre, veja em `chrome://extensions` se a extensão está ativa e recarregue (🔄) |
| A busca no Sumo não acha nada | Confira o período em **Advanced** e se o Conversation ID está completo (começa com `tr-`). Frases antigas podem estar fora da faixa de tempo escolhida |
| A busca abriu o site do Sumo e nada aconteceu | Faça o login no site que abriu (Samsung Account) e busque de novo na TempLite |
| A janela não abre ao exportar | Veja se a extensão está **ativada** em `chrome://extensions`; depois clique no ícone da TempLite uma vez para reabrir a janela |
| "campos ... NAO foram preenchidos" ao criar issue | A mensagem traz o erro exato do Jira. Se for "not on the appropriate screen", é configuração do projeto no Jira (abrir chamado com o admin) |
| Falha de conexão com o Jira | Verifique se está na rede corporativa/VPN e se o token está certo (**Parte 3.A**) |
| Fiz `git pull` e nada mudou | Em `chrome://extensions`, clique no botão **🔄 (Atualizar)** no cartão da TempLite e recarregue (F5) as páginas abertas |
| A extensão "sumiu" depois de reiniciar o PC | Extensões carregadas por pasta podem ser removidas. Refaça a Parte 2 selecionando a mesma pasta |
| Fechei a janela sem querer | Clique no ícone da TempLite na barra — ela abre novamente com seus dados |

---

# PARTE 7 — Informações técnicas (para curiosos)

### 🧱 Arquivos do projeto

| Arquivo | Função |
|---|---|
| `manifest.json` | Configuração da extensão (permissões, páginas onde atua, scripts) |
| `background.js` | Service worker: gerencia a janela, busca no Sumo (aba/direto), login e detalhe da conversa |
| `content-script.js` | Injeta o botão/modal no Jira/PLM e captura linhas do Log Tool |
| `content-script-sumo.js` | Botão TempLite nas páginas do Sumo Explorer (exporta conversationId/utterance) |
| `sumo-paste.js` | Sumo Explorer integrado na janela da TempLite (busca, resultados, resposta da Bixby) |
| `index-modal.js` | Interface do formulário de registro |
| `main.html` | Página da janela popup |
| `agents_report.json` | Lista de agentes/funções dos dropdowns do formulário |
| `options.html` / `options.js` | Página de opções (API Token do Jira) |
| `my-styles.css` / `index-scoped.css` / `index.css` | Estilos visuais |
| `TempLite.png` | Ícone da extensão |

### 🔐 Permissões e privacidade

- `storage` — salvar o token, as chaves do Sumo e a posição da janela
- `cookies` — ler os cookies da sessão do Sumo para as buscas (somente domínio bixbydev.com)
- `clipboardWrite` — copiar textos do formulário
- `windows` / `activeTab` / `scripting` — abrir a janela e injetar os botões nas páginas

A extensão **só atua** nas páginas do Jira, do PLM, do Sumo Explorer
(`sumologic.bixbydev.com`) e em `http://127.0.0.1:5000` (testes locais).
Suas chaves e tokens ficam **somente no seu navegador** — nada é versionado
no repositório nem enviado para outros servidores.

---

✅ **Pronto!** Se seguiu todos os passos, a TempLite já está instalada e funcionando.
Bom trabalho! 🚀
