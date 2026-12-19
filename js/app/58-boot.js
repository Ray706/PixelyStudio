/* Pixely Studio: boot. Part 58 of 58; load order matters. */
'use strict';

    // ---------- Expose ----------
    global.PixelArtStudio = PixelArtStudio;

    // ---------- Boot ----------
    function bootPixelyStudio() {
        try {
            if (global.pixelStudio) return;
            global.pixelStudio = new PixelArtStudio();
            if (global.navigator && global.navigator.serviceWorker &&
                global.location && global.location.protocol !== 'file:') {
                global.navigator.serviceWorker.register('service-worker.js').catch(function (err) {
                    console.warn('Offline cache unavailable:', err);
                });
            }
        } catch (err) {
            console.error('Pixely Studio failed to start:', err);
            var shell = document.createElement('div');
            shell.style.cssText = 'display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;padding:20px;';
            var card = document.createElement('div');
            card.style.cssText = 'text-align:center;max-width:400px;';
            var heading = document.createElement('h1');
            heading.textContent = 'Pixely Studio could not start';
            var detail = document.createElement('p');
            detail.style.margin = '12px 0';
            detail.style.color = '#666';
            detail.textContent = err && err.message ? err.message : 'Unknown error';
            var retry = document.createElement('p');
            retry.textContent = 'Please refresh the page to try again.';
            card.appendChild(heading);
            card.appendChild(detail);
            card.appendChild(retry);
            shell.appendChild(card);
            while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
            document.body.appendChild(shell);
        }
    }

    // The WebSim host may inject the last script after DOMContentLoaded. In
    // that case a DOMContentLoaded-only boot hook is missed and the page
    // appears rendered but completely inert. Boot immediately when the DOM is
    // already ready, otherwise wait for the normal parser event.
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootPixelyStudio);
    } else {
        bootPixelyStudio();
    }
