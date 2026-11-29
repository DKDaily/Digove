function KeyValueconvertQuery(logData, logType) {
    if (!logData.trim()) {
        throw new Error('Please enter log data to process');
    }

    if (logType === 'XML Logs') {
        return parseXMLLogs(logData);
    } else if (logType === 'Key Values Paired with "="') {
        return parseKeyValueLogs(logData);
    } else {
        throw new Error('Invalid log type specified');
    }
}

function parseKeyValueLogs(text) {
    // Enhanced regex to handle:
    // 1. Timestamp prefixes
    // 2. Quoted values (single or double quotes)
    // 3. Values with spaces
    // 4. Values containing equals signs
    const keyValuePattern = /(?:^|\s)([\w-]+)=(?:"([^"]*)"|'([^']*)'|([^\s"']+))/g;
    
    const matches = [];
    let match;
    
    // Reset regex state
    keyValuePattern.lastIndex = 0;
    
    while ((match = keyValuePattern.exec(text)) !== null) {
        // Use the first non-empty capture group (quoted or unquoted value)
        const value = match[2] || match[3] || match[4];
        matches.push(`${match[1]} = ${value ? value.trim() : ''}`);
    }

    if (matches.length === 0) {
        throw new Error('No valid key=value pairs found. Ensure format is key=value or key="quoted value"');
    }

    return matches.join('\n');
}

function parseXMLLogs(text) {
    const tagValueRegex = /<([a-zA-Z0-9_]+)>([^<>]+)<\/\1>/g;
    if (!tagValueRegex.test(text)) {
        throw new Error('Input is not in valid XML format');
    }

    const matches = [];
    let match;
    tagValueRegex.lastIndex = 0; // Reset regex state
    
    while ((match = tagValueRegex.exec(text)) !== null) {
        matches.push(`${match[1]} = ${match[2].trim()}`);
    }

    if (matches.length === 0) {
        throw new Error('No valid XML tags found in input');
    }

    return matches.join('\n');
}