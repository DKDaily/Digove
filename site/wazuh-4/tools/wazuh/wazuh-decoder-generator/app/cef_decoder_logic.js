// cef_decoder_logic.js

/**
 * HELPER: Strips headers (Standard & Extended with Year).
 */
function stripSyslogHeader(logLine) {
    const headerRegex = /^[A-Z][a-z]{2}\s+[\d ]\d\s+(\d{4}\s+)?\d{2}:\d{2}:\d{2}\s+[^\s]+\s+/;
    if (headerRegex.test(logLine)) {
        return logLine.replace(headerRegex, "").trim();
    }
    return logLine.trim();
}

/**
 * Parses raw CEF log text and detects field types (Spacing).
 */
function extractCEFFields(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    const extractedFields = new Map();
    const fieldMeta = new Map(); // Store metadata about the fields

    lines.forEach(line => {
        const payload = stripSyslogHeader(line);
        const cefStart = payload.indexOf("CEF:");
        if (cefStart === -1) return;

        const cefContent = payload.substring(cefStart);
        
        // Find extension start (After 7th pipe)
        let pipeCount = 0;
        let extensionIndex = -1;
        for (let i = 0; i < cefContent.length; i++) {
            if (cefContent[i] === '|' && cefContent[i-1] !== '\\') {
                pipeCount++;
                if (pipeCount === 7) {
                    extensionIndex = i + 1;
                    break;
                }
            }
        }

        if (extensionIndex === -1) {
             const lastPipe = cefContent.lastIndexOf("|");
             if (lastPipe !== -1) extensionIndex = lastPipe + 1;
             else return;
        }

        const extension = cefContent.substring(extensionIndex);
        
        // SMART SPLIT: Split by space only if followed by "key="
        const pairs = extension.split(/ (?=[\w.-]+=)/g);

        pairs.forEach(p => {
            const eqIndex = p.indexOf('=');
            if (eqIndex === -1) return;
            
            const key = p.substring(0, eqIndex).trim();
            // Value is everything after the first equals sign
            const val = p.substring(eqIndex + 1); 

            if (key) {
                if (!extractedFields.has(key)) extractedFields.set(key, new Set());
                extractedFields.get(key).add(val);

                // Meta Analysis: Check for spaces to optimize regex later
                if (!fieldMeta.has(key)) fieldMeta.set(key, { hasSpaces: false });
                
                // If we ever see a space in this field's value, mark it as complex
                if (/\s/.test(val)) {
                    fieldMeta.get(key).hasSpaces = true;
                }
            }
        });
    });
    
    // Attach metadata to the map so the generator can access it
    extractedFields.meta = fieldMeta;
    return extractedFields;
}

/**
 * Infers Prematch: Uses \b instead of ^ to handle unstripped headers.
 */
function inferCEFPrematch(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    
    if (!lines.length) return "\\bCEF:0\\|";

    const firstLine = lines[0];
    const payload = stripSyslogHeader(firstLine);
    
    const parts = payload.split('|');
    if (parts.length >= 3 && parts[0].startsWith("CEF:")) {
        const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return "\\b" + parts[0] + "\\|" + escape(parts[1]) + "\\|" + escape(parts[2]);
    }

    return "\\bCEF:0\\|";
}

/**
 * Generates Basic Decoder (Multi-Child) using Smart Regex
 */
function generateCEFDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    const escapeXml = (unsafe) => unsafe.replace(/[<>&'"]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const meta = allExtractedFields.meta;
    
    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(prematchString)}</prematch>\n`;
    xml += `</decoder>\n\n`;

    const childDecoderName = `${logSource}-child`;

    selectedFields.forEach((customName, originalName) => {
        const fieldData = meta ? meta.get(originalName) : { hasSpaces: true };
        const safeOriginal = escapeRegex(originalName);
        let regexPattern = "";

        // OPTIMIZATION:
        // If the sample data never showed a space for this field, use a simpler, faster regex (\S+)
        // Otherwise, use the robust lookahead regex for sentences/logs.
        
        if (fieldData && !fieldData.hasSpaces) {
             // SIMPLE REGEX: 1 Capture Group, No Lookahead
             regexPattern = `.*?\\b${safeOriginal}=([^\\s]+)`;
        } else {
             // COMPLEX REGEX: 1 Capture Group + 1 Lookahead (for spacing)
             regexPattern = `.*?\\b${safeOriginal}=(.*?)(?=\\s\\w[\\w.-]*=|$)`;
        }

        xml += `<decoder name="${childDecoderName}">\n`;
        xml += `  <parent>${logSource}</parent>\n`;
        xml += `  <regex type="pcre2">${escapeXml(regexPattern)}</regex>\n`;
        xml += `  <order>${escapeXml(customName)}</order>\n`;
        xml += `</decoder>\n\n`;
    });

    return xml.trim();
}

/**
 * Generates Advanced Decoder (Single-Child) using Smart Regex
 */
function generateAdvancedCEFDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    const escapeXml = (unsafe) => unsafe.replace(/[<>&'"]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":'&apos;', '"':'&quot;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const meta = allExtractedFields.meta;

    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(prematchString)}</prematch>\n`;
    xml += `</decoder>\n\n`;

    const masterFieldList = Array.from(allExtractedFields.keys()).sort();
    const regexParts = [];
    const orderParts = [];

    masterFieldList.forEach(fieldName => {
        const escapedFieldName = escapeRegex(fieldName);
        const fieldData = meta ? meta.get(fieldName) : { hasSpaces: true };
        const prefix = `\\b`; 
        
        let captureGroup = "";
        let nonCaptureGroup = "";

        // Apply same optimization to Advanced Decoder
        if (fieldData && !fieldData.hasSpaces) {
            // Simple: Capture until next whitespace
            captureGroup = `([^\\s]+)`;
            nonCaptureGroup = `(?:[^\\s]+)`;
        } else {
            // Complex: Lookahead for next key
            const endLookahead = `(?=\\s\\w[\\w.-]*=|$)`;
            captureGroup = `(.*?)${endLookahead}`;
            nonCaptureGroup = `(?:.*?)${endLookahead}`;
        }

        if (selectedFields.has(fieldName)) {
            // NOTE: For Advanced (Single Chain), we use non-greedy .*? between fields.
            regexParts.push(`(?:${prefix}${escapedFieldName}=${captureGroup})?`);
            orderParts.push(escapeXml(selectedFields.get(fieldName)));
        } else {
            regexParts.push(`(?:${prefix}${escapedFieldName}=${nonCaptureGroup})?`);
        }
    });

    if (regexParts.length > 0) {
        const combinedRegex = '.*?' + regexParts.join('.*?');
        const combinedOrder = orderParts.join(', ');

        xml += `<decoder name="${logSource}-advanced">\n`;
        xml += `  <parent>${logSource}</parent>\n`;
        xml += `  <regex type="pcre2">${combinedRegex}</regex>\n`;
        xml += `  <order>${combinedOrder}</order>\n`;
    }
    
    xml += `</decoder>\n\n`;
    return xml.trim();
}