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

const setArl = async (deezerView: WebContentsView, arl: string) => {
  await deezerView.webContents.session.cookies.set({
    url: DEEZER_URL,
    name: ARL_COOKIE_NAME,
    value: arl,
    domain: ARL_DOMAIN,
  });
};

export const isLoggedIn = async (deezerView: WebContentsView) => {
  const cookies = await deezerView.webContents.session.cookies.get({
    domain: ARL_DOMAIN,
    name: ARL_COOKIE_NAME,
  });

  return cookies.length > 0;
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
  ipcMain.handle(LOGIN_IS_LOGGED_IN, async () => {
    const cookies = await deezerView.webContents.session.cookies.get({
      domain: ARL_DOMAIN,
      name: ARL_COOKIE_NAME,
    });

    return cookies.length > 0;
  });

  ipcMain.on(LOGIN_SET_LOGIN_COOKIE, (_, arl: string) => {
    setArl(deezerView, arl);
  });

  ipcMain.on(LOGIN_OPEN_PAGE, (_, loginType: LoginType) => {
    shell.openExternal(LOGIN_MAP[loginType]);
  });
};
