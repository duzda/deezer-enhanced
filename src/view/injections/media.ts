import { favorite } from './favorite';

export const initializeMedia = () => {
  if (typeof window.Events !== 'undefined') {
    window.Events.subscribe(window.Events.player.playerReady, () => {
      window.view.mediaAPI.sendPosition(window.dzPlayer.getPosition());
      window.view.mediaAPI.sendSong(window.dzPlayer.getCurrentSong());
    });
    window.Events.subscribe(window.Events.player.updateCurrentTrack, () => {
      window.view.mediaAPI.sendPosition(window.dzPlayer.getPosition());
      window.view.mediaAPI.sendSong(window.dzPlayer.getCurrentSong());
    });
    window.Events.subscribe(window.Events.player.trackChange, () => {
      window.view.mediaAPI.sendPosition(window.dzPlayer.getPosition());
      window.view.mediaAPI.sendSong(window.dzPlayer.getCurrentSong());
    });
    window.Events.subscribe(window.Events.player.playing, () => {
      window.view.mediaAPI.sendStatus(window.dzPlayer.isPlaying());
      window.view.mediaAPI.sendPosition(window.dzPlayer.getPosition());
      window.view.mediaAPI.sendSong(window.dzPlayer.getCurrentSong());
    });
    window.Events.subscribe(window.Events.player.volume_changed, () => {
      window.view.mediaAPI.sendVolume(window.dzPlayer.getVolume());
    });
    window.Events.subscribe(window.Events.player.shuffle_changed, () => {
      window.view.mediaAPI.sendShuffle(window.dzPlayer.isShuffle());
    });
    window.Events.subscribe(window.Events.player.repeat_changed, () => {
      window.view.mediaAPI.sendRepeat(window.dzPlayer.getRepeat());
    });
  }

  window.view.mediaAPI.onPlay(() => window.dzPlayer.control.play());
  window.view.mediaAPI.onPause(() => window.dzPlayer.control.pause());
  window.view.mediaAPI.onStop(() => window.dzPlayer.control.pause());
  window.view.mediaAPI.onToggleStatus(() =>
    window.dzPlayer.control.togglePause()
  );
  window.view.mediaAPI.onNextSong(() => window.dzPlayer.control.nextSong());
  window.view.mediaAPI.onPrevSong(() => window.dzPlayer.control.prevSong());
  window.view.mediaAPI.onSetVolume((volume) =>
    window.dzPlayer.control.setVolume(volume)
  );
  window.view.mediaAPI.onSetRepeat((repeat) =>
    window.dzPlayer.control.setRepeat(repeat)
  );
  window.view.mediaAPI.onSetShuffle((shuffle) => {
    window.dzPlayer.control.setShuffle(shuffle);
  });
  window.view.mediaAPI.onSetSeek((position, move) => {
    const currentSong = window.dzPlayer.getCurrentSong();
    if (currentSong) {
      if (move) {
        window.dzPlayer.control.seek(
          window.dzPlayer.getPosition() / parseFloat(currentSong.DURATION) +
            position
        );
      } else {
        window.dzPlayer.control.seek(position);
      }
    }
  });

  window.view.trayAPI.onAddVolume((volume) => {
    window.dzPlayer.control.setVolume(window.dzPlayer.getVolume() + volume);
  });
  window.view.trayAPI.favorite(() => favorite());
  window.view.trayAPI.onMute(() =>
    window.dzPlayer.control.mute(!window.dzPlayer.isMuted())
  );
};
