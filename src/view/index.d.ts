import {
  mprisAPI,
  settingsAPI,
  platformAPI,
  themesAPI,
  trayAPI,
  zoomAPI,
} from '../preload_view';
import { DZPlayer } from './types/dzplayer';
import { Events } from './types/events';

type DeezerUserIDCarrier = {
  deezer_user_id: number;
};

declare global {
  interface Window {
    Events?: Events;
    dzPlayer: DZPlayer;
    dataLayer: Array<DeezerUserIDCarrier>;
    view: {
      settingsAPI: typeof settingsAPI;
      mediaAPI: typeof mediaAPI;
      platformAPI: typeof platformAPI;
      trayAPI: typeof trayAPI;
      themesAPI: typeof themesAPI;
      zoomAPI: typeof zoomAPI;
    };
  }
}
