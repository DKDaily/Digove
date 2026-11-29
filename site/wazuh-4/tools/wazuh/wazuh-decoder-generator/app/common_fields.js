// common_fields.js

// A single, unified list of common original field names and their normalized equivalents.
// This list contains Standard (Static) Wazuh fields used for Normalization:
// https://documentation.wazuh.com/current/user-manual/ruleset/decoders/dynamic-fields.html

window.commonNormalizedFields = [
    // Placeholder for dropdown default
    { original: "", normalized: "-- Select Wazuh Field / Use Original --" },

    // --- NETWORK FIELDS ---
    { original: "src", normalized: "srcip" },
    { original: "source", normalized: "srcip" },
    { original: "src_ip", normalized: "srcip" },
    
    { original: "dst", normalized: "dstip" },
    { original: "destination", normalized: "dstip" },
    { original: "dst_ip", normalized: "dstip" },

    { original: "spt", normalized: "srcport" },
    { original: "src_port", normalized: "srcport" },
    { original: "sport", normalized: "srcport" },

    { original: "dpt", normalized: "dstport" },
    { original: "dst_port", normalized: "dstport" },
    { original: "dport", normalized: "dstport" },

    { original: "proto", normalized: "protocol" },
    { original: "protocol", normalized: "protocol" },

    // --- IDENTIFICATION & ACTION ---
    { original: "act", normalized: "action" },
    { original: "action", normalized: "action" },
    { original: "method", normalized: "action" }, // e.g., HTTP GET/POST

    { original: "ident", normalized: "id" },
    { original: "id", normalized: "id" },
    { original: "eventid", normalized: "id" },
    { original: "rule_id", normalized: "id" },

    { original: "status", normalized: "status" },
    { original: "code", normalized: "status" }, // HTTP 404, 200, etc.
    { original: "sev", normalized: "status" },  // Severity often correlates to status/level

    // --- USER IDENTITY ---
    { original: "suser", normalized: "user" },
    { original: "duser", normalized: "user" }, // Wazuh often uses just 'user' for the primary actor
    { original: "usrName", normalized: "user" },
    { original: "username", normalized: "user" },
	{ original: "userName", normalized: "user" },
    { original: "user", normalized: "user" },

    // --- SYSTEM & LOCATION ---
    { original: "shost", normalized: "system_name" },
    { original: "dhost", normalized: "system_name" },
    { original: "dvchost", normalized: "system_name" },
    { original: "hostname", normalized: "system_name" },

    // --- WEB & DATA ---
    { original: "url", normalized: "url" },
    { original: "uri", normalized: "url" },
    
    { original: "msg", normalized: "data" },
    { original: "message", normalized: "data" },
    { original: "payload", normalized: "data" },

    { original: "extra", normalized: "extra_data" },
    { original: "info", normalized: "extra_data" },
    { original: "details", normalized: "extra_data" }
];