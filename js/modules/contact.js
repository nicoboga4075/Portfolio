// The contact form: its message, the Google services that send it, its attachments and its checks
import { getMessage } from './helpers.js';

/* The e-mail of the contact form as a MIME message */

export function removeTrailingEquals(string) {
    let end = string.length;
    while (end > 0 && string[end - 1] === '=') {
        end--;
    }
    return string.substring(0, end);
}

// The bytes of a Blob (a file, or a text in UTF-8) in base64, cut into lines of 76 characters as MIME asks
async function base64Lines(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    // By chunks, since String.fromCodePoint takes its bytes (each 0 to 255, the same character as with fromCharCode) as arguments and a big file would overflow the stack
    for (let start = 0; start < bytes.length; start += 0x8000) {
        binary += String.fromCodePoint(...bytes.subarray(start, start + 0x8000));
    }
    return btoa(binary).match(/.{1,76}/g)?.join('\r\n') ?? '';
}

// One file of the contact form as a part of the MIME message: its type, its name encoded as RFC 2231 asks so any character survives, and its bytes in base64
async function attachmentPart(file) {
    const fileName = encodeURIComponent(file.name).replace(/['()*]/g, char => `%${char.codePointAt(0).toString(16).toUpperCase()}`);
    // The type the browser gives, when it is a plain type/subtype that cannot break the header
    const fileType = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type : 'application/octet-stream';
    return [
        `Content-Type: ${fileType}; name*=UTF-8''${fileName}`,
        `Content-Disposition: attachment; filename*=UTF-8''${fileName}`,
        'Content-Transfer-Encoding: base64',
        '',
        await base64Lines(file)
    ].join('\r\n');
}

// The e-mail with the files of the contact form, as a multipart/mixed MIME message: the text in UTF-8, then each file, all in base64
async function mimeWithAttachments(headers, text, files) {
    const boundary = `portfolio-${Date.now().toString(36)}`;
    const textPart = ['Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', await base64Lines(new Blob([text]))].join('\r\n');
    // The files read together, their parts kept in the order of the files
    const parts = [textPart, ...await Promise.all(files.map(attachmentPart))];
    return [
        ...headers,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        ...parts.map(part => `--${boundary}\r\n${part}`),
        `--${boundary}--`
    ].join('\r\n');
}

/* The Google services of the contact form: the sign-in and Gmail, which send the message, and the captcha */

let appGoogleToken;

// The Gmail token given on consent, kept in memory for the next messages sent from the page, never in a storage (CodeQL js/clear-text-storage-of-sensitive-data)
let appGmailToken = null;

export function gapiLoaded() {
    gapi.load('client', async () => {
        await gapi.client.init({
            discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/gmail/v1/rest'],
        });
    });
}

export function gisLoaded() {
    fetch('/.netlify/functions/env')
        .then(response => response.json())
        .then(variables => {
            // ENV_CLIENT_ID not set in Netlify, or a 429 of the rate limit: no token client, so a later form submit fails through handleSendFailure
            if (!variables?.ENV_CLIENT_ID) {
                console.warn('ENV_CLIENT_ID missing from the env function');
                return;
            }
            appGoogleToken =google.accounts.oauth2.initTokenClient({
                client_id: variables.ENV_CLIENT_ID,
                scope: 'https://www.googleapis.com/auth/gmail.send',
                // Only gmail.send: with the default true, Google adds the scopes the account granted before to the project (the Analytics client of the same project), unverified ones, and shows the unverified app screen
                include_granted_scopes: false,
                callback: (resp) => {
                    if (resp.error !== undefined) {
                        throw resp;
                    }
                }
            });
        })
        // appGoogleToken stays undefined, so a later form submit fails through handleSendFailure.
        .catch(error => console.error(error));
}

export async function sendEmail(senderName, subject, message, attachments = []) {
    // Strip CR/LF from header fields to prevent email header injection
    const safeSubject = String(subject).replace(/[\r\n]+/g, ' ');
    const safeSenderName = String(senderName).replace(/[\r\n]+/g, ' ');
    const appName = document.querySelector('meta[property="og:site_name"]').content;
    const recipient = decodeEmail(document.querySelector('meta[name="email"]').content);
    const headers = ['From: me', `To: ${recipient}`, `Subject: ${safeSubject}`];
    const text = [
        `${message}`,
        '----------------------------------------',
        `Message sent by ${safeSenderName} (${appName})`,
    ].join('\n');
    const emailString = [...headers, '', text].join('\n');
    const successMessage = getMessage('success-generic');
    const errorMessage = getMessage('error-generic');
    const callbackForm = $('#callback-form');
    callbackForm.text('');

    function handleSendFailure(error) {
        if (error) {
            console.error(error);
        }
        // The visitor's mail app, with the message filled in, for a send Google refused (in-app browsers of LinkedIn or Instagram, no Google account)
        const mailtoLink = $('<a>', {
            href: `mailto:${recipient}?subject=${encodeURIComponent(safeSubject)}&body=${encodeURIComponent(message)}`,
            text: getMessage('contact-mailto')
        });
        callbackForm.text(`${errorMessage} `).append(mailtoLink);
        appGmailToken = null;
    }

    // With files of the contact form, a multipart message holding them; a file that cannot be read fails like a refused send
    let rawEmail = emailString;
    if (attachments.length > 0) {
        try {
            rawEmail = await mimeWithAttachments(headers, text, attachments);
        } catch (error) {
            handleSendFailure(error);
            return;
        }
    }

    // Base64 encode the email in URL-safe format
    const base64EncodedEmail = removeTrailingEquals(btoa(rawEmail).replaceAll('+', '-').replaceAll('/', '_'));

    async function sendHelper(apiToken) {
        const response = await fetch('https://www.googleapis.com/gmail/v1/users/me/messages/send', {
            method: 'POST',
            headers: {
                'Authorization': `${apiToken.token_type} ${apiToken.access_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                raw: base64EncodedEmail
            })
        });

        if (response.ok) {
            callbackForm.text(successMessage);
            if (window.location.protocol === 'https:') {
                // The live site forgets the session once the message is sent: the next message asks for consent again
                sessionStorage.clear();
            } else {
                // The local site keeps the token for the next messages
                appGmailToken = apiToken;
            }
        } else {
            handleSendFailure();
        }
    }

    async function checkTokenConsent() {
        return new Promise((resolve, reject) => {
            const interval = 3000;
            // Two minutes, long enough to sign in to Google on a phone (password, two-step verification)
            const timeout = 120;
            const maxRetries = timeout / (interval / 1000);
            let attempts = 0;

            const checkInterval = setInterval(async () => {
                const tokenConsent = gapi.client.getToken();
                if (tokenConsent) {
                    clearInterval(checkInterval);
                    // A send that throws (Gmail unreachable) rejects, so handleSendFailure shows the error instead of the promise never settling
                    try {
                        await sendHelper(tokenConsent);
                        resolve(tokenConsent);
                    } catch (error) {
                        reject(error);
                    }
                } else if (++attempts >= maxRetries) {
                    clearInterval(checkInterval);
                    reject(new Error(`Consent not given within ${timeout} seconds`));
                }
            }, interval);
        });
    }

    // A token kept from an earlier message, otherwise a consent to request
    if (appGmailToken) {
        try {
            await sendHelper(appGmailToken);
        } catch (error) {
            handleSendFailure(error);
        }
    } else {
        callbackForm.text('');
        // Request access token and wait for user consent with Google Identity Services
        try {
            appGoogleToken.requestAccessToken({
                prompt: 'consent'
            });
            await checkTokenConsent();
        } catch (error) {
            handleSendFailure(error);
        }
    }
}

export function enableSubmitForm() {
    const submitButton = $('form[name="contactForm"] [type="submit"]');
    const recaptchaResponse = grecaptcha.getResponse();
    submitButton.prop('disabled', !(recaptchaResponse.length));
}

export function initCaptcha() {
    fetch('/.netlify/functions/env')
        .then(response => response.json())
        .then(variables => {
            // SITE_RECAPTCHA_KEY not set in Netlify, or a 429 of the rate limit: no captcha, so the submit button stays disabled
            if (!variables?.SITE_RECAPTCHA_KEY) {
                console.warn('SITE_RECAPTCHA_KEY missing from the env function');
                return;
            }
            grecaptcha.render('captcha-check', {
                'sitekey': variables.SITE_RECAPTCHA_KEY,
                'callback': enableSubmitForm
            });
        })
        .catch(error => {
            console.error(error);
            return false;
        });
}

// The Google scripts of the contact form, once it is on screen, only if the visitor allows the third-party services of the consent banner (js/consent.js): otherwise the notice of the form asks for them, and the next choice that allows them loads the scripts
export function loadContactScripts() {
    if (loadContactScripts.loaded) {
        return;
    }
    const notice = document.getElementById('contact-consent');
    notice.hidden = hasConsent('services');
    if (!notice.hidden) {
        return;
    }
    loadContactScripts.loaded = true;
    const gapi = document.createElement('script');
    gapi.src = 'https://apis.google.com/js/api.js';
    gapi.crossOrigin = 'anonymous';
    gapi.onload = gapiLoaded;
    document.body.appendChild(gapi);

    const gsi = document.createElement('script');
    gsi.src = 'https://accounts.google.com/gsi/client';
    gsi.onload = gisLoaded;
    document.body.appendChild(gsi);

    const recaptcha = document.createElement('script');
    recaptcha.src = `https://www.google.com/recaptcha/api.js?hl=${getCurrentLanguage()}&onload=initCaptcha&render=explicit`;
    document.body.appendChild(recaptcha);
}

/* The attachments of the contact form */

// The files of the contact form kept in the basket, sent with the message: the input only picks them, so a pick adds to the basket and each file can be taken out on its own
let contactAttachments = [];

// The error of one file of the contact form, '' when it is one of the extensions of the accept attribute of its input
export function attachmentTypeError(file, input) {
    const extensions = input.accept.split(',');
    const dot = file.name.lastIndexOf('.');
    if (dot < 0 || !extensions.includes(file.name.slice(dot).toLowerCase())) {
        return getMessage('form-file-type', { name: file.name, types: extensions.join(', ') });
    }
    return '';
}

// The first bytes of each accepted format, in hex: a file of that extension must start with one of them, so a program renamed photo.jpg is refused; docx is a zip archive
const FILE_SIGNATURES = { '.pdf': ['25504446'], '.docx': ['504b0304'], '.png': ['89504e470d0a1a0a'], '.jpg': ['ffd8ff'], '.jpeg': ['ffd8ff'] };

// Plain text has no signature: its first bytes must hold no NUL byte, which every program has near its start
const TEXT_EXTENSIONS = new Set(['.txt']);

const SIGNATURE_BYTES = 512;

// Whether the content of a file of an accepted extension matches it, read from its first bytes; an extension with no signature above is taken on its name, and a file that cannot be read is refused
export async function contentMatchesExtension(file) {
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    try {
        const head = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer());
        if (TEXT_EXTENSIONS.has(extension)) {
            return !head.includes(0);
        }
        const hex = Array.from(head, byte => byte.toString(16).padStart(2, '0')).join('');
        return FILE_SIGNATURES[extension]?.some(signature => hex.startsWith(signature)) ?? true;
    } catch (error) {
        console.warn(`Attachment ${file.name} not read`, error);
        return false;
    }
}

// Puts the files of a pick or a drop into the basket, in order, while they fit: an accepted extension, a content that matches it (the files of disguised do not), a file not already in it, at most data-max-files files and data-max-mb megabytes in all; returns the errors of the refused ones, one per reason
function addAttachments(files, input, disguised) {
    const { maxFiles, maxMb } = input.closest('.tennis-upload').dataset;
    const errors = new Set();
    const added = [];
    for (const file of files) {
        const typeError = attachmentTypeError(file, input);
        const total = contactAttachments.reduce((sum, kept) => sum + kept.size, 0) + file.size;
        // Not an accepted format
        if (typeError) {
            errors.add(typeError);
        // The right extension on another content
        } else if (disguised.has(file)) {
            errors.add(getMessage('form-file-content', { name: file.name, type: file.name.slice(file.name.lastIndexOf('.')).toLowerCase() }));
        // The same file picked again: kept once, with no error
        } else if (contactAttachments.some(kept => kept.name === file.name && kept.size === file.size && kept.lastModified === file.lastModified)) {
            continue;
        // The basket is full
        } else if (contactAttachments.length >= Number(maxFiles)) {
            errors.add(getMessage('form-file-too-many', { max: Number(maxFiles) }));
        // Over the size of all the files together
        } else if (total > Number(maxMb) * 1024 * 1024) {
            errors.add(getMessage('form-file-too-big', { max: maxMb }));
        } else {
            contactAttachments.push(file);
            added.push(file);
        }
    }
    return { added, errors: [...errors] };
}

// The size of a file in the language of the page: kB under a megabyte, MB above (ko and Mo in French)
export function fileSize(bytes) {
    const megabytes = bytes >= 1024 * 1024;
    return new Intl.NumberFormat(document.documentElement.lang, { style: 'unit', unit: megabytes ? 'megabyte' : 'kilobyte', unitDisplay: 'short', maximumFractionDigits: 1 }).format(bytes / (megabytes ? 1024 * 1024 : 1024));
}

// The attachments of the contact form, served like tennis balls: picked or dropped on the court, the valid files fly into the basket (is-in), which then holds one ball per file, a refused one hits the rim and bounces out (is-out) with its error, and the cross of each file takes it back out
export function initTennisUpload() {
    const zone = document.querySelector('.tennis-upload');
    if (!zone) {
        return;
    }
    contactAttachments = [];
    const input = zone.querySelector('.tennis-upload-input');
    const court = zone.querySelector('.tennis-upload-zone');
    const list = zone.querySelector('.tennis-upload-files');
    const balls = zone.querySelector('.tennis-basket-balls');
    const status = zone.querySelector('.tennis-upload-status');
    const error = document.getElementById(`${input.id}-error`);

    // Plays the shot again from the start: the class goes, a layout read restarts the animation, the class comes back
    function serve(shot) {
        zone.classList.remove('is-in', 'is-out');
        zone.getBoundingClientRect();
        if (shot) {
            zone.classList.add(shot);
        }
    }

    // The list of the files in the basket, each with its cross, and one ball per file in the basket, the last one dropping in
    function render() {
        list.replaceChildren(...contactAttachments.map(file => {
            const item = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = `${file.name} (${fileSize(file.size)})`;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'tennis-upload-remove';
            remove.setAttribute('aria-label', getMessage('contact-file-remove', { name: file.name }));
            remove.title = remove.getAttribute('aria-label');
            const icon = document.createElement('span');
            icon.className = 'icon-close';
            icon.setAttribute('aria-hidden', 'true');
            remove.append(icon);
            remove.addEventListener('click', () => {
                contactAttachments = contactAttachments.filter(kept => kept !== file);
                render();
                status.textContent = '';
                serve(null);
                input.focus();
            });
            item.append(name, remove);
            return item;
        }));
        list.hidden = contactAttachments.length === 0;
        balls.replaceChildren(...contactAttachments.map(() => Object.assign(document.createElement('span'), { className: 'tennis-basket-ball' })));
    }

    // Reads the first bytes of the files of an accepted extension before the basket takes them, the zone busy meanwhile
    async function take(files) {
        zone.setAttribute('aria-busy', 'true');
        const matches = await Promise.all(files.map(file => attachmentTypeError(file, input) || contentMatchesExtension(file)));
        const disguised = new Set(files.filter((file, index) => matches[index] === false));
        zone.removeAttribute('aria-busy');
        const { added, errors } = addAttachments(files, input, disguised);
        error.textContent = errors.join(' ');
        error.hidden = errors.length === 0;
        input.setAttribute('aria-invalid', String(errors.length > 0));
        // The input only picks: emptied, so the same file can be picked again after being taken out
        input.value = '';
        render();
        status.textContent = added.map(file => getMessage('contact-file-in', { name: file.name })).join(' ');
        // Something new in the basket: the shot goes in, even if another file of the pick was refused
        if (added.length > 0) {
            serve('is-in');
        // Only refused files: out on the rim
        } else if (errors.length > 0) {
            serve('is-out');
        }
    }

    // Serves a pick or a drop: an unexpected error frees the zone and is logged, the basket staying as it was
    function takeFiles(files) {
        take(files).catch(error_ => {
            zone.removeAttribute('aria-busy');
            console.error(error_);
        });
    }

    input.addEventListener('change', () => takeFiles([...input.files]));
    court.addEventListener('dragover', event => {
        event.preventDefault();
        zone.classList.add('is-dragover');
    });
    court.addEventListener('dragleave', () => zone.classList.remove('is-dragover'));
    court.addEventListener('drop', event => {
        event.preventDefault();
        zone.classList.remove('is-dragover');
        // A drop of something that is not a file (a text, a link) leaves the basket as it was
        if (event.dataTransfer.files.length > 0) {
            takeFiles([...event.dataTransfer.files]);
        }
    });
}

/* The contact form: its checks and its submission */

// Calendly and Chart.js need a hex, but --primary / --secondary can be oklch() expressions (dark mode): an element resolves them, a 1px canvas turns them into sRGB bytes.
// The error of a field of the contact form, '' when it is valid: required, then at least its minlength and at most its maxlength characters once trimmed, so a value of spaces only counts as empty (minLength and maxLength are -1 without the attribute)
function contactFieldError(field) {
    const length = field.value.trim().length;
    if (length === 0) {
        return getMessage('form-required');
    }
    if (length < field.minLength) {
        return getMessage('form-too-short', { min: field.minLength });
    }
    if (field.maxLength > 0 && length > field.maxLength) {
        return getMessage('form-too-long', { max: field.maxLength });
    }
    return '';
}

// Shows the error of a field under it (its aria-describedby) and marks it aria-invalid, or clears both; true when the field is valid
function checkContactField(field) {
    const error = contactFieldError(field);
    const message = document.getElementById(`${field.id}-error`);
    message.textContent = error;
    message.hidden = !error;
    field.setAttribute('aria-invalid', String(Boolean(error)));
    return !error;
}

// Checks every field of the contact form and moves the focus to the first refused one; true when they are all valid
export function validateContactForm(form) {
    const invalid = Array.from(form.querySelectorAll('[data-validate]')).filter(field => !checkContactField(field));
    invalid[0]?.focus();
    return invalid.length === 0;
}

// The contact form of the home page: its Google scripts once it is on screen, its attachments, its checks and its submission
export function initContactForm(langPage) {
    const contactFormEl = document.querySelector('form[name="contactForm"]');
    if (contactFormEl) {
        const contactFormObserver = new IntersectionObserver((entries) => {
            if (!entries[0].isIntersecting) {
                return;
            }
            contactFormObserver.disconnect();
            loadContactScripts();
            document.addEventListener('consentchange', loadContactScripts);
        });
        contactFormObserver.observe(contactFormEl);
    }

    initTennisUpload();

    // A field is checked when the visitor leaves it with something typed, and again at each key once refused, so its error goes as soon as it is fixed
    $('form[name="contactForm"]').on('focusout', '[data-validate]', function () {
        if (this.value || this.getAttribute('aria-invalid') === 'true') {
            checkContactField(this);
        }
    }).on('input', '[data-validate][aria-invalid="true"]', function () {
        checkContactField(this);
    });

    $('form[name="contactForm"]').on('submit', async (event) => {
        event.preventDefault(); // Avoid the native submission, which would leave the page for the thank-you page of Netlify
        if (!validateContactForm(event.target)) {
            return false;
        }
        const formData = new FormData(event.target);
        // The files go with the e-mail from the basket of the tennis upload, never in the copy of Netlify Forms
        formData.delete('attachment');
        try {
            await sendEmail(formData.get('name'), formData.get('subject'), formData.get('message'), contactAttachments);
            if (window.location.protocol === 'https:') {
                // Keeps a copy in Netlify Forms, posted to the home page of the language since / redirects and would lose the POST
                formData.set('form-name', event.target.getAttribute('name'));
                const response = await fetch(`/${langPage}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams(formData).toString()
                });
                if (!response.ok) {
                    throw new Error(`Netlify Forms answered ${response.status}`);
                }
            }
        } catch (error) {
            console.error(error);
            return false;
        }
    });
}
