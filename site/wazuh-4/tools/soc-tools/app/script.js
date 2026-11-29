// DOM Elements
const sampleBtn = document.querySelector('.textarea-icon.sample-top-right');
const toolSelect = document.getElementById('toolSelect');
const optionSelect = document.getElementById('optionSelect');
const inputTextarea = document.getElementById('input');
const outputContainer = document.getElementById('output');
const convertBtn = document.getElementById('convertBtn');
const copyBtns = document.querySelectorAll('.textarea-icon.copy');
const deleteBtns = document.querySelectorAll('.textarea-icon.delete');
const successPopup = document.getElementById('successPopup');
const errorPopup = document.getElementById('errorPopup');
const errorMessage = document.getElementById('error-message');
const closeErrorPopupBtn = document.getElementById('closeErrorPopupBtn');
const convertButtonText = document.querySelector('.button-text');
const convertButtonIcon = document.querySelector('.button-icon');
const downloadHistoryBtn = document.getElementById('downloadHistoryBtn');

// Tool options configuration
const toolOptions = {
  "IP Address Converter": ["SentinelOne", "Rapid7", "Splunk (Conceptual)"],
  "Hash Converter": ["SentinelOne", "Rapid7", "Splunk (Conceptual)"],
  "URL Converter": ["SentinelOne", "Rapid7", "Splunk (Conceptual)"],
  "IPs, Hashs, URLs and Domains together Converter": ["SentinelOne", "Rapid7", "Splunk (Conceptual)"],
  "Email Header Data Extractor": ["IP Addresses", "Domain Names", "Email Addresses"],
  "Key Value Pair Extractor from Logs": ["XML Logs", "Key Values Paired with \"=\""]
};

// Initialize the application
function init() {
  loadTools();
  setupEventListeners();
  loadSavedPreferences();
  renderHistory();
}

// Load tools into the select dropdown
function loadTools() {
  toolSelect.innerHTML = '<option value="">-- Select Tool --</option>';
  for (let tool in toolOptions) {
    let option = document.createElement('option');
    option.value = tool;
    option.textContent = tool;
    toolSelect.appendChild(option);
  }
}

// Set up all event listeners
function setupEventListeners() {
  toolSelect.addEventListener('change', () => {
    updateOptions();
    savePreferences();
  });
  optionSelect.addEventListener('change', savePreferences);
  convertBtn.addEventListener('click', convertQuery);
  copyBtns.forEach(btn => btn.addEventListener('click', copyTextareaContent));
  deleteBtns.forEach(btn => btn.addEventListener('click', clearTextarea));
  sampleBtn.addEventListener('click', loadSampleData);
  closeErrorPopupBtn.addEventListener('click', closeErrorPopup);

  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', clearAllHistory);
  }
  
  if (downloadHistoryBtn) {
    downloadHistoryBtn.addEventListener('click', downloadHistoryAsCSV);
  }
}

// Persistent Preferences
function savePreferences() {
  localStorage.setItem('selectedTool', toolSelect.value);
  localStorage.setItem('selectedOption', optionSelect.value);
}

function loadSavedPreferences() {
  const savedTool = localStorage.getItem('selectedTool');
  const savedOption = localStorage.getItem('selectedOption');
  if (savedTool) {
    toolSelect.value = savedTool;
    updateOptions();
    if (savedOption && toolOptions[savedTool] && toolOptions[savedTool].includes(savedOption)) {
      optionSelect.value = savedOption;
    }
  }
}

// Update options based on selected tool
function updateOptions() {
  const selectedTool = toolSelect.value;
  optionSelect.innerHTML = '<option value="">-- Select Option --</option>';
  if (toolOptions[selectedTool]) {
    toolOptions[selectedTool].forEach(option => {
      let opt = document.createElement('option');
      opt.value = option;
      opt.textContent = option;
      optionSelect.appendChild(opt);
    });
    optionSelect.value = toolOptions[selectedTool][0];
  }
}

// Sample data loader
function loadSampleData() {
  const selectedTool = toolSelect.value;
  const selectedOption = optionSelect.value;

  if (!selectedTool) {
    showErrorPopup("Please select a tool first.");
    return;
  }

  if (window.sampleData && sampleData[selectedTool]) {
    let data = sampleData[selectedTool];
    if (typeof data === 'object' && data !== null) {
      if (selectedOption && data[selectedOption]) {
        inputTextarea.value = data[selectedOption];
        showSuccessPopup("Sample data loaded!");
      } else {
        showErrorPopup("Please select a valid option for this tool.");
      }
    } else {
      inputTextarea.value = data;
      showSuccessPopup("Sample data loaded!");
    }
  } else {
    showErrorPopup("No sample data available for this tool.");
  }
}

