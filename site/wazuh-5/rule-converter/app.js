/* Digove · Wazuh 4.x to 5.x rule converter: page logic (tabs, inputs, results, downloads). */
(function () {
    'use strict';
    var C = window.WazuhRuleConverter;
    var $ = function (id) { return document.getElementById(id); };

    var SAMPLES = {
        single:
'<group name="syslog,sshd,">\n' +
'  <rule id="100110" level="5">\n' +
'    <decoded_as>sshd</decoded_as>\n' +
'    <match>illegal user|invalid user</match>\n' +
'    <srcip negate="yes">192.168.1.0/24</srcip>\n' +
'    <description>sshd: Attempt to login using a non-existent user $(srcuser).</description>\n' +
'    <mitre>\n' +
'      <id>T1110.001</id>\n' +
'    </mitre>\n' +
'    <group>invalid_login,authentication_failed,pci_dss_10.2.4,pci_dss_10.2.5,gdpr_IV_35.7.d,hipaa_164.312.b,nist_800_53_AU.14,tsc_CC6.1,</group>\n' +
'  </rule>\n' +
'</group>\n',
        multi:
'<var name="ADMIN_USERS">root|admin|administrator</var>\n\n' +
'<group name="syslog,sshd,">\n' +
'  <rule id="100100" level="0" noalert="1">\n' +
'    <decoded_as>sshd</decoded_as>\n' +
'    <description>SSHD messages grouped.</description>\n' +
'  </rule>\n\n' +
'  <rule id="100110" level="5">\n' +
'    <if_sid>100100</if_sid>\n' +
'    <match>illegal user|invalid user</match>\n' +
'    <description>sshd: Attempt to login using a non-existent user.</description>\n' +
'    <mitre><id>T1110.001</id></mitre>\n' +
'    <group>invalid_login,authentication_failed,pci_dss_10.2.4,gdpr_IV_35.7.d,</group>\n' +
'  </rule>\n\n' +
'  <rule id="100111" level="10" frequency="8" timeframe="120">\n' +
'    <if_matched_sid>100110</if_matched_sid>\n' +
'    <same_source_ip />\n' +
'    <description>sshd: brute force trying to get access to the system.</description>\n' +
'    <mitre><id>T1110</id></mitre>\n' +
'    <group>authentication_failures,pci_dss_11.4,</group>\n' +
'  </rule>\n\n' +
'  <rule id="100112" level="3">\n' +
'    <if_sid>100100</if_sid>\n' +
'    <match>^Accepted</match>\n' +
'    <user negate="yes">$ADMIN_USERS</user>\n' +
'    <description>sshd: authentication success for $(dstuser).</description>\n' +
'    <group>authentication_success,pci_dss_10.2.5,</group>\n' +
'  </rule>\n' +
'</group>\n\n' +
'<group name="windows,sysmon,">\n' +
'  <rule id="100200" level="12">\n' +
'    <if_group>sysmon_event1</if_group>\n' +
'    <field name="win.eventdata.image" type="pcre2">(?i)\\\\powershell\\.exe$</field>\n' +
'    <field name="win.system.eventID">^1$</field>\n' +
'    <description>Sysmon: PowerShell started.</description>\n' +
'    <mitre><id>T1086</id></mitre>\n' +
'  </rule>\n\n' +
'  <rule id="100201" level="8">\n' +
'    <decoded_as>web-accesslog</decoded_as>\n' +
'    <url>/wp-login.php|/xmlrpc.php</url>\n' +
'    <list field="srcip" lookup="address_match_key">etc/lists/blocked-ips</list>\n' +
'    <description>Web: login page hit from a blocked IP.</description>\n' +
'    <group>web,attack,</group>\n' +
'  </rule>\n' +
'</group>\n'
    };

    var STATUS = {
        ready: { label: 'Ready', cls: 'is-ready', hint: 'Nothing left to change' },
        review: { label: 'Review', cls: 'is-review', hint: 'Converted; check the flagged parts' },
        manual: { label: 'Manual', cls: 'is-manual', hint: 'Part of the rule has no 5.x equivalent' }
    };

    function opts() {
        return {
            integration: $('optIntegration').value,
            author: $('optAuthor').value,
            ignoreCase: $('optIgnoreCase').checked,
            keepGroups: $('optKeepGroups').checked
        };
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
    }

    // Light YAML highlighting for the output panes
    function highlight(yaml) {
        return yaml.split('\n').map(function (line) {
            var e = esc(line);
            if (/^\s*#/.test(line)) {
                var cls = /MANUAL:/.test(line) ? 'y-manual' : /REVIEW:/.test(line) ? 'y-review' : 'y-com';
                return '<span class="' + cls + '">' + e + '</span>';
            }
            return e
                .replace(/^(\s*)(- )/, '$1<span class="y-dash">$2</span>')
                .replace(/^(\s*(?:<span class="y-dash">- <\/span>)?)([\w.|-]+)(:)/, '$1<span class="y-key">$2</span>$3')
                .replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)/g, '<span class="y-str">$1</span>')
                .replace(/: (true|false|\d+)$/, ': <span class="y-lit">$1</span>');
        }).join('\n');
    }

    function decoderAlert(files) {
        var which = files && files.length && files[0] ? '<li>Decoder file' + (files.length > 1 ? 's' : '') + ': ' + files.map(esc).join(', ') + '</li>' : '';
        return '<div class="rc-alert" role="alert"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>' +
            '<div><strong>This is a decoder, not a rule. Please paste a rule.</strong>' +
            '<p>This tool converts Wazuh 4.x <b>rules</b>, which start with <code>&lt;rule id="&hellip;" level="&hellip;"&gt;</code>. Your input starts with <code>&lt;decoder name="&hellip;"&gt;</code>. Click <b>Load sample</b> to see a rule.</p>' +
            (which ? '<ul>' + which + '</ul>' : '') + '</div></div>';
    }

    var WARN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';
    function xmlAlert(list, withFile) {
        if (!list || !list.length) return '';
        var total = list.reduce(function (n, x) { return n + x.errors.length; }, 0);
        var head = withFile
            ? (list.length === 1 ? esc(list[0].file) + ' has broken XML and was not converted.' : list.length + ' files have broken XML and were not converted.')
            : 'The XML is not complete. Fix ' + (total === 1 ? 'this' : 'these ' + total + ' problems') + ' and it converts.';
        return '<div class="rc-alert" role="alert">' + WARN_ICON + '<div><strong>' + head + '</strong>' +
            list.map(function (x) {
                return (withFile ? '<p class="rc-alert-file">' + esc(x.file) + '</p>' : '') + '<ul class="rc-xml-errors">' +
                    x.errors.map(function (e) { return '<li><span class="rc-line">Line ' + e.line + '</span>' + esc(e.msg) + '</li>'; }).join('') + '</ul>';
            }).join('') + '</div></div>';
    }

    function notesHtml(r) {
        var html = '';
        function list(items, kind, title) {
            if (!items.length) return;
            html += '<div class="rc-note rc-note-' + kind + '"><strong>' + title + '</strong><ul>' +
                items.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></div>';
        }
        list(r.block, 'manual', 'Needs a manual rewrite');
        list(r.warn, 'review', 'Review before loading');
        list(r.info, 'info', 'What changed');
        return html;
    }

    function badge(status) {
        var s = STATUS[status];
        return '<span class="rc-badge ' + s.cls + '" title="' + esc(s.hint) + '">' + s.label + '</span>';
    }

    function copyText(text, btn) {
        var done = function () {
            var old = btn.textContent; btn.textContent = 'Copied'; btn.classList.add('is-done');
            setTimeout(function () { btn.textContent = old; btn.classList.remove('is-done'); }, 1400);
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
        else fallback();
        function fallback() {
            var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
            document.body.removeChild(ta);
        }
    }

    function download(name, data, type) {
        var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }

    function fileNameFor(r) {
        var base = 'rule-' + (r.id || 'noid') + '-' + r.title.toLowerCase().replace(/\{\{[^}]*\}\}/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
        return base.replace(/-$/, '') + '.yml';
    }

    /* ---------- Minimal ZIP writer (stored, no compression) ---------- */
    var CRC_TABLE = (function () {
        var t = new Uint32Array(256);
        for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
        return t;
    })();
    function crc32(bytes) {
        var c = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        return (c ^ 0xFFFFFFFF) >>> 0;
    }
    function makeZip(files) {
        var enc = new TextEncoder(), parts = [], central = [], offset = 0;
        var d = new Date();
        var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
        var dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
        files.forEach(function (f) {
            var name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
            var lh = new DataView(new ArrayBuffer(30));
            lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
            lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
            lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
            lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
            parts.push(new Uint8Array(lh.buffer), name, data);
            var ch = new DataView(new ArrayBuffer(46));
            ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
            ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true);
            ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
            ch.setUint16(28, name.length, true); ch.setUint16(30, 0, true); ch.setUint16(32, 0, true);
            ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true); ch.setUint32(42, offset, true);
            central.push(new Uint8Array(ch.buffer), name);
            offset += 30 + name.length + data.length;
        });
        var cdSize = central.reduce(function (s, p) { return s + p.length; }, 0);
        var end = new DataView(new ArrayBuffer(22));
        end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
        end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
        return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/zip' });
    }

    function csvCell(s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    function reportCsv(results, withFile) {
        var head = (withFile ? ['Source file'] : []).concat(['4.x rule ID', 'Title', '4.x level', '5.x level', 'Status', 'Output file', 'Manual', 'Review']);
        var rows = results.map(function (r) {
            return (withFile ? [r.file] : []).concat([r.id, r.title, r.level4, r.level5, STATUS[r.status].label, outPath(r, withFile), r.block.join(' | '), r.warn.join(' | ')]);
        });
        return [head].concat(rows).map(function (row) { return row.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    }
    function outPath(r, withFile) {
        var dir = withFile && r.file ? r.file.replace(/\.xml$/i, '').replace(/[^\w.-]+/g, '_') + '/' : '';
        return dir + fileNameFor(r);
    }

    /* ---------- Tabs ---------- */
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.rc-tab'));
    function selectTab(tab) {
        tabs.forEach(function (t) {
            var on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            $(t.getAttribute('aria-controls')).hidden = !on;
        });
        if (history.replaceState) history.replaceState(null, '', '#' + tab.dataset.mode);
    }
    tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { selectTab(t); });
        t.addEventListener('keydown', function (e) {
            var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (!n) return;
            var next = tabs[(i + n + tabs.length) % tabs.length]; selectTab(next); next.focus();
        });
    });
    var initial = tabs.filter(function (t) { return '#' + t.dataset.mode === location.hash; })[0];
    if (initial) selectTab(initial);

    /* ---------- Single rule ---------- */
    var singleResult = null;
    function runSingle() {
        var text = $('singleInput').value;
        var out = $('singleOutput'), notes = $('singleNotes'), status = $('singleStatus');
        singleResult = null;
        $('singleCopy').disabled = $('singleDownload').disabled = true;
        if (!text.trim()) {
            out.innerHTML = '<span class="rc-empty">The converted rule appears here as you type.</span>';
            notes.innerHTML = ''; status.innerHTML = '';
            return;
        }
        var res = C.convert([{ name: '', text: text }], opts());
        if (res.xmlErrors.length) {
            out.innerHTML = '<span class="rc-empty rc-bad">The XML is broken, so nothing was converted. See what is missing below.</span>';
            notes.innerHTML = xmlAlert(res.xmlErrors, false);
            status.innerHTML = '';
            return;
        }
        if (!res.results.length) {
            if (res.decoderOnly.length) {
                out.innerHTML = '<span class="rc-empty rc-bad">This is a decoder, not a rule. Please paste a rule (see the note below).</span>';
                notes.innerHTML = decoderAlert();
            } else {
                out.innerHTML = '<span class="rc-empty">No &lt;rule&gt; found yet. Paste a full &lt;rule id="&hellip;" level="&hellip;"&gt; &hellip; &lt;/rule&gt; block.</span>';
                notes.innerHTML = '';
            }
            status.innerHTML = '';
            return;
        }
        var target = res.results[res.results.length - 1];
        singleResult = target;
        out.innerHTML = highlight(target.yaml);
        status.innerHTML = badge(target.status);
        var extra = res.results.length > 1
            ? '<div class="rc-note rc-note-info"><strong>' + res.results.length + ' rules found</strong><ul><li>Showing the last one (' + esc(target.id) + '), with the others used to flatten if_sid chains. Use <a href="#multi" class="rc-goto" data-goto="multi">Multiple rules</a> to convert them all.</li></ul></div>'
            : '';
        if (res.decodersSkipped) extra += '<div class="rc-note rc-note-review"><strong>Decoder skipped</strong><ul><li>' + res.decodersSkipped + ' &lt;decoder&gt; block' + (res.decodersSkipped > 1 ? 's were' : ' was') + ' ignored. This tool converts rules only.</li></ul></div>';
        notes.innerHTML = notesHtml(target) + extra;
        $('singleCopy').disabled = $('singleDownload').disabled = false;
    }
    var timer;
    $('singleInput').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(runSingle, 180); });
    $('singleCopy').addEventListener('click', function () { if (singleResult) copyText(singleResult.yaml, this); });
    $('singleDownload').addEventListener('click', function () { if (singleResult) download(fileNameFor(singleResult), singleResult.yaml, 'application/yaml'); });
    document.addEventListener('click', function (e) {
        var g = e.target.closest && e.target.closest('[data-goto]');
        if (!g) return;
        e.preventDefault();
        var t = tabs.filter(function (x) { return x.dataset.mode === g.dataset.goto; })[0];
        if (g.dataset.goto === 'multi' && !$('multiInput').value.trim()) $('multiInput').value = $('singleInput').value;
        selectTab(t); t.focus();
    });

    /* ---------- Results view (multi + bulk) ---------- */
    function renderResults(id, res, withFile, scroll) {
        var old = $(id), container = old.cloneNode(false);
        old.parentNode.replaceChild(container, old); // fresh node: no stale listeners
        var xmlHtml = xmlAlert(res.xmlErrors, withFile);
        if (!res.results.length && xmlHtml) {
            container.innerHTML = xmlHtml + (res.decoderOnly.length ? decoderAlert(withFile ? res.decoderOnly : null) : '');
            return;
        }
        if (!res.results.length && res.decoderOnly.length && res.decoderOnly.length === res.errors.length) {
            container.innerHTML = decoderAlert(withFile ? res.decoderOnly : null);
            return;
        }
        if (res.errors.length && !res.results.length) {
            container.innerHTML = '<div class="rc-note rc-note-manual"><strong>Nothing to convert</strong><ul>' +
                res.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>';
            return;
        }
        var c = res.counts, filter = 'all';
        container.innerHTML = xmlHtml +
            '<div class="rc-summary">' +
                '<button type="button" class="rc-stat is-active" data-filter="all"><span>' + c.total + '</span>Rules</button>' +
                '<button type="button" class="rc-stat is-ready" data-filter="ready"><span>' + c.ready + '</span>Ready</button>' +
                '<button type="button" class="rc-stat is-review" data-filter="review"><span>' + c.review + '</span>Review</button>' +
                '<button type="button" class="rc-stat is-manual" data-filter="manual"><span>' + c.manual + '</span>Manual</button>' +
                '<div class="rc-summary-actions">' +
                    '<button type="button" class="rc-btn" data-act="copy">Copy all</button>' +
                    '<button type="button" class="rc-btn" data-act="csv">Report .csv</button>' +
                    '<button type="button" class="rc-btn" data-act="yml">One .yml</button>' +
                    '<button type="button" class="rc-btn rc-btn-primary" data-act="zip">Download .zip</button>' +
                '</div>' +
            '</div>' +
            (res.errors.length ? '<div class="rc-note rc-note-review"><strong>Skipped</strong><ul>' + res.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>' : '') +
            '<div class="rc-table" role="list">' +
                res.results.map(function (r, i) {
                    return '<details class="rc-row" role="listitem" data-status="' + r.status + '">' +
                        '<summary>' +
                            '<span class="rc-id">' + esc(r.id || '—') + '</span>' +
                            '<span class="rc-title">' + esc(r.title) + (withFile && r.file ? '<small>' + esc(r.file) + '</small>' : '') + '</span>' +
                            '<span class="rc-lvl"><span class="rc-lvl4">' + esc(r.level4) + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg><span class="rc-lvl5 lv-' + esc(r.level5) + '">' + esc(r.level5) + '</span></span>' +
                            badge(r.status) +
                            '<svg class="rc-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
                        '</summary>' +
                        '<div class="rc-row-body">' +
                            '<div class="rc-row-code"><div class="rc-actions rc-row-actions"><button type="button" class="rc-btn" data-copy="' + i + '">Copy</button><button type="button" class="rc-btn" data-dl="' + i + '">.yml</button></div>' +
                            '<pre class="rc-code rc-out">' + highlight(r.yaml) + '</pre></div>' +
                            '<div class="rc-notes">' + notesHtml(r) + '</div>' +
                        '</div>' +
                    '</details>';
                }).join('') +
            '</div>';

        container.querySelectorAll('.rc-stat').forEach(function (b) {
            b.addEventListener('click', function () {
                filter = b.dataset.filter;
                container.querySelectorAll('.rc-stat').forEach(function (x) { x.classList.toggle('is-active', x === b); });
                container.querySelectorAll('.rc-row').forEach(function (row) { row.hidden = filter !== 'all' && row.dataset.status !== filter; });
            });
        });
        container.addEventListener('click', function (e) {
            var t = e.target.closest('button');
            if (!t || !container.contains(t)) return;
            if (t.dataset.copy) copyText(res.results[+t.dataset.copy].yaml, t);
            else if (t.dataset.dl) { var r = res.results[+t.dataset.dl]; download(fileNameFor(r), r.yaml, 'application/yaml'); }
            else if (t.dataset.act === 'copy') copyText(res.results.map(function (r) { return r.yaml; }).join('---\n'), t);
            else if (t.dataset.act === 'yml') download('wazuh-5-rules.yml', res.results.map(function (r) { return r.yaml; }).join('---\n'), 'application/yaml');
            else if (t.dataset.act === 'csv') download('wazuh-5-conversion-report.csv', reportCsv(res.results, withFile), 'text/csv;charset=utf-8');
            else if (t.dataset.act === 'zip') {
                var used = {};
                var files = res.results.map(function (r) {
                    var p = outPath(r, withFile), n = 2;
                    while (used[p]) p = outPath(r, withFile).replace(/\.yml$/, '-' + n++ + '.yml');
                    used[p] = 1;
                    return { name: 'wazuh-5-rules/' + p, text: r.yaml };
                });
                files.push({ name: 'wazuh-5-rules/conversion-report.csv', text: reportCsv(res.results, withFile) });
                download('wazuh-5-rules.zip', makeZip(files));
            }
        });
        if (scroll) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    /* ---------- Multiple rules ---------- */
    var lastMulti = null;
    function runMulti(scroll) {
        var text = $('multiInput').value;
        if (!text.trim()) { $('multiResults').innerHTML = ''; lastMulti = null; return; }
        lastMulti = C.convert([{ name: '', text: text }], opts());
        renderResults('multiResults', lastMulti, false, scroll);
    }
    $('multiConvert').addEventListener('click', function () { runMulti(true); });

    /* ---------- Bulk files ---------- */
    var bulkSources = [];
    function addFiles(list) {
        var files = Array.prototype.filter.call(list, function (f) { return /\.xml$/i.test(f.name); });
        var skipped = list.length - files.length;
        Promise.all(files.map(function (f) {
            return f.text().then(function (t) { return { name: f.webkitRelativePath || f.name, text: t, size: f.size }; });
        })).then(function (loaded) {
            loaded.forEach(function (s) {
                bulkSources = bulkSources.filter(function (x) { return x.name !== s.name; });
                bulkSources.push(s);
            });
            renderFileList(skipped);
            runBulk(true);
        });
    }
    function renderFileList(skipped) {
        var el = $('bulkFileList');
        if (!bulkSources.length) { el.innerHTML = skipped ? '<p class="rc-muted">No .xml files found.</p>' : ''; return; }
        el.innerHTML = '<div class="rc-filelist-head"><span>' + bulkSources.length + ' file' + (bulkSources.length > 1 ? 's' : '') +
            (skipped ? ' <em>(' + skipped + ' non-XML skipped)</em>' : '') + '</span><button type="button" class="rc-btn" id="bulkClear">Clear all</button></div>' +
            '<ul>' + bulkSources.map(function (s, i) {
                return '<li><span>' + esc(s.name) + '</span><small>' + Math.max(1, Math.round(s.size / 1024)) + ' KB</small><button type="button" class="rc-x" data-rm="' + i + '" aria-label="Remove ' + esc(s.name) + '">&times;</button></li>';
            }).join('') + '</ul>';
        $('bulkClear').addEventListener('click', function () { bulkSources = []; renderFileList(0); $('bulkResults').innerHTML = ''; });
        el.querySelectorAll('[data-rm]').forEach(function (b) {
            b.addEventListener('click', function () { bulkSources.splice(+b.dataset.rm, 1); renderFileList(0); runBulk(); });
        });
    }
    function runBulk(scroll) {
        if (!bulkSources.length) { $('bulkResults').innerHTML = ''; return; }
        renderResults('bulkResults', C.convert(bulkSources, opts()), true, scroll);
    }
    var drop = $('bulkDrop');
    $('bulkPickFiles').addEventListener('click', function (e) { e.stopPropagation(); $('bulkFiles').click(); });
    $('bulkPickFolder').addEventListener('click', function (e) { e.stopPropagation(); $('bulkFolder').click(); });
    drop.addEventListener('click', function () { $('bulkFiles').click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('bulkFiles').click(); } });
    $('bulkFiles').addEventListener('change', function () { addFiles(this.files); this.value = ''; });
    $('bulkFolder').addEventListener('change', function () { addFiles(this.files); this.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-over'); }); });
    drop.addEventListener('drop', function (e) {
        var items = e.dataTransfer.items;
        if (items && items.length && items[0].webkitGetAsEntry) {
            var out = [], pending = 0;
            var finish = function () { if (--pending === 0) addFiles(out); };
            var walk = function (entry, path) {
                pending++;
                if (entry.isFile) entry.file(function (f) { try { Object.defineProperty(f, 'webkitRelativePath', { value: path + f.name }); } catch (x) { /* read-only */ } out.push(f); finish(); }, finish);
                else if (entry.isDirectory) {
                    var reader = entry.createReader(), all = [];
                    var read = function () {
                        reader.readEntries(function (ents) {
                            if (ents.length) { all = all.concat(ents); read(); }
                            else { all.forEach(function (en) { walk(en, path + entry.name + '/'); }); finish(); }
                        }, finish);
                    };
                    read();
                } else finish();
            };
            Array.prototype.forEach.call(items, function (it) { var en = it.webkitGetAsEntry(); if (en) walk(en, ''); });
            if (!pending) addFiles(e.dataTransfer.files);
        } else addFiles(e.dataTransfer.files);
    });

    /* ---------- Shared controls ---------- */
    document.querySelectorAll('[data-sample]').forEach(function (b) {
        b.addEventListener('click', function () {
            var k = b.dataset.sample;
            if (k === 'single') { $('singleInput').value = SAMPLES.single; runSingle(); }
            else { $('multiInput').value = SAMPLES.multi; runMulti(true); }
        });
    });
    document.querySelectorAll('[data-clear]').forEach(function (b) {
        b.addEventListener('click', function () {
            $(b.dataset.clear).value = '';
            if (b.dataset.clear === 'singleInput') runSingle(); else runMulti();
            $(b.dataset.clear).focus();
        });
    });
    ['optIntegration', 'optAuthor', 'optIgnoreCase', 'optKeepGroups'].forEach(function (id) {
        $(id).addEventListener(id.indexOf('Ignore') > 0 || id.indexOf('Keep') > 0 ? 'change' : 'input', function () {
            clearTimeout(timer);
            timer = setTimeout(function () {
                runSingle();
                if (lastMulti) runMultiQuiet();
                if (bulkSources.length) runBulkQuiet();
            }, 200);
        });
    });
    function runMultiQuiet() { lastMulti = C.convert([{ name: '', text: $('multiInput').value }], opts()); renderResults('multiResults', lastMulti, false, false); }
    function runBulkQuiet() { runBulk(false); }
})();
