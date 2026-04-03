import { WebContentsView } from 'electron';

export const initializeMedia = async (
  toolbarView: WebContentsView,
  deezerView: WebContentsView
) => {
  if (__TARGET_PLATFORM__ === 'linux') {
    const lib = await import('./linux');
    lib.initializePlayer(toolbarView, deezerView);
  } else if (__TARGET_PLATFORM__ === 'win32') {
    const lib = await import('./windows');
    lib.initializePlayer(toolbarView, deezerView);
  } else {
    const lib = await import('./other');
    lib.initializePlayer(toolbarView, deezerView);
  }
};
