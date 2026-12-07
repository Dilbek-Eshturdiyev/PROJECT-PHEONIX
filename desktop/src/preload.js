// What the app's pages may use from the computer: that they are inside the app (no download buttons,
// no home page), the app's version, and sign-in through the system browser. Nothing else.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('phoenixDesktop', Object.freeze({
  platform: process.platform,
  version: ipcRenderer.sendSync('phoenix:version'),
  /** The local address the website should hand the Google/GitHub answer to. */
  authReturn: () => ipcRenderer.invoke('phoenix:auth-return'),
  /** Opens the Google/GitHub sign-in page in the person's own browser. */
  openAuth: url => ipcRenderer.invoke('phoenix:open-auth', String(url))
}));
