document.addEventListener('DOMContentLoaded', () => {
    loadHistory();
});

let history = [];

function convertQuery() {
    const input = document.getElementById("input").value.trim();

    if (!input) {
        showPopupMessage("Please enter a query to convert", true);
        return;
    }

    const inputFields = extractFieldsFromQuery(input);
    const missingFields = findMissingFields(inputFields);

    if (missingFields.length > 0) {
        showErrorPopup(missingFields);
        return;
    }

    let output = input;
    output = output.replace(/Contains Anycase/gi, 'contains:anycase');

    Object.entries(fieldMap).forEach(([legacyField, newField]) => {
        const regex = new RegExp("\\b" + legacyField + "\\b", "gi");
        output = output.replace(regex, newField);
    });

    output = convertDoubleQuotesToSingle(output);
    document.getElementById("output").value = output;

    // Add to history
    addToHistory(input, output);
}

function addToHistory(inputQuery, outputQuery) {
    const timestamp = new Date().toLocaleString();
    history.unshift({ timestamp, inputQuery, outputQuery });
    if (history.length > 20) { // Keep last 20 entries
        history.pop();
    }
    saveHistory();
    renderHistory();
}

function renderHistory() {
    const historyTableBody = document.querySelector('#historyTable tbody');
    historyTableBody.innerHTML = '';
    history.forEach((item, index) => {
        const row = historyTableBody.insertRow();
        
        const timeCell = row.insertCell(0);
        const timeDiv = document.createElement('div');
        timeDiv.className = 'history-cell-content';
        timeDiv.textContent = item.timestamp;
        timeCell.appendChild(timeDiv);

        const inputCell = row.insertCell(1);
        const inputDiv = document.createElement('div');
        inputDiv.className = 'history-cell-content';
        inputDiv.textContent = item.inputQuery;
        inputCell.appendChild(inputDiv);
        
        const outputCell = row.insertCell(2);
        const outputDiv = document.createElement('div');
        outputDiv.className = 'history-cell-content';
        outputDiv.textContent = item.outputQuery;
        outputCell.appendChild(outputDiv);

        const actionsCell = row.insertCell(3);
        
        const loadButton = document.createElement('button');
        loadButton.className = 'history-action-btn load';
        loadButton.title = 'Load Query';
        loadButton.innerHTML = '<i class="fas fa-upload"></i>';
        loadButton.onclick = () => loadHistoryItem(index);
        actionsCell.appendChild(loadButton);

        const copyButton = document.createElement('button');
        copyButton.className = 'history-action-btn copy';
        copyButton.title = 'Copy Output';
        copyButton.innerHTML = '<i class="fas fa-copy"></i>';
        copyButton.onclick = () => {
            navigator.clipboard.writeText(item.outputQuery);
            showPopupMessage("Copied to clipboard!");
        };
        actionsCell.appendChild(copyButton);

        const deleteButton = document.createElement('button');
        deleteButton.className = 'history-action-btn delete';
        deleteButton.title = 'Delete Item';
        deleteButton.innerHTML = '<i class="fas fa-trash-alt"></i>';
        deleteButton.onclick = () => deleteHistoryItem(index);
        actionsCell.appendChild(deleteButton);
    });
}

function loadHistoryItem(index) {
    document.getElementById('input').value = history[index].inputQuery;
    document.getElementById('output').value = history[index].outputQuery;
    showPopupMessage("Loaded from history!");
}

function deleteHistoryItem(index) {
    history.splice(index, 1);
    saveHistory();
    renderHistory();
}

function clearHistory() {
    if (history.length > 0 && confirm("Are you sure you want to clear all history?")) {
        history = [];
        saveHistory();
        renderHistory();
    }
}

function saveHistory() {
    localStorage.setItem('s1qlConverterHistory', JSON.stringify(history));
}

function loadHistory() {
    const savedHistory = localStorage.getItem('s1qlConverterHistory');
    if (savedHistory) {
        history = JSON.parse(savedHistory);
        renderHistory();
    }
}

function downloadHistoryAsCsv() {
    if (history.length === 0) {
        showPopupMessage("History is empty.", true);
        return;
    }
    let csvContent = "Timestamp,S1QL 1.0,S1QL 2.0\n";
    history.forEach(item => {
        const row = [item.timestamp, `"${item.inputQuery.replace(/"/g, '""')}"`, `"${item.outputQuery.replace(/"/g, '""')}"`].join(',');
        csvContent += row + "\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 's1ql_converter_history.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function loadSampleData() {
    if (typeof sampleQuery !== 'undefined') {
        document.getElementById('input').value = sampleQuery;
        showPopupMessage("Sample query loaded!");
    } else {
        showPopupMessage("Could not load sample data.", true);
    }
}

function extractFieldsFromQuery(query) {
    const fieldRegex = /(\b[a-zA-Z_][a-zA-Z0-9._]*\b)(?=\s*(=|!=|in|contains|matches))/g;
    return [...new Set(Array.from(query.matchAll(fieldRegex), m => m[1]))];
}

function findMissingFields(inputFields) {
    const missingFields = [];
    const lowerCaseFieldMapKeys = Object.keys(fieldMap).map(k => k.toLowerCase());
    for (const field of inputFields) {
        if (!lowerCaseFieldMapKeys.includes(field.toLowerCase())) {
            missingFields.push(field);
        }
    }
    return missingFields;
}

function convertDoubleQuotesToSingle(query) {
    return query.replace(/"([^"]*?)"/g, `'` + '$1' + `'`);
}

function showErrorPopup(missingFields) {
    const popup = document.getElementById("errorPopup");
    const missingFieldsContainer = document.getElementById("missingFields");
    missingFieldsContainer.innerHTML = missingFields.map(field => `<div class="error-field">${field}</div>`).join('');
    popup.classList.add("show");
}

function closeErrorPopup() {
    document.getElementById("errorPopup").classList.remove("show");
}

function copyMissingFields() {
    const missingFieldsText = Array.from(document.querySelectorAll("#missingFields .error-field")).map(el => el.textContent).join('\n');
    navigator.clipboard.writeText(missingFieldsText).then(() => {
        showPopupMessage("Copied missing fields!");
    });
}

function showPopupMessage(msg, isError = false) {
    const popup = document.getElementById('popup');
    popup.textContent = msg;
    popup.className = 'popup';
    if (isError) popup.classList.add('error');
    popup.classList.add('show');
    setTimeout(() => popup.classList.remove('show'), 2000);
}

function copyOutput() {
    const outputText = document.getElementById("output").value;
    if (!outputText) return;
    navigator.clipboard.writeText(outputText).then(() => showPopupMessage("Copied to clipboard!"));
}

function copyInput() {
    const inputText = document.getElementById("input").value;
    if (!inputText) return;
    navigator.clipboard.writeText(inputText).then(() => showPopupMessage("Copied to clipboard!"));
}

function clearInput() { document.getElementById("input").value = ""; }
function clearOutput() { document.getElementById("output").value = ""; }