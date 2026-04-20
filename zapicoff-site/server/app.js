'use strict';

const { createRouter } = require('./router');
const { applyCorsHeaders, handlePreflight } = require('./middleware/cors');
const { handleError } = require('./middleware/error-handler');
const { createStaticHandler } = require('./middleware/static');
const { sendJson, sendError } = require('./util/http');
const { publicBaseUrl, webDistDir } = require('./config');

const healthRoute = require('./routes/health');
const authRoute = require('./routes/auth');
const settingsRoute = require('./routes/settings');
const applicationsRoute = require('./routes/applications');
const adminRoute = require('./routes/admin');
const replacementsRoute = require('./routes/replacements');
const rulesRoute = require('./routes/rules');
const mediaRoute = require('./routes/media');
const yandexRoute = require('./routes/yandex');
const statsRoute = require('./routes/stats');

const createApp = ({ logger = console } = {}) => {
  const router = createRouter();

  healthRoute.register(router);
  authRoute.register(router);
  settingsRoute.register(router);
  applicationsRoute.register(router);
  adminRoute.register(router);
  replacementsRoute.register(router);
  rulesRoute.register(router);
  mediaRoute.register(router);
  yandexRoute.register(router);
  statsRoute.register(router);
  // Additional route modules are registered here as the feature set grows.

  const notFound = (res) => sendError(res, 404, 'Not found');
  const serveStatic = createStaticHandler(webDistDir);

  const requestHandler = async (req, res) => {
    try {
      applyCorsHeaders(req, res);
      if (handlePreflight(req, res)) {
        return;
      }

      const requestUrl = new URL(req.url, publicBaseUrl);
      const pathname = requestUrl.pathname;
      req.requestUrl = requestUrl;

      const match = router.match(req.method, pathname);
      if (match) {
        req.params = match.params;
        await match.handler(req, res);
        return;
      }

      if (pathname.startsWith('/api/')) {
        notFound(res);
        return;
      }

      const served = await serveStatic(req, res, pathname);
      if (served) {
        return;
      }

      notFound(res);
    } catch (error) {
      handleError(res, error, logger);
    }
  };

  return { requestHandler, router };
};

module.exports = { createApp };
