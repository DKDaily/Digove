function IPconvertQuery(ipList, platform) {
  validateIPs(ipList);
  const duplicatesFound = logDuplicates(ipList); // Capture if duplicates were found
  
  const uniqueIps = [...new Set(ipList)]; // Remove duplicates
  const concatenatedIps = uniqueIps.join(' OR ');

  let convertedQuery = '';
  switch (platform) {
    case 'SentinelOne':
      convertedQuery = `IP = "${concatenatedIps}"`;
      break;
    case 'Rapid7':
      convertedQuery = `where("destination_address" = ${concatenatedIps}) OR where("source_address" = ${concatenatedIps})`;
      break;
    case 'Splunk (Conceptual)': // Conceptual Splunk support
      convertedQuery = `(dest_ip IN (${uniqueIps.map(ip => `"${ip}"`).join(',')}) OR src_ip IN (${uniqueIps.map(ip => `"${ip}"`).join(',')}))`;
      break;
    default:
      throw new Error('Unsupported platform');
  }

  if (duplicatesFound) {
    // Show a softer popup for duplicates, not an error.
    setTimeout(() => showPopup('Duplicate IPs removed.'), 500); 
  }
  return convertedQuery;
}

function validateIPs(ipList) {
  const invalidIps = [];
  const ipPattern = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;

  ipList.forEach(ip => {
    if (!ipPattern.test(ip)) {
      invalidIps.push(ip);
    }
  });

  if (invalidIps.length > 0) {
    throw new Error(`Invalid IP Addresses: ${invalidIps.join(', ')}`);
  }
}

function logDuplicates(ipList) {
  const counts = {};
  const duplicates = [];

  ipList.forEach(ip => {
    counts[ip] = (counts[ip] || 0) + 1;
    if (counts[ip] === 2) {
      duplicates.push(ip);
    }
  });

  if (duplicates.length > 0) {
    console.log(`Duplicate IP Addresses found:\n${duplicates.join('\n')}`);
    return true; // Indicate that duplicates were found
  }
  return false;
}