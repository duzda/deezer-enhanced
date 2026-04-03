import { WebContentsView } from 'electron';
import { initializeGlobalShortcuts } from './other';
import { initializePlayer as initializeLinuxPlayer } from './linux';

export const initializeMedia = (
  toolbarView: WebContentsView,
  deezerView: WebContentsView
) => {
  if (process.platform === 'linux') {
    initializeLinuxPlayer(toolbarView, deezerView);
  } else {
    initializeGlobalShortcuts(toolbarView);
  }
};