// --- UPDATED FUNCTION TO RENDER IP TAGS (ONE-BY-ONE WITH COPY ICON) ---
function renderIpTags(publicIps, privateIps) {
    outputContainer.innerHTML = '';

    const createIpEntry = (ip, isPublic) => {
        // Create a wrapper for each IP entry
        const entryWrapper = document.createElement('div');
        entryWrapper.className = 'ip-entry';

        // Create the IP tag itself
        const tag = document.createElement('span');
        tag.className = `ip-tag ${isPublic ? 'ip-tag-public' : 'ip-tag-private'}`;
        tag.textContent = ip;
        
        let displayItem;
        if (isPublic) {
            // If public, make it a clickable link
            const link = document.createElement('a');
            link.href = `https://whatismyipaddress.com/ip/${ip}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.appendChild(tag);
            displayItem = link;
        } else {
            // If private, it's just the tag
            displayItem = tag;
        }
        
        entryWrapper.appendChild(displayItem);

        // Create the copy icon
        const copyIcon = document.createElement('button');
        copyIcon.className = 'ip-copy-icon';
        copyIcon.innerHTML = '<i class="fas fa-copy"></i>';
        copyIcon.title = 'Copy IP Address';
        copyIcon.addEventListener('click', () => {
            navigator.clipboard.writeText(ip)
                .then(() => showSuccessPopup(`Copied: ${ip}`))
                .catch(err => showErrorPopup('Failed to copy IP.'));
        });
        
        entryWrapper.appendChild(copyIcon);
        return entryWrapper;
    };

    if (publicIps.length > 0) {
        const container = document.createElement('div');
        container.className = 'ip-tag-container';
        const title = document.createElement('h4');
        title.textContent = 'Public IPs';
        container.appendChild(title);
        publicIps.forEach(ip => {
            container.appendChild(createIpEntry(ip, true));
        });
        outputContainer.appendChild(container);
    }

    if (privateIps.length > 0) {
        const container = document.createElement('div');
        container.className = 'ip-tag-container';
        const title = document.createElement('h4');
        title.textContent = 'Private IPs';
        container.appendChild(title);
        privateIps.forEach(ip => {
            container.appendChild(createIpEntry(ip, false));
        });
        outputContainer.appendChild(container);
    }
}


// Main conversion function
async function convertQuery() {
  const input = inputTextarea.value.trim();
  if (!input) {
    showErrorPopup("Please enter data into the input field to convert.");
    return;
  }
  const selectedTool = toolSelect.value;
  const selectedOption = optionSelect.value;
  if (!selectedTool || !selectedOption) {
    showErrorPopup("Please select both a conversion tool and a target platform/option.");
    return;
  }

  convertBtn.classList.add('loading');
  convertButtonText.textContent = 'Converting...';
  convertButtonIcon.innerHTML = '<i class="fas fa-spinner"></i>';
  outputContainer.innerHTML = '';

  try {
    let result = '';
    const list = input.split(/[\n\s,]+/).map(item => item.trim()).filter(item => item);
    
    switch(selectedTool) {
      case 'IP Address Converter':
        result = IPconvertQuery(list, selectedOption);
        break;
      case 'Hash Converter':
        result = HashconvertQuery(list, selectedOption);
        break;
      case 'URL Converter':
        result = URLconvertQuery(list, selectedOption);
        break;
      case 'IPs, Hashs, URLs and Domains together Converter':
        result = CombinedconvertQuery(list, selectedOption);
        break;
      case 'Email Header Data Extractor':
        result = EmailHeaderconvertQuery(input, selectedOption);
        break;
      case 'Key Value Pair Extractor from Logs':
        result = KeyValueconvertQuery(input, selectedOption);
        break;
      default:
        throw new Error(`Conversion logic for "${selectedTool}" is not implemented yet.`);
    }
    
    let historyOutput = '';

    if (selectedTool === 'Email Header Data Extractor' && selectedOption === 'IP Addresses') {
        renderIpTags(result.displayObject.publicIps, result.displayObject.privateIps);
        historyOutput = result.stringValue;
    } else {
        outputContainer.innerHTML = `<pre>${result}</pre>`;
        historyOutput = result;
    }
    
    showSuccessPopup('Conversion successful!');
    
    const historyItem = {
      tool: selectedTool,
      option: selectedOption,
      input: inputTextarea.value,
      output: historyOutput,
      timestamp: new Date().toISOString()
    };
    saveToHistory(historyItem);
    renderHistory();

  } catch (error) {
    showErrorPopup(error.message);
  } finally {
    convertBtn.classList.remove('loading');
    convertButtonText.textContent = 'Convert';
    convertButtonIcon.innerHTML = '<i class="fas fa-arrow-right"></i>';
  }
}

// --- History Functions ---
function downloadHistoryAsCSV() {
    const history = getHistory();
    if (history.length === 0) {
        showErrorPopup("History is empty. Nothing to download.");
        return;
    }

    const headers = ['Timestamp', 'Tool', 'Option', 'Input', 'Output'];

    const escapeCSVValue = (value) => {
        if (value == null) return '';
        const stringValue = String(value);
        if (/[",\n\r]/.test(stringValue)) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
    };

    const csvRows = history.map(row => 
        [
            new Date(row.timestamp).toLocaleString(),
            row.tool,
            row.option,
            row.input,
            row.output
        ].map(escapeCSVValue).join(',')
    );

    const csvContent = [headers.join(','), ...csvRows].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        const date = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `cyberio_history_${date}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    showSuccessPopup("History downloaded!");
}

function getHistory() {
  return JSON.parse(localStorage.getItem('conversionHistory')) || [];
}

function saveToHistory(item) {
  let history = getHistory();
  history.unshift(item);
  if (history.length > 10) {
    history.pop();
  }
  localStorage.setItem('conversionHistory', JSON.stringify(history));
}

function removeFromHistory(timestamp) {
    let history = getHistory();
    const updatedHistory = history.filter(item => item.timestamp !== timestamp);
    localStorage.setItem('conversionHistory', JSON.stringify(updatedHistory));
    renderHistory();
}

function clearAllHistory() {
    if (confirm('Are you sure you want to clear all history? This action cannot be undone.')) {
        localStorage.removeItem('conversionHistory');
        renderHistory();
    }
}

function renderHistory() {
  const history = getHistory();
  const historyTableBody = document.querySelector('#historyTable tbody');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');

  if (!historyTableBody || !clearHistoryBtn) return;

  historyTableBody.innerHTML = '';
  
  if (history.length === 0) {
      const row = document.createElement('tr');
      row.innerHTML = `<td colspan="6" style="text-align: center; padding: 1rem;">No history yet.</td>`;
      historyTableBody.appendChild(row);
      clearHistoryBtn.style.display = 'none';
      return;
  }
  
  clearHistoryBtn.style.display = 'inline-flex';

  history.forEach(item => {
    const row = document.createElement('tr');
    const truncatedInput = item.input.substring(0, 100) + (item.input.length > 100 ? '...' : '');
    
    let truncatedOutput = '';
    if (typeof item.output === 'string') {
        truncatedOutput = item.output.substring(0, 100) + (item.output.length > 100 ? '...' : '');
    } else {
        truncatedOutput = '[Formatted Object]';
    }
    
    row.innerHTML = `
      <td>${new Date(item.timestamp).toLocaleString()}</td>
      <td>${item.tool}</td>
      <td>${item.option}</td>
      <td><pre>${truncatedInput}</pre></td>
      <td><pre>${truncatedOutput}</pre></td>
      <td class="history-actions">
        <button class="history-copy-btn" title="Copy Full Output" data-output="${encodeURIComponent(item.output)}"><i class="fas fa-copy"></i></button>
        <button class="history-remove-btn" title="Remove Entry" data-timestamp="${item.timestamp}"><i class="fas fa-times"></i></button>
      </td>
    `;
    historyTableBody.appendChild(row);
  });
  
  document.querySelectorAll('.history-copy-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
          const output = decodeURIComponent(e.currentTarget.dataset.output);
          navigator.clipboard.writeText(output)
              .then(() => showSuccessPopup('Query copied from history!'))
              .catch(err => showErrorPopup('Failed to copy: ' + err));
      });
  });

  document.querySelectorAll('.history-remove-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
          const timestamp = e.currentTarget.dataset.timestamp;
          removeFromHistory(timestamp);
      });
  });
}


