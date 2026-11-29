document.addEventListener('DOMContentLoaded', () => {
    // --- Slide-Out Tools Menu Functionality ---
    const hamburgerButton = document.getElementById('hamburger-button');
    const closeMenuButton = document.getElementById('close-menu-button');
    const toolsMenu = document.getElementById('tools-menu');
    const exploreToolsButton = document.getElementById('explore-tools-button');

    function openMenu() {
        if (toolsMenu) {
            toolsMenu.classList.remove('translate-x-full');
        }
    }

    function closeMenu() {
        if (toolsMenu) {
            toolsMenu.classList.add('translate-x-full');
        }
    }

    if (hamburgerButton) {
        hamburgerButton.addEventListener('click', openMenu);
    }
    if (exploreToolsButton) {
        exploreToolsButton.addEventListener('click', (e) => {
            e.preventDefault();
            openMenu();
        });
    }
    if (closeMenuButton) {
        closeMenuButton.addEventListener('click', closeMenu);
    }
    
    // Close menu when clicking outside of it
    document.addEventListener('click', (event) => {
        if (hamburgerButton.contains(event.target) || (exploreToolsButton && exploreToolsButton.contains(event.target)) || (toolsMenu && toolsMenu.contains(event.target))) {
            return;
        }
        if (toolsMenu && !toolsMenu.classList.contains('translate-x-full')) {
            closeMenu();
        }
    });

    // --- Wazuh Submenu Accordion ---
    const wazuhToggle = document.getElementById('wazuh-toggle');
    const wazuhSubmenu = document.getElementById('wazuh-submenu');
    const wazuhChevron = document.getElementById('wazuh-chevron');

    if (wazuhToggle && wazuhSubmenu && wazuhChevron) {
        wazuhToggle.addEventListener('click', () => {
            wazuhSubmenu.classList.toggle('hidden');
            wazuhChevron.classList.toggle('rotate-180');
        });
    }

    // --- Footer Text Rotator ---
    const rotatingTextEl = document.getElementById("rotatingText");
    const linkedinLink = document.getElementById("linkedinLink");

    if (rotatingTextEl && linkedinLink) {
        const words = rotatingTextEl.children;
        const wordCount = words.length;
        let currentIndex = 0;
        let previousIndex = wordCount - 1;

        words[0].classList.add('active');

        setInterval(() => {
            words[previousIndex].classList.remove('previous');
            words[currentIndex].classList.remove('active');
            words[currentIndex].classList.add('previous');

            previousIndex = currentIndex;
            currentIndex = (currentIndex + 1) % wordCount;

            words[currentIndex].classList.add('active');

            linkedinLink.classList.add('linkedin-glow');
            setTimeout(() => {
                linkedinLink.classList.remove('linkedin-glow');
            }, 1000);

        }, 2500);
    }
    
    // --- Tool Iframe Loading Logic ---
    const heroSection = document.getElementById('hero-section');
    const toolViewerContainer = document.getElementById('tool-viewer-container');
    const toolIframe = document.getElementById('tool-iframe');
    const toolLinks = document.querySelectorAll('.tool-link');
    const homeButton = document.querySelector('header nav a');
    const headerToolTitle = document.getElementById('header-tool-title');

    // Function to show the hero and hide the tool viewer/title
    function showHomePage() {
        if (heroSection) heroSection.classList.remove('hidden');
        if (toolViewerContainer) toolViewerContainer.classList.add('hidden');
        if (toolIframe) toolIframe.src = 'about:blank';
        if (headerToolTitle) {
            headerToolTitle.classList.add('hidden');
            headerToolTitle.textContent = '';
        }
    }
    
    // Function to load a tool and display its title
    function loadTool(toolSrc, toolTitle) {
        if (heroSection) heroSection.classList.add('hidden');
        if (toolViewerContainer) toolViewerContainer.classList.remove('hidden');
        if (toolIframe) toolIframe.src = toolSrc;
        if (headerToolTitle) {
            headerToolTitle.textContent = toolTitle;
            headerToolTitle.classList.remove('hidden');
        }
    }

    // Add click listener to the Home button (logo)
    if (homeButton) {
        homeButton.addEventListener('click', (event) => {
            event.preventDefault();
            showHomePage();
        });
    }

    // Add click listeners to all tool links in the menu
    toolLinks.forEach(link => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            
            const toolSrc = link.dataset.toolSrc;
            const toolTitle = link.innerText;
            
            if (toolSrc) {
                loadTool(toolSrc, toolTitle);
                closeMenu();
            }
        });
    });
});