/* ============================================================
   version.js - the app's release and file-format versions.
   Classic <script>, loaded before js/app/. Bump both here.
   service-worker.js keeps its own APP_VERSION; tests/ check that
   the two agree, and that README.md states both values.
   ============================================================ */
(function (global) {
    'use strict';
    global.PixelyVersion = Object.freeze({
        app: '2.13',    // release, also the service worker cache name
        format: '2.3'   // project JSON format written by buildProjectData
    });
})(typeof window !== 'undefined' ? window : this);
