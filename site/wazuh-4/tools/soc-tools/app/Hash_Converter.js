function HashconvertQuery(hashList, platform) {
    validateHashes(hashList);
    const duplicatesFound = logDuplicates(hashList); // Capture if duplicates were found
    
    const uniqueHashes = [...new Set(hashList)]; // Remove duplicates
    const concatenatedHashes = uniqueHashes.join(' OR ');

    let convertedQuery = '';
    switch (platform) {
        case 'SentinelOne':
            convertedQuery = `Hash = "${concatenatedHashes}"`;
            break;
        case 'Rapid7':
            convertedQuery = `where(hashvalue IN [${uniqueHashes.map(h => `"${h}"`).join(', ')}])`; // Rapid7 often uses IN for lists
            break;
        case 'Splunk (Conceptual)': // Conceptual Splunk support
            convertedQuery = `(file_hash IN (${uniqueHashes.map(h => `"${h}"`).join(',')}))`;
            break;
        default:
            throw new Error('Unsupported platform');
    }

    if (duplicatesFound) {
      setTimeout(() => showPopup('Duplicate hashes removed.'), 500);
    }
    return convertedQuery;
}

function validateHashes(hashList) {
    const hashPatterns = {
        md5: /^[a-fA-F0-9]{32}$/i,     // MD5 hashes
        sha1: /^[a-fA-F0-9]{40}$/i,    // SHA-1 hashes
        sha256: /^[a-fA-F0-9]{64}$/i   // SHA-256 hashes
    };

    const invalidHashes = hashList.filter(hash => {
        return !hashPatterns.md5.test(hash) && 
               !hashPatterns.sha1.test(hash) && 
               !hashPatterns.sha256.test(hash);
    });

    if (invalidHashes.length > 0) {
        throw new Error(`Invalid hash values: ${invalidHashes.join(', ')}`);
    }
}

function logDuplicates(hashList) {
    const counts = {};
    const duplicates = [];

    hashList.forEach(hash => {
        counts[hash] = (counts[hash] || 0) + 1;
        if (counts[hash] === 2) {
            duplicates.push(hash);
        }
    });

    if (duplicates.length > 0) {
        console.log(`Duplicate hash values found:\n${duplicates.join('\n')}`);
        return true; // Indicate that duplicates were found
    }
    return false;
}