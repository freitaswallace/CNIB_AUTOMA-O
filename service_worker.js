// service_worker.js - Versão 7.0 Otimizada com MutationObserver

let downloadData = null;

// Listener para mensagens vindas do content_script (página principal).
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'SAVE_DOWNLOAD_DATA') {
        downloadData = message.data;
        console.log('[ONR Ext SW] Dados para o nome do arquivo recebidos:', downloadData);
        sendResponse({ success: true });
    }
    return true;
});

// Listener para quando uma nova aba é criada ou atualizada.
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    // Verifica se temos dados pendentes e se a aba carregou completamente
    if (downloadData && changeInfo.status === 'complete' && tab.url && tab.url.includes('/relatorio/certidao/')) {
        
        console.log(`[ONR Ext SW] Aba de relatório detectada. A URL do PDF é: ${tab.url}`);
        
        const pdfUrl = tab.url;
        const finalFilename = `Arquivos CNIB/${downloadData.name} ${downloadData.cpf} ${downloadData.date}.pdf`;

        console.log('[ONR Ext SW] Nome do arquivo final:', finalFilename);

        try {
            console.log('[ONR Ext SW] Buscando conteúdo do PDF com fetch...');
            
            // Faz o fetch do PDF com timeout de 60 segundos
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 60000);
            
            const response = await fetch(pdfUrl, { signal: controller.signal });
            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`O servidor respondeu com o status: ${response.status}`);
            }

            console.log('[ONR Ext SW] Resposta recebida. Convertendo para Data URL...');

            // 1. Pega o conteúdo como um ArrayBuffer (dados binários brutos).
            const buffer = await response.arrayBuffer();
            
            // 2. Converte os dados binários para uma string Base64.
            let binary = '';
            const bytes = new Uint8Array(buffer);
            const len = bytes.byteLength;
            for (let i = 0; i < len; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            const base64 = self.btoa(binary);

            // 3. Cria a Data URL.
            const dataUrl = `data:application/pdf;base64,${base64}`;
            console.log('[ONR Ext SW] Conteúdo do PDF convertido para Data URL com sucesso.');

            console.log('[ONR Ext SW] Iniciando download...');

            // Usa a Data URL para o download.
            const downloadId = await chrome.downloads.download({
                url: dataUrl,
                filename: finalFilename,
                conflictAction: 'uniquify',
                saveAs: false // Download automático sem prompt
            });
            
            console.log('[ONR Ext SW] Download iniciado com ID:', downloadId);
            
            // Fecha a aba do relatório após um pequeno delay
            setTimeout(() => {
                chrome.tabs.remove(tabId).catch(err => {
                    console.log('[ONR Ext SW] Aba já foi fechada:', err);
                });
            }, 500);

            // Limpa os dados para o próximo uso.
            downloadData = null;
            console.log('[ONR Ext SW] Processo concluído com sucesso!');

        } catch (error) {
            console.error('[ONR Ext SW] Erro durante o processo de download:', error);
            
            // Tratamento de erros mais específico
            if (error.name === 'AbortError') {
                console.error('[ONR Ext SW] Timeout: O download demorou mais de 60 segundos.');
            } else if (error.message.includes('fetch')) {
                console.error('[ONR Ext SW] Erro de rede ao buscar o PDF.');
            }
            
            // Limpa os dados mesmo em caso de erro
            downloadData = null;
            
            // Tenta fechar a aba mesmo em caso de erro
            setTimeout(() => {
                chrome.tabs.remove(tabId).catch(() => {});
            }, 1000);
        }
    }
});