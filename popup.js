document.addEventListener('DOMContentLoaded', () => {
    const startButton = document.getElementById('startButton');
    const statusMessage = document.getElementById('statusMessage');

    startButton.addEventListener('click', async () => {
        // Desabilita o botão para evitar cliques duplos
        startButton.disabled = true;
        statusMessage.textContent = 'Iniciando automação...';
        statusMessage.className = '';

        try {
            // Pega a aba ativa
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            // Verifica se a URL é a correta
            if (!tab.url || !tab.url.startsWith('https://indisponibilidade.onr.org.br/ordem/consulta/simplificada')) {
                throw new Error('A extensão só funciona na página de consulta simplificada do ONR.');
            }

            console.log('[ONR Ext Popup] Injetando content script na aba:', tab.id);
            
            statusMessage.textContent = 'Buscando elementos na página...';

            // Injeta e executa o content script na página
            const results = await chrome.scripting.executeScript({
                target: { tabId: tab.id },
                files: ['content.js']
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
                errorMessage = '⚠️ Timeout: O site demorou muito para carregar. Tente novamente.';
            } else if (errorMessage.includes('só funciona na página')) {
                errorMessage = '⚠️ ' + errorMessage;
            } else {
                errorMessage = `❌ Erro: ${errorMessage}`;
            }
            
            statusMessage.textContent = errorMessage;
            statusMessage.classList.add('error');
        }

        // Reabilita o botão após 3 segundos para nova tentativa
        setTimeout(() => {
            startButton.disabled = false;
        }, 3000);
    });
});