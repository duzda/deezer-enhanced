import { ExecException, exec as execProcess } from 'child_process';
import { WebContentsView, ipcMain } from 'electron';
import { promisify } from 'util';

import {
  DOWNLOADS_DOWNLOAD,
  DOWNLOADS_FINISHED,
} from '../common/channels/downloads';
import { ExecStatus, WARNING_MESSAGES } from '../common/types/deemix';

const exec = promisify(execProcess);

const containsWarning = (stdout: string) =>
  stdout
    .split('\n')
    .some((l) => WARNING_MESSAGES.some((error) => l.endsWith(error)));

const getExecStatus = (stdout: string, stderr: string): ExecStatus => {
  if (stderr.length !== 0) {
    return 'Error';
  }

  if (containsWarning(stdout)) {
    return 'Warning';
  }

  return 'Success';
};

const download = async (url: string, toolbarView: WebContentsView) => {
  try {
    const promise = exec(`deemix ${url}`);
    promise.child.stdin?.end();

    const { stdout, stderr } = await promise;
    const execStatus = getExecStatus(stdout, stderr);

    toolbarView.webContents.send(
      DOWNLOADS_FINISHED,
      execStatus,
      url,
      stdout,
      stderr
    );
  } catch (e) {
    // oxlint-disable-next-line no-unsafe-type-assertion
    const execException = e as ExecException;
    toolbarView.webContents.send(
      DOWNLOADS_FINISHED,
      'Error',
      url,
      execException.stdout !== undefined ? execException.stdout : '',
      execException.stderr !== undefined ? execException.stderr : ''
    );
  }
};

const createDownloadHandles = (
  toolbarView: WebContentsView,
  deezerView: WebContentsView
) => {
  ipcMain.on(DOWNLOADS_DOWNLOAD, () => {
    download(deezerView.webContents.getURL(), toolbarView);
  });
};

export const initializeDownloads = (
  toolbarView: WebContentsView,
  deezerView: WebContentsView
) => {
  createDownloadHandles(toolbarView, deezerView);
};
