document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const inputTypeSelect = document.getElementById('inputType');
    const inputXml = document.getElementById('inputXml');
    const sampleDataBtn = document.getElementById('sampleData');
    const extractFieldsBtn = document.getElementById('extractFields');
    const generateOutputBtn = document.getElementById('generateOutput');
    const outputXml = document.getElementById('outputXml');
    const extractedFieldsDiv = document.getElementById('extractedFields');
    const selectedFieldsDiv = document.getElementById('selectedFields');
    const clearHistoryBtn = document.getElementById('clearHistory');
    const downloadCsvBtn = document.getElementById('downloadCsv');
    const historyList = document.getElementById('historyList');

    // State
    let currentFields = [];
    let fieldMappings = {};
    let history = JSON.parse(localStorage.getItem('normalizationHistory') || '[]');

    // Initialize
    renderHistory();
    updateGenerateButtonText();

    // Event Listeners
    sampleDataBtn.addEventListener('click', loadSampleData);
    extractFieldsBtn.addEventListener('click', extractFields);
    generateOutputBtn.addEventListener('click', generateNormalizedOutput);
    clearHistoryBtn.addEventListener('click', clearHistory);
    downloadCsvBtn.addEventListener('click', downloadHistoryAsCsv);
    inputTypeSelect.addEventListener('change', updateGenerateButtonText);

    // Functions
    function loadSampleData() {
        const type = inputTypeSelect.value;
        inputXml.value = sampleData[type];
    }

    function extractFields() {
        const type = inputTypeSelect.value;
        const xmlText = inputXml.value.trim();
        
        if (!xmlText) {
            alert('Please enter some XML content');
            return;
        }
        
        try {
            // Reset fields
            currentFields = [];
            fieldMappings = {};
            
            currentFields = type === 'decoder' 
                ? DecoderProcessor.extractFields(xmlText) 
                : RuleProcessor.extractFields(xmlText);
                
            if (currentFields.length === 0) {
                alert('No fields found in the provided XML');
                return;
            }
                
            renderExtractedFields();
        } catch (e) {
            alert('Error parsing XML: ' + e.message);
            console.error(e);
        }
    }

    function renderExtractedFields() {
        extractedFieldsDiv.innerHTML = '';
        currentFields.forEach(field => {
            const fieldItem = document.createElement('div');
            fieldItem.className = 'field-item';
            fieldItem.innerHTML = `
                <span>${field}</span>
                <button class="add-field" data-field="${field}">+</button>
            `;
            extractedFieldsDiv.appendChild(fieldItem);
        });
        
        // Add event listeners to add buttons
        document.querySelectorAll('.add-field').forEach(btn => {
            btn.addEventListener('click', function() {
                const field = this.getAttribute('data-field');
                addSelectedField(field);
            });
        });
    }

    function addSelectedField(field) {
        if (fieldMappings[field]) return; // Already added
        
        // Initialize with the original field name
        fieldMappings[field] = field;
        
        renderSelectedFields();
    }

    function renderSelectedFields() {
        selectedFieldsDiv.innerHTML = '';
        Object.keys(fieldMappings).forEach(field => {
            const fieldItem = document.createElement('div');
            fieldItem.className = 'field-item';
            
            const suggestions = getFieldSuggestions(field);
            const suggestionsHtml = suggestions.map(s => 
                `<option value="${s}">${s}</option>`
            ).join('');
            
            fieldItem.innerHTML = `
                <div class="field-mapping">
                    <span class="original-field">${field} → </span>
                    <select class="field-select" data-field="${field}">
                        ${suggestionsHtml}
                        <option value="custom">Custom...</option>
                    </select>
                    <input type="text" class="custom-field" 
                        data-field="${field}" 
                        value="${fieldMappings[field]}" 
                        style="display: none;">
                </div>
                <button class="remove-field" data-field="${field}">×</button>
            `;
            
            selectedFieldsDiv.appendChild(fieldItem);
            
            // Set the current value
            const select = fieldItem.querySelector('.field-select');
            const customInput = fieldItem.querySelector('.custom-field');
            
            if (suggestions.includes(fieldMappings[field])) {
                select.value = fieldMappings[field];
            } else {
                select.value = 'custom';
                customInput.style.display = 'inline-block';
            }
            
            // Add event listeners
            select.addEventListener('change', function() {
                const field = this.getAttribute('data-field');
                if (this.value === 'custom') {
                    customInput.style.display = 'inline-block';
                    customInput.focus();
                } else {
                    customInput.style.display = 'none';
                    fieldMappings[field] = this.value;
                }
            });
            
            customInput.addEventListener('change', function() {
                const field = this.getAttribute('data-field');
                fieldMappings[field] = this.value;
            });
            
            fieldItem.querySelector('.remove-field').addEventListener('click', function() {
                const field = this.getAttribute('data-field');
                delete fieldMappings[field];
                renderSelectedFields();
            });
        });
    }

    function getFieldSuggestions(originalField) {
        // Common field mappings
        const commonMappings = {
            'srcip': ['source.ip', 'src.ipaddress', 'origin.ip'],
            'user': ['user.name', 'account.username', 'auth.user'],
            'timestamp': ['event.time', 'time.observed', 'log.timestamp'],
            'hostname': ['host.name', 'system.hostname', 'device.host'],
            'id': ['event.id', 'log.id', 'message.id'],
            'ip': ['source.ip', 'destination.ip', 'network.ip'],
            'port': ['source.port', 'destination.port', 'network.port']
        };
        
        // Return predefined suggestions or generate some
        return commonMappings[originalField] || [
            originalField,
            originalField.toLowerCase(),
            originalField.replace(/([A-Z])/g, '.$1').toLowerCase(),
            `custom.${originalField}`
        ];
    }

    function generateNormalizedOutput() {
        const type = inputTypeSelect.value;
        const xmlText = inputXml.value.trim();
        
        if (!xmlText) {
            alert('Please enter some XML content first');
            return;
        }
        
        if (Object.keys(fieldMappings).length === 0) {
            alert('Please select and normalize some fields first');
            return;
        }
        
        try {
            const normalized = type === 'decoder' 
                ? DecoderProcessor.normalizeFields(xmlText, fieldMappings) 
                : RuleProcessor.normalizeFields(xmlText, fieldMappings);
            
            outputXml.textContent = normalized;
            
            // Add to history
            addToHistory(type, xmlText, normalized);
        } catch (e) {
            alert('Error generating normalized output: ' + e.message);
            console.error(e);
        }
    }

    function addToHistory(type, original, normalized) {
        const historyItem = {
            timestamp: new Date().toISOString(),
            type: type,
            input: original,
            output: normalized
        };
        
        history.unshift(historyItem);
        
        // Keep only last 50 items
        history = history.slice(0, 50);
        
        localStorage.setItem('normalizationHistory', JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        historyList.innerHTML = '';
        
        if (history.length === 0) {
            historyList.innerHTML = '<div class="history-empty">No history yet</div>';
            return;
        }
        
        history.forEach((item, index) => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';
            
            const date = new Date(item.timestamp);
            const timeString = date.toLocaleString();
            
            historyItem.innerHTML = `
                <div class="history-item-header">
                    <span><strong>${item.type}</strong> - ${timeString}</span>
                    <span class="history-delete" data-index="${index}">Delete</span>
                </div>
                <div class="history-preview">${item.input.substring(0, 50)}${item.input.length > 50 ? '...' : ''}</div>
            `;
            
            historyList.appendChild(historyItem);
            
            // Add delete event
            historyItem.querySelector('.history-delete').addEventListener('click', function() {
                const index = parseInt(this.getAttribute('data-index'));
                history.splice(index, 1);
                localStorage.setItem('normalizationHistory', JSON.stringify(history));
                renderHistory();
            });
        });
    }

    function clearHistory() {
        if (confirm('Are you sure you want to clear all history?')) {
            history = [];
            localStorage.removeItem('normalizationHistory');
            renderHistory();
        }
    }

    function downloadHistoryAsCsv() {
        if (history.length === 0) {
            alert('No history to download');
            return;
        }
        
        const now = new Date();
        const timestamp = now.toISOString().replace(/[:.]/g, '-');
        const filename = `wazuh-normalizer-history-${timestamp}.csv`;
        
        // CSV header
        let csv = 'Timestamp,Type,Original Input,Normalized Output\n';
        
        // Add rows
        history.forEach(item => {
            csv += `"${item.timestamp}","${item.type}","${escapeCsv(item.input)}","${escapeCsv(item.output)}"\n`;
        });
        
        // Create download link
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function escapeCsv(str) {
        return str.replace(/"/g, '""').replace(/\n/g, '\\n');
    }

    function updateGenerateButtonText() {
        generateOutputBtn.textContent = inputTypeSelect.value === 'decoder' 
            ? 'Generate Normalized Decoder' 
            : 'Generate Normalized Rule';
    }
});