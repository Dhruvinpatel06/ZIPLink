document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements selection
    const shortenForm = document.getElementById('shorten-form');
    const longUrlInput = document.getElementById('long-url');
    const submitBtn = document.getElementById('submit-btn');
    const btnText = document.getElementById('btn-text');
    const btnArrow = document.getElementById('btn-arrow');
    
    const errorAlert = document.getElementById('error-alert');
    const errorMessage = document.getElementById('error-message');
    const flaskAlert = document.getElementById('flask-alert');
    
    const resultSection = document.getElementById('result-section');
    const shortenedUrlText = document.getElementById('shortened-url');
    
    const copyBtn = document.getElementById('copy-btn');
    const copyIcon = document.getElementById('copy-icon');
    const checkIcon = document.getElementById('check-icon');
    const copyBtnText = document.getElementById('copy-btn-text');
    
    // History DOM Elements
    const statsBadge = document.getElementById('stats-badge');
    const statsCount = document.getElementById('stats-count');
    const historyEmpty = document.getElementById('history-empty');
    const historyList = document.getElementById('history-list');

    // Load URL Shortening History on initial page load
    loadHistory();

    /**
     * Fetches link history from the backend database and renders the list.
     */
    async function loadHistory() {
        try {
            const response = await fetch('/api/history');
            if (!response.ok) throw new Error('Failed to fetch history');
            
            const data = await response.json();
            
            // Update the stats badge
            if (data.total_shortened > 0) {
                statsCount.textContent = data.total_shortened;
                statsBadge.style.display = 'inline-flex';
            } else {
                statsBadge.style.display = 'none';
            }
            
            // Render history items list
            if (data.history && data.history.length > 0) {
                historyEmpty.style.display = 'none';
                historyList.style.display = 'flex';
                
                // Construct and insert card templates
                historyList.innerHTML = data.history.map(item => `
                    <div class="history-card">
                        <div class="history-info">
                            <a href="${item.short_url}" target="_blank" class="history-short" title="Visit shortened URL">
                                ${item.short_url.replace(/^https?:\/\//, '')}
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                                    <polyline points="15 3 21 3 21 9"></polyline>
                                    <line x1="10" y1="14" x2="21" y2="3"></line>
                                </svg>
                            </a>
                            <span class="history-original" title="${item.original_url}">${item.original_url}</span>
                        </div>
                        <div class="history-actions">
                            <button class="btn-history-copy" data-url="${item.short_url}">
                                <svg class="copy-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                </svg>
                                <svg class="check-icon" style="display: none;" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="20 6 9 17 4 12"></polyline>
                                </svg>
                                <span>Copy</span>
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                historyEmpty.style.display = 'flex';
                historyList.style.display = 'none';
                historyList.innerHTML = '';
            }
        } catch (error) {
            console.error('History load failure:', error);
        }
    }

    /**
     * Handles the form submission event.
     * Validates input, requests short code from the backend, and displays the result.
     */
    shortenForm.addEventListener('submit', async (e) => {
        // Prevent default browser form submission (page refresh)
        e.preventDefault();
        
        // Hide previous error notices
        errorAlert.style.display = 'none';
        if (flaskAlert) flaskAlert.style.display = 'none';
        
        const longUrl = longUrlInput.value.trim();
        
        // Basic URL validation check on the client side
        if (!longUrl.startsWith('http://') && !longUrl.startsWith('https://')) {
            showError('Invalid URL. Make sure it starts with http:// or https://');
            return;
        }
        
        // Update button status to loading
        setLoading(true);
        
        try {
            // Perform asynchronous POST call to backend API
            const response = await fetch('/api/shorten', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ url: longUrl })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Display the new short URL
                shortenedUrlText.textContent = data.short_url;
                
                // Show result container and scroll it smoothly into view
                resultSection.style.display = 'block';
                resultSection.scrollIntoView({ behavior: 'smooth' });
                
                // Clean the input box
                longUrlInput.value = '';
                
                // Reload dashboard history list
                await loadHistory();
            } else {
                // Show error message returned by backend
                showError(data.error || 'An error occurred. Please verify your URL.');
            }
        } catch (error) {
            console.error('Request failure:', error);
            showError('Unable to connect to the server. Please check your internet connection.');
        } finally {
            // Remove loading state from the button
            setLoading(false);
        }
    });

    /**
     * Handles copying the shortened link to the clipboard from the main result card.
     */
    copyBtn.addEventListener('click', async () => {
        const textToCopy = shortenedUrlText.textContent;
        if (!textToCopy) return;
        
        await copyToClipboard(textToCopy, () => {
            copyBtn.classList.add('copied');
            copyIcon.style.display = 'none';
            checkIcon.style.display = 'inline-block';
            copyBtnText.textContent = 'Copied!';
            
            setTimeout(() => {
                copyBtn.classList.remove('copied');
                copyIcon.style.display = 'inline-block';
                checkIcon.style.display = 'none';
                copyBtnText.textContent = 'Copy';
            }, 2000);
        });
    });

    /**
     * Delegated Event Listener for history list card copy buttons.
     */
    historyList.addEventListener('click', async (e) => {
        const copyButton = e.target.closest('.btn-history-copy');
        if (!copyButton) return;
        
        const textToCopy = copyButton.getAttribute('data-url');
        if (!textToCopy) return;

        await copyToClipboard(textToCopy, () => {
            copyButton.classList.add('copied');
            const icon = copyButton.querySelector('.copy-icon');
            const check = copyButton.querySelector('.check-icon');
            const label = copyButton.querySelector('span');
            
            icon.style.display = 'none';
            check.style.display = 'inline-block';
            label.textContent = 'Copied!';
            
            setTimeout(() => {
                copyButton.classList.remove('copied');
                icon.style.display = 'inline-block';
                check.style.display = 'none';
                label.textContent = 'Copy';
            }, 2000);
        });
    });

    /**
     * Generic copy action using Clipboard API with older browser fallback.
     */
    async function copyToClipboard(text, successCallback) {
        try {
            await navigator.clipboard.writeText(text);
            successCallback();
        } catch (err) {
            console.warn('Clipboard API failed, attempting fallback...', err);
            
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.top = '0';
            textarea.style.left = '0';
            textarea.style.position = 'fixed';
            
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            
            try {
                const successful = document.execCommand('copy');
                if (successful) {
                    successCallback();
                } else {
                    throw new Error('Copy command returned false');
                }
            } catch (fallbackErr) {
                console.error('Fallback copy failed:', fallbackErr);
                alert('Could not copy link automatically. Please select and copy it manually.');
            }
            
            document.body.removeChild(textarea);
        }
    }

    /**
     * Displays error messages inside the alert box.
     */
    function showError(message) {
        errorMessage.textContent = message;
        errorAlert.style.display = 'flex';
        // Hide result container if an error occurs to avoid confusion
        resultSection.style.display = 'none';
    }

    /**
     * Changes button state to disabled and displays a spinning wheel during request.
     */
    function setLoading(isLoading) {
        if (isLoading) {
            submitBtn.disabled = true;
            btnText.textContent = 'Shortening...';
            btnArrow.style.display = 'none';
            
            let spinner = document.getElementById('btn-spinner');
            if (!spinner) {
                spinner = document.createElement('div');
                spinner.id = 'btn-spinner';
                spinner.className = 'spinner';
                submitBtn.appendChild(spinner);
            } else {
                spinner.style.display = 'block';
            }
        } else {
            submitBtn.disabled = false;
            btnText.textContent = 'Shorten URL';
            btnArrow.style.display = 'block';
            
            const spinner = document.getElementById('btn-spinner');
            if (spinner) {
                spinner.style.display = 'none';
            }
        }
    }
});
