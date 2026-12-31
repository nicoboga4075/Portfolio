// The resume and the skills of the home page: the carousels, the chart and the filters of the experiences
import { appParseJson, cssVarToHex, getMessage, loadScriptOnce } from './helpers.js';

/* The skills carousels and their filters */

// The cards per slide of each carousel by screen width (the carousels show from 576px): a soft skill card holds its experiences on its back, so it gets fewer cards per slide, each wider, than a hard or mad skill with its picture and name
const carouselItems = {
    default: { 0: { items: 2 }, 576: { items: 3 }, 992: { items: 4 }, 1200: { items: 5 } },
    '#soft-skills': { 0: { items: 1 }, 576: { items: 2 }, 992: { items: 3 }, 1200: { items: 4 } }
};

export function labelCarouselControls(target) {
    // Owl Carousel marks these role="presentation" by default, which conflicts
    // with the aria-label they need since they're real, focusable controls.
    $(target).find('.owl-prev').removeAttr('role').attr('aria-label', getMessage('carousel-prev'));
    $(target).find('.owl-next').removeAttr('role').attr('aria-label', getMessage('carousel-next'));
    $(target).find('.owl-dot').each(function (index) {
        $(this).attr('aria-label', `${getMessage('carousel-dot')} ${index + 1}`);
    });
}

// The black band shows a spinner instead of empty cards: is-loading on the carousel while the pictures of the cards it shows are still on their way (lazy, they only start once the carousel is shown, or once autoplay slides to them), and for at least minimum ms when given (a tab the visitor clicks shows it even with every picture in the cache); checked again at each picture that loads or fails (a failed picture counts as complete) and once the minimum is over, against the latest end any call set (data loading-until), so two calls at once never end it early
export function showCarouselLoading(target, minimum = 0) {
    const missing = () => [...$(target).find('.owl-item.active img')].filter(img => !img.complete);
    const pending = missing();
    if (!pending.length && !minimum) {
        return;
    }
    const until = Math.max(Date.now() + minimum, $(target).data('loading-until') || 0);
    $(target).addClass('is-loading').data('loading-until', until);
    const done = () => {
        if (Date.now() >= $(target).data('loading-until') && !missing().length) {
            $(target).removeClass('is-loading');
        }
    };
    if (minimum) {
        setTimeout(done, minimum);
    }
    for (const img of pending) {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', done, { once: true });
    }
}

// The number of cards per slide stays the same whatever the number of cards: a filter keeping two hard skills shows them at the size of the others, centred (css/app.css), not stretched over the slide
export function initCarousel(target) {
    $(target).owlCarousel({
        // rewind instead of loop: loop clones items at both ends (+100 extra DOM nodes for hard skills alone)
        loop: false,
        rewind: true,
        lazyLoad: true,
        autoplay: true,
        margin: 10,
        animateOut: 'fadeOut',
        animateIn: 'fadeIn',
        nav: true,
        autoplayHoverPause: false,
        items: 4,
        navText: ['<span class="icon-chevron-circle-left"></span>', '<span class="icon-chevron-circle-right"></span>'],
        responsive: carouselItems[target] ?? carouselItems.default
    });
    labelCarouselControls(target);
    $(`.owl-menu[data-target="${target}"]`).addClass("active").siblings('.owl-menu').removeClass('active');
    $(target).addClass('active');
    showCarouselLoading(target);
    // Autoplay or the arrows bring new cards in: the spinner again while their pictures are missing; bound once, a carousel started again (initSkillFilter) keeps one handler
    $(target).off('translated.owl.carousel').on('translated.owl.carousel', () => showCarouselLoading(target));
}

// A filter button above a skills carousel (data-target of its filter: the hard skills, the soft skills) keeps only the cards of its category (data-filter of each card, several categories apart with spaces), the one without a category shows them all: the carousel is taken apart, given the matching cards of the full list (kept in data all-items, the same elements, so their tooltips, popovers and padlocks stay) and started again
export function initSkillFilter() {
    $(document).on('click', '.skill-filter button', event => {
        const button = event.currentTarget;
        const { filter } = button.dataset;
        const { target } = $(button).closest('.skill-filter')[0].dataset;
        $(button).attr('aria-pressed', 'true').siblings().attr('aria-pressed', 'false');
        $(target).trigger('destroy.owl.carousel').removeClass('owl-loaded');
        const all = $(target).data('all-items') || $(target).children().toArray();
        $(target).data('all-items', all).children().detach();
        $(target).append(all.filter(item => !filter || item.dataset.filter.split(' ').includes(filter)));
        // Asked for by the visitor, as a tab: the pictures of the kept cards load now, so the next slides are ready
        $(target).find('img').attr('loading', 'eager');
        initCarousel(target);
    });
}

