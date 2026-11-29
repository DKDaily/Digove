// ui_script.js (Final Version: Test Simulator - Scroll Reset & Header Extraction)

document.addEventListener('DOMContentLoaded', function() {
    // --- STATE MANAGEMENT ---
    let globalFieldMap = new Map();
    let customFieldMap = new Map();
    let typingEffectEnabled = true;
    let isAdvancedMode = false;
    let activeDecoderForTesting = null;
    
    // 0 = Default, 1 = A-Z, 2 = Z-A, 3 = Standard Fields Top
    let currentSortState = 0; 

    // --- ELEMENT REFERENCES ---
    const elements = {
        logSourceInput: document.getElementById("logSource"),
        logTypeSelect: document.getElementById("logType"),
        logsTextarea: document.getElementById("logs"),
        parseLogsBtn: document.getElementById("parseLogsBtn"),
        copyOutputBtn: document.getElementById("copyOutputBtn"),
        downloadXMLBtn: document.getElementById("downloadXMLBtn"),
        sampleDataBtn: document.getElementById("sampleDataBtn"),
        selectAllCheckbox: document.getElementById("selectAllCheckbox"),
        fieldListDiv: document.getElementById("fieldList"),
        selectedListDiv: document.getElementById("selectedList"),
        outputContainer: document.getElementById("outputContainer"),
        outputCode: document.getElementById("output"),
        lineNumbersDiv: document.getElementById("lineNumbers"),
        loadingOverlay: document.getElementById("loadingOverlay"),
        logsError: document.getElementById("logsError"),
        selectedFieldsError: document.getElementById("selectedFieldsError"),
        generationError: document.getElementById("generationError"),
        disableTypingEffectToggle: document.getElementById("disableTypingEffectToggle"),
        sectionSpinner: document.getElementById("sectionSpinner"),
        outputSectionContainer: document.querySelector('.fields-container-box.mt-6:last-of-type'),
        fieldSelectionContainer: document.querySelector('.fields-container-box.mt-4'),
        clearAllBtn: document.getElementById("clearAllBtn"),
        generateDecoderBtn: document.getElementById("generateDecoderBtn"),
        decoderTypeToggle: document.getElementById("decoderTypeToggle"),
        decoderTypeDropdown: document.getElementById("decoderTypeDropdown"),
        generateAdvancedBtn: document.getElementById("generateAdvancedBtn"),
        generateBasicBtn: document.getElementById("generateBasicBtn"),
        customPrematchInput: document.getElementById("customPrematchInput"),
        customPrematchContainer: document.getElementById("customPrematchContainer"),
        testDecoderBtn: document.getElementById("testDecoderBtn"),
        testModal: document.getElementById("testModal"),
        closeModalBtn: document.getElementById("closeModalBtn"),
        modalResults: document.getElementById("modalResults"),
        extractedFieldCount: document.getElementById("extractedFieldCount"),
        selectedFieldCount: document.getElementById("selectedFieldCount"),
        copyResultsBtn: document.getElementById("copyResultsBtn"),
        modalCopyFeedback: document.getElementById("modalCopyFeedback"),
        mainCopyFeedback: document.getElementById("mainCopyFeedback"),
        // SEARCH & SORT ELEMENTS
        extractedSearchInput: document.getElementById("extractedSearchInput"),
        selectedSearchInput: document.getElementById("selectedSearchInput"),
        sortSelectedBtn: document.getElementById("sortSelectedBtn")
    };

    // --- HELPER: GET STANDARD FIELDS ---
    const getStandardFieldSet = () => {
        const set = new Set();
        if (window.commonNormalizedFields) {
            window.commonNormalizedFields.forEach(f => {
                if(f.normalized && !f.normalized.startsWith("--")) {
                    set.add(f.normalized);
                }
            });
        }
        return set;
    };
    const standardFieldsSet = getStandardFieldSet();


    // --- UI HELPER FUNCTIONS ---
    const showLoadingSpinner = (show) => {
        if (show) {
            elements.sectionSpinner.style.display = "block";
            elements.loadingOverlay.style.display = "block";
            requestAnimationFrame(() => elements.loadingOverlay.style.opacity = 1);
        } else {
            elements.loadingOverlay.style.opacity = 0;
            setTimeout(() => {
                elements.sectionSpinner.style.display = "none";
                elements.loadingOverlay.style.display = "none";
            }, 300);
        }
    };

    const displayErrorMessage = (element, message) => {
        if(element) {
            element.textContent = message;
            element.classList.add("show");
        }
    };

    const hideErrorMessage = (element) => {
        if(element && element.classList.contains("show")) {
            element.classList.remove("show");
            setTimeout(() => element.textContent = "", 300);
        }
    };
    
    const showFeedbackMessage = (element, message, duration) => {
        element.textContent = message;
        element.classList.add('show');
        setTimeout(() => {
            element.classList.remove('show');
        }, duration);
    };

    const typeOutDecoder = (content) => {
        elements.lineNumbersDiv.innerHTML = '';
        elements.outputCode.textContent = '';

        if (!typingEffectEnabled) {
            const lines = content.split('\n');
            lines.forEach((line, index) => {
                elements.outputCode.textContent += line + '\n';
                elements.lineNumbersDiv.innerHTML += `<span>${index + 1}</span>`;
            });
            elements.outputContainer.scrollTop = elements.outputContainer.scrollHeight;
            elements.outputSectionContainer.scrollIntoView({ behavior: 'smooth', block: 'end' });
            return;
        }

        const lines = content.split('\n');
        let lineIndex = 0, charIndex = 0;
        const speed = 5;

        const type = () => {
            elements.outputSectionContainer.scrollIntoView({ behavior: 'smooth', block: 'end' });

            if (lineIndex < lines.length) {
                const currentLine = lines[lineIndex];
                if (charIndex < currentLine.length) {
                    elements.outputCode.textContent += currentLine.charAt(charIndex++);
                    elements.outputContainer.scrollTop = elements.outputContainer.scrollHeight;
                    setTimeout(type, speed);
                } else {
                    elements.outputCode.textContent += '\n';
                    elements.outputContainer.scrollTop = elements.outputContainer.scrollHeight;
                    lineIndex++;
                    charIndex = 0;
                    if(lineIndex < lines.length) elements.lineNumbersDiv.innerHTML += `<span>${lineIndex + 1}</span>`;
                    setTimeout(type, speed);
                }
            }
        };
        if (lines.length > 0) elements.lineNumbersDiv.innerHTML = `<span>1</span>`;
        type();
    };

    const updateFieldCounts = () => {
        elements.extractedFieldCount.textContent = globalFieldMap.size;
        elements.selectedFieldCount.textContent = customFieldMap.size;
    };
    
    // --- UPDATE SORT BUTTON UI ---
    const updateSortButtonUI = (currentState) => {
        const btnIcon = elements.sortSelectedBtn.querySelector('i');
        const btnText = elements.sortSelectedBtn.querySelector('span');

        let nextState = (currentState + 1) % 4;
        
        if (elements.selectAllCheckbox.checked && nextState === 1) {
            nextState = 2; 
        }

        if (nextState === 1) {
            btnIcon.className = 'fa-solid fa-arrow-down-a-z';
            btnText.textContent = 'Sort A-Z';
            elements.sortSelectedBtn.style.color = 'var(--accent)'; 
        } 
        else if (nextState === 2) {
            btnIcon.className = 'fa-solid fa-arrow-down-z-a';
            btnText.textContent = 'Sort Z-A'; 
            elements.sortSelectedBtn.style.color = 'var(--accent)';
        } 
        else if (nextState === 3) {
            btnIcon.className = 'fa-solid fa-shield-halved';
            btnText.textContent = 'Standard Fields Top';
            elements.sortSelectedBtn.style.color = 'var(--success)'; 
        }
        else if (nextState === 0) {
            if (elements.selectAllCheckbox.checked) {
                btnIcon.className = 'fa-solid fa-arrow-down-a-z'; 
                btnText.textContent = 'Reset Order (A-Z)';
            } else {
                btnIcon.className = 'fa-solid fa-rotate-left'; 
                btnText.textContent = 'Reset Order';
            }
            elements.sortSelectedBtn.style.color = 'var(--text-secondary)';
        }
    };

    // --- HELPER: Locate and Highlight Only ---
    const locateAndExpandExtractedField = (originalName) => {
        const buttons = Array.from(elements.fieldListDiv.querySelectorAll('button'));
        const targetBtn = buttons.find(btn => btn.dataset.key === originalName);
        
        if (!targetBtn) return;
        
        const wrapper = targetBtn.parentElement;

        if (wrapper.style.display === 'none') {
            elements.extractedSearchInput.value = "";
            document.getElementById('extractedSearchWrapper').classList.remove('active');
            triggerSearch(elements.extractedSearchInput, elements.fieldListDiv);
        }

        wrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });

        wrapper.classList.remove('highlight-flash'); 
        void wrapper.offsetWidth; 
        wrapper.classList.add('highlight-flash');
        
        setTimeout(() => wrapper.classList.remove('highlight-flash'), 1500);
    };

    // --- RENDER FUNCTIONS ---
    const renderExtractedFields = () => {
        elements.fieldListDiv.innerHTML = "";
        const sortedKeys = [...globalFieldMap.keys()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

        if (sortedKeys.length === 0) {
            elements.fieldListDiv.innerHTML = "<p class='text-center mt-4'>No fields extracted. Check log format.</p>";
        }

        sortedKeys.forEach(key => {
            const values = globalFieldMap.get(key);
            const wrapper = document.createElement("div");
            wrapper.className = "field-item";
            wrapper.dataset.searchKey = key.toLowerCase();

            const label = document.createElement("span");
            label.textContent = key;
            label.className = "min-w-[140px]";

            const valueSelect = document.createElement("select");
            valueSelect.className = "input-box flex-grow mr-2";
            values.forEach(val => valueSelect.add(new Option(val, val)));

            const addBtn = document.createElement("button");
            addBtn.dataset.key = key;
            if(customFieldMap.has(key)) {
                addBtn.textContent = "-";
                addBtn.className = "btn-remove ml-2";
            } else {
                addBtn.textContent = "+";
                addBtn.className = "btn-primary ml-2";
            }

            addBtn.onclick = () => handleFieldSelectionToggle(key);

            wrapper.append(label, valueSelect, addBtn);
            elements.fieldListDiv.appendChild(wrapper);
        });
        updateFieldCounts();
        triggerSearch(elements.extractedSearchInput, elements.fieldListDiv);
    };

    const renderSelectedFields = () => {
        elements.selectedListDiv.innerHTML = "";
        
        let entries = Array.from(customFieldMap.entries());

        if (currentSortState === 1) { 
            entries.sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()));
        } else if (currentSortState === 2) { 
            entries.sort((a, b) => b[0].toLowerCase().localeCompare(a[0].toLowerCase()));
        } else if (currentSortState === 3) { 
            entries.sort((a, b) => {
                const isStandardA = standardFieldsSet.has(a[1]); 
                const isStandardB = standardFieldsSet.has(b[1]);
                
                if (isStandardA && !isStandardB) return -1; 
                if (!isStandardA && isStandardB) return 1;  
                
                return a[0].toLowerCase().localeCompare(b[0].toLowerCase());
            });
        }

        entries.forEach(([originalName, customName]) => {
            const li = createSelectedFieldItem(originalName, customName);
            elements.selectedListDiv.appendChild(li);
        });
        
        updateSelectAllCheckboxState();
        updateFieldCounts();
        triggerSearch(elements.selectedSearchInput, elements.selectedListDiv);
    };

    const createSelectedFieldItem = (originalName, customName) => {
        const li = document.createElement("li");
        li.className = "field-item";
        li.dataset.key = originalName;
        li.dataset.searchKey = (originalName + " " + customName).toLowerCase();

        const nameSpan = document.createElement("span");
        nameSpan.innerHTML = `${originalName}:`; 
        nameSpan.className = "min-w-[80px] font-bold interactive-label"; 
        nameSpan.title = "Click to locate in Extracted Fields"; 
        
        nameSpan.onclick = () => locateAndExpandExtractedField(originalName);

        const commonFieldSelect = document.createElement("select");
        commonFieldSelect.className = "input-box flex-grow mr-2 max-w-[250px]";

        const uniqueNormalizedFields = new Set(window.commonNormalizedFields.slice(1).map(f => f.normalized));
        commonFieldSelect.add(new Option(originalName, originalName));
        uniqueNormalizedFields.forEach(field => commonFieldSelect.add(new Option(field, field)));

        const customNameInput = document.createElement("input");
        customNameInput.type = "text";
        customNameInput.className = "input-box flex-grow mr-2 max-w-[250px]";
        customNameInput.placeholder = "Enter custom field name";
        customNameInput.style.display = "none";

        const iconWrapper = document.createElement("div");
        iconWrapper.className = "dynamic-icon-wrapper"; 
        const standardIcon = document.createElement("i");
        standardIcon.className = "fa-solid fa-shield-halved dynamic-icon";
        standardIcon.title = "Valid Wazuh Standard Field"; 
        iconWrapper.appendChild(standardIcon);

        const validateStandardField = (value) => {
            if (standardFieldsSet.has(value)) {
                commonFieldSelect.classList.add("dynamic-field-active"); 
                customNameInput.classList.add("dynamic-field-active");
                standardIcon.classList.add("show");
            } else {
                commonFieldSelect.classList.remove("dynamic-field-active");
                customNameInput.classList.remove("dynamic-field-active");
                standardIcon.classList.remove("show");
            }
        };

        if ([...commonFieldSelect.options].some(opt => opt.value === customName)) {
            commonFieldSelect.value = customName;
        } else {
            const customOption = new Option(customName, customName, true, true);
            commonFieldSelect.appendChild(customOption);
            commonFieldSelect.value = customName;
        }
        
        validateStandardField(customName);

        const editIcon = document.createElement("span");
        editIcon.className = "edit-icon mr-2";
        editIcon.innerHTML = "&#x1F58A;";
        editIcon.title = "Edit custom field name";
        editIcon.style.cursor = "pointer";

        const removeBtn = document.createElement("button");
        removeBtn.textContent = "x";
        removeBtn.className = "ml-2 btn-primary p-1 btn-remove";
        removeBtn.onclick = () => handleFieldSelectionToggle(originalName);

        const commitChange = () => {
            const newValue = customNameInput.value.trim() || originalName;
            if (isFieldNameDuplicate(newValue, originalName)) {
                 displayErrorMessage(elements.selectedFieldsError, `Field name "${newValue}" is already in use.`);
                 return false;
            }
            hideErrorMessage(elements.selectedFieldsError);
            customFieldMap.set(originalName, newValue);
            
            li.dataset.searchKey = (originalName + " " + newValue).toLowerCase();
            validateStandardField(newValue);

            if (![...commonFieldSelect.options].some(o => o.value === newValue)) {
                commonFieldSelect.add(new Option(newValue, newValue, true, true));
            }
            commonFieldSelect.value = newValue;
            customNameInput.style.display = "none";
            commonFieldSelect.style.display = "block";
            return true;
        };

        editIcon.onclick = () => {
            if (customNameInput.style.display === "none") {
                customNameInput.value = customFieldMap.get(originalName) || "";
                commonFieldSelect.style.display = "none";
                customNameInput.style.display = "block";
                customNameInput.focus();
            } else {
                commitChange();
            }
        };

        customNameInput.onkeydown = (e) => { if (e.key === 'Enter') commitChange(); };
        customNameInput.onblur = () => { if (customNameInput.style.display !== 'none') commitChange(); };

        commonFieldSelect.onchange = (e) => {
            const newValue = e.target.value;
             if (isFieldNameDuplicate(newValue, originalName)) {
                 displayErrorMessage(elements.selectedFieldsError, `Field name "${newValue}" is already in use.`);
                 e.target.value = customFieldMap.get(originalName);
                 return;
            }
            hideErrorMessage(elements.selectedFieldsError);
            customFieldMap.set(originalName, newValue);
            validateStandardField(newValue);
            li.dataset.searchKey = (originalName + " " + newValue).toLowerCase();
        };

        li.append(nameSpan, commonFieldSelect, customNameInput, iconWrapper, editIcon, removeBtn);
        return li;
    };

    // --- SEARCH FUNCTIONALITY ---
    const triggerSearch = (inputElement, listContainer) => {
        const term = inputElement.value.toLowerCase();
        const items = listContainer.querySelectorAll('.field-item');
        
        items.forEach(item => {
            const searchKey = item.dataset.searchKey || "";
            if (searchKey.includes(term)) {
                item.style.display = "flex"; 
            } else {
                item.style.display = "none";
            }
        });
    };

    const handleSearchUX = (inputElement, wrapperElement) => {
        inputElement.addEventListener('input', () => {
            if (inputElement.value.trim().length > 0) {
                wrapperElement.classList.add('active');
            } else {
                wrapperElement.classList.remove('active');
            }
        });
        wrapperElement.addEventListener('click', () => {
            inputElement.focus();
        });
    };

    elements.extractedSearchInput.addEventListener('input', () => {
        triggerSearch(elements.extractedSearchInput, elements.fieldListDiv);
    });
    handleSearchUX(elements.extractedSearchInput, document.getElementById('extractedSearchWrapper'));

    elements.selectedSearchInput.addEventListener('input', () => {
        triggerSearch(elements.selectedSearchInput, elements.selectedListDiv);
    });
    handleSearchUX(elements.selectedSearchInput, document.getElementById('selectedSearchWrapper'));

    // --- SORT FUNCTIONALITY ---
    elements.sortSelectedBtn.onclick = () => {
        let nextState = (currentSortState + 1) % 4;

        if (elements.selectAllCheckbox.checked && nextState === 1) {
            nextState = 2; 
        }

        currentSortState = nextState;
        updateSortButtonUI(currentSortState); 
        renderSelectedFields();

        elements.fieldListDiv.scrollTop = 0;
        elements.selectedListDiv.scrollTop = 0;
    };

    // --- EVENT HANDLERS ---
    const toggleSampleDataButtonVisibility = () => {
        if (elements.logsTextarea.value.trim() === "") {
            elements.sampleDataBtn.style.display = "inline-flex";
        } else {
            elements.sampleDataBtn.style.display = "none";
        }
    };

    const resetState = () => {
        globalFieldMap.clear();
        customFieldMap.clear();
        
        currentSortState = 0; 
        updateSortButtonUI(currentSortState); 
        
        elements.logsTextarea.value = "";
        elements.logSourceInput.value = "";
        elements.fieldListDiv.innerHTML = "";
        elements.selectedListDiv.innerHTML = "";
        elements.outputCode.textContent = "";
        elements.lineNumbersDiv.innerHTML = "";
        elements.selectAllCheckbox.checked = false;
        
        elements.extractedSearchInput.value = "";
        elements.selectedSearchInput.value = "";
        document.getElementById('extractedSearchWrapper').classList.remove('active');
        document.getElementById('selectedSearchWrapper').classList.remove('active');

        isAdvancedMode = false;
        elements.generateDecoderBtn.textContent = 'Generate Decoder';
        elements.generateAdvancedBtn.style.display = 'block';
        elements.generateBasicBtn.style.display = 'none';

        elements.customPrematchInput.value = "";
        elements.customPrematchContainer.style.display = "none";

        activeDecoderForTesting = null;
        elements.testDecoderBtn.style.display = 'none';

        updateFieldCounts();
        hideErrorMessage(elements.logsError);
        hideErrorMessage(elements.selectedFieldsError);
        hideErrorMessage(elements.generationError);
        toggleSampleDataButtonVisibility();
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    };

    const isFieldNameDuplicate = (name, selfKey) => {
        for (const [key, value] of customFieldMap.entries()) {
            if (key !== selfKey && value === name) return true;
        }
        return false;
    };

    const updateSelectAllCheckboxState = () => {
        const allSelected = globalFieldMap.size > 0 && globalFieldMap.size === customFieldMap.size;
        elements.selectAllCheckbox.checked = allSelected;
    };

    const handleFieldSelectionToggle = (key) => {
        hideErrorMessage(elements.selectedFieldsError);
        if (customFieldMap.has(key)) {
            customFieldMap.delete(key);
        } else {
            const matchingCommonField = window.commonNormalizedFields.find(f => f.original === key);
            const initialName = matchingCommonField ? matchingCommonField.normalized : key;
            if(isFieldNameDuplicate(initialName, key)) {
                displayErrorMessage(elements.selectedFieldsError, `Default name "${initialName}" conflicts. Please select and rename manually.`);
                return;
            }
            customFieldMap.set(key, initialName);
        }
        renderExtractedFields();
        renderSelectedFields();
    };

    elements.logTypeSelect.onchange = resetState;

    elements.sampleDataBtn.onclick = () => {
        const logType = elements.logTypeSelect.value;
        if (logType === "CEF") elements.logSourceInput.value = "Seqrite-EPS-DLP";
        else if (logType === "LEEF") elements.logSourceInput.value = "Seqrite-EPS-WSE";
        else if (logType === "KV") elements.logSourceInput.value = "CheckPoint-FW";

        if (window.sampleLogs[logType] && Array.isArray(window.sampleLogs[logType])) {
            elements.logsTextarea.value = window.sampleLogs[logType].join('\n');
        } else {
            elements.logsTextarea.value = "";
        }
        elements.logsTextarea.dispatchEvent(new Event('input', { bubbles: true }));
    };

    elements.logsTextarea.addEventListener('input', toggleSampleDataButtonVisibility);
    elements.logsTextarea.addEventListener('paste', toggleSampleDataButtonVisibility);

    elements.parseLogsBtn.onclick = () => {
        const logs = elements.logsTextarea.value.trim();
        const logType = elements.logTypeSelect.value;
        hideErrorMessage(elements.logsError);

        if (!logs) {
            displayErrorMessage(elements.logsError, "Please paste logs before parsing.");
            resetState();
            elements.logsTextarea.value = "";
            return;
        }
        
        elements.extractedSearchInput.value = "";
        elements.selectedSearchInput.value = "";
        document.getElementById('extractedSearchWrapper').classList.remove('active');
        document.getElementById('selectedSearchWrapper').classList.remove('active');

        globalFieldMap.clear();
        customFieldMap.clear();
        
        // Reset Sort on new parse
        currentSortState = 0; 
        updateSortButtonUI(currentSortState); 

        setTimeout(() => {
            if (logType === 'CEF') globalFieldMap = extractCEFFields(logs);
            else if (logType === 'LEEF') globalFieldMap = extractLEEFFields(logs);
            else if (logType === 'KV') globalFieldMap = extractKVFields(logs);

            renderExtractedFields();
            renderSelectedFields();
            elements.selectAllCheckbox.checked = false;

            elements.fieldSelectionContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 500);
    };

    elements.selectAllCheckbox.onchange = () => {
        if (elements.selectAllCheckbox.checked) {
            let hasConflict = false;
            const tempMap = new Map();
            
            // 1. Sort keys A-Z (Alphabetical)
            const sortedKeys = [...globalFieldMap.keys()].sort((a, b) => 
                a.toLowerCase().localeCompare(b.toLowerCase())
            );

            for (const key of sortedKeys) {
                 const matchingCommonField = window.commonNormalizedFields.find(f => f.original === key);
                 const initialName = matchingCommonField ? matchingCommonField.normalized : key;
                 
                 if ([...tempMap.values()].includes(initialName)) {
                     hasConflict = true;
                     break;
                 }
                 tempMap.set(key, initialName);
            }

            if (hasConflict) {
                displayErrorMessage(elements.selectedFieldsError, "Cannot select all due to duplicate default field names. Please select fields individually.");
                elements.selectAllCheckbox.checked = false;
                return;
            }
            customFieldMap = tempMap;

            // 2. Force display to "Standard Fields Top" (State 3)
            currentSortState = 3; 
            updateSortButtonUI(currentSortState);

        } else {
            customFieldMap.clear();
            currentSortState = 0;
            updateSortButtonUI(currentSortState);
        }
        renderExtractedFields();
        renderSelectedFields();
    };

    elements.disableTypingEffectToggle.onchange = () => {
        typingEffectEnabled = !elements.disableTypingEffectToggle.checked;
    };

    const triggerGeneration = (isAdvanced) => {
        hideErrorMessage(elements.generationError);

        const logSource = elements.logSourceInput.value.trim();
        const logType = elements.logTypeSelect.value;
        const rawLogs = elements.logsTextarea.value;

        if (!logSource) return displayErrorMessage(elements.generationError, "Log Source Name is required.");
        if (/\s/.test(logSource)) return displayErrorMessage(elements.generationError, "Log Source Name cannot contain spaces.");
        if (rawLogs.trim() === "") return displayErrorMessage(elements.generationError, "Logs are required.");
        if (customFieldMap.size === 0) return displayErrorMessage(elements.generationError, "Please select at least one field.");

        showLoadingSpinner(true);

        setTimeout(() => {
            try {
                let prematchToUse;
                if (elements.customPrematchInput.value.trim() === "") {
                    let prematchInferrer;
                    if (logType === 'CEF') prematchInferrer = inferCEFPrematch;
                    else if (logType === 'LEEF') prematchInferrer = inferLEEFPrematch;
                    else prematchInferrer = inferKVPrematch;
                    
                    prematchToUse = prematchInferrer(rawLogs);
                    elements.customPrematchInput.value = prematchToUse;
                } else {
                    prematchToUse = elements.customPrematchInput.value;
                }

                let generator;
                if (isAdvanced) {
                    generator = logType === 'CEF' ? generateAdvancedCEFDecoder : 
                                logType === 'LEEF' ? generateAdvancedLEEFDecoder :
                                generateAdvancedKVDecoder;
                } else {
                    generator = logType === 'CEF' ? generateCEFDecoder : 
                                logType === 'LEEF' ? generateLEEFDecoder :
                                generateKVDecoder;
                }

                activeDecoderForTesting = {
                    prematch: prematchToUse,
                    xml: generator(logSource, prematchToUse, customFieldMap, globalFieldMap),
                    isAdvanced: isAdvanced,
                    name: logSource,
                    logType: logType,
                    selectedFields: new Map(customFieldMap)
                };

                typeOutDecoder(activeDecoderForTesting.xml);

                elements.customPrematchContainer.style.display = 'flex';
                elements.testDecoderBtn.style.display = 'inline-flex';

            } catch (error) {
                console.error("Error during decoder generation:", error);
                displayErrorMessage(elements.generationError, "An unexpected error occurred. See console for details.");
            } finally {
                showLoadingSpinner(false);
            }
        }, 1000);
    };

    // --- UPDATED: RUN DECODER TEST WITH HEADER EXTRACTION ---
    const runDecoderTest = () => {
        const logContainer = document.getElementById('logResultsContainer');
        elements.modalResults.innerHTML = '';
        elements.modalResults.appendChild(logContainer);
        logContainer.innerHTML = '';

        const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        if (!activeDecoderForTesting) {
            logContainer.innerHTML = '<p>Error: No decoder has been generated yet.</p>';
            return;
        }

        const allLogs = elements.logsTextarea.value.trim().split('\n').filter(Boolean);

        // -- REGEX FOR STANDARD SYSLOG HEADER --
        // IMPROVED: Uses \d+ instead of [\d ]\d to handle single spaces (e.g. "Dec 5" vs "Dec  5")
        // Captures: 1=Timestamp, 2=Hostname
        const syslogHeaderRegex = /^([A-Z][a-z]{2}\s+\d+\s+(?:\d{4}\s+)?\d{2}:\d{2}:\d{2})\s+([^\s]+)/;

        // --- SIMULATOR FOR ADVANCED MODE ---
        if (activeDecoderForTesting.isAdvanced) {
            allLogs.forEach(rawLog => {
                // SANITIZATION: Remove leading/trailing single quotes if user pasted them
                const logLine = rawLog.trim().replace(/^'|'$/g, '');

                const resultContainer = document.createElement('div');
                resultContainer.className = 'log-result';
                
                let resultHTML = `<b>**Phase 1: Completed pre-decoding.</b>\n`;
                resultHTML += `\t<b>full event:</b> '${logLine}'\n`;

                // --- NEW: PHASE 1 HEADER EXTRACTION ---
                const headerMatch = logLine.match(syslogHeaderRegex);
                if (headerMatch) {
                    resultHTML += `\t<b>timestamp:</b> '${headerMatch[1]}'\n`;
                    resultHTML += `\t<b>hostname:</b> '${headerMatch[2]}'\n`;
                    // Program Name intentionally removed as per user request
                }
                resultHTML += `\n`; // Spacing

                resultHTML += `<b>**Phase 2: Completed decoding.</b>\n`;
                resultHTML += `\t<b>name:</b> '${activeDecoderForTesting.name}'\n`;

                // PHASE 2 EXTRACTION
                if (new RegExp(activeDecoderForTesting.prematch).test(logLine)) {
                    activeDecoderForTesting.selectedFields.forEach((customName, originalName) => {
                        let simpleRegex;
                        if (activeDecoderForTesting.logType === 'CEF') {
                            simpleRegex = new RegExp(`.*?${escapeRegExp(originalName)}=(.*?)(?= \\w[\\w.-]*=|$)`);
                        } else if (activeDecoderForTesting.logType === 'LEEF') {
                            simpleRegex = new RegExp(`.*?(?:\\|\\^|\\t)${escapeRegExp(originalName)}=([^\t^]+)`);
                        } else {
                            // KV Simulation: Matches quoted group OR unquoted group
                            simpleRegex = new RegExp(`\\s${escapeRegExp(originalName)}=(?:"([^"]*)"|([^\\s]+))`);
                        }

                        const match = logLine.match(simpleRegex);
                        if (match) {
                            const val = match[1] || match[2];
                            if (val) resultHTML += `\t<b>${customName}:</b> '${val.trim()}'\n`;
                        }
                    });
                }
                
                resultContainer.innerHTML = resultHTML;
                logContainer.appendChild(resultContainer);
            });

            const warningDiv = document.createElement('div');
            warningDiv.className = 'warning-box';
            warningDiv.style.margin = '1.5rem 0 0 0';
            warningDiv.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i>
                <div><strong>Validation Notice:</strong> Displaying a functional simulation. The underlying advanced regex can be too complex for this in-browser test. For 100% accurate results, please validate the generated XML using the real <code>/var/ossec/bin/wazuh-logtest</code> on your Wazuh manager.</div>`;
            elements.modalResults.appendChild(warningDiv);

            return;
        }
        
        // --- SIMULATOR FOR BASIC MODE (Parses the Generated XML) ---
        const tempDecoder = document.createElement('div');
        tempDecoder.innerHTML = activeDecoderForTesting.xml;
        const regexNodes = tempDecoder.querySelectorAll('decoder > regex');
        const orderNodes = tempDecoder.querySelectorAll('decoder > order');

        const decoders = [];
        for(let i = 0; i < regexNodes.length; i++) {
            try {
                decoders.push({
                    regex: new RegExp(regexNodes[i].textContent),
                    order: orderNodes[i].textContent.split(',').map(s => s.trim())
                });
            } catch (e) {
                console.error("Invalid regex in generated decoder:", regexNodes[i].textContent);
            }
        }
        
        allLogs.forEach(rawLog => {
            // SANITIZATION
            const logLine = rawLog.trim().replace(/^'|'$/g, '');

            const resultContainer = document.createElement('div');
            resultContainer.className = 'log-result';
            
            let resultHTML = `<b>**Phase 1: Completed pre-decoding.</b>\n`;
            resultHTML += `\t<b>full event:</b> '${logLine}'\n`;

            // --- NEW: PHASE 1 HEADER EXTRACTION ---
            const headerMatch = logLine.match(syslogHeaderRegex);
            if (headerMatch) {
                resultHTML += `\t<b>timestamp:</b> '${headerMatch[1]}'\n`;
                resultHTML += `\t<b>hostname:</b> '${headerMatch[2]}'\n`;
            }
            resultHTML += `\n`;

            resultHTML += `<b>**Phase 2: Completed decoding.</b>\n`;
            resultHTML += `\t<b>name:</b> '${activeDecoderForTesting.name}'\n`;

            if (new RegExp(activeDecoderForTesting.prematch).test(logLine)) {
                decoders.forEach(d => {
                    const match = logLine.match(d.regex);
                    if (match) {
                        d.order.forEach((fieldName, i) => {
                            let capturedVal;
                            
                            if (activeDecoderForTesting.logType === 'KV') {
                                capturedVal = match[1] || match[2];
                            } else {
                                capturedVal = match[i + 1];
                            }

                            if (capturedVal) {
                                resultHTML += `\t<b>${fieldName}:</b> '${capturedVal.trim()}'\n`;
                            }
                        });
                    }
                });
            }
            
            resultContainer.innerHTML = resultHTML;
            logContainer.appendChild(resultContainer);
        });
    };
    
    elements.generateDecoderBtn.onclick = () => {
        triggerGeneration(isAdvancedMode);
    };

    elements.generateAdvancedBtn.onclick = (e) => {
        e.preventDefault();
        isAdvancedMode = true;
        elements.generateDecoderBtn.textContent = 'Generate Advanced Decoder';
        elements.generateAdvancedBtn.style.display = 'none';
        elements.generateBasicBtn.style.display = 'block';
        elements.decoderTypeDropdown.style.display = 'none';
        triggerGeneration(true);
    };
    
    elements.generateBasicBtn.onclick = (e) => {
        e.preventDefault();
        isAdvancedMode = false;
        elements.generateDecoderBtn.textContent = 'Generate Decoder';
        elements.generateAdvancedBtn.style.display = 'block';
        elements.generateBasicBtn.style.display = 'none';
        elements.decoderTypeDropdown.style.display = 'none';
        triggerGeneration(false);
    };
    
    elements.decoderTypeToggle.onclick = (e) => {
        e.stopPropagation();
        const isVisible = elements.decoderTypeDropdown.style.display === 'flex';
        elements.decoderTypeDropdown.style.display = isVisible ? 'none' : 'flex';
        elements.decoderTypeToggle.classList.toggle('open', !isVisible);
    };

    window.addEventListener('click', () => {
        if (elements.decoderTypeDropdown.style.display === 'flex') {
            elements.decoderTypeDropdown.style.display = 'none';
            elements.decoderTypeToggle.classList.remove('open');
        }
    });

    elements.copyOutputBtn.onclick = () => {
        if (!elements.outputCode.textContent.trim()) return;

        navigator.clipboard.writeText(elements.outputCode.textContent).then(() => {
            showFeedbackMessage(elements.mainCopyFeedback, 'Decoder Copied to Clipboard!', 2000);
            
            elements.copyOutputBtn.textContent = 'Copied!';
            elements.copyOutputBtn.classList.add('btn-success');
            setTimeout(() => {
                elements.copyOutputBtn.textContent = 'Copy XML';
                elements.copyOutputBtn.classList.remove('btn-success');
            }, 2000);
        });
    };

    elements.downloadXMLBtn.onclick = () => {
        const content = elements.outputCode.textContent;
        const logSource = elements.logSourceInput.value.trim() || "wazuh-decoder";
        const now = new Date();
        const timestamp = `${now.getFullYear()}${(now.getMonth()+1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}-${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`;
        const fileName = `${logSource}_${timestamp}.xml`;

        const blob = new Blob([content], { type: "text/xml" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(a.href);
    };

    elements.clearAllBtn.onclick = resetState;

    elements.testDecoderBtn.onclick = () => {
        runDecoderTest();
        elements.testModal.style.display = 'flex';
        // --- NEW: Scroll Results to Top ---
        elements.modalResults.scrollTop = 0;
    };

    const closeModal = () => {
        elements.testModal.style.display = 'none';
    };

    elements.closeModalBtn.onclick = closeModal;
    elements.testModal.onclick = (e) => {
        if (e.target === elements.testModal) {
            closeModal();
        }
    };
    
    // --- INITIALIZATION ---
    elements.disableTypingEffectToggle.checked = !typingEffectEnabled;
    toggleSampleDataButtonVisibility();
    updateFieldCounts();
    
    elements.copyResultsBtn.onclick = () => {
        const logContainer = document.getElementById('logResultsContainer');
        const resultsText = logContainer.innerText;
        if (!resultsText.trim()) return;

        navigator.clipboard.writeText(resultsText).then(() => {
            showFeedbackMessage(elements.modalCopyFeedback, 'Copied to clipboard!', 2000);
            const originalIcon = elements.copyResultsBtn.innerHTML;
            elements.copyResultsBtn.innerHTML = '<i class="fa-solid fa-check"></i>';
            elements.copyResultsBtn.classList.add('btn-success');
            setTimeout(() => {
                elements.copyResultsBtn.innerHTML = originalIcon;
                elements.copyResultsBtn.classList.remove('btn-success');
            }, 2000);
        });
    };
});