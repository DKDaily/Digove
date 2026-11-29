function CombinedconvertQuery(itemList, platform) {
    // Categorize input items
    const ips = itemList.filter(isValidIP);
    const hashes = itemList.filter(isValidHash);
    const domains = itemList.filter(isValidDomain);
    const urls = itemList.filter(isValidURL);

    // Validate we have at least one valid item
    if (ips.length === 0 && hashes.length === 0 && domains.length === 0 && urls.length === 0) {
        throw new Error("No valid IP addresses, hash values, domains, or URLs found");
    }

    // Remove duplicates from each category
    const uniqueIps = [...new Set(ips)];
    const uniqueHashes = [...new Set(hashes)];
    const uniqueDomains = [...new Set(domains)];
    const uniqueUrls = [...new Set(urls)];

    // Platform-specific formatting
    switch (platform) {
        case 'SentinelOne':
            return formatForSentinelOne(uniqueIps, uniqueHashes, uniqueDomains, uniqueUrls);
        case 'Rapid7':
            return formatForRapid7(uniqueIps, uniqueHashes, uniqueDomains, uniqueUrls);
        case 'Splunk (Conceptual)': // Conceptual Splunk support
            return formatForSplunk(uniqueIps, uniqueHashes, uniqueDomains, uniqueUrls);
        default:
            throw new Error('Unsupported platform');
    }
}

function formatForSentinelOne(ips, hashes, domains, urls) {
    const parts = [];
    if (ips.length > 0) parts.push(`IP in contains anycase (${formatListQuoted(ips)})`);
    if (urls.length > 0) parts.push(`Url in contains anycase (${formatListQuoted(urls)})`);
    if (domains.length > 0) parts.push(`DNS in contains anycase (${formatListQuoted(domains)})`);

    // Smartly separate hashes by type based on length
    const md5Hashes = hashes.filter(h => h.length === 32);
    const sha1Hashes = hashes.filter(h => h.length === 40);
    const sha256Hashes = hashes.filter(h => h.length === 64);

    if (md5Hashes.length > 0) parts.push(`Md5 in contains anycase (${formatListQuoted(md5Hashes)})`);
    if (sha1Hashes.length > 0) parts.push(`Sha1 in contains anycase (${formatListQuoted(sha1Hashes)})`);
    if (sha256Hashes.length > 0) parts.push(`Sha256 in contains anycase (${formatListQuoted(sha256Hashes)})`);
    
    return parts.join(' OR ');
}

function formatForRapid7(ips, hashes, domains, urls) {
    const conditions = [];
    if (ips.length > 0) {
        const ipConditions = ips.map(ip => `ip CONTAINS "${ip}"`).join(' OR ');
        conditions.push(`(${ipConditions})`);
    }
    if (urls.length > 0) {
        const urlConditions = urls.map(url => `url CONTAINS "${url}"`).join(' OR ');
        conditions.push(`(${urlConditions})`);
    }
    if (domains.length > 0) {
        const domainConditions = domains.map(domain => `dns CONTAINS "${domain}"`).join(' OR ');
        conditions.push(`(${domainConditions})`);
    }
    if (hashes.length > 0) {
        const hashConditions = hashes.map(hash => `hashvalue CONTAINS "${hash}"`).join(' OR ');
        conditions.push(`(${hashConditions})`);
    }
    return `where(${conditions.join(' OR ')})`;
}

function formatForSplunk(ips, hashes, domains, urls) {
    const conditions = [];
    if (ips.length > 0) conditions.push(`(dest_ip IN (${formatListQuoted(ips)}) OR src_ip IN (${formatListQuoted(ips)}))`);
    if (urls.length > 0) conditions.push(`url IN (${formatListQuoted(urls)})`);
    if (domains.length > 0) conditions.push(`domain IN (${formatListQuoted(domains)})`);
    if (hashes.length > 0) conditions.push(`hash IN (${formatListQuoted(hashes)})`);
    return conditions.join(' OR ');
}

// Helper functions
function formatListQuoted(items) {
    return items.map(item => `"${item}"`).join(', ');
}

function isValidIP(ip) {
    const ipPattern = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
    return ipPattern.test(ip);
}

function isValidHash(hash) {
    const md5Pattern = /^[a-fA-F0-9]{32}$/i;
    const sha1Pattern = /^[a-fA-F0-9]{40}$/i;
    const sha256Pattern = /^[a-fA-F0-9]{64}$/i;
    return md5Pattern.test(hash) || sha1Pattern.test(hash) || sha256Pattern.test(hash);
}

function isValidDomain(domain) {
    // Allows for subdomains and TLDs, but not IPs or URLs
    const domainPattern = /^(?!.*\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    return domainPattern.test(domain) && !domain.includes('/'); // Exclude paths
}

function isValidURL(url) {
    // Allows for URLs with or without http/https, and also simple domains that could be URLs
    const urlPattern = /^(https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/[a-zA-Z0-9]+\.[^\s]{2,}|[a-zA-Z0-9]+\.[^\s]{2,})$/i;
    return urlPattern.test(url);
}