/* The skills chart, drawn with Chart.js */

let chart;

function loadDoughnutLabelPlugin() {
    if (window.Chart.registry.plugins.get('doughnutLabel')) {
        return undefined;
    }
    return loadScriptOnce('js/chartjs-plugin-doughnutlabel.min.js');
}

// `type` decides whether the doughnutLabel plugin (only useful for
// doughnut/pie's cutout) is worth fetching alongside Chart.js core.
export function loadChartJs(type = 'doughnut') {
    const corePromise = window.Chart ? Promise.resolve() : loadScriptOnce('js/chart.umd.min.js');
    if (type !== 'doughnut' && type !== 'pie') {
        return corePromise;
    }
    return corePromise.then(loadDoughnutLabelPlugin);
}

// doughnutlabel's auto-shrink is broken (reads the wrong innerRadius), so refit the text ourselves.
const CENTER_TEXT_BASE_FONT_SIZE = 16;

export function fitCenterTextToHole(chartInstance) {
    const labelOption = chartInstance.options.plugins.doughnutLabel?.labels?.[0];
    const innerRadius = chartInstance.getDatasetMeta(0).controller?.innerRadius;
    if (!labelOption || !innerRadius) {
        return;
    }
    const ctx = chartInstance.ctx;
    ctx.font = `${labelOption.font.weight} ${CENTER_TEXT_BASE_FONT_SIZE}px ${labelOption.font.family}`;
    const textWidth = ctx.measureText(labelOption.text).width;
    const textHeight = CENTER_TEXT_BASE_FONT_SIZE * 1.2;
    const diagonal = Math.hypot(textWidth, textHeight);
    const scale = Math.min(1, (2 * innerRadius) / diagonal);
    labelOption.font.size = Math.max(8, Math.floor(CENTER_TEXT_BASE_FONT_SIZE * scale));
}

export function createCircularChart({
    canvasId,
    type = 'doughnut',
    data,
    backgroundColor,
    labels,
    title,
    subtitle,
    centerText,
    cutout = '50%'
}) {
    const canvas = $(`#${canvasId}`)[0];
    const existingChart = Chart.getChart(canvas);
    if (existingChart) {
        return existingChart;
    }
    const context = canvas.getContext('2d');
    const total = data.reduce((a, b) => a + b, 0);
    // doughnutLabel needs a cutout hole to draw into - only doughnut/pie have one.
    const supportsCenterText = centerText && (type === 'doughnut' || type === 'pie');
    // The site font (--font-family in common.css), so the chart follows it.
    const fontFamily = getComputedStyle(document.documentElement).getPropertyValue('--font-family').trim();

    chart = new Chart(context, {
        type,
        // Runs before the global doughnutLabel plugin's own beforeDraw, so it reads the corrected size the same frame.
        plugins: supportsCenterText ? [{
            id: 'centerTextFit',
            beforeDraw: (chartInstance) => fitCenterTextToHole(chartInstance)
        }] : [],
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor,
                borderWidth: 0,
            }]
        },
        options: {
            plugins: {
                tooltip: {
                    enabled: false
                },
                ...(supportsCenterText && {
                    doughnutLabel: {
                        labels: [{
                            text: centerText,
                            font: { family: fontFamily, size: 16, weight: 'bold' },
                            color: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim()
                        }]
                    }
                }),
                title: {
                    display: true,
                    text: title,
                    color: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim(),
                    font: {
                        family: fontFamily,
                        size: 18,
                        weight: 'bold'
                    },
                    padding: {
                        top: 10,
                        bottom: 20
                    }
                },
                subtitle: {
                    display: true,
                    text: subtitle,
                    color: `#${cssVarToHex('--secondary')}`,
                    font: {
                        family: fontFamily,
                        size: 14,
                        weight: 'normal'
                    },
                    padding: {
                        bottom: 15
                    }
                },
                legend: {
                    position: 'bottom',
                    align: 'center',
                    labels: {
                        font: {
                            family: fontFamily,
                            size: 13,
                            weight: '400'
                        },
                        boxWidth: 14,
                        boxHeight: 14,
                        padding: 14,
                        usePointStyle: false,
                        generateLabels(legendChart) {
                            const chartData = legendChart.data;
                            return chartData.labels.map((label, i) => {
                                const value = chartData.datasets[0].data[i];
                                const percentage = ((value / total) * 100).toFixed(0);
                                return {
                                    text: `${label} (${percentage}%)`,
                                    fillStyle: chartData.datasets[0].backgroundColor[i],
                                    // 0, not omitted: Chart.js would default to a 1px #666 stroke.
                                    lineWidth: 0,
                                    fontColor: getComputedStyle(document.documentElement).getPropertyValue('--text-color').trim()
                                };
                            });
                        }
                    }
                }
            },
            cutout,
            responsive: true,
            animation: {
                animateRotate: true,
                duration: 2000,
                easing: 'easeInOutCubic'
            }
        }
    });

    if (supportsCenterText) {
        fitCenterTextToHole(chart);
    }

    return chart;
}

