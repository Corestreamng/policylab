// Youth Policy Tracker Core Application Scripts

// Alpine Map Component Definition for National SVG Domestication Map
function registerNigeriaMap(Alpine) {
    if (!Alpine || Alpine._nigeriaMapRegistered) return;
    Alpine._nigeriaMapRegistered = true;

    Alpine.data('nigeriaMap', (config = {}) => ({
        hoveredState: null,
        tooltipX: 0,
        tooltipY: 0,
        stateData: config.stateData || {},
        selectedSlug: config.selectedSlug || null,
        _observer: null,
        init() {
            this.$nextTick(() => {
                this.bindSvgEvents();
                this.applyMapStyles();
            });

            this.$watch('selectedSlug', () => this.applyMapStyles());

            // Observe Livewire morph updates on data attributes without re-binding SVG listeners
            this._observer = new MutationObserver(() => {
                this.syncFromAttributes();
            });
            this._observer.observe(this.$el, {
                attributes: true,
                attributeFilter: ['data-state-map', 'data-selected-slug'],
            });
        },
        destroy() {
            if (this._observer) {
                this._observer.disconnect();
                this._observer = null;
            }
        },
        syncFromAttributes() {
            const rawMap = this.$el.getAttribute('data-state-map');
            if (rawMap) {
                try {
                    this.stateData = JSON.parse(rawMap);
                } catch (e) {
                    console.error('Failed to parse map state data:', e);
                }
            }

            const rawSlug = this.$el.getAttribute('data-selected-slug');
            this.selectedSlug = rawSlug || null;

            // Clear tooltip if the previously hovered state is no longer in the filtered set
            if (this.hoveredState && !this.stateData[this.hoveredState.slug]) {
                this.hoveredState = null;
            }

            this.applyMapStyles();
        },
        setHover(state, event) {
            this.hoveredState = state;
            const container = this.$el.getBoundingClientRect();
            const rawX = event && typeof event.clientX === 'number'
                ? event.clientX - container.left
                : container.width / 2;
            const rawY = event && typeof event.clientY === 'number'
                ? event.clientY - container.top
                : 120;

            const maxLeft = Math.max(12, container.width - 336);
            this.tooltipX = Math.max(12, Math.min(rawX + 14, maxLeft));
            this.tooltipY = Math.max(12, rawY + 14);
        },
        clearHover() {
            this.hoveredState = null;
        },
        bindSvgEvents() {
            const svgContainer = this.$refs.svgContainer;
            if (!svgContainer || svgContainer.dataset.mapBound === '1') return;
            svgContainer.dataset.mapBound = '1';

            const paths = svgContainer.querySelectorAll("path[id^='state-']");
            paths.forEach(path => {
                const slug = path.id.replace('state-', '');

                path.style.transition = 'fill 0.15s ease, stroke 0.15s ease, stroke-width 0.15s ease, opacity 0.15s ease, filter 0.15s ease';
                path.setAttribute('role', 'button');

                path.addEventListener('mouseenter', (e) => {
                    const info = this.stateData[slug];
                    if (!info) return;
                    path.setAttribute('stroke', '#0F172A');
                    path.setAttribute('stroke-width', '2.5');
                    path.style.filter = 'brightness(0.92)';
                    this.setHover(info, e);
                });

                path.addEventListener('mousemove', (e) => {
                    const info = this.stateData[slug];
                    if (!info) return;
                    this.setHover(info, e);
                });

                path.addEventListener('mouseleave', () => {
                    path.style.filter = '';
                    this.resetPathStroke(path, slug);
                    this.clearHover();
                });

                path.addEventListener('click', (e) => {
                    const info = this.stateData[slug];
                    if (!info) return;
                    e.preventDefault();
                    this.selectedSlug = slug;
                    this.applyMapStyles();
                    this.openStateDrawer(slug);
                });

                path.addEventListener('focus', () => {
                    const info = this.stateData[slug];
                    if (!info) return;
                    path.setAttribute('stroke', '#0F172A');
                    path.setAttribute('stroke-width', '2.5');
                    path.style.filter = 'brightness(0.92)';
                    const rect = path.getBoundingClientRect();
                    this.setHover(info, {
                        clientX: rect.left + rect.width / 2,
                        clientY: rect.top + rect.height / 2,
                    });
                });

                path.addEventListener('blur', () => {
                    path.style.filter = '';
                    this.resetPathStroke(path, slug);
                    this.clearHover();
                });

                path.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        const info = this.stateData[slug];
                        if (!info) return;
                        e.preventDefault();
                        this.selectedSlug = slug;
                        this.applyMapStyles();
                        this.openStateDrawer(slug);
                    }
                });
            });
        },
        resetPathStroke(path, slug) {
            if (this.selectedSlug === slug) {
                path.setAttribute('stroke', '#0F172A');
                path.setAttribute('stroke-width', '3');
            } else {
                path.setAttribute('stroke', '#FFFFFF');
                path.setAttribute('stroke-width', '1.2');
            }
        },
        applyMapStyles() {
            const svgContainer = this.$refs.svgContainer;
            if (!svgContainer) return;

            const paths = svgContainer.querySelectorAll("path[id^='state-']");
            paths.forEach(path => {
                const slug = path.id.replace('state-', '');
                const info = this.stateData[slug];

                if (info) {
                    path.setAttribute('fill', info.color);
                    path.style.opacity = '1';
                    path.style.cursor = 'pointer';
                    path.setAttribute('tabindex', '0');
                    path.setAttribute('aria-label', `${info.name}: ${info.stage}`);
                    path.setAttribute('aria-pressed', this.selectedSlug === slug ? 'true' : 'false');
                    this.resetPathStroke(path, slug);
                } else {
                    // Filtered out state: muted neutral fill
                    path.setAttribute('fill', '#E2E8F0');
                    path.setAttribute('stroke', '#FFFFFF');
                    path.setAttribute('stroke-width', '1');
                    path.style.opacity = '0.45';
                    path.style.cursor = 'default';
                    path.style.filter = '';
                    path.setAttribute('tabindex', '-1');
                    path.setAttribute('aria-pressed', 'false');
                }
            });
        },
        openStateDrawer(slug) {
            if (this.$wire && typeof this.$wire.openDrawer === 'function') {
                this.$wire.openDrawer(slug);
                return;
            }
            if (window.Livewire) {
                const root = this.$el.closest('[wire\\:id]');
                if (root) {
                    const wireId = root.getAttribute('wire:id');
                    const component = Livewire.find(wireId);
                    if (component) component.call('openDrawer', slug);
                }
            }
        },
    }));
}

