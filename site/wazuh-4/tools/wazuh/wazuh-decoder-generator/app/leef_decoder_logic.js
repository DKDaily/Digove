// leef_decoder_logic.js

/**
 * Parses raw LEEF log text and extracts all unique fields and their sample values.
 * @param {string} rawLogs - The string containing one or more LEEF logs.
 * @returns {Map<string, Set<string>>} - A map where keys are field names and values are a Set of sample values.
 */
function extractLEEFFields(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    const extractedFields = new Map();

    lines.forEach(line => {
        const leefStart = line.indexOf("LEEF:");
        if (leefStart === -1) return;

        const leefContent = line.substring(leefStart + 5);
        const allSegments = leefContent.split('|');

        let extensionStartIndex = -1;
        for (let i = 0; i < allSegments.length; i++) {
            if (allSegments[i].includes('=')) {
                extensionStartIndex = i;
                break;
            }
        }

        if (extensionStartIndex === -1) return;

        let extension = allSegments.slice(extensionStartIndex).join('|');
        extension = extension.replace(/\\t/g, '\t');
        if (!extension.trim()) return;
        
        // Handles both Tab (\t) and Caret (^) as delimiters
        const pairs = extension.split(/(?<!\\)[\t^]/g);

        pairs.forEach(p => {
            const [key, ...valParts] = p.split("=");
            if (!key || !valParts.length) return;
            let val = valParts.join("=").replace(/\\\|/g, '|').replace(/\\\\/g, '\\').trim();
            const k = key.trim();
            if (!k) return;

            if (!extractedFields.has(k)) {
                extractedFields.set(k, new Set());
            }
            extractedFields.get(k).add(val);
        });
    });
    return extractedFields;
}


/**
 * Infers the prematch string by finding the longest common header from all raw LEEF logs.
 * @param {string} rawLogs - The string containing one or more LEEF logs.
 * @returns {string} - The inferred prematch string.
 */
function inferLEEFPrematch(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    if (!lines.length) return "LEEF:2.0";

    const coreMessages = lines.map(line => {
        const leefIndex = line.indexOf("LEEF:");
        return leefIndex !== -1 ? line.substring(leefIndex) : "";
    }).filter(Boolean);

    if (!coreMessages.length) return "LEEF:2.0";

    let commonPrefix = "";
    const firstLine = coreMessages[0];
    for (let i = 0; i < firstLine.length; i++) {
        const char = firstLine[i];
        for (let j = 1; j < coreMessages.length; j++) {
            if (i >= coreMessages[j].length || coreMessages[j][i] !== char) {
                const lastPipe = commonPrefix.lastIndexOf('|');
                return lastPipe !== -1 ? commonPrefix.substring(0, lastPipe + 1) : "LEEF:2.0";
            }
        }
        commonPrefix += char;
    }
    
    const lastPipe = commonPrefix.lastIndexOf('|');
    return lastPipe !== -1 ? commonPrefix.substring(0, lastPipe + 1) : "LEEF:2.0";
}


/**
 * Generates the full Wazuh decoder XML string for LEEF logs. (BASIC DECODER)
 * @param {string} logSource - The sanitized name for the log source.
 * @param {string} prematchString - The prematch string to use in the parent decoder.
 * @param {Map<string, string>} selectedFields - A map of selected fields { originalName: customName }.
 * @param {Map<string, Set<string>>} allExtractedFields - A map of all fields and their sample values.
 * @returns {string} - The generated XML decoder as a string.
 */
function generateLEEFDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    
    const escapeXml = (unsafe) => unsafe.replace(/[<>&'"]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    const inferRegex = (field, sampleValues) => {
        // Matches any character that is NOT a Tab or a Caret
        // VISUAL FIX: Changed to output literal \t instead of invisible tab
        return `([^\\t^]+)`; 
    };
    
    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(escapeRegex(prematchString))}</prematch>\n`;
    xml += `</decoder>\n\n`;

    selectedFields.forEach((customName, originalName) => {
        const sampleValues = allExtractedFields.get(originalName) || new Set();
        const pattern = inferRegex(originalName, sampleValues);
        
        // Matches if the field is preceded by a Tab, Caret, or Pipe.
        // VISUAL FIX: Output literal \t
        const leefFieldRegex = `[\\t\\^\\|]${escapeRegex(originalName)}=${pattern}`;
        
        const sanitizedOriginalName = originalName.replace(/[^a-zA-Z0-9.-]/g, '_');
        xml += `<decoder name="${logSource}-${sanitizedOriginalName}">\n`;
        xml += `  <parent>${logSource}</parent>\n`;
        xml += `  <regex type="pcre2">.*?${leefFieldRegex}</regex>\n`;
        xml += `  <order>${escapeXml(customName)}</order>\n`;
        xml += `</decoder>\n\n`;
    });

    return xml.trim();
}

/**
 * Generates an advanced, single-child Wazuh decoder XML string for LEEF logs. (ADVANCED DECODER)
 * @param {string} logSource - The sanitized name for the log source.
 * @param {string} prematchString - The prematch string to use in the parent decoder.
 * @param {Map<string, string>} selectedFields - A map of selected fields { originalName: customName }.
 * @param {Map<string, Set<string>>} allExtractedFields - A map of all fields and their sample values.
 * @returns {string} - The generated XML decoder as a string.
 */
function generateAdvancedLEEFDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    const escapeXml = (unsafe) => unsafe.replace(/[<>&'"]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(escapeRegex(prematchString))}</prematch>\n`;
    xml += `</decoder>\n\n`;

    const masterFieldList = Array.from(allExtractedFields.keys()).sort();
    const regexParts = [];
    const orderParts = [];

    masterFieldList.forEach(fieldName => {
        const escapedFieldName = escapeRegex(fieldName);
        
        if (selectedFields.has(fieldName)) {
            // VISUAL FIX: Output literal \t
            const valuePattern = `([^\\t^]+)`;
            regexParts.push(`(?:${escapedFieldName}=${valuePattern})?`);
            orderParts.push(escapeXml(selectedFields.get(fieldName)));
        } else {
            // VISUAL FIX: Output literal \t
            const valuePattern = `(?:[^\\t^]+)`;
            regexParts.push(`(?:${escapedFieldName}=${valuePattern})?`);
        }
    });


    if (regexParts.length > 0) {
        // Matches |^| (Standard) OR |\t (QRadar/Tab) at the start of the extension
        const combinedRegex = '.*?(?:\\|\\^\\|?|\\|\\t)' + regexParts.join('.*?');
        const combinedOrder = orderParts.join(', ');

        xml += `<decoder name="${logSource}-advanced">\n`;
        xml += `  <parent>${logSource}</parent>\n`;
        xml += `  <regex type="pcre2">${combinedRegex}</regex>\n`;
        xml += `  <order>${combinedOrder}</order>\n`;
        xml += `</decoder>\n\n`;
    }

    return xml.trim();
}