// Draws the skills chart once it comes on screen, Chart.js only fetched then
export function initSkillsChart() {
    const skillsChartCanvas = document.getElementById('skills-chart');
    if (!skillsChartCanvas) {
        return;
    }
    let skillsChartRendered = false;
    const skillsChartObserver = new IntersectionObserver((entries) => {
        if (skillsChartRendered || !entries[0].isIntersecting) {
            return;
        }
        const rootStyle = getComputedStyle(document.documentElement);
        const cssVar = (name) => rootStyle.getPropertyValue(name).trim();
        loadChartJs('doughnut').then(() => {
            if (skillsChartRendered) {
                return;
            }
            skillsChartRendered = true;
            skillsChartObserver.disconnect();
            createCircularChart({
                canvasId: 'skills-chart',
                data: [45, 25, 15, 10, 5],
                backgroundColor: [cssVar('--blue'), cssVar('--orange'), cssVar('--green'), cssVar('--red'), cssVar('--purple')],
                labels: appParseJson(skillsChartCanvas.dataset.labels, []),
                title: skillsChartCanvas.dataset.title,
                subtitle: skillsChartCanvas.dataset.subtitle,
                centerText: skillsChartCanvas.dataset.center
            });
        }).catch(() => {
            // Chart.js couldn't be fetched (offline / transient network).
            // Leave the observer connected so the chart is retried the
            // next time the canvas scrolls into view.
        });
    });
    skillsChartObserver.observe(skillsChartCanvas);
}

// Takes the colours of the new theme: the title and center label the new --text-color, the subtitle the new --secondary, since doughnutLabel bakes its color into the options
export function recolorChart() {
    if (!chart) {
        return;
    }
    const rootStyle = getComputedStyle(document.documentElement);
    const textColor = rootStyle.getPropertyValue('--text-color').trim();
    chart.options.plugins.title.color = textColor;
    chart.options.plugins.subtitle.color = `#${cssVarToHex('--secondary')}`;
    if (chart.options.plugins.doughnutLabel) {
        chart.options.plugins.doughnutLabel.labels[0].color = textColor;
    }
    chart.update();
}

/* The filters of the experiences */

// Badge/tag text is already localized server-side (separate _en/_fr builds),
// so filters are built straight from the rendered DOM instead of duplicating
// the experience data in JS.
// The number of an ISO standard (ISO 27001 gives 27001), Infinity for any other
const isoNumber = name => Number(/^ISO (\d+)/.exec(name)?.[1] ?? Infinity);

// The ISO standards first, by number, then the others in the order they came (a stable sort keeps two non-ISO ones as they were)
const sortStandards = values => [...values].sort((a, b) => {
    const [x, y] = [isoNumber(a), isoNumber(b)];
    return x === y ? 0 : x - y;
});

