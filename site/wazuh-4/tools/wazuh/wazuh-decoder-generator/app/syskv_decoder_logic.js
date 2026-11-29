// syskv_decoder_logic.js

/**
 * HELPER: Strips standard Syslog headers.
 */
function stripSyslogHeader(logLine) {
    const syslogRegex = /^[A-Z][a-z]{2}\s+[\d ]\d\s\d{2}:\d{2}:\d{2}\s+[^\s]+\s+/;
    if (syslogRegex.test(logLine)) {
        return logLine.replace(syslogRegex, "").trim();
    }
    return logLine.trim();
}

/**
 * Parses raw Key-Value logs and extracts unique fields from the PAYLOAD only.
 */
function extractKVFields(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    const extractedFields = new Map();
    const fieldMeta = new Map();
    const kvRegex = /([\w\s.-]+)=("[^"]*"|[^\s]+)/g;

    lines.forEach(line => {
        const payload = stripSyslogHeader(line);
        let match;
        const regexClone = new RegExp(kvRegex);
        
        while ((match = regexClone.exec(payload)) !== null) {
            let key = match[1].trim();
            let rawVal = match[2];
            let cleanVal = rawVal;
            let isQuoted = false;

            if (rawVal.startsWith('"') && rawVal.endsWith('"')) {
                cleanVal = rawVal.slice(1, -1);
                isQuoted = true;
            }

            if (key && cleanVal) {
                if (!extractedFields.has(key)) extractedFields.set(key, new Set());
                extractedFields.get(key).add(cleanVal);

                if (!fieldMeta.has(key)) fieldMeta.set(key, { quoted: false, unquoted: false });
                const meta = fieldMeta.get(key);
                if (isQuoted) meta.quoted = true;
                else meta.unquoted = true;
            }
        }
    });

    extractedFields.meta = fieldMeta;
    return extractedFields;
}

/**
 * Infers the prematch string based on the Program Name or first static token.
 * UPDATED: Uses \b (Word Boundary) instead of ^ (Start of Line) to support raw logs with headers.
 */
function inferKVPrematch(rawLogs) {
    const lines = rawLogs.split(/\n|\r/).filter(Boolean);
    
    // Default fallback changed from ^Action= to \bAction=
    if (!lines.length) return "\\bAction="; 

    const firstLine = lines[0];
    const payload = stripSyslogHeader(firstLine);

    const progNameMatch = payload.match(/^([^:\s]+):\s/);
    if (progNameMatch) {
        // Changed ^ to \b to allow matching even if header exists in raw log
        return "\\b" + progNameMatch[1] + ":";
    }

    const firstKVMatch = payload.match(/^([\w.-]+)=/);
    if (firstKVMatch) {
        // Changed ^ to \b
        return "\\b" + firstKVMatch[1] + "=";
    }

    return "\\bAction=";
}

/**
 * Generates Basic (Multi-Child) Decoder using .*? and \b AND Unified Name
 */
function generateKVDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    const escapeXml = (unsafe) => unsafe.replace(/[<>&]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const meta = allExtractedFields.meta;

    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(prematchString)}</prematch>\n`;
    xml += `</decoder>\n\n`;

    const childDecoderName = `${logSource}-child`;

    selectedFields.forEach((customName, originalName) => {
        let regexPattern = "";
        const fieldData = meta ? meta.get(originalName) : { quoted: true, unquoted: true };
        const safeOriginal = escapeRegex(originalName);
        
        const prefix = `.*?\\b`;

        if (fieldData.quoted && !fieldData.unquoted) {
            regexPattern = `${prefix}${safeOriginal}="([^"]*)"`;
        } else if (!fieldData.quoted && fieldData.unquoted) {
            regexPattern = `${prefix}${safeOriginal}=([^\\s]+)`;
        } else {
            regexPattern = `${prefix}${safeOriginal}=(?:"([^"]*)"|([^\\s]+))`;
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
 * Generates Advanced (Single-Child) Decoder using \b
 */
function generateAdvancedKVDecoder(logSource, prematchString, selectedFields, allExtractedFields) {
    const escapeXml = (unsafe) => unsafe.replace(/[<>&]/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;'}[c]));
    const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const meta = allExtractedFields.meta;

    let xml = `<decoder name="${logSource}">\n`;
    xml += `  <prematch>${escapeXml(prematchString)}</prematch>\n`;
    xml += `</decoder>\n\n`;

    const masterFieldList = Array.from(allExtractedFields.keys()).sort();
    const regexParts = [];
    const orderParts = [];

    masterFieldList.forEach(fieldName => {
        const safeOriginal = escapeRegex(fieldName);
        const fieldData = meta ? meta.get(fieldName) : { quoted: true, unquoted: true };
        
        let capturePattern = "";
        let nonCapturePattern = "";

        if (fieldData.quoted && !fieldData.unquoted) {
            capturePattern = `="([^"]*)"`;
            nonCapturePattern = `="[^"]*"`;
        } else if (!fieldData.quoted && fieldData.unquoted) {
            capturePattern = `=([^\\s]+)`;
            nonCapturePattern = `=[^\\s]+`;
        } else {
             capturePattern = `=(?:")?([^"\\s]+)(?:")?`; 
             nonCapturePattern = `=(?:")?[^"\\s]+(?:")?`;
        }

        // Use \b for boundary inside the chain
        if (selectedFields.has(fieldName)) {
            if (fieldData.quoted && fieldData.unquoted) {
                 regexParts.push(`(?:\\b${safeOriginal}="?([^"\\s]+)"?)?`);
            } else {
                 regexParts.push(`(?:\\b${safeOriginal}${capturePattern})?`);
            }
            orderParts.push(escapeXml(selectedFields.get(fieldName)));
        } else {
            regexParts.push(`(?:\\b${safeOriginal}${nonCapturePattern})?`);
        }
    });

    if (regexParts.length > 0) {
        const combinedRegex = '.*?' + regexParts.join('.*?');
        const combinedOrder = orderParts.join(', ');

        xml += `<decoder name="${logSource}-advanced">\n`;
        xml += `  <parent>${logSource}</parent>\n`;
        xml += `  <regex type="pcre2">${escapeXml(combinedRegex)}</regex>\n`;
        xml += `  <order>${combinedOrder}</order>\n`;
    }
    
    xml += `</decoder>\n\n`;
    return xml.trim();
}