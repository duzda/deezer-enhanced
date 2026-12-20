import { BaseWindow, WebContentsView, app, session } from 'electron';
import fs from 'fs';
import path from 'path';

import {
  ARL_COOKIE_NAME,
  ARL_DOMAIN,
  DEEZER_PROTOCOL_SCHEME,
} from './main/utils/login';
import { DEFAULT_HEIGHT, DEFAULT_WIDTH } from './main/utils/size';
import { LOGIN_ON_LOGIN, LOGIN_ON_LOGOUT } from './common/channels/login';
import {
  createLoginHandles,
  handleLoginProtocol,
  isAuthCookie,
  isLoggedIn,
  isPersistedCookie,
  persistAuthCookie,
  setArlCookie,
} from './main/login';
import { getSettings, initializeSettings } from './main/settings';
import { initializeZoom, onDimensionsChange } from './main/zoom';
import { DEEZER_URL } from './main/utils/urls';
import { createHistoryHandles } from './main/history';
import { createKeyboardHandles } from './main/keyboard';
import { generateMenu } from './main/menu';
import { initializeDownloads } from './main/downloads';
import { initializePlayer } from './main/mpris';
import { initializeThemeSwitcher } from './main/theme_switcher';
import { loadBounds } from './main/bounds/load';
import { saveBounds } from './main/bounds/save';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

const gotTheLock = app.requestSingleInstanceLock();

const HOST_WHITELIST: ReadonlyArray<string> = [
  'deezer.com',
  'dzcdn.net',
  'edgecastcdn.net',

  // Login recaptcha
  'google.com',
  'gstatic.com',

  // Social logins
  'appleid.cdn-apple.com',
  'connect.facebook.net',
  'appleid.apple.com',

  // Social pages
  'apple.com',
  'facebook.com',
  'accounts.youtube.com',

  // Socials content
  'static.xx.fbcdn.net',
  'lh3.googleusercontent.com',
  'is1-ssl.mzstatic.com',

  'localhost',
];

if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient(DEEZER_PROTOCOL_SCHEME, process.execPath, [
      path.resolve(process.argv[1]),
    ]);
  }
} else {
  app.setAsDefaultProtocolClient(DEEZER_PROTOCOL_SCHEME);
}

