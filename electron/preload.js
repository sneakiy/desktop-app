const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getProcesses: () => ipcRenderer.invoke('get-processes'),
  killProcess: (pid) => ipcRenderer.invoke('kill-process', pid),
  getHardware: () => ipcRenderer.invoke('get-hardware'),
  getStartup: () => ipcRenderer.invoke('get-startup'),
  removeStartup: (name) => ipcRenderer.invoke('remove-startup', name),
  getNetworkStats: () => ipcRenderer.invoke('get-network-stats'),
  cleanSystem: () => ipcRenderer.invoke('clean-system'),
  getStorage: () => ipcRenderer.invoke('get-storage'),
});
