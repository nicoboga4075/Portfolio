/**
 * @jest-environment jsdom
 * @jest-environment-options {"url": "https://nicoboga.netlify.app"}
 */
// Unit tests of js/modules/resume.js, run by js/app.js on the jsdom page of tests/jest/fixture.cjs, on the https origin of the live site (the docblock above, a block by Jest's syntax, picks both).
const { installChart, loadApp, cleanUp, flush, scriptFor } = require('../../tests/jest/fixture.cjs');

afterEach(cleanUp);

describe('the skills chart', () => {
    const canvasBody = `<canvas id="skills-chart" data-labels='["Back-end", "Front-end", "Project management", "Support", "CI/CD"]' data-title="Time" data-subtitle="5 years" data-center="AI"></canvas>`;

    test('fitCenterTextToHole shrinks the center text to the hole, down to 8px, and skips a chart without it', () => {
        const app = loadApp();
        const label = { text: 'AI-Augmented', font: { weight: 'bold', family: 'Poppins', size: 16 } };
        const chartWith = innerRadius => ({ options: { plugins: { doughnutLabel: { labels: [label] } } }, getDatasetMeta: () => ({ controller: { innerRadius } }), ctx: { measureText: text => ({ width: text.length * 10 }) } });
        app.fitCenterTextToHole(chartWith(1000));
        expect(label.font.size).toBe(16);
        app.fitCenterTextToHole(chartWith(50));
        expect(label.font.size).toBe(Math.floor(16 * (100 / Math.hypot(120, 19.2))));
        app.fitCenterTextToHole(chartWith(1));
        expect(label.font.size).toBe(8);
        label.font.size = 12;
        app.fitCenterTextToHole({ options: { plugins: {} }, getDatasetMeta: () => ({}) });
        app.fitCenterTextToHole({ ...chartWith(0) });
        app.fitCenterTextToHole({ options: { plugins: { doughnutLabel: { labels: [label] } } }, getDatasetMeta: () => ({}) });
        expect(label.font.size).toBe(12);
    });

    test('createCircularChart draws a doughnut with the center text, its legend in percentages, and reuses a chart already drawn', () => {
        const app = loadApp({ body: canvasBody });
        installChart();
        const options = { canvasId: 'skills-chart', data: [45, 25, 15, 10, 5], backgroundColor: ['#1', '#2', '#3', '#4', '#5'], labels: ['A', 'B', 'C', 'D', 'E'], title: 'Time', subtitle: '5 years', centerText: 'AI' };
        const chart = app.createCircularChart(options);
        expect(chart.config.type).toBe('doughnut');
        expect(chart.options.cutout).toBe('50%');
        expect(chart.options.plugins.doughnutLabel.labels[0].text).toBe('AI');
        expect(chart.options.plugins.subtitle.color).toBe('#102030');
        expect(chart.options.plugins.doughnutLabel.labels[0].font.size).toBe(16);
        chart.config.plugins[0].beforeDraw(chart);
        const legend = chart.options.plugins.legend.labels.generateLabels(chart);
        expect(legend.map(item => item.text)).toEqual(['A (45%)', 'B (25%)', 'C (15%)', 'D (10%)', 'E (5%)']);
        expect(legend[0]).toEqual(expect.objectContaining({ fillStyle: '#1', lineWidth: 0 }));
        expect(app.createCircularChart(options)).toBe(chart);
    });

    test('createCircularChart leaves the center text out of a chart without a hole or without a text', () => {
        let app = loadApp({ body: canvasBody });
        installChart();
        let chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'bar', data: [1], backgroundColor: ['#1'], labels: ['A'], centerText: 'AI' });
        expect(chart.options.plugins.doughnutLabel).toBeUndefined();
        expect(chart.config.plugins).toEqual([]);
        app = loadApp({ body: canvasBody });
        installChart();
        chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'pie', data: [1], backgroundColor: ['#1'], labels: ['A'] });
        expect(chart.options.plugins.doughnutLabel).toBeUndefined();
    });

    test('recolours the chart when the theme changes, center text included when it has one', () => {
        let app = loadApp({ body: canvasBody });
        installChart();
        let chart = app.createCircularChart({ canvasId: 'skills-chart', data: [1], backgroundColor: ['#1'], labels: ['A'], centerText: 'AI' });
        chart.options.plugins.doughnutLabel.labels[0].color = 'old';
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(chart.update).toHaveBeenCalled();
        expect(chart.options.plugins.doughnutLabel.labels[0].color).toBe('');
        app = loadApp({ body: canvasBody });
        installChart();
        chart = app.createCircularChart({ canvasId: 'skills-chart', type: 'bar', data: [1], backgroundColor: ['#1'], labels: ['A'] });
        document.dispatchEvent(new CustomEvent('darkmodechange'));
        expect(chart.update).toHaveBeenCalled();
    });

    test('does nothing on a theme change before any chart is drawn', () => {
        loadApp();
        expect(() => document.dispatchEvent(new CustomEvent('darkmodechange'))).not.toThrow();
    });

    test('loadChartJs fetches Chart.js only when missing, and the doughnut label plugin only for a doughnut or a pie', async () => {
        let app = loadApp();
        const bar = app.loadChartJs('bar');
        expect(scriptFor('js/chart.umd.min.js')).toBeDefined();
        scriptFor('js/chart.umd.min.js').onload();
        await expect(bar).resolves.toBeUndefined();

        app = loadApp();
        installChart({ registered: false });
        const doughnut = app.loadChartJs();
        await flush();
        expect(scriptFor('js/chartjs-plugin-doughnutlabel.min.js')).toBeDefined();
        scriptFor('js/chartjs-plugin-doughnutlabel.min.js').onload();
        await expect(doughnut).resolves.toBeUndefined();

        app = loadApp();
        installChart({ registered: true });
        await expect(app.loadChartJs('pie')).resolves.toBeUndefined();
        expect(document.querySelectorAll('script')).toHaveLength(0);
    });
});