if (!gotTheLock) {
  app.quit();
} else {
  // AudioServiceOutOfProcess is a workaround for github.com/electron/electron/issues/27581 and can be removed once upstream merges a fix
  app.commandLine.appendSwitch(
    'disable-features',
    'AudioServiceOutOfProcess,MediaSessionService'
  );

  const createWindow = async () => {
    // A stale Deezer service worker can make navigation to deezer.com fail with
    // ERR_FAILED on later launches, so drop existing registrations before loading
    await session.defaultSession
      .clearStorageData({ storages: ['serviceworkers'] })
      .catch((e) => {
        // oxlint-disable-next-line no-console
        console.error(e);
      });

    session.defaultSession.setUserAgent(USER_AGENT);

    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      // To allow communication with the API we need to fill Access-Control-Allow-Origin, this is probably safe as CSP will block the rest?
      if (
        details.responseHeaders === undefined ||
        (details.responseHeaders['Access-Control-Allow-Origin'] === undefined &&
          details.responseHeaders['access-control-allow-origin'] === undefined)
      ) {
        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Access-Control-Allow-Origin': ['*'],
          },
        });
      } else {
        callback(details);
      }
    });

    session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['*://*/*'] },
      (details, callback) => {
        const url = new URL(details.url);

        if (!getSettings().adblock) {
          callback({ cancel: false });
          return;
        }

        if (HOST_WHITELIST.some((host) => url.hostname.endsWith(host))) {
          callback({ cancel: false });
          return;
        }

        callback({ cancel: true });
      }
    );

    const mainWindow = new BaseWindow({
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
      autoHideMenuBar: true,
      show: false,
      icon: path.join(
        app.isPackaged ? process.resourcesPath : '.',
        'assets',
        'icon.png'
      ),
    });

    mainWindow.removeMenu();

    // Contains the toolbar and settings page
    const toolbarView = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
      },
    });

    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
      toolbarView.webContents.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    } else {
      toolbarView.webContents.loadFile(
        path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
      );
    }

    toolbarView.setBounds({
      x: 0,
      y: 0,
      width: DEFAULT_WIDTH,
      height: DEFAULT_HEIGHT,
    });

    // Contains the Deezer application
    const deezerView = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, 'preload_view.cjs'),
      },
    });

    deezerView.webContents.setWindowOpenHandler(() => {
      return { action: 'deny' };
    });

    initializeSettings(mainWindow, deezerView).then(() =>
      loadBounds(mainWindow, toolbarView, deezerView)
    );
    initializePlayer(toolbarView, deezerView);
    initializeDownloads(toolbarView, deezerView);
    initializeThemeSwitcher(toolbarView, deezerView);
    initializeZoom(mainWindow, toolbarView, deezerView);
    createHistoryHandles(deezerView);
    createKeyboardHandles(deezerView);

    toolbarView.webContents.on('context-menu', (_, properties) => {
      generateMenu(
        mainWindow,
        toolbarView,
        toolbarView,
        deezerView,
        properties
      ).popup({
        x: properties.x,
        y: properties.y,
      });
    });

    deezerView.webContents.once('did-finish-load', () => {
      deezerView.webContents.on('context-menu', (_, properties) => {
        generateMenu(
          mainWindow,
          deezerView,
          toolbarView,
          deezerView,
          properties
        ).popup({
          x: properties.x,
          y: properties.y,
        });
      });
    });

    const isDeezerSessionActive = async () => {
      const url = deezerView.webContents.getURL();
      // Family accounts choose their profile on account.deezer.com first
      if (url.startsWith('https://account.deezer.com/')) return true;

      try {
        return await deezerView.webContents.executeJavaScript(`
          new Promise((resolve) => {
            const deadline = Date.now() + 3000;
            const check = () => {
              const userId = window.dataLayer?.[0]?.deezer_user_id;
              if (userId && userId !== 0) return resolve(true);
              if (Date.now() >= deadline) return resolve(false);
              setTimeout(check, 100);
            };
            check();
          })
        `);
      } catch {
        return false;
      }
    };

    deezerView.webContents.on('did-finish-load', async () => {
      fs.readFile(path.join(__dirname, '../build/view.cjs'), (err, data) => {
        if (err === null) {
          deezerView.webContents.executeJavaScript(data.toString());
        }
      });

      const loggedIn =
        (await isLoggedIn(deezerView)) && (await isDeezerSessionActive());

      if (loggedIn) {
        restoreArl();
        toolbarView.webContents.send(LOGIN_ON_LOGIN);
        mainWindow.contentView.addChildView(deezerView);
      } else {
        mainWindow.contentView.removeChildView(deezerView);
        toolbarView.webContents.send(LOGIN_ON_LOGOUT);
      }
    });

    let lastKnownArl: string | undefined;
    let loginStateTimeout: ReturnType<typeof setTimeout> | undefined;
    let arlRestoreTimeout: ReturnType<typeof setTimeout> | undefined;

    const getArlCookie = async () => {
      const cookies = await deezerView.webContents.session.cookies.get({
        domain: ARL_DOMAIN,
        name: ARL_COOKIE_NAME,
      });

      return cookies[0];
    };

    const logout = () => {
      mainWindow.contentView.removeChildView(deezerView);
      toolbarView.webContents.send(LOGIN_ON_LOGOUT);
    };

    const syncLoginState = () => {
      clearTimeout(loginStateTimeout);
      loginStateTimeout = setTimeout(async () => {
        if (await isLoggedIn(deezerView)) return;

        lastKnownArl = undefined;
        logout();
      }, 250);
    };

    // Deezer may consume the ARL cookie while refreshing its JWT cookies, which
    // breaks the next cold start. Restore it as long as the session is still valid.
    const restoreArl = () => {
      clearTimeout(arlRestoreTimeout);
      arlRestoreTimeout = setTimeout(async () => {
        const current = await getArlCookie();
        if (current) {
          lastKnownArl = current.value;
          return;
        }

        if (!lastKnownArl || !(await isLoggedIn(deezerView))) {
          lastKnownArl = undefined;
          return;
        }

        await setArlCookie(deezerView, lastKnownArl);
      }, 250);
    };

    const initializeArl = async () => {
      const cookie = await getArlCookie();
      if (cookie) lastKnownArl = cookie.value;
    };

    // Keep auth and family profile cookies across restarts and react when Deezer clears them
    deezerView.webContents.session.cookies.on(
      'changed',
      (event, cookie, cause, removed) => {
        if (cookie.name === ARL_COOKIE_NAME && !removed && cookie.value) {
          lastKnownArl = cookie.value;
        }

        if (removed) {
          if (!isAuthCookie(cookie)) return;

          if (cookie.name === ARL_COOKIE_NAME) {
            restoreArl();
          } else {
            syncLoginState();
          }
          return;
        }

        if (cookie.session && isPersistedCookie(cookie)) {
          persistAuthCookie(deezerView, cookie);
        }
      }
    );

    createLoginHandles(deezerView, () => {
      lastKnownArl = undefined;
      clearTimeout(loginStateTimeout);
      clearTimeout(arlRestoreTimeout);
    });

    mainWindow.contentView.addChildView(toolbarView);

    mainWindow.on('resize', () =>
      onDimensionsChange(mainWindow, toolbarView, deezerView)
    );

    mainWindow.on('close', (e) => {
      if (getSettings().closeToTray && getSettings().enableTray) {
        e.preventDefault();
        mainWindow.hide();
        return false;
      }

      saveBounds(mainWindow, deezerView);
      return true;
    });

    app.on('second-instance', (event, argv) => {
      handleLoginProtocol(deezerView, argv);
    });

    await initializeArl();
    deezerView.webContents.loadURL(DEEZER_URL);
  };

  app.on('ready', createWindow);

  app.on('second-instance', () => {
    if (BaseWindow.getAllWindows().length > 0) {
      const window = BaseWindow.getAllWindows()[0];
      if (window.isMinimized() || !window.isVisible()) {
        window.show();
        return;
      }

      window.focus();
    }
  });

  app.on('browser-window-created', (_, window) => {
    window.setMenuBarVisibility(false);
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
