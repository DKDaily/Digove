Excited to share a project I've developed to solve a common challenge for Wazuh Engineers: writing custom decoders.

The problem I found:
As a Security Engineer and an advanced Wazuh user, I've often found that writing custom decoders is a time-consuming and error-prone process.

The solution I created:
The Wazuh Decoder Generator – a web-based application that creates custom Wazuh decoders from sample logs, complete with powerful customization options for correlation and normalization.

If you've ever spent hours crafting regex or going back and forth with wazuh-logtest, this tool is for you. It streamlines the entire workflow from a raw log to a ready-to-deploy XML.

Key Features:

🚀 Streamlined Workflow: Simply paste your raw CEF or LEEF logs to get started.

🤖 Intelligent Parsing: The tool automatically extracts all fields and, most importantly, intelligently infers the optimal <prematch> tag to ensure performance and accuracy.

⚙️ Advanced & Basic Modes: Generate simple, easy-to-read multi-child decoders, or create high-performance single-child decoders recommended for production environments.

✅ In-Browser Validation: Test your generated decoder against your sample logs directly in the browser with a built-in simulator, drastically reducing development time.

🔒 100% Private & Secure: All log processing happens entirely within your browser. Your data is never sent to any server, API, or third-party tool, ensuring complete privacy.

🎨 Polished UI: A clean, intuitive interface with helpful tooltips, field normalization suggestions, and both light and dark modes.

This tool is designed for security analysts, Wazuh engineers, and anyone managing a Wazuh deployment. The goal is to dramatically reduce the time and effort required to onboard new log sources, minimize regex errors, and ultimately improve your overall security visibility.

I'm proud of how this project turned out and feel it's a great example of building a practical solution to a real-world cybersecurity challenge.

#Wazuh #CyberSecurity #SIEM #SecOps #XDR #OpenSource #DFIR #LogAnalysis #JavaScript #WebDevelopment

@Santiago Bassett @wazuh @Wazuh Community Indonesia