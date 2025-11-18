document.addEventListener('DOMContentLoaded', () => {
    const fastButton = document.getElementById('fastButton');
    const moderateButton = document.getElementById('moderateButton');
    const slowButton = document.getElementById('slowButton');
    const statusMessage = document.getElementById('statusMessage');

    // Array com todos os botões para facilitar o gerenciamento
    const allButtons = [fastButton, moderateButton, slowButton];

    /**
     * Função principal que executa a automação com um timeout específico
     * @param {number} timeout - Tempo máximo de espera em milissegundos
     * @param {string} speedLabel - Label descritivo da velocidade (para logs)
     */
    async function runAutomation(timeout, speedLabel) {
        // Desabilita todos os botões para evitar cliques duplos
        allButtons.forEach(btn => btn.disabled = true);

        statusMessage.textContent = `Iniciando automação (${speedLabel})...`;
        statusMessage.className = '';

        try {
            // Pega a aba ativa
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            // Verifica se a URL é a correta
            if (!tab.url || !tab.url.startsWith('https://indisponibilidade.onr.org.br/ordem/consulta/simplificada')) {
                throw new Error('A extensão só funciona na página de consulta simplificada do ONR.');
            }

            console.log(`[ONR Ext Popup] Injetando content script na aba: ${tab.id} com timeout de ${timeout}ms`);

            statusMessage.textContent = 'Buscando elementos na página...';

            // Injeta e executa o content script na página, passando o timeout como argumento
            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                func: runContentScript,
                args: [timeout] // Passa o timeout como argumento
            });

            console.log('[ONR Ext Popup] Resultado da execução:', results);

            // O content script retorna um resultado. Verificamos se houve sucesso.
            if (results && results[0] && results[0].result) {
                const result = results[0].result;

                if (result.success) {
                    statusMessage.textContent = '✓ Sucesso! Aguardando download...';
                    statusMessage.classList.add('success');

                    // Mensagem adicional após 2 segundos
                    setTimeout(() => {
                        statusMessage.textContent = '✓ Processo concluído! Verifique sua pasta de downloads.';
                    }, 2000);

                } else {
                    throw new Error(result.error || 'Erro desconhecido durante a execução.');
                }
            } else {
                throw new Error('Não foi possível obter resposta do content script.');
            }

        } catch (error) {
            console.error('[ONR Ext Popup] Erro:', error);

            // Exibe mensagem de erro amigável
            let errorMessage = error.message;

            if (errorMessage.includes('não encontrado após')) {
                errorMessage = '⚠️ Timeout: O site demorou muito para carregar. Tente um timeout maior.';
            } else if (errorMessage.includes('só funciona na página')) {
                errorMessage = '⚠️ ' + errorMessage;
            } else {
                errorMessage = `❌ Erro: ${errorMessage}`;
            }

            statusMessage.textContent = errorMessage;
            statusMessage.classList.add('error');
        }

        // Reabilita os botões após 3 segundos para nova tentativa
        setTimeout(() => {
            allButtons.forEach(btn => btn.disabled = false);
        }, 3000);
    }

    /**
     * Esta função será injetada na página e executada no contexto da aba.
     * IMPORTANTE: Esta função roda no contexto da página, não no contexto da extensão!
     * Por isso não pode acessar variáveis externas diretamente.
     *
     * @param {number} customTimeout - Tempo máximo de espera passado como argumento
     */
    function runContentScript(customTimeout) {
        console.log(`[ONR Ext] Content script injetado e rodando com timeout de ${customTimeout}ms.`);

        /**
         * Espera por um elemento no DOM com um timeout.
         * Usa MutationObserver para eficiência, com um fallback de timeout.
         * @param {string} selector - O seletor CSS do elemento.
         * @param {number} timeout - Tempo máximo de espera em milissegundos.
         * @returns {Promise<Element>} - Promessa que resolve com o elemento encontrado.
         */
        function waitForElement(selector, timeout) {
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

        // Execução principal (IIFE async)
        return (async () => {
            try {
                console.log('[ONR Ext] Iniciando busca pelos elementos necessários...');

                // Aguarda os elementos necessários aparecerem na página com o timeout personalizado
                const [docLabel, nameLabel, printLink] = await Promise.all([
                    waitForElement('#lblDocumentNumber', customTimeout),
                    waitForElement('#lblName', customTimeout),
                    waitForElement('#hpkPrint', customTimeout)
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
    }

    // Event listeners para cada botão
    fastButton.addEventListener('click', () => {
        const timeout = parseInt(fastButton.dataset.timeout);
        runAutomation(timeout, 'Site Rápido - 10s');
    });

    moderateButton.addEventListener('click', () => {
        const timeout = parseInt(moderateButton.dataset.timeout);
        runAutomation(timeout, 'Site Moderado - 30s');
    });

    slowButton.addEventListener('click', () => {
        const timeout = parseInt(slowButton.dataset.timeout);
        runAutomation(timeout, 'Site Lento - 60s');
    });
});