// --- UI Helper Functions ---

function copyTextareaContent(e) {
  const targetId = e.currentTarget.dataset.target;
  const element = document.getElementById(targetId);
  
  if (!element || (!element.innerText.trim() && !element.value.trim()) || (element.innerText && element.innerText.includes('will appear here'))) {
    showErrorPopup('Nothing to copy from this field.');
    return;
  }

  let textToCopy = '';

  const ipTagContainer = element.querySelector('.ip-tag-container');
  if (ipTagContainer) {
    const lines = [];
    const containers = element.querySelectorAll('.ip-tag-container');
    containers.forEach(container => {
      const title = container.querySelector('h4').textContent;
      lines.push(title);
      const ips = container.querySelectorAll('.ip-tag');
      ips.forEach(ip => {
        lines.push(ip.textContent);
      });
      lines.push('');
    });
    textToCopy = lines.join('\n').trim();
  } else {
    textToCopy = element.innerText || element.value;
  }

  navigator.clipboard.writeText(textToCopy)
    .then(() => showSuccessPopup('Copied to clipboard!'))
    .catch(err => showErrorPopup('Failed to copy text: ' + err));
}

function clearTextarea(e) {
  const wrapper = e.target.closest('.textarea-wrapper');
  const outputDiv = wrapper.querySelector('.output-container');
  const inputArea = wrapper.querySelector('textarea');

  if (outputDiv) {
    outputDiv.innerHTML = '<span class="placeholder-text">Converted query will appear here...</span>';
  } else if (inputArea) {
    inputArea.value = '';
  }
}

function showSuccessPopup(message) {
  successPopup.textContent = message;
  successPopup.classList.remove('popup-copy-success', 'popup-convert-success');
  if (message.includes('Copied')) {
      successPopup.classList.add('popup-copy-success');
  } else {
      successPopup.classList.add('popup-convert-success');
  }
  successPopup.classList.add('show');
  setTimeout(() => successPopup.classList.remove('show'), 3000);
}

function showErrorPopup(message) {
  errorMessage.textContent = message;
  errorPopup.classList.add('show');
}

function closeErrorPopup() {
  errorPopup.classList.remove('show');
}

// Initialize the application
document.addEventListener('DOMContentLoaded', init);