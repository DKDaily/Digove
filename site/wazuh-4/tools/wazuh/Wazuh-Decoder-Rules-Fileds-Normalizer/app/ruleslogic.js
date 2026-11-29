class RuleProcessor {
    static extractFields(xmlText) {
        try {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, "text/xml");
            
            const fields = [];
            
            // Extract from match/regex
            ['match', 'regex'].forEach(tag => {
                const elements = xmlDoc.getElementsByTagName(tag);
                if (elements.length > 0) {
                    const content = elements[0].textContent;
                    // Simple extraction - could be enhanced with actual regex parsing
                    const variables = content.match(/\$\w+/g) || [];
                    fields.push(...variables.map(v => v.substring(1)));
                }
            });
            
            // Extract from other elements that might contain fields
            ['description', 'info'].forEach(tag => {
                const elements = xmlDoc.getElementsByTagName(tag);
                if (elements.length > 0) {
                    // Simple pattern matching for field references
                    const content = elements[0].textContent;
                    const fieldRefs = content.match(/\$\w+/g) || [];
                    fields.push(...fieldRefs.map(v => v.substring(1)));
                }
            });
            
            return [...new Set(fields)]; // Remove duplicates
        } catch (e) {
            console.error("Rule parsing error:", e);
            return [];
        }
    }

    static normalizeFields(xmlText, fieldMappings) {
        try {
            let normalizedXml = xmlText;
            
            // Replace field references
            for (const [original, normalized] of Object.entries(fieldMappings)) {
                const regex = new RegExp(`\\$${original}\\b`, 'g');
                normalizedXml = normalizedXml.replace(regex, `$${normalized}`);
                
                // Also replace in plain text (like descriptions)
                const textRegex = new RegExp(`\\b${original}\\b`, 'g');
                normalizedXml = normalizedXml.replace(textRegex, normalized);
            }
            
            return normalizedXml;
        } catch (e) {
            console.error("Normalization error:", e);
            return xmlText;
        }
    }
}