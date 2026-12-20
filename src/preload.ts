import { contextBridge, ipcRenderer } from 'electron';

import {
  DOWNLOADS_DOWNLOAD,
  DOWNLOADS_FINISHED,
} from './common/channels/downloads';
import { HISTORY_GO_BACK, HISTORY_GO_FORWARD } from './common/channels/history';
import {
  LOGIN_IS_LOGGED_IN,
  LOGIN_LOGOUT,
  LOGIN_ON_LOGIN,
  LOGIN_ON_LOGOUT,
  LOGIN_OPEN_PAGE,
  LOGIN_SET_LOGIN_COOKIE,
} from './common/channels/login';
import {
  SETTINGS_GET,
  SETTINGS_HIDE,
  SETTINGS_RESET,
  SETTINGS_SET_PROPERTY,
  SETTINGS_SHOW,
} from './common/channels/settings';
import { ExecStatus } from './common/types/deemix';
import { KEYBOARD_SEND_KEYPRESS } from './common/channels/keyboard';
import { LoginType } from './common/types/login';
import { NOTIFICATIONS_CREATE } from './common/channels/notifications';
import { SerializedKeyboardEvent } from './common/types/serializedKeyboardEvent';
import { Settings } from './common/types/settings';
import { THEMES_SET_STYLE } from './common/channels/themes';

export const historyAPI = {
  goForward: () => ipcRenderer.send(HISTORY_GO_FORWARD),
  goBack: () => ipcRenderer.send(HISTORY_GO_BACK),
};

export const downloadsAPI = {
  download: () => ipcRenderer.send(DOWNLOADS_DOWNLOAD),
  onDownloadFinished: (
    callback: (
      status: ExecStatus,
      url: string,
      stdout: string,
      stderr: string
    ) => void
  ) => {
    ipcRenderer.on(
      DOWNLOADS_FINISHED,
      (_, status: ExecStatus, url: string, stdout: string, stderr: string) =>
        callback(status, url, stdout, stderr)
    );
  },
};

export const settingsAPI = {
  getSettings: (): Promise<Settings> => ipcRenderer.invoke(SETTINGS_GET),
  setSettingProperty: <K extends keyof Settings>(key: K, value: Settings[K]) =>
    ipcRenderer.send(SETTINGS_SET_PROPERTY, key, value),
  resetSettings: () => ipcRenderer.send(SETTINGS_RESET),
  showSettings: () => ipcRenderer.send(SETTINGS_SHOW),
  hideSettings: () => ipcRenderer.send(SETTINGS_HIDE),
};

export const keyboardAPI = {
  sendKeypress: (event: SerializedKeyboardEvent) =>
    ipcRenderer.send(KEYBOARD_SEND_KEYPRESS, event),
};

export const notificationsAPI = {
  onNotificationCreate: (
    callback: (title: string, body: string, icon: string) => void
  ) => {
    ipcRenderer.on(
      NOTIFICATIONS_CREATE,
      (_, title: string, body: string, icon: string) =>
        callback(title, body, icon)
    );
  },
};

export const themesAPI = {
  onStyleChange: (callback: (styles: string) => void) => {
    ipcRenderer.on(THEMES_SET_STYLE, (_, styles) => callback(styles));
  },
};

export const loginAPI = {
  isLoggedIn: (): Promise<boolean> => {
    return ipcRenderer.invoke(LOGIN_IS_LOGGED_IN);
  },
  onLogin: (callback: () => void) => {
    ipcRenderer.removeAllListeners(LOGIN_ON_LOGIN);
    ipcRenderer.on(LOGIN_ON_LOGIN, () => callback());
  },
  onLogout: (callback: () => void) => {
    ipcRenderer.removeAllListeners(LOGIN_ON_LOGOUT);
    ipcRenderer.on(LOGIN_ON_LOGOUT, () => callback());
  },
  openLogin: (loginType: LoginType) => {
    ipcRenderer.send(LOGIN_OPEN_PAGE, loginType);
  },
  setArl: (arl: string) => {
    ipcRenderer.send(LOGIN_SET_LOGIN_COOKIE, arl);
  },
  logout: () => {
    ipcRenderer.send(LOGIN_LOGOUT);
  },
};

contextBridge.exposeInMainWorld('renderer', {
  historyAPI,
  downloadsAPI,
  settingsAPI,
  keyboardAPI,
  notificationsAPI,
  themesAPI,
  loginAPI,
});
