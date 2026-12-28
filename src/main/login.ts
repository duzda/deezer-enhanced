import { Cookie, WebContentsView, dialog, ipcMain, shell } from 'electron';

import {
  ARL_COOKIE_NAME,
  ARL_DOMAIN,
  DEEZER_LOGIN_PROTOCOL,
  DEEZER_PROTOCOL_URI_LOGIN,
} from './utils/login';
import {
  LOGIN_IS_LOGGED_IN,
  LOGIN_OPEN_PAGE,
  LOGIN_SET_LOGIN_COOKIE,
} from '../common/channels/login';
import { LOGIN_MAP, LoginType } from '../common/types/login';
import { DEEZER_URL } from '../common/types/urls';
import { MEDIA_STOP } from '../common/channels/media';

// Deezer's JWT session cookies are issued as session cookies and are dropped by
// Chromium on exit.
const SESSION_COOKIE_NAMES = ['jwt', 'jwt-Deezer'];
const PERSISTED_COOKIE_NAMES = [
  ...SESSION_COOKIE_NAMES,
  'refresh-token',
  'refresh-token-Deezer',
  'account_id',
  'familyUserId',
];
const COOKIE_LIFETIME_SECONDS = 180 * 24 * 60 * 60;

const isDeezerDomain = (domain: string | undefined) =>
  domain !== undefined &&
  (domain === 'deezer.com' || domain.endsWith('.deezer.com'));

const getExpirationDate = () =>
  Math.floor(Date.now() / 1000) + COOKIE_LIFETIME_SECONDS;

let lastArl: string | undefined;
let arlSyncTimeout: ReturnType<typeof setTimeout> | undefined;

const setArl = async (
  deezerView: WebContentsView,
  arl: string,
  expirationDate?: number
) => {
  await deezerView.webContents.session.cookies.set({
    url: DEEZER_URL,
    name: ARL_COOKIE_NAME,
    value: arl,
    domain: ARL_DOMAIN,
    ...(expirationDate ? { expirationDate } : {}),
  });
};

export const rememberArlCookie = (cookie: Cookie | undefined) => {
  if (
    !cookie ||
    !isDeezerDomain(cookie.domain) ||
    cookie.name !== ARL_COOKIE_NAME ||
    !cookie.value
  ) {
    return;
  }

  lastArl = cookie.value;
};

export const initializeArl = async (deezerView: WebContentsView) => {
  const [cookie] = await deezerView.webContents.session.cookies.get({
    domain: ARL_DOMAIN,
    name: ARL_COOKIE_NAME,
  });

  rememberArlCookie(cookie);
};

export const isAuthCookie = (cookie: Cookie) =>
  isDeezerDomain(cookie.domain) &&
  (cookie.name === ARL_COOKIE_NAME ||
    SESSION_COOKIE_NAMES.includes(cookie.name) ||
    cookie.name.startsWith('refresh-token'));

// ARL should normally be consumed and reissued by Deezer with its own expiry.
// For Family accounts Deezer removes it without reissuing it, so keep the value
// and restore it while the JWT session is still logged in.
export const syncArlCookie = (deezerView: WebContentsView) => {
  clearTimeout(arlSyncTimeout);
  arlSyncTimeout = setTimeout(async () => {
    if (!(await isLoggedIn(deezerView))) return;

    const [cookie] = await deezerView.webContents.session.cookies.get({
      domain: ARL_DOMAIN,
      name: ARL_COOKIE_NAME,
    });

    if (cookie) {
      lastArl = cookie.value;
      if (cookie.session) {
        await setArl(deezerView, cookie.value, getExpirationDate());
      }
    } else if (lastArl) {
      await setArl(deezerView, lastArl, getExpirationDate());
    }
  }, 250);
};

export const isLoggedIn = async (deezerView: WebContentsView) => {
  const cookies = await deezerView.webContents.session.cookies.get({
    domain: ARL_DOMAIN,
  });

  return cookies.some((cookie) => SESSION_COOKIE_NAMES.includes(cookie.name));
};

export const persistSessionCookie = async (
  deezerView: WebContentsView,
  cookie: Cookie
) => {
  if (
    !cookie.session ||
    !isDeezerDomain(cookie.domain) ||
    !PERSISTED_COOKIE_NAMES.includes(cookie.name)
  ) {
    return;
  }

  const host =
    cookie.domain?.replace(/^\./, '') || new URL(DEEZER_URL).hostname;

  await deezerView.webContents.session.cookies.set({
    url: `https://${host}${cookie.path || '/'}`,
    name: cookie.name,
    value: cookie.value,
    domain: cookie.hostOnly ? undefined : cookie.domain,
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    expirationDate: getExpirationDate(),
  });
};

export const handleLoginProtocol = async (
  deezerView: WebContentsView,
  argv: string[]
) => {
  const arg = argv.find((value) => value.startsWith(DEEZER_LOGIN_PROTOCOL));
  if (!arg) return;

  if (arg.startsWith(`${DEEZER_LOGIN_PROTOCOL}www.deezer.com`)) {
    try {
      deezerView.webContents.send(MEDIA_STOP);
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
  setArl(deezerView, arl);
};

export const isValidArlCookie = (cookie: Cookie) => {
  return (
    cookie.domain === ARL_DOMAIN &&
    cookie.name === ARL_COOKIE_NAME &&
    cookie.session
  );
};

export const createLoginHandles = (deezerView: WebContentsView) => {
  ipcMain.handle(LOGIN_IS_LOGGED_IN, () => isLoggedIn(deezerView));

  ipcMain.on(LOGIN_SET_LOGIN_COOKIE, (_, arl: string) => {
    setArl(deezerView, arl);
  });

  ipcMain.on(LOGIN_OPEN_PAGE, (_, loginType: LoginType) => {
    shell.openExternal(LOGIN_MAP[loginType]);
  });
};
