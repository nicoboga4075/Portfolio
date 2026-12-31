/**
 * @jest-environment jsdom
 */
// Unit tests of js/modules/globe.js alone, without js/app.js nor its fixture: the helpers it imports are fakes (the docblock above, a block by Jest's syntax, picks the environment). Its loading is tested in js/modules/home.test.js.
const mockLoadScript = jest.fn(() => Promise.resolve());
jest.mock('./helpers.js', () => ({
    loadScriptOnce: src => mockLoadScript(src),
    // The value of a JSON text, or the fallback without one
    appParseJson: (text, fallback) => (text ? JSON.parse(text) : fallback),
    cssVarToHex: () => '102030'
}));

const { visitDots, visitedShape, visitRegion } = require('./globe.js');

beforeEach(() => {
    document.documentElement.lang = 'en';
});

afterEach(() => jest.restoreAllMocks());

describe('the globe of the visited countries', () => {
    const globeBody = `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250","coords":[2,46],"name":{"en":"France"}},{"iso":"840","coords":[-98,39],"name":{"en":"United States"}}]'></canvas><span class="globe-tooltip" hidden></span><p class="globe-hint">Drag</p></div>`;
    const canvas = () => document.getElementById('globe');
    const scripts = ['js/d3-array.min.js', 'js/d3-geo.min.js', 'js/topojson-client.min.js'];
    const world = { objects: { countries: 'countries' } };
    let context;
    let rotation;
    let projection;
    let path;

    // A 2D context that records the drawing, the colours given by cssVarToHex
    const fakeContext = () => ({
        canvas: {}, scale: jest.fn(), clearRect: jest.fn(), beginPath: jest.fn(), fill: jest.fn(), stroke: jest.fn(), arc: jest.fn(), fillRect: jest.fn(), save: jest.fn(), clip: jest.fn(), restore: jest.fn()
    });

    // d3-geo and topojson-client as createGlobe and drawGlobe use them: the projection keeps its rotation, a point faces the viewer when its longitude is east of -50
    function installD3() {
        rotation = [-10, -40];
        projection = jest.fn(point => [point[0] + 200, point[1] + 200]);
        for (const name of ['scale', 'translate', 'clipAngle']) projection[name] = jest.fn(() => projection);
        projection.rotate = jest.fn(value => {
            if (value) {
                rotation = value;
                return projection;
            }
            return rotation;
        });
        path = jest.fn();
        window.d3 = {
            geoOrthographic: () => projection,
            geoPath: jest.fn(() => path),
            geoGraticule10: () => 'graticule',
            geoDistance: jest.fn(point => (point[0] > -50 ? 0.5 : 2)),
            // Every ring of a test is a small region, wound as d3-geo reads one
            geoArea: jest.fn(() => 0.01)
        };
        window.topojson = {
            feature: jest.fn(() => ({ features: [{ id: '250' }, { id: '840' }, { id: '392' }] })),
            mesh: jest.fn((topology, object, filter) => ({ borders: filter('a', 'b') && !filter('a', 'a') }))
        };
    }

    // Draws the globe with the map answered; frame() runs the pending animation frames
    async function startGlobe({ ratio = 2, still = false, map = world, body = globeBody } = {}) {
        context = fakeContext();
        // A fresh module for each globe: it keeps the one it drew
        jest.resetModules();
        const module = require('./globe.js');
        document.body.innerHTML = body;
        window.matchMedia = jest.fn(() => ({ matches: still }));
        jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context);
        installD3();
        window.devicePixelRatio = ratio;
        window.fetch = jest.fn(() => Promise.resolve(map.ok === false ? map : { ok: true, json: () => Promise.resolve(map) }));
        let frames = [];
        window.requestAnimationFrame = jest.fn(callback => { frames.push(callback); return frames.length; });
        mockLoadScript.mockClear();
        await module.startGlobe(canvas());
        const frame = () => { const pending = frames; frames = []; pending.forEach(callback => callback()); };
        return { module, frame, frames: () => frames };
    }

    afterEach(() => {
        delete window.d3;
        delete window.topojson;
        window.devicePixelRatio = undefined;
    });

    test('draws the sea, the grid, the land, the visited countries, the borders, a dot on each visited country facing the viewer and the outline, at the density of the screen', async () => {
        await startGlobe();
        expect([canvas().width, canvas().height]).toEqual([840, 840]);
        expect(context.scale).toHaveBeenCalledWith(2, 2);
        expect(projection.scale).toHaveBeenCalledWith(208);
        expect(projection.translate).toHaveBeenCalledWith([210, 210]);
        expect(projection.clipAngle).toHaveBeenCalledWith(90);
        expect(window.d3.geoPath).toHaveBeenCalledWith(projection, context);
        expect(context.clearRect).toHaveBeenCalledWith(0, 0, 420, 420);
        const shapes = path.mock.calls.map(([shape]) => shape);
        expect(shapes[0]).toEqual({ type: 'Sphere' });
        expect(shapes[1]).toBe('graticule');
        expect(shapes[2].features.map(feature => feature.id)).toEqual(['250', '840', '392']);
        expect(shapes[3].features.map(feature => feature.id)).toEqual(['250', '840']);
        expect(shapes[4]).toEqual({ borders: true });
        expect(shapes[5]).toEqual({ type: 'Sphere' });
        expect(window.d3.geoDistance).toHaveBeenCalledWith([2, 46], [10, 40]);
        expect(context.arc).toHaveBeenCalledTimes(1);
        expect(context.arc).toHaveBeenCalledWith(202, 246, 3, 0, 2 * Math.PI);
        expect(context.fillStyle).toBe('#102030');
    });

    test('draws no visited country nor dot without data-countries, and no dot for a country without its coords', async () => {
        await startGlobe({ body: '<div class="col-12"><canvas id="globe" width="420" height="420"></canvas></div>' });
        expect(path.mock.calls[3][0].features).toEqual([]);
        expect(context.arc).not.toHaveBeenCalled();
        path.mockClear();
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250"}]'></canvas></div>` });
        expect(path.mock.calls[3][0].features.map(feature => feature.id)).toEqual(['250']);
        expect(context.arc).not.toHaveBeenCalled();
    });

    test('draws at one pixel per point on a screen that gives no density', async () => {
        await startGlobe({ ratio: 0 });
        expect(canvas().width).toBe(420);
        expect(context.scale).toHaveBeenCalledWith(1, 1);
    });

    test('draws a dot on each place with coords of a visited country, the places the map lacks such as the Canary Islands, and none for a list that is not one', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"724","coords":[-3,40],"places":[{"coords":[-15,28],"name":{"en":"Canary Islands"}},{"name":{"en":"No coords"}},null]},{"iso":"250","coords":[2,46],"places":"no"}]'></canvas></div>` });
        expect(window.d3.geoDistance.mock.calls.map(([point]) => point)).toEqual([[-3, 40], [-15, 28], [2, 46]]);
        expect(context.arc).toHaveBeenCalledTimes(3);
    });

    test('names each dot in the language of the page, a place followed by its country in brackets, and an empty name for one without a name in it', () => {
        document.documentElement.lang = 'fr';
        expect(visitDots({ coords: [-3, 40], name: { en: 'Spain', fr: 'Espagne' }, places: [{ coords: [-15, 28], name: { en: 'Canary Islands', fr: 'Îles Canaries' } }, { coords: [1, 1] }] })).toEqual([
            { coords: [-3, 40], name: 'Espagne' },
            { coords: [-15, 28], name: 'Îles Canaries (Espagne)' },
            { coords: [1, 1], name: '' }
        ]);
        // A country without a name in the language: its place alone
        expect(visitDots({ coords: [-3, 40], places: [{ coords: [-15, 28], name: { fr: 'Îles Canaries' } }] })).toEqual([
            { coords: [-3, 40], name: '' },
            { coords: [-15, 28], name: 'Îles Canaries' }
        ]);
        expect(visitDots({ name: { fr: 'Espagne' } })).toEqual([]);
    });

    // A pointer event of the given type and kind at a point of the screen, on the globe drawn at half its size (210 pixels for its 420)
    const pointAt = (type, x, y, pointerType = 'mouse') => canvas().dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 1, pointerType }));
    const tooltip = () => document.querySelector('.globe-tooltip');

    test('names the dot under the mouse above it and holds the globe still, then hides the name and turns again away from every dot or off the globe', async () => {
        const { frame, frames } = await startGlobe();
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        // France is drawn at (202, 246) of the 420 of the globe, so at (101, 123) on the screen
        pointAt('pointermove', 104, 125);
        expect(tooltip().hidden).toBe(false);
        expect(tooltip().textContent).toBe('France');
        expect([tooltip().style.left, tooltip().style.top]).toEqual(['101px', '123px']);
        frame();
        expect(frames()).toHaveLength(0);
        // Over 10 pixels of the screen from France: nothing
        pointAt('pointermove', 101, 134);
        expect(tooltip().hidden).toBe(true);
        expect(frames()).toHaveLength(1);
        // Hidden again without a second loop
        pointAt('pointermove', 0, 0);
        expect(frames()).toHaveLength(1);
        pointAt('pointermove', 101, 123);
        pointAt('pointerleave', 300, 300);
        expect(tooltip().hidden).toBe(true);
    });

    test('names no dot behind the globe nor a dot without a name, and the nearest of two close dots', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"1","coords":[-60,0],"name":{"en":"Behind"}},{"iso":"2","coords":[0,0]},{"iso":"3","coords":[10,0],"name":{"en":"Far"}},{"iso":"4","coords":[4,0],"name":{"en":"Near"}}]'></canvas><span class="globe-tooltip" hidden></span></div>` });
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        // Behind the globe: (-60, 0) is drawn at (140, 200), so at (70, 100) on the screen
        pointAt('pointermove', 70, 100);
        expect(tooltip().hidden).toBe(true);
        // The dot without a name, at (100, 100) on the screen
        pointAt('pointermove', 100, 100);
        expect(tooltip().hidden).toBe(true);
        // Between Far (105) and Near (102): Near is nearer
        pointAt('pointermove', 103, 100);
        expect(tooltip().textContent).toBe('Near');
    });

    test('names a tapped dot and keeps the name once the finger is lifted, but names nothing after a drag, and hides the name at the next touch', async () => {
        await startGlobe();
        jest.spyOn(canvas(), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 210 });
        canvas().setPointerCapture = jest.fn();
        pointAt('pointerdown', 101, 123, 'touch');
        pointAt('pointerup', 102, 124, 'touch');
        pointAt('pointerleave', 102, 124, 'touch');
        expect(tooltip().hidden).toBe(false);
        expect(tooltip().textContent).toBe('France');
        pointAt('pointerdown', 101, 123, 'touch');
        expect(tooltip().hidden).toBe(true);
        pointAt('pointermove', 140, 123, 'touch');
        pointAt('pointerup', 140, 123, 'touch');
        expect(tooltip().hidden).toBe(true);
        // A leave while dragging leaves the drag alone
        pointAt('pointerdown', 101, 123);
        pointAt('pointerleave', 101, 123);
        expect(canvas().classList.contains('dragging')).toBe(true);
        pointAt('pointercancel', 101, 123);
        expect(tooltip().hidden).toBe(true);
    });

    test('fills a country with a within ring inside that region only, such as England in the United Kingdom, and the others as before', async () => {
        await startGlobe({ body: `<div class="col-12"><canvas id="globe" width="420" height="420" data-countries='[{"iso":"250","coords":[2,46]},{"iso":"840","coords":[-98,39],"within":[[0,0],[1,0],[1,1]]}]'></canvas></div>` });
        const shapes = path.mock.calls.map(([shape]) => shape);
        expect(shapes[3].features.map(feature => feature.id)).toEqual(['250']);
        expect(shapes[4]).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] });
        expect(shapes[5].id).toBe('840');
        expect(shapes[6]).toEqual({ borders: true });
        expect(context.save).toHaveBeenCalledTimes(1);
        expect(context.clip).toHaveBeenCalledTimes(1);
        expect(context.restore).toHaveBeenCalledTimes(1);
        expect(context.save.mock.invocationCallOrder[0]).toBeLessThan(context.clip.mock.invocationCallOrder[0]);
        expect(context.clip.mock.invocationCallOrder[0]).toBeLessThan(context.restore.mock.invocationCallOrder[0]);
    });

    test('closes the ring of a within list into a region, turns round a ring d3-geo would read as the rest of the sphere, and gives none for a list that is not a ring', () => {
        window.d3 = { geoArea: jest.fn(() => 0.01) };
        expect(visitRegion({ within: [[0, 0], [1, 0], [1, 1]] })).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] });
        window.d3.geoArea.mockReturnValue(4 * Math.PI - 0.01);
        expect(visitRegion({ within: [[0, 0], [1, 0], [1, 1]] })).toEqual({ type: 'Polygon', coordinates: [[[0, 0], [1, 1], [1, 0], [0, 0]]] });
        for (const visit of [undefined, {}, { within: 'no' }, { within: [[0, 0], [1, 0]] }]) {
            expect(visitRegion(visit)).toBeUndefined();
        }
    });

    test('keeps out of a visited country the polygons that hold a point of its notVisited list, such as French Guiana and Corsica', () => {
        const mainland = [[[0, 45], [5, 45], [5, 50], [0, 45]]];
        const guiana = [[[-54, 2], [-52, 2], [-52, 5], [-54, 2]]];
        const corsica = [[[8.5, 41.5], [9.5, 41.5], [9.5, 43], [8.5, 41.5]]];
        const france = { id: '250', geometry: { type: 'MultiPolygon', coordinates: [guiana, mainland, corsica] } };
        // A polygon holds a point when the point lies within the box of its ring
        window.d3 = { geoContains: jest.fn(({ coordinates: [ring] }, [x, y]) => x >= Math.min(...ring.map(c => c[0])) && x <= Math.max(...ring.map(c => c[0])) && y >= Math.min(...ring.map(c => c[1])) && y <= Math.max(...ring.map(c => c[1]))) };
        const shape = visitedShape(france, { iso: '250', notVisited: [[-53, 4], [9, 42]] });
        expect(shape.geometry.coordinates).toEqual([mainland]);
        expect(shape.id).toBe('250');
        expect(france.geometry.coordinates).toHaveLength(3);
        // No list, a list that is not one, or a shape of a single polygon: the whole shape
        expect(visitedShape(france, { iso: '250' })).toBe(france);
        expect(visitedShape(france, { iso: '250', notVisited: 'no' })).toBe(france);
        expect(visitedShape(france, undefined)).toBe(france);
        const polygon = { id: '724', geometry: { type: 'Polygon', coordinates: mainland } };
        expect(visitedShape(polygon, { iso: '724', notVisited: [[1, 46]] })).toBe(polygon);
        expect(visitedShape({ id: '1' }, { iso: '1', notVisited: [[1, 46]] })).toEqual({ id: '1' });
    });

    test('turns a little each frame while on screen, stops off screen and starts again once back, without a second loop', async () => {
        const { module, frame, frames } = await startGlobe();
        expect(frames()).toHaveLength(1);
        frame();
        expect(rotation[0]).toBeCloseTo(-9.88);
        expect(frames()).toHaveLength(1);
        module.showGlobe(true);
        expect(frames()).toHaveLength(1);
        module.showGlobe(false);
        frame();
        expect(frames()).toHaveLength(0);
        module.showGlobe(true);
        expect(frames()).toHaveLength(1);
    });

    test('does not turn by itself for a visitor who asks for less motion', async () => {
        const { frames } = await startGlobe({ still: true });
        expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
        expect(frames()).toHaveLength(0);
        expect(context.clearRect).toHaveBeenCalled();
    });

    test('turns with the pointer dragged, up and down within the poles, then spins again once let go', async () => {
        const { frame, frames } = await startGlobe();
        const pointer = (type, x, y) => canvas().dispatchEvent(Object.assign(new MouseEvent(type, { clientX: x, clientY: y }), { pointerId: 1 }));
        canvas().setPointerCapture = jest.fn();
        pointer('pointermove', 50, 50);
        expect(rotation).toEqual([-10, -40]);
        pointer('pointerup', 50, 50);
        pointer('pointerdown', 100, 100);
        expect(canvas().classList.contains('dragging')).toBe(true);
        expect(canvas().setPointerCapture).toHaveBeenCalledWith(1);
        frame();
        expect(frames()).toHaveLength(0);
        pointer('pointermove', 110, 90);
        expect(rotation).toEqual([-6, -36]);
        pointer('pointermove', 110, -1000);
        expect(rotation).toEqual([-6, 90]);
        pointer('pointermove', 110, 2000);
        expect(rotation).toEqual([-6, -90]);
        pointer('pointerup', 110, 2000);
        expect(canvas().classList.contains('dragging')).toBe(false);
        expect(frames()).toHaveLength(1);
        delete canvas().setPointerCapture;
        pointer('pointerdown', 0, 0);
        pointer('pointercancel', 0, 0);
        expect(canvas().classList.contains('dragging')).toBe(false);
    });

    test('asks for the map and the three scripts in order', async () => {
        await startGlobe();
        expect(window.fetch).toHaveBeenCalledWith('js/countries-110m.json');
        expect(mockLoadScript.mock.calls.map(([src]) => src)).toEqual(scripts);
    });

    test('takes the colours of the new theme', async () => {
        const { module } = await startGlobe();
        context.clearRect.mockClear();
        module.recolorGlobe();
        expect(context.clearRect).toHaveBeenCalledTimes(1);
    });

    test('rejects when the map does not load', async () => {
        await expect(startGlobe({ map: { ok: false, status: 404 } })).rejects.toThrow('js/countries-110m.json: HTTP 404');
    });
});
