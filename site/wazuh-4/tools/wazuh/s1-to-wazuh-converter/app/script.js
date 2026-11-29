// Global arrays for MITRE tags and history
const mitreTags = [];
let history = []; 
const savedMitreIds = []; 

// Custom Rule ID Range
const MIN_RULE_ID = 100000; 
const MAX_RULE_ID = 120000;

document.addEventListener('DOMContentLoaded', () => {
  loadSettingsFromLocalStorage();

  const ruleIdInput = document.getElementById('ruleIdInput');
  if (!ruleIdInput.value || parseInt(ruleIdInput.value, 10) < MIN_RULE_ID) {
    ruleIdInput.value = MIN_RULE_ID;
  }

  renderMitreTags();
  renderSavedMitreIds();
  renderHistory();

  const sentinelOneInput = document.getElementById('input');
  sentinelOneInput.addEventListener('dblclick', function() {
    if (this.value.trim() !== '') {
      this.value = '';
    }
  });

  document.getElementById('ruleNameInput').addEventListener('input', function () {
    this.classList.remove('error-highlight');
    localStorage.setItem('ruleNameInput', this.value);
  });

  document.getElementById('severitySelect').addEventListener('change', function() {
    localStorage.setItem('severitySelect', this.value);
  });
});

// --- FIXED: Advanced Parsing Logic ---
function splitByAndIgnoringQuotes(str) {
  const parts = [];
  let currentPart = '';
  let insideQuote = false;
  let parenthesesDepth = 0; // Track parentheses for IN (...) clauses

  for (let i = 0; i < str.length; i++) {
    const char = str[i];

    // Toggle quote state
    if (char === '"' || char === "'") {
      insideQuote = !insideQuote;
    }
    // Track parentheses depth (only if not inside quotes)
    else if (char === '(' && !insideQuote) {
      parenthesesDepth++;
    }
    else if (char === ')' && !insideQuote) {
      parenthesesDepth--;
    }

    // Check for " AND " separator
    // MUST start with space, match 'and', end with space
    // MUST NOT be inside quotes or parentheses
    if (!insideQuote && parenthesesDepth === 0 &&
        (str.substr(i, 5).toLowerCase() === ' and ')
       ) {
        if (currentPart.trim()) parts.push(currentPart.trim());
        currentPart = '';
        i += 4; // Skip the 5 characters of " and " (loop adds 1 more)
    } else {
      currentPart += char;
    }
  }
  // Push the final part
  if (currentPart.trim()) parts.push(currentPart.trim());
  return parts;
}

