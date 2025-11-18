// Usamos uma função auto-executável para evitar poluir o escopo global da página.
(async () => {
    console.log('[ONR Ext] Content script injetado e rodando.');

    /**
     * Espera por um elemento no DOM com um timeout.
     * Usa MutationObserver para eficiência, com um fallback de timeout.
     * @param {string} selector - O seletor CSS do elemento.
     * @param {number} timeout - Tempo máximo de espera em milissegundos.
     * @returns {Promise<Element>} - Promessa que resolve com o elemento encontrado.
     */
    function waitForElement(selector, timeout = 30000) {
        return new Promise((resolve, reject) => {
            // Verifica se o elemento já existe antes de criar o observer
            const element = document.querySelector(selector);
            if (element) {
                console.log(`[ONR Ext] Elemento "${selector}" encontrado imediatamente.`);
                resolve(element);
                return;
            }

            console.log(`[ONR Ext] Aguardando elemento "${selector}" aparecer...`);

            // Cria o observer para monitorar mudanças no DOM
            const observer = new MutationObserver((mutations, obs) => {
                const targetElement = document.querySelector(selector);
                if (targetElement) {
                    console.log(`[ONR Ext] Elemento "${selector}" detectado pelo MutationObserver!`);
                    clearTimeout(timer);
                    obs.disconnect();
                    resolve(targetElement);
                }
            });

            // Configura o observer para monitorar todo o body
            observer.observe(document.body, {
                childList: true,  // Observa adição/remoção de nós filhos
                subtree: true     // Observa toda a árvore de descendentes
            });

            // Timeout de segurança: se o elemento não aparecer, cancela a operação
            const timer = setTimeout(() => {
                observer.disconnect();
                console.error(`[ONR Ext] Timeout: Elemento "${selector}" não encontrado após ${timeout / 1000} segundos.`);
                reject(new Error(`Elemento "${selector}" não encontrado após ${timeout / 1000} segundos.`));
            }, timeout);
        });
    }

    /**
     * Remove acentos e caracteres especiais de uma string.
     * @param {string} text - O texto a ser normalizado.
     * @returns {string} - Texto normalizado.
     */
    function normalizeText(text) {
        return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    /**
     * Formata o nome e CPF/CNPJ.
     * @param {string} rawName - Nome lido da página.
     * @param {string} rawDoc - Documento lido da página.
     * @returns {{name: string, cpf: string}} - Objeto com os dados formatados.
     */
    function formatData(rawName, rawDoc) {
        // Limpeza do nome: remove "Nome/Razão Social:", deixa em maiúsculo, remove espaços extras.
        const name = normalizeText(rawName.replace('Nome/Razão Social:', '').trim())
            .toUpperCase()
            .replace(/\s+/g, ' ');

        // Limpeza do documento: remove "CPF/CNPJ:"
        const cpf = rawDoc.replace('CPF/CNPJ:', '').trim();

        return { name, cpf };
    }

    try {
        console.log('[ONR Ext] Iniciando busca pelos elementos necessários...');

        // Aguarda os elementos necessários aparecerem na página com timeout de 30 segundos
        const [docLabel, nameLabel, printLink] = await Promise.all([
            waitForElement('#lblDocumentNumber', 30000),
            waitForElement('#lblName', 30000),
            waitForElement('#hpkPrint', 30000)
        ]);

        console.log('[ONR Ext] Todos os elementos encontrados com sucesso!');

        const rawDoc = docLabel.textContent;
        const rawName = nameLabel.textContent;

        const { name, cpf } = formatData(rawName, rawDoc);

        if (!name || !cpf) {
            throw new Error('Não foi possível extrair Nome ou CPF/CNPJ.');
        }

        console.log('[ONR Ext] Dados extraídos:', { name, cpf });

        // Gera a data no formato DD.MM.AA
        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = String(now.getFullYear()).slice(-2);
        const date = `${day}.${month}.${year}`;

        // Envia os dados para o service worker, que irá aguardar o download.
        await chrome.runtime.sendMessage({
            type: 'SAVE_DOWNLOAD_DATA',
            data: { name, cpf, date }
        });
        
        console.log('[ONR Ext] Dados enviados para o Service Worker. Clicando em Imprimir...');
        
        // Clica no link para abrir a página de impressão.
        printLink.click();

        // Retorna sucesso para o popup.js
        return { success: true };

    } catch (error) {
        console.error('[ONR Ext] Erro no content script:', error);
        
        // Mensagem de erro mais amigável baseada no tipo de erro
        let errorMessage = error.message;
        if (errorMessage.includes('não encontrado após')) {
            errorMessage = 'O site demorou muito para carregar. Tente novamente ou verifique sua conexão.';
        }
        
        // Retorna o erro para o popup.js
        return { success: false, error: errorMessage };
    }
})();