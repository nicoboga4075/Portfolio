// jQuery Migrate loads only with Owl Carousel, before it, and never on a mobile build nor on the blog page.
const { test, expect } = require('@playwright/test');
const { renderInclude } = require('./render');

const migrate = '<script defer src="js/jquery-migrate.min.js"></script>';

test('head-scripts.html loads jQuery Migrate with the carousel of a desktop build only', () => {
    expect(renderInclude('head-scripts.html', { carousel: true, viewport: 'desktop' })).toContain(migrate);
    expect(renderInclude('head-scripts.html', { carousel: true, viewport: 'mobile' })).not.toContain('jquery-migrate');
    expect(renderInclude('head-scripts.html', { viewport: 'desktop' })).not.toContain('jquery-migrate');
});

test('jQuery Migrate comes after jQuery and before Owl Carousel', () => {
    const html = renderInclude('head-scripts.html', { carousel: true, viewport: 'desktop' });
    expect(html.indexOf('js/jquery.min.js')).toBeLessThan(html.indexOf('jquery-migrate'));
    expect(html.indexOf('jquery-migrate')).toBeLessThan(html.indexOf('owl.carousel.min.js'));
});
