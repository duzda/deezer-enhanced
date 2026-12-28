import { BaseWindow, Menu, Tray, WebContentsView, app } from 'electron';
import fs from 'fs';
import path from 'path';

import {
  MEDIA_NEXT_SONG,
  MEDIA_PREV_SONG,
  MEDIA_TOGGLE_STATUS,
} from '../common/channels/media';
import {
  TRAY_ADD_VOLUME,
  TRAY_FAVORITE,
  TRAY_MUTE,
} from '../common/channels/tray';
import { saveBounds } from './bounds/save';

const USER_TRAY_ICON = path.join(app.getPath('userData'), 'assets', 'icon.png');
const DEFAULT_TRAY_ICON = path.join(
  app.isPackaged ? process.resourcesPath : '.',
  'assets',
  'icon.png'
);

const VOLUME_STEP = 0.05;

let tray: Tray | undefined;

export const destroyTray = () => {
  if (tray) {
    tray.destroy();
    tray = undefined;
  }
};

export const initializeTray = (
  window: BaseWindow,
  deezerView: WebContentsView
) => {
  fs.access(USER_TRAY_ICON, (err) => {
    const trayIcon = err ? DEFAULT_TRAY_ICON : USER_TRAY_ICON;
    tray = new Tray(trayIcon);

    const template = Menu.buildFromTemplate([
      {
        label: 'Show/Hide',
        enabled: true,
        click: () => {
          if (!window.isVisible()) {
            window.show();
            window.focus();
          } else {
            window.hide();
          }
        },
      },
      {
        type: 'separator',
      },
      {
        label: 'Play/Pause',
        enabled: true,
        click: () => deezerView.webContents.send(MEDIA_TOGGLE_STATUS),
      },
      {
        label: 'Next',
        enabled: true,
        click: () => deezerView.webContents.send(MEDIA_NEXT_SONG),
      },
      {
        label: 'Previous',
        enabled: true,
        click: () => deezerView.webContents.send(MEDIA_PREV_SONG),
      },
      {
        type: 'separator',
      },
      {
        label: 'Favorite/Unfavorite',
        enabled: true,
        click: () => deezerView.webContents.send(TRAY_FAVORITE),
      },
      {
        type: 'separator',
      },
      {
        label: 'Volume Up',
        enabled: true,
        click: () => deezerView.webContents.send(TRAY_ADD_VOLUME, VOLUME_STEP),
      },
      {
        label: 'Volume Down',
        enabled: true,
        click: () => deezerView.webContents.send(TRAY_ADD_VOLUME, -VOLUME_STEP),
      },
      {
        label: 'Mute',
        enabled: true,
        click: () => deezerView.webContents.send(TRAY_MUTE),
      },
      {
        type: 'separator',
      },
      {
        label: 'Quit',
        enabled: true,
        click: () => {
          saveBounds(window, deezerView);
          process.exit();
        },
      },
    ]);

    tray.setContextMenu(template);

    tray.on('click', () => {
      if (window.isVisible()) {
        window.hide();
      } else {
        window.show();
        window.focus();
      }
    });
  });
};
