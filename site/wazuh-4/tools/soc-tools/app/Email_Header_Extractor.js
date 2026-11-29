function EmailHeaderconvertQuery(header, extractType) {
    const { publicIps, privateIps, domains, emails } = extractHeaderData(header);
    
    if (extractType === 'IP Addresses') {
        if (publicIps.length === 0 && privateIps.length === 0) throw new Error('No IP addresses found in header');
        // Return an object for the UI and a simple string for history/copying
        return {
            displayObject: { publicIps, privateIps },
            stringValue: [...publicIps, ...privateIps].join('\n')
        };
    } else if (extractType === 'Domain Names') {
        if (domains.length === 0) throw new Error('No relevant domain names found in header');
        return [...new Set(domains)].join('\n');
    } else if (extractType === 'Email Addresses') {
        if (emails.length === 0) throw new Error('No email addresses found in header');
        return [...new Set(emails)].join('\n');
    } else {
        throw new Error('Invalid extraction type');
    }
}

function isPrivateIP(ipString) {
    const privateRanges = [
        /^10\./,         // 10.0.0.0/8
        /^127\./,        // 127.0.0.0/8 (localhost)
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./, // 172.16.0.0/12
        /^192\.168\./,   // 192.168.0.0/16
        /^169\.254\./,   // 169.254.0.0/16 (Link-local)
        /^fe80:/,        // IPv6 Link-local
        /^fd[0-9a-f]{2}:/ // IPv6 Unique Local Address
    ];
    return privateRanges.some(range => range.test(ipString));
}

function isValidIPv4(ipString) {
    const octets = ipString.split('.');
    if (octets.length !== 4) return false;
    return octets.every(octet => {
        const num = parseInt(octet, 10);
        return num >= 0 && num <= 255 && String(num) === octet;
    });
}

function extractHeaderData(header) {
    const allMatches = new Set();
    let match;

    // --- IP Address Extraction (Now includes IPv6) ---
    const ipv4Pattern = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
    const ipv6Pattern = /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b|\b(?:[0-9a-fA-F]{1,4}:){1,7}:|(?:[0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}\b|::(?:[0-9a-fA-F]{1,4}:){0,5}[0-9a-fA-F]{1,4}\b|::1\b/g;
    
    const potentialIPs = [...(header.match(ipv4Pattern) || []), ...(header.match(ipv6Pattern) || [])];
    
    // --- UPDATED: Added "&& ip !== '::1'" to exclude the IPv6 loopback address ---
    const validIPs = [...new Set(potentialIPs.filter(ip => (isValidIPv4(ip) || ip.includes(':')) && ip !== '::1'))];

    const publicIps = validIPs.filter(ip => !isPrivateIP(ip));
    const privateIps = validIPs.filter(isPrivateIP);

    // --- Domain Name Extraction (Now uses multiple, more robust patterns) ---
    const allDomains = new Set();
    const contextualDomainPattern = /(?:from|by|domain of)\s+([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
    while ((match = contextualDomainPattern.exec(header)) !== null) {
        allDomains.add(match[1].toLowerCase());
    }
    const dkimDomainPattern = /(?:d=|header\.from=)([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi;
    while ((match = dkimDomainPattern.exec(header)) !== null) {
        allDomains.add(match[1].toLowerCase());
    }
    const generalDomainPattern = /\b([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b/g;
    const generalDomains = header.match(generalDomainPattern) || [];
    generalDomains.forEach(domain => {
        if (!['gmail.com', 'google.com', 'outlook.com', 'yahoo.com'].includes(domain.toLowerCase())) {
             allDomains.add(domain.toLowerCase());
        }
    });

    // --- Email Address Extraction (Unchanged, already robust) ---
    const allEmails = new Set();
    const emailPattern = /(?<!Message-ID:\s*)<([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>/gi;
    while ((match = emailPattern.exec(header)) !== null) {
        allEmails.add(match[1]);
    }
    const looseEmailPattern = /\b(?!mail@|bounce-handler@|info@|privacy@)([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/gi;
    const looseEmails = header.match(looseEmailPattern) || [];
    looseEmails.forEach(email => allEmails.add(email));

    const emailSuffixes = new Set([...allEmails].map(e => e.split('@')[1]));
    const finalDomains = [...allDomains].filter(d => !emailSuffixes.has(d));
    
    return { 
        publicIps, 
        privateIps,
        domains: [...new Set(finalDomains)], 
        emails: [...allEmails]
    };
}