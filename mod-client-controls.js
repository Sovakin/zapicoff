'use strict';

const electron = require('electron');
const electronLog = require('electron-log');

const siteClient = require('./mod-site-client');
const { loadDeviceSession, clearDeviceSession } = require('./mod-device-auth');
const { apiBase } = require('./mod-runtime-config');

const logger = electronLog.scope('TrackReplacementControls');

const IPC_GET_STATE = 'TRACK_REPLACEMENT_MOD_GET_STATE';
const IPC_SET_ENABLED = 'TRACK_REPLACEMENT_MOD_SET_ENABLED';
const IPC_OPEN_CABINET = 'TRACK_REPLACEMENT_MOD_OPEN_CABINET';
const IPC_LOGIN = 'TRACK_REPLACEMENT_MOD_LOGIN';
const IPC_LOGOUT = 'TRACK_REPLACEMENT_MOD_LOGOUT';

const STYLE_ID = 'ym-music-mod-style';
const ROOT_ID = 'ym-music-mod-root';

let ipcRegistered = false;

const buildState = async () => {
  const session = loadDeviceSession();
  const user = session ? session.user : null;
  let snapshot = siteClient.getCachedSnapshot();
  let enabled = snapshot ? !!snapshot.enabled : false;
  let replacementsCount = snapshot && Array.isArray(snapshot.rules) ? snapshot.rules.length : 0;

  if (user) {
    try {
      snapshot = await siteClient.fetchActiveRules();
      if (snapshot) {
        enabled = !!snapshot.enabled;
        replacementsCount = Array.isArray(snapshot.rules) ? snapshot.rules.length : 0;
      }
    } catch {
      /* fall back to cached values */
    }
  }

  return {
    authenticated: !!user,
    user,
    enabled,
    replacementsCount,
    apiBase
  };
};

const registerIpc = () => {
  if (ipcRegistered) return;

  electron.ipcMain.handle(IPC_GET_STATE, async () => buildState());

  electron.ipcMain.handle(IPC_SET_ENABLED, async (_event, enabled) => {
    await siteClient.setModEnabled(Boolean(enabled));
    return buildState();
  });

  electron.ipcMain.handle(IPC_OPEN_CABINET, async () => {
    try {
      await electron.shell.openExternal(apiBase);
    } catch (error) {
      logger.warn('Cannot open external cabinet', error);
    }
    return buildState();
  });

  electron.ipcMain.handle(IPC_LOGIN, async (_event, payload) => {
    const email = String(payload?.email || '').trim();
    const password = typeof payload?.password === 'string' ? payload.password : '';
    if (!email || !password) {
      throw new Error('Введи email и пароль');
    }
    await siteClient.login({ email, password });
    await siteClient.fetchActiveRules();
    return buildState();
  });

  electron.ipcMain.handle(IPC_LOGOUT, async () => {
    try {
      await siteClient.logout();
    } catch {
      clearDeviceSession();
    }
    return buildState();
  });

  ipcRegistered = true;
};

