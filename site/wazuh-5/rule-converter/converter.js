/*
 * Digove · Wazuh 4.x (XML) to 5.x (Sigma-style YAML) rule converter.
 * Pure logic, no DOM. Runs in the browser (window.WazuhRuleConverter) and in Node (module.exports).
 * Follows the Wazuh 5.0 migration guide: docs/guide/migration/rules-4x-to-5x.md in github.com/wazuh/wazuh.
 */
(function (root) {
    'use strict';

    var MITRE = root.MITRE_ATTACK || null;

    /* ---------- Lenient XML parser (Wazuh rule files are often not strict XML) ---------- */

    var ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
    function decodeEntities(s) {
        return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, function (m, e) {
            var k = e.toLowerCase();
            if (k.charAt(0) === '#') {
                var code = k.charAt(1) === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
                return isNaN(code) ? m : String.fromCodePoint(code);
            }
            return ENTITIES[k] != null ? ENTITIES[k] : m;
        });
    }

    function parseAttrs(s) {
        var attrs = {};
        var re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, m;
        while ((m = re.exec(s))) attrs[m[1]] = decodeEntities(m[3] != null ? m[3] : m[4]);
        return attrs;
    }

    function parseXml(src) {
        // Lenient parse that also reports structural problems (unclosed, mismatched or malformed tags).
        var rootNode = { name: '#root', attrs: {}, children: [], text: '' };
        var stack = [rootNode], errors = [];
        var re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/\s*([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/gi;
        var last = 0, m;
        var lineStarts = [0];
        for (var k = 0; k < src.length; k++) if (src.charCodeAt(k) === 10) lineStarts.push(k + 1);
        function lineOf(idx) {
            var lo = 0, hi = lineStarts.length - 1;
            while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= idx) lo = mid; else hi = mid - 1; }
            return lo + 1;
        }
        function label(n) {
            var a = n.attrs.id ? ' id="' + n.attrs.id + '"' : n.attrs.name ? ' name="' + n.attrs.name + '"' : '';
            return '<' + n.name + a + '>';
        }
        function addText(t, at) {
            stack[stack.length - 1].text += decodeEntities(t);
            var bad = /<!--|<\/?[A-Za-z][^<]*/.exec(t);
            if (bad) {
                var snippet = bad[0].replace(/\s+/g, ' ').trim().slice(0, 40);
                errors.push({ line: lineOf(at + bad.index), msg: bad[0].indexOf('<!--') === 0
                    ? 'A comment is opened with <!-- but never closed with -->.'
                    : 'Broken tag "' + snippet + (bad[0].length > 40 ? '\u2026' : '') + '". Check for a missing ">" or an attribute value without quotes.' });
            }
        }
        while ((m = re.exec(src))) {
            if (m.index > last) addText(src.slice(last, m.index), last);
            last = re.lastIndex;
            if (m[1] != null) { stack[stack.length - 1].text += m[1]; continue; }
            if (m[2]) {
                var name = m[2].toLowerCase(), line = lineOf(m.index), found = -1;
                for (var i = stack.length - 1; i > 0; i--) if (stack[i].name === name) { found = i; break; }
                if (found < 0) {
                    errors.push({ line: line, msg: '</' + m[2] + '> closes a tag that was never opened.' });
                } else {
                    for (var j = stack.length - 1; j > found; j--) {
                        errors.push({ line: stack[j].line, msg: label(stack[j]) + ' is never closed. Add </' + stack[j].name + '> before </' + m[2] + '> on line ' + line + '.' });
                    }
                    stack.length = found;
                }
                continue;
            }
            if (m[3]) {
                var node = { name: m[3].toLowerCase(), attrs: parseAttrs(m[4] || ''), children: [], text: '', line: lineOf(m.index) };
                stack[stack.length - 1].children.push(node);
                if (!m[5]) stack.push(node);
            }
        }
        if (last < src.length) addText(src.slice(last), last);
        for (var e = stack.length - 1; e > 0; e--) {
            errors.push({ line: stack[e].line, msg: label(stack[e]) + ' is never closed. Add </' + stack[e].name + '> at the end.' });
        }
        errors.sort(function (a, b) { return a.line - b.line; });
        rootNode.errors = errors;
        return rootNode;
    }

    /* ---------- Reference tables from the migration guide ---------- */

    var LEVELS = ['disabled', 'informational', 'informational', 'informational', 'low', 'low', 'low',
        'medium', 'medium', 'medium', 'high', 'high', 'high', 'high', 'critical', 'critical', 'critical'];

    // 4.x decoded field name -> WCS field path (guide: "WCS field mapping reference")
    var FIELD_MAP = {
        srcip: 'source.ip', dstip: 'destination.ip', srcport: 'source.port', dstport: 'destination.port',
        srcuser: 'user.name', user: 'user.name', dstuser: 'user.target.name', protocol: 'network.protocol',
        action: 'event.action', status: 'event.outcome', id: 'event.code', url: 'url.original',
        data: 'message', system_name: 'host.name', program_name: 'process.name', hostname: 'observer.hostname',
        location: 'wazuh.protocol.location', integration: 'wazuh.integration.name',
        srcgeoip: 'source.geo.country_iso_code', dstgeoip: 'destination.geo.country_iso_code',
        'win.system.eventid': 'event.code'
    };

    // Static rule elements -> [WCS field, default 4.x match type]
    var STATIC = {
        srcip: ['source.ip', 'ip'], dstip: ['destination.ip', 'ip'],
        srcport: ['source.port', 'osmatch'], dstport: ['destination.port', 'osmatch'],
        user: ['user.name', 'osmatch'], system_name: ['host.name', 'osmatch'], hostname: ['observer.hostname', 'osmatch'],
        program_name: ['process.name', 'osmatch'], protocol: ['network.protocol', 'osmatch'],
        action: ['event.action', 'osmatch'], status: ['event.outcome', 'osmatch'], id: ['event.code', 'osmatch'],
        url: ['url.original', 'osmatch'], location: ['wazuh.protocol.location', 'osmatch'],
        data: ['message', 'osmatch'], srcgeoip: ['source.geo.country_iso_code', 'osmatch'],
        dstgeoip: ['destination.geo.country_iso_code', 'osmatch']
    };

    var COMPLIANCE = [
        ['pci_dss_', 'pci_dss'], ['gdpr_', 'gdpr'], ['nist_800_53_', 'nist_800_53'], ['nist_800_171_', 'nist_800_171'],
        ['hipaa_', 'hipaa'], ['tsc_', 'tsc'], ['cmmc_', 'cmmc'], ['iso_27001_', 'iso_27001'], ['nis2_', 'nis2'],
        ['fedramp_', 'fedramp']
    ];

    var CORRELATION = {
        if_matched_sid: 1, if_matched_group: 1, if_matched_regex: 1, if_fts: 1, global_frequency: 1,
        same_source_ip: 1, same_srcip: 1, same_dstip: 1, same_srcport: 1, same_dstport: 1, same_location: 1,
        same_user: 1, same_srcuser: 1, same_id: 1, same_protocol: 1, same_action: 1, same_url: 1,
        same_system_name: 1, same_data: 1, same_extra_data: 1, same_status: 1, same_field: 1,
        not_same_source_ip: 1, not_same_user: 1, not_same_id: 1, not_same_agent: 1, not_same_field: 1,
        different_srcip: 1, different_dstip: 1, different_srcport: 1, different_dstport: 1, different_location: 1,
        different_srcgeoip: 1, different_dstgeoip: 1, different_user: 1, different_srcuser: 1, different_id: 1,
        different_protocol: 1, different_action: 1, different_url: 1, different_system_name: 1, different_data: 1,
        different_extra_data: 1, different_status: 1, different_field: 1, different_hostname: 1
    };

    /* ---------- Helpers ---------- */

    function trim(s) { return (s || '').replace(/^\s+|\s+$/g, ''); }
    function uniq(a) { var seen = {}; return a.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }); }
    function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
    function caseClasses(lit) {
        // Escape a literal for a regex and make each letter case-insensitive: "Invalid" -> "[Ii][Nn]..."
        return lit.replace(/[A-Za-z]|[^A-Za-z]/g, function (c) {
            if (/[A-Za-z]/.test(c)) { var l = c.toLowerCase(), u = c.toUpperCase(); return l === u ? c : '[' + u + l + ']'; }
            return escRe(c);
        });
    }
    function mapField(name) {
        var k = name.toLowerCase();
        return FIELD_MAP[k] || null;
    }
    function mapPlaceholders(text) {
        // 4.x $(field) -> 5.x {{ wcs.field }} (dynamic title referencing)
        return text.replace(/\$\(([\w.-]+)\)/g, function (m, f) { return '{{ ' + (mapField(f) || f) + ' }}'; });
    }

    // OS_Regex -> PCRE-style regex for the |re modifier
    function osregexToRe(p) {
        var out = '', i = 0;
        while (i < p.length) {
            var c = p.charAt(i);
            if (c === '\\' && i + 1 < p.length) {
                var n = p.charAt(i + 1);
                if (n === '.') out += '.';
                else if (n === 'p') out += '[\\p{P}\\p{S}]';
                else if ('wWdDsSt'.indexOf(n) >= 0) out += '\\' + n;
                else out += escRe(n);
                i += 2; continue;
            }
            if (c === '.' || c === '[' || c === ']' || c === '{' || c === '}' || c === '/') { out += '\\' + c; i++; continue; }
            out += c; i++;
        }
        return out;
    }

    /* ---------- Rule collection ---------- */

    function collect(src, fileName) {
        var tree = parseXml(src);
        var rules = [], vars = {}, decoders = 0;
        (function walk(node, groups) {
            node.children.forEach(function (ch) {
                if (ch.name === 'var' && ch.attrs.name) vars[ch.attrs.name] = trim(ch.text);
                else if (ch.name === 'group') walk(ch, groups.concat((ch.attrs.name || '').split(',')));
                else if (ch.name === 'decoder') decoders++;
                else if (ch.name === 'rule') rules.push({ node: ch, groups: groups.map(trim).filter(Boolean), file: fileName || '' });
                else walk(ch, groups);
            });
        })(tree, []);
        return { rules: rules, vars: vars, decoders: decoders, xmlErrors: tree.errors };
    }

    /* ---------- Per-rule analysis into an intermediate form ---------- */

    function valueConds(field, raw, type, negate, opts, notes, label) {
        // Returns condition objects {field, mod, values, negate}
        var conds = [];
        var v = raw;
        if (type === 'osmatch' && v.charAt(0) === '!') { negate = !negate; v = v.slice(1); }
        if (type === 'ip') {
            if (v.charAt(0) === '!') { negate = !negate; v = v.slice(1); }
            var ips = v.split('|').map(trim).filter(Boolean);
            var anyCidr = ips.some(function (x) { return x.indexOf('/') >= 0; });
            if (anyCidr) ips = ips.map(function (x) { return x.indexOf('/') >= 0 ? x : x + (x.indexOf(':') >= 0 ? '/128' : '/32'); });
            conds.push({ field: field, mod: anyCidr ? 'cidr' : '', values: ips, negate: negate });
            return conds;
        }
        if (type === 'pcre2' || type === 'osregex') {
            var re = type === 'osregex' ? osregexToRe(v) : v.replace(/^\(\?i\)/, function () {
                notes.warn.push(label + ': the (?i) flag is not supported in 5.x; it was removed, so the match is now case-sensitive. Use character classes like [Aa] where needed.');
                return '';
            });
            if (type === 'osregex' && re !== v) notes.warn.push(label + ': translated from OS_Regex to a standard regex. Test it.');
            conds.push({ field: field, mod: 're', values: [re], negate: negate });
            return conds;
        }
        // osmatch: |, ^ and $ only
        var alts = v.split('|').map(function (a) { return a; }).filter(function (a) { return a !== ''; });
        if (opts.ignoreCase && /[A-Za-z]/.test(v) && field === 'message') {
            var pattern = alts.map(function (a) {
                var s = a.charAt(0) === '^', e = a.length > 1 && a.charAt(a.length - 1) === '$';
                var body = a.slice(s ? 1 : 0, e ? -1 : undefined);
                return (s ? '^' : '') + caseClasses(body) + (e ? '$' : '');
            }).join('|');
            conds.push({ field: field, mod: 're', values: [pattern], negate: negate });
            return conds;
        }
        var parsed = alts.map(function (a) {
            var s = a.charAt(0) === '^', e = a.length > 1 && a.charAt(a.length - 1) === '$';
            var body = a.slice(s ? 1 : 0, e ? -1 : undefined);
            var mod = s && e ? '' : s ? 'startswith' : e ? 'endswith' : (field === 'message' ? 'contains' : '');
            return { mod: mod, body: body };
        });
        var mods = uniq(parsed.map(function (p) { return p.mod; }));
        if (mods.length === 1) {
            var values = parsed.map(function (p) { return p.body; });
            conds.push({ field: field, mod: mods[0], values: values, negate: negate });
            if (field !== 'message' && mods[0] === '' && alts.some(function (a) { return a.charAt(0) !== '^'; })) {
                notes.info.push(label + ': 4.x matched this as a substring; it is now an exact match. Use |contains if partial values must match.');
            }
        } else {
            var pat = alts.map(function (a) {
                var s = a.charAt(0) === '^', e = a.length > 1 && a.charAt(a.length - 1) === '$';
                return (s ? '^' : '') + escRe(a.slice(s ? 1 : 0, e ? -1 : undefined)) + (e ? '$' : '');
            }).join('|');
            conds.push({ field: field, mod: 're', values: [pat], negate: negate });
        }
        return conds;
    }

    function analyse(entry, ctx) {
        var node = entry.node, a = node.attrs;
        var id = trim(a.id);
        var notes = { warn: [], block: [], info: [], caseSensitive: false };
        var r = {
            id: id, file: entry.file, level: parseInt(a.level, 10), conds: [], parents: [], parentGroups: [],
            decodedAs: '', category: '', description: '', infoText: [], refs: [], mitre: [], groups: entry.groups.slice(),
            notes: notes, disabled: false, correlation: false, matched: []
        };
        if (isNaN(r.level)) { r.level = 3; notes.warn.push('No valid level found; defaulted to informational.'); }
        if (a.noalert && a.noalert !== '0') r.disabled = true;
        var corr = [];
        if (a.frequency || a.timeframe) corr.push('frequency=' + (a.frequency || '?') + ' timeframe=' + (a.timeframe || '?') + 's');
        if (a.ignore) notes.warn.push('ignore="' + a.ignore + '" (flood control) has no 5.x equivalent. Handle throttling outside the rule.');
        if (a.maxsize) notes.warn.push('maxsize has no 5.x equivalent and was dropped.');
        if (a.overwrite) notes.info.push('overwrite="yes" is not needed in 5.x: rules are independent documents updated through the API.');

        function v(text) {
            return trim(text).replace(/\$([A-Za-z_][\w]*)/g, function (m, n) { return ctx.vars[n] != null ? ctx.vars[n] : m; });
        }

        node.children.forEach(function (ch) {
            var t = v(ch.text), at = ch.attrs, neg = at.negate === 'yes';
            var label = '<' + ch.name + (at.name ? ' name="' + at.name + '"' : '') + '>';
            switch (ch.name) {
                case 'if_sid':
                    r.parents = r.parents.concat(t.split(/[\s,]+/).filter(Boolean)); break;
                case 'if_group':
                    r.parentGroups = r.parentGroups.concat(t.split(/[\s,|]+/).filter(Boolean)); break;
                case 'if_level':
                    notes.block.push('if_level ' + t + ' (rule chaining) is not supported in 5.x. Add the conditions it depended on to this rule.'); break;
                case 'decoded_as': r.decodedAs = t; break;
                case 'category': r.category = t; break;
                case 'description': r.description = t.replace(/\s+/g, ' '); break;
                case 'info':
                    if (at.type === 'link' || /^https?:\/\//i.test(t)) r.refs.push(t); else if (t) r.infoText.push(t);
                    break;
                case 'mitre':
                    ch.children.forEach(function (m) { if (m.name === 'id' && trim(m.text)) r.mitre.push(trim(m.text).toUpperCase()); });
                    break;
                case 'group': r.groups = r.groups.concat(t.split(',')); break;
                case 'match':
                    r.conds = r.conds.concat(valueConds('message', t, at.type || 'osmatch', neg, ctx.opts, notes, label).map(function (c) { c.raw = true; return c; }));
                    break;
                case 'regex':
                    r.conds = r.conds.concat(valueConds('message', t, at.type || 'osregex', neg, ctx.opts, notes, label).map(function (c) { c.raw = true; return c; }));
                    break;
                case 'field':
                    var fname = at.name || '';
                    var mapped = mapField(fname);
                    var unknown = !mapped;
                    if (unknown) {
                        mapped = fname;
                    } else if (fname.toLowerCase() === 'data') {
                        notes.warn.push('Field "data" was mapped to message. Check with logtest that your decoder sets message.');
                    }
                    var ftype = at.type || 'osregex';
                    var before = r.conds.length;
                    // A plain literal regex behaves like a substring match; keep it readable.
                    if (ftype === 'osregex' && !/[\\*+?()|$^.]/.test(t)) {
                        r.conds.push({ field: mapped, mod: mapped === 'message' ? 'contains' : '', values: [t], negate: neg });
                        if (mapped !== 'message') notes.info.push(label + ': 4.x matched "' + t + '" anywhere in the value; it is now an exact match.');
                    } else if (ftype === 'osregex' && /^\^[^\\*+?()|$^.]*\$$/.test(t)) {
                        r.conds.push({ field: mapped, mod: '', values: [t.slice(1, -1)], negate: neg });
                    } else {
                        r.conds = r.conds.concat(valueConds(mapped, t, ftype, neg, ctx.opts, notes, label));
                    }
                    if (unknown) r.conds.slice(before).forEach(function (c) { c.unknown = true; });
                    break;
                case 'extra_data':
                    notes.warn.push('<extra_data> has no direct WCS field. Map "' + t + '" to the field your decoder sets (check with logtest).');
                    break;
                case 'list':
                    notes.block.push('CDB list lookup (' + (at.field || '') + ' in ' + t + ') is not supported in 5.x rules. Move the list to a KVDB in the integration\'s decoder.');
                    break;
                case 'time': case 'weekday':
                    notes.block.push('<' + ch.name + '>' + t + ' is not supported in 5.x. Use a scheduled query or external logic.'); break;
                case 'check_diff':
                    notes.block.push('<check_diff> is not supported in 5.x. Use external monitoring.'); break;
                case 'options':
                    notes.warn.push('<options>' + t + '</options> has no 5.x equivalent. Configure alert routing outside the rule.'); break;
                case 'srcip': case 'dstip': case 'srcport': case 'dstport': case 'user': case 'system_name':
                case 'hostname': case 'program_name': case 'protocol': case 'action': case 'status': case 'id':
                case 'url': case 'location': case 'data': case 'srcgeoip': case 'dstgeoip':
                    var st = STATIC[ch.name];
                    if (ch.name === 'data') notes.warn.push('<data> was mapped to message. Check with logtest that your decoder sets message.');
                    var cs = valueConds(st[0], t, at.type || st[1], neg, ctx.opts, notes, label);
                    if (ch.name === 'srcport' || ch.name === 'dstport') cs.forEach(function (c) {
                        if (!c.mod) c.values = c.values.map(function (x) { return /^\d+$/.test(x) ? Number(x) : x; });
                    });
                    r.conds = r.conds.concat(cs);
                    break;
                default:
                    if (CORRELATION[ch.name]) {
                        corr.push('<' + ch.name + '>' + (t ? ' ' + t : ''));
                        if (ch.name === 'if_matched_sid') r.matched = r.matched.concat(t.split(/[\s,]+/).filter(Boolean));
                    } else if (ch.name === 'var') {
                        /* handled globally */
                    } else {
                        notes.warn.push('<' + ch.name + '> is not recognised by the converter and was skipped.');
                    }
            }
        });
        r.groups = uniq(r.groups.map(trim).filter(Boolean));
        if (corr.length) {
            r.correlation = true;
            notes.block.push('Correlation (' + corr.join(', ') + ') is not supported in 5.x rules, and 5.0 ships no correlation rules. Count the findings of the base detection below with an Indexer Alerting monitor.');
        }
        return r;
    }

    /* ---------- Chain flattening (if_sid inside the same batch) ---------- */

    function flatten(r, byId, depth, seen) {
        // Returns {conds, decodedAs, chainIds, unresolved[]}
        var res = { conds: r.conds.slice(), decodedAs: r.decodedAs, chainIds: [], unresolved: [], multi: [], viaMatched: false };
        var parents = r.parents;
        if (!parents.length && r.matched.length === 1 && byId[r.matched[0]]) { parents = r.matched; res.viaMatched = true; }
        if (!parents.length) return res;
        if (parents.length > 1) { res.multi = parents.slice(); return res; }
        var pid = parents[0];
        var p = byId[pid];
        if (!p || depth > 20 || seen[pid]) { res.unresolved.push(pid); return res; }
        seen[pid] = 1;
        var up = flatten(p, byId, depth + 1, seen);
        res.conds = up.conds.concat(res.conds);
        res.decodedAs = res.decodedAs || up.decodedAs;
        res.chainIds = [pid].concat(up.chainIds);
        res.unresolved = up.unresolved;
        res.multi = up.multi;
        return res;
    }

    /* ---------- Building the 5.x document ---------- */

    function mitreBlock(ids, notes) {
        if (!ids.length) return null;
        if (!MITRE) { return { technique: { id: ids } }; }
        var tactics = [], techs = [], subs = [];
        ids.forEach(function (raw) {
            var tid = raw;
            if (!MITRE.t[tid] && MITRE.r[tid]) {
                notes.info.push('MITRE ' + tid + ' was revoked by ATT&CK and is now ' + MITRE.r[tid] + '.');
                tid = MITRE.r[tid];
            }
            var t = MITRE.t[tid];
            if (!t) { notes.warn.push('MITRE ' + raw + ' is not in the current ATT&CK Enterprise matrix; check it by hand.'); techs.push([tid, null]); return; }
            t[1].forEach(function (s) { if (MITRE.a[s]) tactics.push(MITRE.a[s]); });
            if (tid.indexOf('.') > 0) {
                var parent = MITRE.t[tid.split('.')[0]];
                subs.push([tid, (parent ? parent[0] + ': ' : '') + t[0]]);
            } else techs.push([tid, t[0]]);
        });
        function pairs(list) {
            var seen = {}, idl = [], names = [], allNamed = true;
            list.forEach(function (p) { if (seen[p[0]]) return; seen[p[0]] = 1; idl.push(p[0]); names.push(p[1]); if (!p[1]) allNamed = false; });
            var o = { id: idl };
            if (allNamed) o.name = names;
            return o;
        }
        // Order tactics by kill chain order of MITRE.a
        var order = Object.keys(MITRE.a).map(function (k) { return MITRE.a[k][0]; });
        tactics.sort(function (x, y) { return order.indexOf(x[0]) - order.indexOf(y[0]); });
        var m = {};
        if (tactics.length) m.tactic = pairs(tactics);
        if (techs.length) m.technique = pairs(techs);
        if (subs.length) m.subtechnique = pairs(subs);
        return m;
    }

    function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

    function buildDetection(conds, product) {
        var sels = [], filters = [];
        function keyOf(c) { return c.field + (c.mod ? '|' + c.mod : ''); }
        conds.forEach(function (c) {
            var val = c.values.length === 1 ? c.values[0] : c.values;
            if (c.negate) {
                var base = 'filter_' + slug(c.field).replace(/-/g, '_');
                var name = base, n = 2;
                while (filters.some(function (f) { return f.name === name; })) name = base + '_' + n++;
                var o = {}; o[keyOf(c)] = val;
                filters.push({ name: name, body: o });
            } else {
                var k = keyOf(c);
                var target = null;
                for (var i = 0; i < sels.length; i++) if (!(k in sels[i])) { target = sels[i]; break; }
                if (!target) { target = {}; sels.push(target); }
                target[k] = val;
            }
        });
        var emptySel = false;
        if (!sels.length) { sels.push({ 'wazuh.integration.name': product }); emptySel = true; }
        var det = {}, names = [];
        sels.forEach(function (s, i) { var n = i === 0 ? 'selection' : 'selection_' + (i + 1); names.push(n); det[n] = s; });
        filters.forEach(function (f) { det[f.name] = f.body; });
        var cond = names.join(' and ');
        filters.forEach(function (f) { cond += ' and not ' + f.name; });
        var out = { condition: cond };
        Object.keys(det).forEach(function (k) { out[k] = det[k]; });
        return { detection: out, emptySel: emptySel };
    }

    function convertOne(r, byId, opts) {
        var notes = r.notes;
        var fl = flatten(r, byId, 0, {});
        // Chaining notes
        if (fl.viaMatched) notes.info.push('Base detection copied from rule ' + fl.chainIds[0] + ' (if_matched_sid), the event this correlation counted.');
        else if (fl.chainIds.length) notes.info.push('Flattened the if_sid chain ' + [r.id].concat(fl.chainIds).join(' → ') + ' into one self-contained rule.');
        if (fl.multi.length) notes.block.push('if_sid lists several parents (' + fl.multi.join(', ') + '). 5.x has no chaining: split this into one rule per parent, or add the shared conditions yourself.');
        if (fl.unresolved.length) notes.block.push('Depends on rule ' + fl.unresolved.join(', ') + ' through if_sid, which is not in this batch. 5.x has no chaining: add that rule\'s conditions here (paste it with this one and the converter merges it).');
        if (r.parentGroups.length) notes.block.push('if_group ' + r.parentGroups.join(', ') + ' (rule chaining) is not supported in 5.x. Add the conditions of the rules in that group to this rule.');

        var product = trim(opts.integration) || fl.decodedAs || '';
        if (!trim(opts.integration)) {
            if (fl.decodedAs) notes.info.push('logsource.product was set from <decoded_as>' + fl.decodedAs + '. It must equal the title of the 5.x integration the rule belongs to.');
            else { product = 'CHANGE-ME'; notes.warn.push('Set logsource.product to the title of your 5.x integration (enter it above to fill every rule).'); }
        }

        var level = LEVELS[Math.max(0, Math.min(16, r.level))];
        var enabled = true;
        if (r.level === 0 || r.disabled) {
            enabled = false;
            level = 'informational';
            notes.info.push(r.level === 0 ? 'Level 0 means no alert in 4.x: the rule is set to enabled: false. Grouping-only rules can be dropped.' : 'noalert: the rule is set to enabled: false.');
        }

        var title = r.description ? mapPlaceholders(r.description).replace(/\.\s*$/, '') : 'Migrated rule ' + r.id;
        var descParts = ['Migrated from Wazuh 4.x rule ' + r.id + (r.description ? ': ' + r.description.replace(/\$\(([\w.-]+)\)/g, '<$1>') : '.')];
        if (r.infoText.length) descParts.push(r.infoText.join(' '));
        if (!r.description) notes.warn.push('No <description>: write a metadata.title.');

        // Groups: compliance vs tags
        var compliance = {}, tags = [];
        r.groups.forEach(function (g) {
            var gl = g.toLowerCase();
            if (gl.indexOf('gpg13_') === 0) { notes.info.push('Compliance group ' + g + ' dropped: GPG13 does not exist in 5.x.'); return; }
            for (var i = 0; i < COMPLIANCE.length; i++) {
                if (gl.indexOf(COMPLIANCE[i][0]) === 0) {
                    var ctl = g.slice(COMPLIANCE[i][0].length);
                    if (COMPLIANCE[i][1] === 'gdpr') ctl = ctl.replace(/^[IVX]+_/, '');
                    (compliance[COMPLIANCE[i][1]] = compliance[COMPLIANCE[i][1]] || []).push(ctl);
                    return;
                }
            }
            tags.push(g);
        });
        Object.keys(compliance).forEach(function (k) { compliance[k] = uniq(compliance[k]); });

        var mitre = mitreBlock(uniq(r.mitre), notes);
        var attackTags = [];
        if (mitre) {
            if (mitre.tactic && mitre.tactic.name) mitre.tactic.name.forEach(function (n) { attackTags.push('attack.' + slug(n)); });
            (mitre.technique ? mitre.technique.id : []).concat(mitre.subtechnique ? mitre.subtechnique.id : []).forEach(function (t) { attackTags.push('attack.' + t.toLowerCase()); });
        }
        tags = uniq(attackTags.concat(opts.keepGroups === false ? [] : tags));

        var det = buildDetection(fl.conds, product);
        if (det.emptySel && enabled) {
            if (!fl.chainIds.length && !r.parents.length && !r.parentGroups.length) notes.warn.push('The rule has no match conditions; it now matches every event of the integration. Add a condition.');
            else if (!fl.chainIds.length) notes.warn.push('No conditions of its own: the detection only checks the integration name. Add the parent rule\'s conditions.');
        }
        uniq(fl.conds.filter(function (c) { return c.unknown; }).map(function (c) { return c.field; })).forEach(function (f) {
            notes.warn.push('Field "' + f + '" has no known WCS name and was kept as is. 5.x rejects fields outside the Wazuh Common Schema: find the WCS path with logtest.');
        });
        if (fl.conds.some(function (c) { return c.raw && c.mod !== 're'; }) && !opts.ignoreCase) notes.caseSensitive = true;
        notes.matchUsed = fl.conds.some(function (c) { return c.raw; });
        if (notes.caseSensitive) notes.info.push('5.x string matching is case-sensitive, while 4.x <match> ignored case. Turn on "Ignore case" to keep 4.x behaviour.');
        if (notes.matchUsed) notes.info.push('<match>/<regex> searched the raw log in 4.x; in 5.x they check message. Prefer a specific WCS field when logtest shows one.');

        var doc = { enabled: enabled, status: 'experimental', level: level, metadata: {}, logsource: {}, detection: det.detection };
        doc.metadata.title = title;
        if (trim(opts.author)) doc.metadata.author = trim(opts.author);
        doc.metadata.description = descParts.join(' ');
        doc.metadata.references = ['Migrated from 4.x rule ' + r.id].concat(r.refs);
        doc.logsource.product = product;
        if (r.category) doc.logsource.category = r.category;
        if (fl.decodedAs) doc.logsource.service = fl.decodedAs;
        if (mitre) doc.mitre = mitre;
        if (Object.keys(compliance).length) doc.compliance = compliance;
        if (tags.length) doc.tags = tags;

        notes.warn = uniq(notes.warn);
        var status = notes.block.length ? 'manual' : notes.warn.length ? 'review' : 'ready';
        return {
            id: r.id, file: r.file, title: title, level4: r.level, level5: enabled ? level : 'disabled',
            status: status, doc: doc, block: notes.block, warn: notes.warn, info: uniq(notes.info),
            yaml: toYaml(doc, r, notes)
        };
    }

    /* ---------- YAML writer ---------- */

    function q(s) { return JSON.stringify(String(s)); }
    function scalar(v) {
        if (typeof v === 'boolean' || typeof v === 'number') return String(v);
        return q(v);
    }
    function emit(obj, indent, lines) {
        var pad = new Array(indent + 1).join('  ');
        Object.keys(obj).forEach(function (k) {
            var v = obj[k];
            var key = /^[\w.|-]+$/.test(k) ? k : q(k);
            if (Array.isArray(v)) {
                var flowable = (k === 'id' || k === 'name');
                if (flowable) lines.push(pad + key + ': [' + v.map(scalar).join(', ') + ']');
                else { lines.push(pad + key + ':'); v.forEach(function (x) { lines.push(pad + '  - ' + scalar(x)); }); }
            } else if (v && typeof v === 'object') {
                lines.push(pad + key + ':');
                emit(v, indent + 1, lines);
            } else lines.push(pad + key + ': ' + scalar(v));
        });
    }
    function toYaml(doc, r, notes) {
        var lines = ['# Converted from Wazuh 4.x rule ' + r.id + ' by digove.com (Wazuh 4.x to 5.x rule converter)'];
        notes.block.forEach(function (n) { lines.push('# MANUAL: ' + n); });
        notes.warn.forEach(function (n) { lines.push('# REVIEW: ' + n); });
        var top = ['enabled', 'status', 'level'], groups = ['metadata', 'logsource', 'detection', 'mitre', 'compliance', 'tags'];
        var t = {}; top.forEach(function (k) { t[k] = doc[k]; });
        emit(t, 0, lines);
        groups.forEach(function (g) {
            if (doc[g] == null) return;
            lines.push('');
            var o = {}; o[g] = doc[g];
            emit(o, 0, lines);
        });
        return lines.join('\n') + '\n';
    }

    /* ---------- Public API ---------- */

    // sources: [{name, text}]; opts: {integration, author, ignoreCase, keepGroups}
    function convert(sources, opts) {
        opts = opts || {};
        var all = [], vars = {}, errors = [], decoderOnly = [], decodersSkipped = 0, xmlErrors = [];
        sources.forEach(function (s) {
            var c = collect(s.text || '', s.name || '');
            if (c.xmlErrors.length) {
                // Broken XML: do not convert this source, report where it is broken.
                xmlErrors.push({ file: s.name || '', errors: c.xmlErrors });
                return;
            }
            Object.keys(c.vars).forEach(function (k) { vars[k] = c.vars[k]; });
            var where = s.name ? s.name + ': ' : '';
            if (!c.rules.length && c.decoders) {
                decoderOnly.push(s.name || '');
                errors.push(s.name ? s.name + ': this is a decoder file, not rules, so it was skipped.' : 'This is a decoder, not a rule. Please paste a rule.');
            } else if (!c.rules.length) {
                errors.push(where + 'no <rule> elements found.');
            } else if (c.decoders) {
                decodersSkipped += c.decoders;
                errors.push(where + c.decoders + ' <decoder> block' + (c.decoders > 1 ? 's were' : ' was') + ' skipped. This tool converts rules only.');
            }
            all = all.concat(c.rules);
        });
        var ctx = { vars: vars, opts: opts };
        var analysed = all.map(function (e) { return analyse(e, ctx); });
        var byId = {};
        analysed.forEach(function (r) { if (r.id) byId[r.id] = r; });
        var results = analysed.map(function (r) { return convertOne(r, byId, opts); });
        var counts = { total: results.length, ready: 0, review: 0, manual: 0 };
        results.forEach(function (x) { counts[x.status]++; });
        return { results: results, counts: counts, errors: errors, decoderOnly: decoderOnly, decodersSkipped: decodersSkipped, xmlErrors: xmlErrors };
    }

    var api = { convert: convert, parseXml: parseXml, osregexToRe: osregexToRe, LEVELS: LEVELS, FIELD_MAP: FIELD_MAP,
        setMitre: function (m) { MITRE = m; } };
    root.WazuhRuleConverter = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
