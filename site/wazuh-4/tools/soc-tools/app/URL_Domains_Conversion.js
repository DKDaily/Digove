function URLconvertQuery(urlList, platform) {
    validateURLs(urlList);
    
    const uniqueUrls = [...new Set(urlList)]; // Remove duplicates
    const formattedUrls = uniqueUrls.map(url => `"${url}"`).join(', ');

    let convertedQuery = '';
    switch (platform) {
        case 'SentinelOne':
            convertedQuery = `Url Contains Anycase "${uniqueUrls.join(' OR ')}"`;
            break;
        case 'Rapid7':
            convertedQuery = `where(requested_url IN [${formattedUrls}])`;
            break;
        case 'Splunk (Conceptual)': // Conceptual Splunk support
            convertedQuery = `url IN (${formattedUrls})`;
            break;
        default:
            throw new Error('Unsupported platform');
    }
    return convertedQuery;
}

function validateURLs(urlList) {
    // This regex is still relatively strict, expecting a scheme.
    // For more lenient URL validation (like isValidURL in CombinedconvertQuery), this could be updated.
    const urlPattern = /^(https?:\/\/)?([a-zA-Z0-9\-\.]+)(:[0-9]+)?(\/.*)?$/;
    const invalidUrls = urlList.filter(url => !urlPattern.test(url));

    if (invalidUrls.length > 0) {
        throw new Error(`Invalid URLs or Domains: ${invalidUrls.join(', ')}`);
    }
}