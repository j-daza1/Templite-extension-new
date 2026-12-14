
## 📌 O que é a TempLite?

É uma extensão do navegador que ajuda a **registrar issues da Bixby**.
Com ela você pode:

- Abrir um formulário de registro clicando no ícone da extensão;
- Usar um botão "TempLite" direto nas páginas do **Jira** e do **PLM**;
- Exportar dados de conversas do **Bixby Log Tool** (conversation ID + utterance)
  direto para o formulário, sem digitar nada.

---

# PARTE 1 — Extrair o arquivo ZIP

> Se você já recebeu a pasta do projeto descompactada (com o arquivo
> `manifest.json` dentro), pode pular para a **Parte 2**.

### Passo 1.1 — Localize o arquivo ZIP
Procure o arquivo ZIP da extensão (ex.: `Extension_versão_nova.zip`), geralmente
na pasta **Downloads**.

### Passo 1.2 — Extraia o ZIP
1. Clique com o **botão direito** do mouse sobre o arquivo ZIP.
2. Escolha **"Extrair Tudo..."** (Windows) ou **"Extrair aqui"**.
3. O Windows vai perguntar onde salvar. Pode deixar o local sugerido e clicar
   em **"Extrair"**.

### Passo 1.3 — Abra a pasta extraída
1. Vá até a pasta que acabou de ser criada.
2. Entre nela até ver os arquivos da extensão, incluindo o
   **`manifest.json`** e o ícone **`TempLite.png`**.

> ⚠️ **ATENÇÃO — passo muito importante:**
> Às vezes o ZIP cria uma pasta dentro de outra pasta
> (ex.: `Extraídos\Extension_versão_nova\Extension_versão_nova\...`).
> Você precisa saber o caminho da pasta que **contém o `manifest.json`
> diretamente dentro dela**. Anote ou memorize esse caminho, pois vai
> usá-lo no Passo 2.5.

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
3. Clique no **alinpines 📌** ao lado do nome dela.
4. O ícone da TempLite agora aparece fixo na barra do navegador.

---

# PARTE 3 — Configurar o token do Jira (opcional)

Se você usa integração com o Jira, configure seu **API Token** uma única vez:

1. Vá em `chrome://extensions`.
2. No cartão da TempLite, clique em **"Detalhes"**.
3. Clique em **"Opções da extensão"** (*Extension options*).
4. Cole seu **API Token** no campo e clique em **Save**.
5. A mensagem **"Saved!"** confirma que foi gravado.

> O token fica salvo no seu navegador (nada é enviado para fora).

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

### ✅ Modo 3 — Exportar uma linha do Bixby Log Tool (DA/TV)
1. Abra uma página do Log Tool (URL contém `/DA` ou `/TV`).
2. Na tabela de resultados, clique no botão **"export-templite"** da linha que
   você quer registrar.
3. A janela da TempLite abre **já preenchida** com:
   - **conversationId** (coluna 1 da tabela)
   - **utterance** (coluna 4 na página **DA** / coluna 3 na página **TV**)

---

# PARTE 5 — Problemas comuns e soluções

| ❌ Problema | ✅ Solução |
|---|---|
| O botão "TempLite" não aparece no Jira/PLM | Aperte **F5** para recarregar a página e espere ~5 segundos. Confirme que a URL é `jira-la.secext.samsung.net` ou `splm.sec.samsung.net` |
| "Carregar sem compactação" não aparece | O **Modo do desenvolvedor** não está ativado (volte ao Passo 2.2) |
| Deu erro vermelho ao instalar | Você escolheu a pasta errada — precisa ser a pasta que contém o `manifest.json` diretamente. Remova a extensão e repita os passos 2.3–2.5 |
| A janela não abre ao exportar | Veja se a extensão está **ativada** em `chrome://extensions`; depois clique no ícone da TempLite uma vez para reabrir a janela |
| Fiz alterações no código e nada mudou | Em `chrome://extensions`, clique no botão **🔄 (Atualizar)** no cartão da TempLite e recarregue (F5) as páginas abertas |
| A extensão "sumiu" depois de reiniciar o PC | Extensões carregadas por pasta podem ser removidas. Refaça a Parte 2 selecionando a mesma pasta |
| Fechei a janela sem querer | Clique no ícone da TempLite na barra — ela abre novamente com seus dados |

---

# PARTE 6 — Informações técnicas (para curiosos)

### 🧱 Arquivos do projeto

| Arquivo | Função |
|---|---|
| `manifest.json` | Configuração da extensão (permissões, páginas onde atua, scripts) |
| `background.js` | Abre e gerencia a janela popup da TempLite |
| `content-script.js` | Injeta o botão/modal no Jira/PLM e captura linhas do Log Tool |
| `index-modal.js` | Interface do formulário de registro |
| `main.html` | Página da janela popup |
| `agents_report.json` | Lista de agentes/funções dos dropdowns do formulário |
| `options.html` / `options.js` | Página de opções (API Token do Jira) |
| `my-styles.css` / `index-scoped.css` / `index.css` | Estilos visuais |
| `TempLite.png` | Ícone da extensão |

### 🔐 Permissões e privacidade

- `storage` — salvar o token e a posição da janela
- `clipboardWrite` — copiar textos do formulário
- `windows` / `activeTab` / `scripting` — abrir a janela e injetar o botão nas páginas

A extensão **só atua** nas páginas do Jira, do PLM e em
`http://127.0.0.1:5000` (testes locais). **Nenhum dado é enviado para
servidores externos** pela extensão.

---

✅ **Pronto!** Se seguiu todos os passos, a TempLite já está instalada e funcionando.
Bom trabalho! 🚀
