// The script of the home and blog pages, an ES module: it starts what they share, then the page (initPage, called by runPageInit of js/common.js). Each part of the site is a file of js/modules/; js/common.js, js/consent.js and js/standalone.js stay classic scripts, their helpers globals.
import { initBlogPage } from './modules/blog.js';
import { initCaptcha } from './modules/contact.js';
import { toggleVisibility } from './modules/helpers.js';
import { initIndexPage, updateGlobeTheme } from './modules/home.js';
import { initLayout, initMode } from './modules/layout.js';
import { initCarousel, labelCarouselControls, recolorChart, showCarouselLoading } from './modules/resume.js';

export function initPage() {
    const idPage = getCurrentRoute();
    const langPage = getCurrentLanguage();

    loadImages('.icon.svg', 'icons', 'svg');

    initTranslator();

    initMode();

    $('#cv-download').on('click', function () {
        const $btn = $(this).addClass('loading');
        setTimeout(() => $btn.removeClass('loading'), 2000);
    });

    // A native button: Enter and Space click it too
    $('.open-mfp').on('click', function () {
        const target = $(this).data('target');
        toggleVisibility(target);
        $(this).attr('aria-expanded', !$(target).is('[hidden]'));
    });

    $('.mfp-close').on('click', function () {
        const modalId = $(this).closest('.mfp')[0].id;
        toggleVisibility(`#${modalId}`);
        $(`[aria-controls="${modalId}"]`).attr('aria-expanded', false);
    });

    $('.owl-menu').on('click', function () {
        const target = $(this).data('target');
        $('.owl-carousel').not(target).each(function () {
            if (!$(this).hasClass('d-none')) {
                $(this).addClass('d-none');
            }
            $(this).removeClass('active');
        });
        if ($(target).hasClass('owl-loaded')) {
            $(`.owl-menu[data-target="${target}"]`).addClass('active').siblings('.owl-menu').removeClass('active');
        } else {
            initCarousel(target);
        }
        // The filter of a carousel only shows with it
        $('.skill-filter').each((index, filter) => $(filter).toggleClass('d-none', filter.dataset.target !== target));
        // To avoid glitch switching to other carousel
        $(target).removeClass('d-none').trigger('refresh.owl.carousel');
        labelCarouselControls(target);
        // Asked for by the visitor: every picture of the carousel loads now, not only those shown, so the next slides are ready when autoplay brings them
        $(target).find('img').attr('loading', 'eager');
        showCarouselLoading(target, 400);
    });

    if (idPage === 'index') {
        initIndexPage(langPage);
    } else if (idPage === 'blog') {
        initBlogPage(langPage);
    }

    $('a[href="#"]').on('click', function (event) {
        event.preventDefault();
    });

    $(document).on('keydown', function (event) {
        // Disable Ctrl + F
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
            event.preventDefault();
            $('input[name="search-input"]').trigger('focus').addClass('highlight-flash');
            setTimeout(function () {
                $('input[name="search-input"]').removeClass('highlight-flash');
            }, 1000);
        }
    });
}

// The functions called by their name from outside the modules: the start-up function by js/common.js, the captcha by the reCAPTCHA script (onload=initCaptcha)
Object.assign(window, { initPage, initCaptcha });

initLayout();

// js/common.js owns the toggle (class, icon and storage) and fires darkmodechange
document.addEventListener('darkmodechange', () => {
    updateGlobeTheme();
    recolorChart();
});