document.addEventListener('alpine:init', () => {
    registerNigeriaMap(window.Alpine);
});

if (window.Alpine) {
    registerNigeriaMap(window.Alpine);
}

// Global event listener for Cookie Consent & Google Analytics 4
window.addEventListener('ga4-consent-granted', (e) => {
    const gaId = window.GA_MEASUREMENT_ID || 'G-XXXXXXXXXX';
    if (!window.gtagLoaded && gaId && gaId !== 'G-XXXXXXXXXX') {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
        document.head.appendChild(script);

        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        gtag('js', new Date());
        gtag('config', gaId, { 'anonymize_ip': true });
        window.gtagLoaded = true;
    }
});

// Helper for dispatching custom GA events
window.trackTrackerEvent = (eventName, eventParams = {}) => {
    if (window.gtag && window.gtagLoaded) {
        window.gtag('event', eventName, eventParams);
    }
};

// Lazy-loaded Chart.js loader for Analytics Dashboard
window.loadTrackerCharts = async (chartConfigs) => {
    try {
        const { Chart, registerables } = await import('chart.js');
        Chart.register(...registerables);

        chartConfigs.forEach(cfg => {
            const canvas = document.getElementById(cfg.canvasId);
            if (!canvas) return;
            if (canvas._chartInstance) {
                canvas._chartInstance.destroy();
            }
            canvas._chartInstance = new Chart(canvas, cfg.options);
        });
    } catch (err) {
        console.error('Failed to load Chart.js:', err);
    }
};

// Lazy-loaded PDF.js viewer
window.loadPdfViewer = async (containerId, pdfUrl) => {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '<div class="p-8 text-center text-ink-600"><i class="fas fa-circle-notch fa-spin mr-2"></i> Loading certified policy document...</div>';

    try {
        const pdfjsLib = await import('pdfjs-dist/build/pdf.mjs');
        pdfjsLib.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.mjs';

        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;
        container.innerHTML = '';

        for (let pageNum = 1; pageNum <= Math.min(pdf.numPages, 10); pageNum++) {
            const page = await pdf.getPage(pageNum);
            const scale = 1.2;
            const viewport = page.getViewport({ scale });

            const canvas = document.createElement('canvas');
            canvas.className = 'w-full mb-4 shadow-sm border border-ink-200 rounded';
            const context = canvas.getContext('2d');
            canvas.height = viewport.height;
            canvas.width = viewport.width;

            container.appendChild(canvas);
            await page.render({ canvasContext: context, viewport }).promise;
        }

        if (pdf.numPages > 10) {
            const notice = document.createElement('div');
            notice.className = 'p-4 text-center text-xs text-ink-500 bg-ink-50 border border-ink-200 rounded';
            notice.textContent = `Showing first 10 of ${pdf.numPages} pages. Download full Certified True Copy to read all pages.`;
            container.appendChild(notice);
        }
    } catch (err) {
        container.innerHTML = '<div class="p-8 text-center text-rose-700 bg-rose-50 border border-rose-200 rounded"><i class="fas fa-triangle-exclamation mr-2"></i> Unable to preview document directly. Please use the download link.</div>';
        console.error('PDF preview error:', err);
    }
};
