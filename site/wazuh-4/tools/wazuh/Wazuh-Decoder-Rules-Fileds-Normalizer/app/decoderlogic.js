class DecoderProcessor {
    static extractFields(xmlText) {
        try {
            const parser = new DOMParser();
            const xmlDoc = parser.parseFromString(xmlText, "text/xml");
            
            const fields = [];
            
            // Extract from regex groups
            const regexElements = xmlDoc.getElementsByTagName('regex');
            if (regexElements.length > 0) {
                const regexContent = regexElements[0].textContent;
                const groupMatches = regexContent.match(/\([^)]+\)/g);
                if (groupMatches) {
                    fields.push(...groupMatches.map((_, i) => `group_${i+1}`));
                }
            }
            
            // Extract from order
            const orderElements = xmlDoc.getElementsByTagName('order');
            if (orderElements.length > 0) {
                const orderFields = orderElements[0].textContent.split(',').map(f => f.trim());
                fields.push(...orderFields);
            }
            
            // Extract from other tags
            const otherTags = ['fts', 'program_name', 'hostname'];
            otherTags.forEach(tag => {
                const elements = xmlDoc.getElementsByTagName(tag);
                if (elements.length > 0) {
                    fields.push(tag);
                }
            });
            
            return [...new Set(fields)]; // Remove duplicates
        } catch (e) {
            console.error("Decoder parsing error:", e);
            return [];
        }
    }

    static normalizeFields(xmlText, fieldMappings) {
        try {
            let normalizedXml = xmlText;
            
            // Replace in order tags
            for (const [original, normalized] of Object.entries(fieldMappings)) {
                const regex = new RegExp(`\\b${original}\\b`, 'g');
                normalizedXml = normalizedXml.replace(regex, normalized);
            }
            
            return normalizedXml;
        } catch (e) {
            console.error("Normalization error:", e);
            return xmlText;
        }
    }
}