export function initExperienceFilters() {
    const container = document.getElementById('experiences');
    const wraps = container ? [...container.querySelectorAll('.resume-wrap')] : [];
    if (!wraps.length) {
        return;
    }

    const groups = [
        { key: 'type', selector: '.badge', label: getMessage('filter-contract') },
        { key: 'companyType', selector: '.company-type-badge', label: getMessage('filter-company-type') },
        { key: 'companySize', selector: '.company-size-badge', label: getMessage('filter-company-size') },
        { key: 'sector', selector: '.sector-tag', label: getMessage('filter-sector') },
        { key: 'standard', selector: '.standard-tag', label: getMessage('filter-standard'), order: sortStandards }
    ];
    groups.forEach(g => { g.values = new Set(); });
    // Every contract of the site is a chip, in the order of resume.json, even one no experience has yet (data-contracts of #experiences)
    appParseJson(container.dataset.contracts, []).forEach(contract => groups[0].values.add(contract));

    wraps.forEach(wrap => {
        groups.forEach(g => {
            wrap.querySelectorAll(g.selector).forEach(el => g.values.add(el.textContent.trim()));
        });
    });

    const active = new Set();
    const toolbar = document.createElement('div');
    toolbar.id = 'experience-filters';
    // Collapsed by default so the experiences, not ~25 chips, come first.
    toolbar.hidden = true;

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'experience-filters-toggle';
    toggleBtn.setAttribute('aria-controls', toolbar.id);
    toggleBtn.setAttribute('aria-expanded', 'false');
    const toggleLabel = document.createElement('span');
    const toggleCaret = document.createElement('span');
    toggleCaret.className = 'filter-toggle-caret';
    toggleCaret.setAttribute('aria-hidden', 'true');
    toggleBtn.append(toggleLabel, toggleCaret);
    toggleBtn.addEventListener('click', () => {
        toolbar.hidden = !toolbar.hidden;
        toggleBtn.setAttribute('aria-expanded', String(!toolbar.hidden));
    });

    // The count keeps an active filter visible once the panel is closed again.
    function updateToggleLabel() {
        const label = getMessage('filter-toggle');
        toggleLabel.textContent = active.size ? `${label} (${active.size})` : label;
        toggleBtn.classList.toggle('active', active.size > 0);
    }
    updateToggleLabel();

    function applyFilters() {
        updateToggleLabel();
        let visibleCount = 0;
        wraps.forEach(wrap => {
            const texts = new Set([...wrap.querySelectorAll(groups.map(g => g.selector).join(', '))]
                .map(el => el.textContent.trim()));
            const visible = active.size === 0 || [...active].every(f => texts.has(f));
            wrap.classList.toggle('filtered-out', !visible);
            if (visible) {
                visibleCount++;
                // Filtering can bring a card into view below the fold without
                // ever crossing the scroll reveal that normally
                // reveals it, leaving it stuck at opacity: 0.
                if (!wrap.classList.contains('ftco-animated')) {
                    wrap.classList.add('fadeInUp', 'ftco-animated');
                }
            }
        });
        $('#experiences-empty').toggleClass('d-none', visibleCount !== 0);
    }

    groups.forEach(g => {
        if (!g.values.size) {
            return;
        }
        const group = document.createElement('div');
        group.className = 'filter-group';
        const label = document.createElement('span');
        label.className = 'filter-group-label';
        label.textContent = g.label;
        group.appendChild(label);
        (g.order ? g.order(g.values) : g.values).forEach(value => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'filter-chip';
            chip.textContent = value;
            chip.setAttribute('aria-pressed', 'false');
            chip.addEventListener('click', () => {
                const isActive = active.has(value);
                isActive ? active.delete(value) : active.add(value);
                chip.classList.toggle('active', !isActive);
                chip.setAttribute('aria-pressed', String(!isActive));
                applyFilters();
            });
            group.appendChild(chip);
        });
        toolbar.appendChild(group);
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'experience-filters-reset';
    resetBtn.className = 'filter-reset';
    resetBtn.textContent = getMessage('filter-reset');
    resetBtn.addEventListener('click', () => {
        active.clear();
        toolbar.querySelectorAll('.filter-chip.active').forEach(chip => {
            chip.classList.remove('active');
            chip.setAttribute('aria-pressed', 'false');
        });
        applyFilters();
    });
    toolbar.appendChild(resetBtn);

    const empty = document.createElement('p');
    empty.id = 'experiences-empty';
    empty.className = 'd-none';
    empty.textContent = getMessage('filter-no-results');

    container.querySelector('h2.heading').after(toggleBtn, toolbar, empty);
}
