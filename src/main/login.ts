import { Cookie, WebContentsView, dialog, ipcMain, shell } from 'electron';

import {
  ARL_COOKIE_NAME,
  ARL_DOMAIN,
  AUTH_COOKIE_NAMES,
  DEEZER_LOGIN_PROTOCOL,
  DEEZER_LOGIN_URL,
  DEEZER_PROTOCOL_URI_LOGIN,
  PROFILE_COOKIE_NAMES,
} from './utils/login';
import {
  LOGIN_IS_LOGGED_IN,
  LOGIN_LOGOUT,
  LOGIN_OPEN_PAGE,
  LOGIN_SET_LOGIN_COOKIE,
} from '../common/channels/login';
import { LOGIN_MAP, LoginType } from '../common/types/login';
import { DEEZER_URL } from './utils/urls';
import { MPRIS_STOP } from '../common/channels/mpris';

// Deezer's ARL token is normally valid for about six months
const ARL_COOKIE_LIFETIME_SECONDS = 180 * 24 * 60 * 60;

const getArlExpirationDate = () =>
  Math.floor(Date.now() / 1000) + ARL_COOKIE_LIFETIME_SECONDS;

export const setArlCookie = async (
  deezerView: WebContentsView,
  arl: string
) => {
  await deezerView.webContents.session.cookies.set({
    url: DEEZER_URL,
    name: ARL_COOKIE_NAME,
    value: arl,
    domain: ARL_DOMAIN,
    expirationDate: getArlExpirationDate(),
  });
};

const setArl = async (deezerView: WebContentsView, arl: string) => {
  await setArlCookie(deezerView, arl);

  try {
    await deezerView.webContents.loadURL(DEEZER_LOGIN_URL);
  } catch (e) {
    // oxlint-disable-next-line no-console
    console.error(e);
  }
};

export const isLoggedIn = async (deezerView: WebContentsView) => {
  const cookies = await deezerView.webContents.session.cookies.get({
    domain: ARL_DOMAIN,
  });

  return cookies.some((cookie) => AUTH_COOKIE_NAMES.includes(cookie.name));
};

export const handleLoginProtocol = async (
  deezerView: WebContentsView,
  argv: string[]
) => {
  const arg = argv.find((value) => value.startsWith(DEEZER_LOGIN_PROTOCOL));
  if (!arg) return;

  if (arg.startsWith(`${DEEZER_LOGIN_PROTOCOL}www.deezer.com`)) {
    try {
      deezerView.webContents.send(MPRIS_STOP);
      await deezerView.webContents.loadURL(
        `https://${arg.substring(DEEZER_LOGIN_PROTOCOL.length)}`
      );
    } catch (e) {
      // oxlint-disable-next-line no-console
      console.error(e);
    }
    return;
  }

  // in future, if any request for some another protocol to be handled would appear,
  // it would be better to bring it protocol handling in some other place,
  // as this functions specifically named to handle login
  if (!arg.startsWith(DEEZER_PROTOCOL_URI_LOGIN)) {
    dialog.showErrorBox(
      'Unexpected URI',
      `Deezer Enhanced has handled the Deezer protocol, but the URI is not supported.\n\nProtocol: ${arg}\n\nOpen a GitHub issue to request support for it: https://github.com/duzda/deezer-enhanced/issues`
    );
    return;
  }

  const arl = arg.replace(DEEZER_PROTOCOL_URI_LOGIN, '');
  await setArl(deezerView, arl);
};

const isDeezerDomain = (domain: string | undefined) =>
  domain !== undefined &&
  (domain === 'deezer.com' || domain.endsWith('.deezer.com'));

export const isAuthCookie = (cookie: Cookie) =>
  isDeezerDomain(cookie.domain) && AUTH_COOKIE_NAMES.includes(cookie.name);

export const isPersistedCookie = (cookie: Cookie) =>
  isDeezerDomain(cookie.domain) &&
  (AUTH_COOKIE_NAMES.includes(cookie.name) ||
    PROFILE_COOKIE_NAMES.includes(cookie.name));

// Deezer may issue auth cookies as session cookies for some account types (e.g. Family),
// which Chromium drops on exit. Upgrade only session cookies to persistent ones and
// keep server-provided values, expiration dates and removals untouched.
export const persistAuthCookie = async (
  deezerView: WebContentsView,
  cookie: Cookie
) => {
  if (!cookie.session) return;

  const host =
    cookie.domain?.replace(/^\./, '') ?? new URL(DEEZER_URL).hostname;

  await deezerView.webContents.session.cookies.set({
    url: `https://${host}${cookie.path || '/'}`,
    name: cookie.name,
    value: cookie.value,
    domain: cookie.hostOnly ? undefined : cookie.domain,
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    expirationDate: getArlExpirationDate(),
  });
};

export const createLoginHandles = (
  deezerView: WebContentsView,
  onLogout?: () => void
) => {
  ipcMain.handle(LOGIN_IS_LOGGED_IN, () => isLoggedIn(deezerView));

  ipcMain.on(LOGIN_SET_LOGIN_COOKIE, (_, arl: string) => {
    setArl(deezerView, arl);
  });

  ipcMain.on(LOGIN_OPEN_PAGE, (_, loginType: LoginType) => {
    shell.openExternal(LOGIN_MAP[loginType]);
  });

  ipcMain.on(LOGIN_LOGOUT, async () => {
    onLogout?.();
    await deezerView.webContents.session.clearStorageData({
      storages: ['cookies'],
    });

    try {
      await deezerView.webContents.loadURL(DEEZER_URL);
    } catch (e) {
      // oxlint-disable-next-line no-console
      console.error(e);
    }
  });
};
