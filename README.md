# ONR Downloader Automatizado v2.0

## 🎯 O que foi melhorado?

Esta versão otimizada resolve o problema de **race conditions** (condições de corrida) que causavam falhas quando o site ONR estava lento. Agora a extensão usa **MutationObserver**, uma tecnologia nativa do navegador que espera de forma inteligente os elementos aparecerem na página.

### ✅ Melhorias Implementadas:

1. **MutationObserver** no `content.js`: Aguarda até 30 segundos pelos elementos aparecerem
2. **Tratamento de erros aprimorado**: Mensagens mais claras e amigáveis
3. **Timeout no fetch do PDF**: Previne travamentos em downloads lentos
4. **Logs detalhados**: Facilita o debug em caso de problemas
5. **Validação robusta**: Verifica URLs e respostas antes de processar

---

## 📦 Arquivos Atualizados

- ✅ **content.js** - Versão otimizada com MutationObserver
- ✅ **service_worker.js** - Tratamento de erros melhorado + timeout no fetch
- ✅ **popup.js** - Mensagens de status mais claras
- ✅ **manifest.json** - Versão atualizada para 2.0.0
- ⚠️ **FALTAM ÍCONES** (veja instruções abaixo)

---

## 🚀 Como Instalar

### 1. Criar os Ícones (Obrigatório)

O manifest.json referencia ícones que você precisa criar. Escolha uma das opções:

#### Opção A: Criar ícones simples com uma ferramenta online
1. Acesse: https://favicon.io/favicon-generator/
2. Digite "ONR" ou "DL"
3. Escolha cores e estilo
4. Baixe e renomeie os arquivos para: `icon16.png`, `icon48.png`, `icon128.png`

#### Opção B: Usar ícones temporários
Se quiser testar rápido, remova as linhas de ícones do manifest.json:
```json
{
  "manifest_version": 3,
  "name": "ONR Downloader Automatizado",
  "version": "2.0.0",
  "description": "Automatiza o download de certidões do site ONR...",
  "permissions": [
    "activeTab",
    "scripting",
    "downloads"
  ],
  "host_permissions": [
    "https://indisponibilidade.onr.org.br/*"
  ],
  "action": {
    "default_popup": "popup.html"
  },
  "background": {
    "service_worker": "service_worker.js"
  }
}
```

### 2. Estrutura de Pastas

Organize os arquivos assim:

```
onr-extension/
├── manifest.json
├── content.js
├── service_worker.js
├── popup.html
├── popup.js
├── popup.css
├── icon16.png (opcional - veja acima)
├── icon48.png (opcional - veja acima)
└── icon128.png (opcional - veja acima)
```

### 3. Carregar no Chrome

1. Abra o Chrome
2. Digite na barra de endereço: `chrome://extensions/`
3. Ative o **Modo do desenvolvedor** (canto superior direito)
4. Clique em **Carregar sem compactação**
5. Selecione a pasta `onr-extension`
6. ✅ Pronto!

---

## 🎮 Como Usar

1. Navegue até a página de consulta do ONR:
   ```
   https://indisponibilidade.onr.org.br/ordem/consulta/simplificada/...
   ```

2. Clique no ícone da extensão na barra de ferramentas

3. Clique em **"Iniciar Automação"**

4. A extensão irá:
   - ✅ Aguardar os elementos carregarem (até 30 segundos)
   - ✅ Extrair Nome e CPF/CNPJ
   - ✅ Clicar em "Imprimir"
   - ✅ Baixar e renomear o PDF automaticamente
   - ✅ Fechar a aba de impressão

5. Verifique sua pasta `Downloads/Arquivos CNIB/`

---

## 🐛 Solução de Problemas

### Erro: "Elemento não encontrado após 30 segundos"
- **Causa**: Site muito lento ou seletores CSS mudaram
- **Solução**: 
  1. Recarregue a página do ONR
  2. Verifique sua conexão com a internet
  3. Se persistir, o site pode estar fora do ar

### Erro: "A extensão só funciona na página de consulta simplificada"
- **Causa**: Você não está na URL correta
- **Solução**: Navegue até a página de consulta antes de clicar

### PDF não baixa ou baixa com nome errado
- **Causa**: Service worker pode estar com cache antigo
- **Solução**:
  1. Vá em `chrome://extensions/`
  2. Clique no botão de recarregar da extensão
  3. Tente novamente

### Console não mostra logs
- **Solução**:
  1. Clique com botão direito na extensão
  2. Escolha "Inspecionar pop-up" (para popup.js)
  3. Ou vá em `chrome://extensions/` → Detalhes → Inspecionar visualizações → service worker

---

## 🔧 Para Desenvolvedores

### Aumentar o timeout
No `content.js`, linha onde `waitForElement` é chamado:
```javascript
waitForElement('#lblDocumentNumber', 60000) // 60 segundos ao invés de 30
```

### Mudar seletores CSS
Se o site ONR mudar os IDs dos elementos, edite em `content.js`:
```javascript
waitForElement('#NOVO_ID_DOCUMENTO', 30000),
waitForElement('#NOVO_ID_NOME', 30000),
waitForElement('#NOVO_ID_BOTAO', 30000)
```

### Ver todos os logs
Abra o DevTools em 3 lugares:
1. **Página do ONR**: F12 (console do content.js)
2. **Popup**: Botão direito na extensão → Inspecionar pop-up
3. **Service Worker**: chrome://extensions/ → Inspecionar service worker

---

## 📊 Diferença da Versão Antiga

| Aspecto | Versão 1.0 (Antiga) | Versão 2.0 (Nova) |
|---------|---------------------|-------------------|
| Espera por elementos | ❌ Apenas timeout fixo | ✅ MutationObserver inteligente |
| Funciona com site lento | ❌ Falha frequentemente | ✅ Aguarda até 30s |
| Mensagens de erro | ⚠️ Técnicas | ✅ Amigáveis e claras |
| Performance | ⚠️ Polling constante | ✅ Event-driven (eficiente) |
| Timeout no download | ❌ Sem limite | ✅ 60s de timeout |

---

## 📝 Licença

Este é um projeto privado para uso interno. Não distribuir publicamente.

---

## ❓ Suporte

Se encontrar problemas:
1. Verifique os logs no console (F12)
2. Recarregue a extensão
3. Confirme que está na URL correta do ONR
4. Teste com o arquivo `test.html` incluído

---

**Versão:** 2.0.0  
**Data:** Outubro 2025  
**Tecnologia:** Manifest V3 + MutationObserver