function convertQuery() {
  const input = document.getElementById('input').value;
  const ruleIdInput = document.getElementById('ruleIdInput');
  const ruleId = ruleIdInput.value.trim();
  const ruleNameInput = document.getElementById('ruleNameInput');
  const ruleName = ruleNameInput.value.trim();
  const severitySelect = document.getElementById('severitySelect');
  const severity = severitySelect.value;

  ruleNameInput.classList.remove('error-highlight');
  ruleIdInput.classList.remove('error-highlight');

  if (ruleName === '') {
    ruleNameInput.classList.add('error-highlight');
    showPopupMessage("Enter Rule Name", true);
    return;
  }

  // Validate Rule ID Range
  const currentRuleId = parseInt(ruleId, 10);
  if (isNaN(currentRuleId) || currentRuleId < MIN_RULE_ID || currentRuleId > MAX_RULE_ID) {
      ruleIdInput.classList.add('error-highlight');
      showPopupMessage(`Rule ID must be between ${MIN_RULE_ID} and ${MAX_RULE_ID}.`, true);
      return;
  }

  // Use the robust splitter
  const lines = splitByAndIgnoringQuotes(input);
  let fields = [];

  for (let line of lines) {
    line = line.trim();
    if (!line) continue;

    // 1. Handle "IN" operator
    let match = line.match(/^([\w.-]+)\s+in\s*\((.+?)\)$/i);
    if (match) {
        const key = match[1].trim();
        const valuesString = match[2];
        // Split values by comma, handling whitespace/quotes
        const values = valuesString.split(',').map(s => s.trim().replace(/^['"]|['"]$/g, ''));

        if (values.length === 1) {
            fields.push({ key, value: values[0] });
        } else if (values.length > 1) {
            // Escape special regex characters in the values
            const escapedValues = values.map(v => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
            const pcre2Value = `^(${escapedValues.join('|')})$`;
            fields.push({ key, value: pcre2Value, pcre2: true });
        }
        continue;
    }

    // 2. Handle "MATCHES" (Regex)
    match = line.match(/^([\w.-]+)\s+matches\s+(['"]?)(.*?)\2$/i);
    if (match) {
        const key = match[1].trim();
        const value = match[3].trim();
        fields.push({ key, value: value, pcre2: true });
        continue;
    }
    
    // 3. Handle "CONTAINS" (String Match)
    match = line.match(/^([\w.-]+)\s+contains\s+(['"]?)(.*?)\2$/i);
    if (match) {
        const key = match[1].trim();
        const value = match[3].trim();
        fields.push({ key, value: value, pcre2: false });
        continue;
    }

    // 4. Handle Standard Operators (=, !=, <=, >=, <, >)
    match = line.match(/^([\w.-]+)\s*(=|!=|<=|>=|<|>)\s*(['"]?)(.*?)\3$/);
    if (match) {
      const key = match[1].trim();
      const operator = match[2].trim();
      const value = match[4].trim();

      if (operator === '=') {
        fields.push({ key, value });
      } else if (operator === '!=') {
        fields.push({ key, value, negate: true });
      } else {
        // Numeric operators
        const pcre2Value = generateNumericRegex(operator, value);
        fields.push({ key, value: pcre2Value, pcre2: true });
      }
    }
  }

  // Construct XML
  let xml = `<rule id="${ruleId}" level="${severity}">\n`;
  // <if_sid> removed per instruction

  fields.forEach(field => {
    let tag = `  <field name="${field.key}"`;
    
    if (field.pcre2) tag += ` type="pcre2"`;
    if (field.negate) tag += ` negate="yes"`;

    tag += `>${field.value}</field>\n`;
    xml += tag;
  });

  xml += `  <description>${ruleName}</description>\n`;

  if (mitreTags.length > 0) {
    xml += `  <mitre>\n`;
    mitreTags.forEach(id => {
      xml += `    <id>${id}</id>\n`;
    });
    xml += `  </mitre>\n`;
  }

  xml += `</rule>`;

  // Output and Save
  document.getElementById('output').value = xml;

  history.unshift({
    inputQuery: input,
    ruleName: ruleName,
    wazuhRule: xml,
    ruleId: ruleId,
    severity: severity,
    mitreTags: [...mitreTags]
  });
  renderHistory();

  // Reset inputs & increment ID
  ruleNameInput.value = '';
  const nextId = parseInt(ruleId) + 1;
  if (nextId <= MAX_RULE_ID) {
     ruleIdInput.value = nextId;
  }

  mitreTags.length = 0;
  renderMitreTags();

  saveSettingsToLocalStorage();
}

// Helper: Generate Numeric Regex
function generateNumericRegex(operator, valueStr) {
    const num = parseInt(valueStr, 10);
    if (isNaN(num) || num < 0) return `${operator} ${valueStr}`;

    const sNum = String(num);
    const len = sNum.length;

    switch (operator) {
        case '<=':
             if (num === 0) return `^0$`;
             let regexLE = `^(`;
             if (len > 1) regexLE += `\\d{1,${len-1}}|`; 
             if (num < 100) regexLE += Array.from({length: num + 1}, (_, i) => i).join('|');
             else regexLE += `\\d{1,${len-1}}|${num}`; 
             regexLE += `)$`;
             return regexLE;

        case '>=':
             let regexGE = `^([1-9]\\d{${len},}`; 
             regexGE += `)$`; 
             return regexGE;

        case '>': 
            return `^([1-9]\\d{${len},})$`; 
            
        case '<':
             if (num === 0) return `^$`; 
             return `^(\\d{1,${len-1}})$`; 

        default: return `${operator} ${valueStr}`;
    }
}

// --- Standard Utility Functions (No changes needed below) ---
function loadSampleData() {
  const inputArea = document.getElementById('input');
  if (typeof sampleQuery !== 'undefined') {
    inputArea.value = sampleQuery;
    showPopupMessage("Sample query loaded!");
  } else {
    showPopupMessage("Could not load sample data.", true);
  }
}

function clearInput() { document.getElementById('input').value = ''; }
function clearOutput() { document.getElementById('output').value = ''; }

function copyInput() {
  navigator.clipboard.writeText(document.getElementById('input').value);
  showPopupMessage("Input copied to clipboard!");
}

function copyOutput() {
  navigator.clipboard.writeText(document.getElementById('output').value);
  showPopupMessage("Output copied to clipboard!");
}

function showPopupMessage(msg, isError = false) {
  const popup = document.getElementById('popup');
  popup.textContent = msg;
  popup.className = 'popup';
  if (isError) popup.classList.add('error');
  popup.classList.add('show');
  setTimeout(() => popup.classList.remove('show'), 2000);
}

document.getElementById('mitreIdInput').addEventListener('keydown', function (event) {
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    const value = this.value.trim().toUpperCase();
    if (value) {
        addMitreTag(value.startsWith('T') ? value : 'T' + value);
        this.value = '';
    }
  }
});

function addMitreTag(value) {
  if (value && !mitreTags.includes(value)) {
    mitreTags.push(value);
    renderMitreTags();
    if (!savedMitreIds.includes(value)) {
      savedMitreIds.push(value);
      renderSavedMitreIds();
    }
  }
}

function removeMitreTag(tagToRemove) {
  const index = mitreTags.indexOf(tagToRemove);
  if (index > -1) {
    mitreTags.splice(index, 1);
    renderMitreTags();
  }
}

function renderMitreTags() {
  const mitreTagsContainer = document.getElementById('mitreTags');
  mitreTagsContainer.innerHTML = '';
  mitreTags.forEach(tag => {
    const tagElement = document.createElement('span');
    tagElement.className = 'mitre-tag';
    tagElement.innerHTML = `${tag} <span class="mitre-tag-remove" onclick="removeMitreTag('${tag}')">&times;</span>`;
    mitreTagsContainer.appendChild(tagElement);
  });
}

function renderSavedMitreIds() {
  const savedMitreTagsContainer = document.getElementById('savedMitreTagsContainer');
  if (!savedMitreTagsContainer) return;
  savedMitreTagsContainer.innerHTML = '';
  savedMitreIds.forEach(tag => {
    const tagElement = document.createElement('span');
    tagElement.className = 'saved-mitre-tag';
    tagElement.textContent = tag;
    tagElement.onclick = () => addMitreTag(tag);
    savedMitreTagsContainer.appendChild(tagElement);
  });
}

function renderHistory() {
  const historyTableBody = document.querySelector('#historyTable tbody');
  historyTableBody.innerHTML = '';
  history.forEach((item, index) => {
    const row = historyTableBody.insertRow();
    
    // Rule Name
    const ruleNameCell = row.insertCell(0);
    const ruleNameDiv = document.createElement('div');
    ruleNameDiv.className = 'history-cell-content';
    ruleNameDiv.textContent = item.ruleName;
    ruleNameCell.appendChild(ruleNameDiv);

    // SentinelOne Rule
    const s1RuleCell = row.insertCell(1);
    const s1RuleDiv = document.createElement('div');
    s1RuleDiv.className = 'history-cell-content';
    s1RuleDiv.textContent = item.inputQuery;
    s1RuleCell.appendChild(s1RuleDiv);

    // Wazuh Rule
    const wazuhRuleCell = row.insertCell(2);
    const wazuhRuleDiv = document.createElement('div');
    wazuhRuleDiv.className = 'history-cell-content';
    wazuhRuleDiv.textContent = item.wazuhRule;
    wazuhRuleCell.appendChild(wazuhRuleDiv);

    // Actions
    const actionsCell = row.insertCell(3);

    const loadButton = document.createElement('button');
    loadButton.className = 'history-action-btn load';
    loadButton.title = 'Load Rule';
    loadButton.innerHTML = '<i class="fas fa-upload"></i>';
    loadButton.onclick = () => loadHistoryItem(item);
    actionsCell.appendChild(loadButton);

    const copyButton = document.createElement('button');
    copyButton.className = 'history-action-btn copy';
    copyButton.title = 'Copy Wazuh Rule';
    copyButton.innerHTML = '<i class="fas fa-copy"></i>';
    copyButton.onclick = () => {
      navigator.clipboard.writeText(item.wazuhRule);
      showPopupMessage("Rule copied to clipboard!");
    };
    actionsCell.appendChild(copyButton);

    const deleteButton = document.createElement('button');
    deleteButton.className = 'history-action-btn delete';
    deleteButton.title = 'Delete History Item';
    deleteButton.innerHTML = '<i class="fas fa-trash-alt"></i>';
    deleteButton.onclick = () => deleteHistoryItem(index);
    actionsCell.appendChild(deleteButton);
  });
}


function deleteHistoryItem(index) {
  history.splice(index, 1);
  renderHistory();
  saveSettingsToLocalStorage();
}

function clearHistory() {
  if (confirm('Are you sure you want to clear all history?')) {
    history = [];
    renderHistory();
    saveSettingsToLocalStorage();
  }
}

function downloadHistoryAsCsv() {
  let csvContent = "Rule Name,SentinelOne Rule,Wazuh Rule,Rule ID,Severity,MITRE Tags\n";
  history.forEach(item => {
    const ruleName = `"${(item.ruleName || '').replace(/"/g, '""')}"`;
    const sentinelOneRule = `"${(item.inputQuery || '').replace(/"/g, '""')}"`;
    const wazuhRule = `"${(item.wazuhRule || '').replace(/"/g, '""')}"`;
    const ruleId = `"${item.ruleId || ''}"`;
    const severity = `"${item.severity || ''}"`;
    const mitre = `"${(item.mitreTags || []).join(', ').replace(/"/g, '""')}"`;
    csvContent += `${ruleName},${sentinelOneRule},${wazuhRule},${ruleId},${severity},${mitre}\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', 'wazuh_rules_history.csv');
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function loadHistoryItem(item) {
  document.getElementById('input').value = item.inputQuery || '';
  document.getElementById('ruleNameInput').value = item.ruleName || '';
  document.getElementById('ruleIdInput').value = item.ruleId || MIN_RULE_ID;
  document.getElementById('severitySelect').value = item.severity || '3';

  mitreTags.length = 0;
  if (item.mitreTags && Array.isArray(item.mitreTags)) {
    mitreTags.push(...item.mitreTags);
  }
  renderMitreTags();

  document.getElementById('output').value = '';
  showPopupMessage("Rule loaded from history!");
}

document.getElementById('increaseRuleId').addEventListener('click', () => {
    const ruleIdInput = document.getElementById('ruleIdInput');
    let currentId = parseInt(ruleIdInput.value, 10) || MIN_RULE_ID;
    if (currentId < MAX_RULE_ID) {
        ruleIdInput.value = currentId + 1;
    }
});

document.getElementById('decreaseRuleId').addEventListener('click', () => {
    const ruleIdInput = document.getElementById('ruleIdInput');
    let currentId = parseInt(ruleIdInput.value, 10) || MIN_RULE_ID;
    if (currentId > MIN_RULE_ID) {
        ruleIdInput.value = currentId - 1;
    }
});

function loadSettingsFromLocalStorage() {
  try {
    document.getElementById('ruleNameInput').value = localStorage.getItem('ruleNameInput') || '';
    document.getElementById('ruleIdInput').value = localStorage.getItem('ruleIdInput') || MIN_RULE_ID;
    document.getElementById('severitySelect').value = localStorage.getItem('severitySelect') || '3';
    const savedHistory = localStorage.getItem('history');
    if(savedHistory) history = JSON.parse(savedHistory);
    const savedMitreIdsStorage = localStorage.getItem('savedMitreIds');
    if(savedMitreIdsStorage) savedMitreIds.push(...JSON.parse(savedMitreIdsStorage));
  } catch (e) {
    console.error("Error loading from localStorage", e);
    localStorage.clear();
  }
}

function saveSettingsToLocalStorage() {
    localStorage.setItem('ruleNameInput', document.getElementById('ruleNameInput').value);
    localStorage.setItem('ruleIdInput', document.getElementById('ruleIdInput').value);
    localStorage.setItem('severitySelect', document.getElementById('severitySelect').value);
    localStorage.setItem('history', JSON.stringify(history));
    localStorage.setItem('savedMitreIds', JSON.stringify(savedMitreIds));
}