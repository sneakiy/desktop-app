import { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } from 'electron';
import si from 'systeminformation';
import NetworkSpeed from 'network-speed';
import path from 'path';
import { fileURLToPath } from 'url';
import osUtils from 'os-utils';
import os from 'os';
import { exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let tray;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: 'rgba(0,0,0,0)',
      symbolColor: '#ffffff',
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    transparent: true,
    backgroundColor: '#00000000',
  });

  mainWindow.loadURL('http://localhost:5173');

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  // Correction du crash Tray: on utilise une image native vide plutôt que l'exécutable
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Afficher Aura', click: () => {
        if (mainWindow) {
          mainWindow.show();
        } else {
          createWindow();
        }
    }},
    { type: 'separator' },
    { label: 'Quitter', click: () => {
        app.isQuiting = true;
        app.quit();
    }}
  ]);
  tray.setToolTip('Aura Dashboard');
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow) {
      mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show();
    } else {
      createWindow();
    }
  });
}

app.whenReady().then(() => {
  createWindow();

  ipcMain.handle('get-system-info', async () => {
    try {
      const load = await si.currentLoad();
      return {
        cpuUsage: load.currentLoad.toFixed(1),
        totalMem: (os.totalmem() / 1024 / 1024 / 1024).toFixed(2),
        freeMem: (os.freemem() / 1024 / 1024 / 1024).toFixed(2),
        usedMem: ((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024).toFixed(2),
        platform: os.platform(),
        uptime: os.uptime(),
      };
    } catch (e) {
      return null;
    }
  });

  ipcMain.handle('get-processes', async () => {
    return new Promise((resolve, reject) => {
      exec('tasklist /V /FO CSV /NH', { maxBuffer: 1024 * 1024 * 5 }, (error, stdout) => {
        if (error) {
          console.error(`Erreur d'exécution tasklist: ${error.message}`);
          resolve([]);
          return;
        }
        
        const processes = [];
        const lines = stdout.split('\n');
        
        lines.forEach((line) => {
          if (!line) return;
          const parts = line.split('","');
          if (parts.length >= 8) {
            const name = parts[0].replace('"', '');
            const pid = parts[1];
            const memStr = parts[4].replace('"', '').replace(/[^0-9]/g, '');
            const memKB = parseInt(memStr, 10);
            const status = parts[5];
            const user = parts[6].replace('"', '');
            
            processes.push({
              name,
              pid,
              status,
              user,
              mem: memKB ? (memKB / 1024).toFixed(1) : '0'
            });
          }
        });

        processes.sort((a, b) => parseFloat(b.mem) - parseFloat(a.mem));
        resolve(processes);
      });
    });
  });

  ipcMain.handle('kill-process', async (event, pid) => {
    return new Promise((resolve) => {
      exec(`taskkill /F /PID ${pid}`, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, error: stderr || error.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  });

  ipcMain.handle('get-hardware', async () => {
    try {
      const cpu = await si.cpu();
      const temps = await si.cpuTemperature();
      const graphics = await si.graphics();
      const mem = await si.memLayout();
      const baseboard = await si.baseboard();
      
      return {
        cpu: {
          manufacturer: cpu.manufacturer,
          brand: cpu.brand,
          cores: cpu.physicalCores,
          threads: cpu.cores,
          speed: cpu.speed + ' GHz',
          temperature: temps.main ? temps.main + ' °C' : 'N/A'
        },
        gpu: graphics.controllers.map(g => ({
          vendor: g.vendor,
          model: g.model,
          vram: g.vram ? g.vram + ' MB' : 'Partagée',
          temperature: g.temperatureCurrent ? g.temperatureCurrent + ' °C' : 'N/A'
        })),
        ram: mem.map(m => ({
          manufacturer: m.manufacturer || 'Inconnue',
          capacity: (m.size / 1024 / 1024 / 1024).toFixed(0) + ' GB',
          type: m.type,
          clockSpeed: m.clockSpeed ? m.clockSpeed + ' MHz' : 'Inconnue'
        })),
        motherboard: {
          manufacturer: baseboard.manufacturer,
          model: baseboard.model
        }
      };
    } catch (error) {
      console.error('Error fetching hardware info:', error);
      return null;
    }
  });

  ipcMain.handle('get-startup', async () => {
    return new Promise((resolve) => {
      exec('reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', (err, stdout) => {
        const apps = [];
        if (!err && stdout) {
          const lines = stdout.split('\n');
          for (let i = 2; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line) {
              const parts = line.split('    ');
              if (parts.length >= 3) {
                apps.push({ name: parts[0].trim(), path: parts[2].trim(), scope: 'User' });
              }
            }
          }
        }
        resolve(apps);
      });
    });
  });

  ipcMain.handle('remove-startup', async (event, name) => {
    return new Promise((resolve) => {
      exec(`reg delete "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "${name}" /f`, (err) => {
        if (err) {
          resolve({ success: false, error: err.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  });

  ipcMain.handle('get-network-stats', async () => {
    try {
      const net = await si.networkStats();
      if (net && net.length > 0) {
        let rxTotal = 0;
        let txTotal = 0;
        net.forEach(n => {
          rxTotal += Math.abs(n.rx_sec || 0);
          txTotal += Math.abs(n.tx_sec || 0);
        });
        
        const formatSpeed = (bytes) => {
          if (bytes > 1024 * 1024) return (bytes / 1024 / 1024).toFixed(2) + ' MB/s';
          return (bytes / 1024).toFixed(1) + ' KB/s';
        };

        return {
          rx_sec: formatSpeed(rxTotal),
          tx_sec: formatSpeed(txTotal)
        };
      }
      return { rx_sec: '0.0 KB/s', tx_sec: '0.0 KB/s' };
    } catch (e) {
      return { rx_sec: '0.0 KB/s', tx_sec: '0.0 KB/s' };
    }
  });

  ipcMain.handle('clean-system', async () => {
    return new Promise((resolve) => {
      exec('powershell.exe -Command "Clear-RecycleBin -Force" && del /q /f /s %TEMP%\\*', (err) => {
        resolve({ success: true });
      });
    });
  });

  ipcMain.handle('get-storage', async () => {
    try {
      const fsSize = await si.fsSize();
      const diskLayout = await si.diskLayout();
      
      const disks = fsSize.map(fs => {
        return {
          fs: fs.fs,
          type: fs.type,
          size: (fs.size / 1024 / 1024 / 1024).toFixed(1), // GB
          used: (fs.used / 1024 / 1024 / 1024).toFixed(1), // GB
          free: ((fs.size - fs.used) / 1024 / 1024 / 1024).toFixed(1), // GB
          usePercent: fs.use.toFixed(1),
          mount: fs.mount
        };
      });
      return { 
        disks, 
        layout: diskLayout.map(d => ({ 
          name: d.name, 
          type: d.type, 
          vendor: d.vendor, 
          size: (d.size / 1024 / 1024 / 1024).toFixed(1),
          temperature: d.temperature ? d.temperature + ' °C' : 'N/A'
        })) 
      };
    } catch (error) {
      console.error('Error fetching storage:', error);
      return { disks: [], layout: [] };
    }
  });


  try {
    createTray();
  } catch (e) {
    console.error("Impossible de créer le Tray:", e);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
