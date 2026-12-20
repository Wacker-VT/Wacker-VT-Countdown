'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  init: () => ipcRenderer.invoke('init'),
  cmd: (name, arg) => ipcRenderer.invoke('cmd', name, arg),
  saveSettings: partial => ipcRenderer.invoke('saveSettings', partial),
  addSound: () => ipcRenderer.invoke('addSound'),
  removeSound: id => ipcRenderer.invoke('removeSound', id),
  checkUpdate: () => ipcRenderer.invoke('checkUpdate'),
  openReleases: () => ipcRenderer.invoke('openReleases'),
  openChromiumLicenses: () => ipcRenderer.invoke('openChromiumLicenses'),
  onState: cb => ipcRenderer.on('state', (_e, v) => cb(v)),
  onSettings: cb => ipcRenderer.on('settings', (_e, v) => cb(v)),
  onToast: cb => ipcRenderer.on('toast', (_e, v) => cb(v)),
  onSound: cb => ipcRenderer.on('sound', (_e, v) => cb(v)),
  onStatus: cb => ipcRenderer.on('status', (_e, v) => cb(v)),
  onDisplays: cb => ipcRenderer.on('displays', (_e, v) => cb(v)),
});