const createOverlayScript = () => {
  const styleText = `
#${ROOT_ID} {
  position: fixed;
  top: 84px;
  right: 16px;
  z-index: 2147483646;
  pointer-events: none;
  font-family: 'Space Grotesk', 'YS Text', system-ui, sans-serif;
  color: #F5F5F7;
}
#${ROOT_ID} * { box-sizing: border-box; }
#${ROOT_ID} .mod-card {
  width: 260px;
  border-radius: 20px;
  background: rgba(10, 10, 11, 0.95);
  border: 1px solid #242429;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  padding: 14px;
  pointer-events: auto;
}
#${ROOT_ID} .mod-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
#${ROOT_ID} .mod-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #5a5a63;
}
#${ROOT_ID}[data-enabled='1'] .mod-dot {
  background: #C6FF3D;
  box-shadow: 0 0 0 0 rgba(198, 255, 61, 0.3);
  animation: mod-pulse 2.4s ease infinite;
}
@keyframes mod-pulse {
  0% { box-shadow: 0 0 0 0 rgba(198, 255, 61, 0.28); }
  70% { box-shadow: 0 0 0 8px rgba(198, 255, 61, 0); }
  100% { box-shadow: 0 0 0 0 rgba(198, 255, 61, 0); }
}
#${ROOT_ID} .mod-brand {
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.14em;
  color: #8A8A93;
}
#${ROOT_ID} .mod-title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 2px;
}
#${ROOT_ID} .mod-sub {
  font-size: 12px;
  color: #8A8A93;
  margin-bottom: 12px;
}
#${ROOT_ID} label {
  display: block;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: #8A8A93;
  margin-bottom: 4px;
}
#${ROOT_ID} input {
  width: 100%;
  background: #1A1A1F;
  border: 1px solid #242429;
  border-radius: 10px;
  padding: 8px 10px;
  color: #F5F5F7;
  font-size: 13px;
  margin-bottom: 8px;
}
#${ROOT_ID} input:focus {
  border-color: #C6FF3D;
  outline: none;
}
#${ROOT_ID} .mod-btn {
  width: 100%;
  border: 0;
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  margin-top: 4px;
  transition: transform 120ms ease, background 120ms ease;
}
#${ROOT_ID} .mod-btn:hover { transform: translateY(-1px); }
#${ROOT_ID} .mod-btn:disabled { opacity: 0.6; cursor: wait; }
#${ROOT_ID} .mod-btn--primary { background: #C6FF3D; color: #0A0A0B; }
#${ROOT_ID} .mod-btn--ghost { background: transparent; border: 1px solid #242429; color: #F5F5F7; }
#${ROOT_ID} .mod-error {
  color: #FF2E63;
  font-size: 12px;
  margin-top: 6px;
  min-height: 14px;
}
#${ROOT_ID} .mod-hide { display: none; }
@media (max-width: 1100px) {
  #${ROOT_ID} { top: auto; bottom: 16px; right: 16px; }
}
`;

  const shellHtml = `
<div class="mod-card">
  <div class="mod-head">
    <span class="mod-dot"></span>
    <span class="mod-brand">ZapicOFF</span>
  </div>
  <div data-mode="login">
    <div class="mod-title">Войти в мод</div>
    <div class="mod-sub">Введи email и пароль от кабинета ZapicOFF.</div>
    <label>Email</label>
    <input data-field="email" type="email" autocomplete="email" />
    <label>Пароль</label>
    <input data-field="password" type="password" autocomplete="current-password" />
    <button class="mod-btn mod-btn--primary" data-action="login" type="button">Войти</button>
    <div class="mod-error" data-error></div>
  </div>
  <div data-mode="authed" class="mod-hide">
    <div class="mod-title" data-slot="displayName"></div>
    <div class="mod-sub" data-slot="status"></div>
    <button class="mod-btn mod-btn--primary" data-action="toggle" type="button">Переключить мод</button>
    <button class="mod-btn mod-btn--ghost" data-action="cabinet" type="button">Открыть кабинет</button>
    <button class="mod-btn mod-btn--ghost" data-action="logout" type="button">Выйти</button>
    <div class="mod-error" data-error></div>
  </div>
</div>
`;

  return `
    (() => {
      if (!window.desktopEvents || typeof window.desktopEvents.invoke !== 'function') {
        return;
      }

      const STYLE_ID = ${JSON.stringify(STYLE_ID)};
      const ROOT_ID = ${JSON.stringify(ROOT_ID)};
      const STYLE_TEXT = ${JSON.stringify(styleText)};
      const SHELL_HTML = ${JSON.stringify(shellHtml)};

      const ensureStyle = () => {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = STYLE_TEXT;
        document.head.appendChild(style);
      };

      const ensureRoot = () => {
        let root = document.getElementById(ROOT_ID);
        if (!root) {
          root = document.createElement('div');
          root.id = ROOT_ID;
          root.dataset.enabled = '0';
          root.innerHTML = SHELL_HTML;
          document.body.appendChild(root);
        }
        return root;
      };

      const renderState = (state) => {
        const root = ensureRoot();
        const loginPane = root.querySelector('[data-mode="login"]');
        const authedPane = root.querySelector('[data-mode="authed"]');
        const err = root.querySelector('[data-error]');
        if (err) err.textContent = '';
        if (!state || !state.authenticated) {
          root.dataset.enabled = '0';
          loginPane.classList.remove('mod-hide');
          authedPane.classList.add('mod-hide');
          return;
        }
        root.dataset.enabled = state.enabled ? '1' : '0';
        loginPane.classList.add('mod-hide');
        authedPane.classList.remove('mod-hide');
        const displayName = authedPane.querySelector('[data-slot="displayName"]');
        const status = authedPane.querySelector('[data-slot="status"]');
        displayName.textContent = state.user && state.user.displayName
          ? state.user.displayName
          : 'В аккаунте';
        const count = typeof state.replacementsCount === 'number' ? state.replacementsCount : 0;
        status.textContent = (state.enabled ? 'Мод активен' : 'Мод выключен') + ' · ' + count + ' правил';
        const toggle = authedPane.querySelector('[data-action="toggle"]');
        toggle.textContent = state.enabled ? 'Выключить мод' : 'Включить мод';
      };

      const renderError = (message) => {
        const root = ensureRoot();
        const err = root.querySelector('[data-error]');
        if (err) {
          err.textContent = String(message || 'Ошибка');
        }
      };

      const refreshState = async () => {
        try {
          const state = await window.desktopEvents.invoke(${JSON.stringify(IPC_GET_STATE)});
          renderState(state);
          return state;
        } catch (error) {
          renderError(error && error.message ? error.message : 'Ошибка связи с модом');
          return null;
        }
      };

      const bindActions = () => {
        const root = ensureRoot();
        if (root.dataset.bound === '1') return;

        const loginBtn = root.querySelector('[data-action="login"]');
        loginBtn && loginBtn.addEventListener('click', async () => {
          const email = root.querySelector('[data-field="email"]').value;
          const password = root.querySelector('[data-field="password"]').value;
          loginBtn.disabled = true;
          try {
            const state = await window.desktopEvents.invoke(${JSON.stringify(IPC_LOGIN)}, { email: email, password: password });
            renderState(state);
          } catch (error) {
            renderError(error && error.message ? error.message : 'Не удалось войти');
          } finally {
            loginBtn.disabled = false;
          }
        });

        const toggleBtn = root.querySelector('[data-action="toggle"]');
        toggleBtn && toggleBtn.addEventListener('click', async () => {
          const isEnabled = root.dataset.enabled === '1';
          toggleBtn.disabled = true;
          try {
            const state = await window.desktopEvents.invoke(${JSON.stringify(IPC_SET_ENABLED)}, !isEnabled);
            renderState(state);
          } catch (error) {
            renderError(error && error.message ? error.message : 'Не удалось переключить мод');
          } finally {
            toggleBtn.disabled = false;
          }
        });

        const cabinetBtn = root.querySelector('[data-action="cabinet"]');
        cabinetBtn && cabinetBtn.addEventListener('click', async () => {
          cabinetBtn.disabled = true;
          try {
            await window.desktopEvents.invoke(${JSON.stringify(IPC_OPEN_CABINET)});
            await refreshState();
          } catch (error) {
            renderError(error && error.message ? error.message : 'Не удалось открыть кабинет');
          } finally {
            cabinetBtn.disabled = false;
          }
        });

        const logoutBtn = root.querySelector('[data-action="logout"]');
        logoutBtn && logoutBtn.addEventListener('click', async () => {
          logoutBtn.disabled = true;
          try {
            const state = await window.desktopEvents.invoke(${JSON.stringify(IPC_LOGOUT)});
            renderState(state);
          } catch (error) {
            renderError(error && error.message ? error.message : 'Не удалось выйти');
          } finally {
            logoutBtn.disabled = false;
          }
        });

        root.dataset.bound = '1';
      };

      ensureStyle();
      bindActions();

      window.__musicModOverlay = window.__musicModOverlay || {};
      window.__musicModOverlay.refreshState = refreshState;
      if (!window.__musicModOverlay.boundWindowEvents) {
        window.addEventListener('focus', () => {
          window.__musicModOverlay.refreshState().catch(() => {});
        });
        window.__musicModOverlay.intervalId = window.setInterval(() => {
          window.__musicModOverlay.refreshState().catch(() => {});
        }, 15000);
        window.__musicModOverlay.boundWindowEvents = true;
      }

      window.__musicModOverlay.refreshState().catch(() => {});
    })();
  `;
};

const install = (window) => {
  const injectOverlay = () => {
    window.webContents.executeJavaScript(createOverlayScript(), true).catch((error) => {
      logger.error('Cannot inject music mod controls', error);
    });
  };

  window.webContents.on('did-finish-load', injectOverlay);
  window.webContents.on('did-navigate-in-page', injectOverlay);
};

module.exports = {
  install,
  registerIpc
};
