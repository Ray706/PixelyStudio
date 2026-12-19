/* Pixely Studio localization extension point.
 * English remains the built-in default; consumers can register a locale and
 * mark future UI nodes with data-i18n / data-i18n-attr without changing app
 * logic. */
(function (global) {
    'use strict';
    var resources = {
        en: {
            'app.name': 'Pixely Studio',
            'action.cancel': 'Cancel',
            'action.close': 'Close',
            'action.apply': 'Apply'
        }
    };
    var current = 'en';
    function translate(key, fallback) {
        var table = resources[current] || resources.en;
        return table[key] || resources.en[key] || fallback || key;
    }
    function apply(root) {
        root = root || document;
        var nodes = root.querySelectorAll ? root.querySelectorAll('[data-i18n]') : [];
        for (var i = 0; i < nodes.length; i++) {
            nodes[i].textContent = translate(nodes[i].getAttribute('data-i18n'), nodes[i].textContent);
        }
        return root;
    }
    global.PixelyI18n = {
        register: function (locale, table) {
            resources[locale] = Object.assign({}, resources[locale] || {}, table || {});
        },
        setLocale: function (locale) {
            if (!resources[locale]) return false;
            current = locale;
            apply(document);
            return true;
        },
        getLocale: function () { return current; },
        t: translate,
        apply: apply
    };
})(typeof window !== 'undefined' ? window : this);