describe('the experience filters', () => {
    const experiences = `<div id="experiences"><h2 class="heading">Experiences</h2>
        <div class="resume-wrap"><span class="badge">CDI</span><span class="company-type-badge">Startup</span><span class="sector-tag">Health</span><span class="standard-tag">IGI 1300</span><span class="standard-tag">ISO 42001</span><span class="standard-tag">EN 50128</span><span class="standard-tag">ISO 27001</span><span class="standard-tag">ISO 9001</span></div>
        <div class="resume-wrap ftco-animated"><span class="badge">Internship</span><span class="sector-tag">Health</span></div>
    </div>`;

    test('are skipped on a page without experiences, or with no experience in it', () => {
        let app = loadApp();
        app.initExperienceFilters();
        expect(document.getElementById('experience-filters')).toBeNull();
        app = loadApp({ body: '<div id="experiences"><h2 class="heading"></h2></div>' });
        app.initExperienceFilters();
        expect(document.getElementById('experience-filters')).toBeNull();
    });

    test('build one closed group of chips per filter that has values, under the heading', () => {
        const app = loadApp({ body: experiences });
        app.initExperienceFilters();
        const toggle = document.getElementById('experience-filters-toggle');
        const toolbar = document.getElementById('experience-filters');
        expect(toggle.nextElementSibling).toBe(toolbar);
        expect(document.querySelector('#experiences h2').nextElementSibling).toBe(toggle);
        expect(toolbar.hidden).toBe(true);
        expect([...toolbar.querySelectorAll('.filter-group-label')].map(label => label.textContent)).toEqual(['Contract', 'Company type', 'Sector', 'Standards']);
        expect([...toolbar.querySelectorAll('.filter-chip')].map(chip => chip.textContent)).toEqual(['CDI', 'Internship', 'Startup', 'Health', 'ISO 9001', 'ISO 27001', 'ISO 42001', 'IGI 1300', 'EN 50128']);
        toggle.click();
        expect(toolbar.hidden).toBe(false);
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        toggle.click();
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });

    test('keep the experiences that carry every active chip, count them on the toggle, and reset', () => {
        const app = loadApp({ body: experiences });
        app.initExperienceFilters();
        const chip = text => [...document.querySelectorAll('.filter-chip')].find(element => element.textContent === text);
        const [first, second] = document.querySelectorAll('.resume-wrap');
        const toggleLabel = document.querySelector('#experience-filters-toggle span');
        chip('CDI').click();
        expect(chip('CDI').getAttribute('aria-pressed')).toBe('true');
        expect(second.classList.contains('filtered-out')).toBe(true);
        expect(first.classList.contains('fadeInUp')).toBe(true);
        expect(toggleLabel.textContent).toMatch(/\(1\)$/);
        expect(document.getElementById('experiences-empty').classList.contains('d-none')).toBe(true);
        chip('Internship').click();
        expect(first.classList.contains('filtered-out')).toBe(true);
        expect(document.getElementById('experiences-empty').classList.contains('d-none')).toBe(false);
        chip('Internship').click();
        expect(chip('Internship').classList.contains('active')).toBe(false);
        expect(first.classList.contains('filtered-out')).toBe(false);
        document.getElementById('experience-filters-reset').click();
        expect(document.querySelectorAll('.filter-chip.active')).toHaveLength(0);
        expect(second.classList.contains('filtered-out')).toBe(false);
        expect(second.classList.contains('fadeInUp')).toBe(false);
        expect(toggleLabel.textContent).not.toMatch(/\(/);
        chip('ISO 27001').click();
        expect(first.classList.contains('filtered-out')).toBe(false);
        expect(second.classList.contains('filtered-out')).toBe(true);
    });

    test('offer every contract of the site as a chip in the order of resume.json, even one without an experience', () => {
        const app = loadApp({ body: experiences.replace('<div id="experiences">', `<div id="experiences" data-contracts='["CDI","Internship","CDD","Freelance","Other"]'>`) });
        app.initExperienceFilters();
        expect([...document.querySelectorAll('#experience-filters .filter-group')][0].querySelectorAll('.filter-chip').length).toBe(5);
        expect([...document.querySelectorAll('#experience-filters .filter-group')][0].textContent).toBe('ContractCDIInternshipCDDFreelanceOther');
        // A contract no experience has leaves none
        [...document.querySelectorAll('.filter-chip')].find(chip => chip.textContent === 'Freelance').click();
        expect(document.querySelectorAll('.resume-wrap.filtered-out')).toHaveLength(2);
    });
});
