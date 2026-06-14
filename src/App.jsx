import React, { useState, useEffect, useMemo } from 'react';
import { Cpu, HardDrive, Clock, Activity, Monitor, List, XCircle, Search, Cpu as CpuIcon, MonitorSpeaker, Zap, Trash2, PowerOff, Wifi, Database } from 'lucide-react';
import './App.css';

function App() {
  const [sysInfo, setSysInfo] = useState({
    cpuUsage: '0.0',
    totalMem: '0.00',
    freeMem: '0.00',
    usedMem: '0.00',
    platform: 'Loading...',
    uptime: 0,
  });

  const [processes, setProcesses] = useState([]);
  const [hardware, setHardware] = useState(null);
  const [startupApps, setStartupApps] = useState([]);
  const [networkStats, setNetworkStats] = useState({ rx_sec: '0.00', tx_sec: '0.00' });
  const [storage, setStorage] = useState(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [cleaning, setCleaning] = useState(false);

  // Global SysInfo & Network Stats
  useEffect(() => {
    const isElectron = window.api && window.api.getSystemInfo;

    const fetchSysInfo = async () => {
      if (isElectron) {
        const info = await window.api.getSystemInfo();
        setSysInfo(info);
      }
    };
    
    const fetchNetStats = async () => {
      if (window.api && window.api.getNetworkStats) {
        const net = await window.api.getNetworkStats();
        setNetworkStats(net);
      }
    };

    fetchSysInfo();
    fetchNetStats();
    
    const interval = setInterval(() => {
      fetchSysInfo();
      fetchNetStats();
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Processes Tab
  useEffect(() => {
    if (activeTab !== 'processes') return;
    const fetchProcesses = async () => {
      if (window.api && window.api.getProcesses) {
        const procs = await window.api.getProcesses();
        setProcesses(procs);
      }
    };
    fetchProcesses();
    const procInterval = setInterval(fetchProcesses, 3000);
    return () => clearInterval(procInterval);
  }, [activeTab]);

  // Hardware Tab
  useEffect(() => {
    if (activeTab !== 'hardware') return;
    const fetchHardware = async () => {
      if (window.api && window.api.getHardware) {
        const hw = await window.api.getHardware();
        setHardware(hw);
      }
    };
    if (!hardware) fetchHardware();
    const hwInterval = setInterval(fetchHardware, 5000); // refresh temps
    return () => clearInterval(hwInterval);
  }, [activeTab]);

  // Optimization Tab
  useEffect(() => {
    if (activeTab !== 'optimization') return;
    const fetchStartup = async () => {
      if (window.api && window.api.getStartup) {
        const apps = await window.api.getStartup();
        setStartupApps(apps);
      }
    };
    fetchStartup();
  }, [activeTab]);

  // Storage Tab
  useEffect(() => {
    if (activeTab !== 'storage') return;
    const fetchStorage = async () => {
      if (window.api && window.api.getStorage) {
        const str = await window.api.getStorage();
        setStorage(str);
      }
    };
    if (!storage) fetchStorage();
  }, [activeTab, storage]);

  const killProcess = async (pid) => {
    if (window.api && window.api.killProcess) {
      const result = await window.api.killProcess(pid);
      if (result.success) {
        setProcesses(prev => prev.filter(p => p.pid !== pid));
      } else {
        alert("Impossible de fermer le processus : " + result.error);
      }
    }
  };

  const removeStartup = async (name) => {
    if (window.api && window.api.removeStartup) {
      const result = await window.api.removeStartup(name);
      if (result.success) {
        setStartupApps(prev => prev.filter(a => a.name !== name));
      } else {
        alert("Impossible de désactiver le démarrage : " + result.error);
      }
    }
  };

  const cleanSystem = async () => {
    if (window.api && window.api.cleanSystem) {
      setCleaning(true);
      await window.api.cleanSystem();
      setTimeout(() => {
        setCleaning(false);
        alert("Nettoyage terminé ! Fichiers temporaires et corbeille vidés.");
      }, 1500);
    }
  };

  const formatUptime = (seconds) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${d}j ${h}h ${m}m`;
  };

  const filteredProcesses = useMemo(() => {
    if (!searchQuery) return processes;
    const lowerQuery = searchQuery.toLowerCase();
    return processes.filter(p => 
      p.name.toLowerCase().includes(lowerQuery) || p.pid.includes(lowerQuery) || (p.user && p.user.toLowerCase().includes(lowerQuery))
    );
  }, [processes, searchQuery]);

  const cpuNum = parseFloat(sysInfo.cpuUsage);
  const memPercent = (parseFloat(sysInfo.usedMem) / parseFloat(sysInfo.totalMem)) * 100 || 0;

  const getProgressColor = (percent) => {
    if (percent > 85) return 'danger';
    if (percent > 60) return 'warning';
    return '';
  };

  return (
    <>
      <div className="titlebar-drag-region"></div>
      <div className="app-container">
        <header className="header">
          <h1>
            <Activity size={28} color="#00f2fe" />
            <span>Aura</span> Dashboard
          </h1>
          
          <div className="nav-tabs no-drag">
            <button className={`tab-btn ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
              <Monitor size={16} /> Vue Globale
            </button>
            <button className={`tab-btn ${activeTab === 'processes' ? 'active' : ''}`} onClick={() => setActiveTab('processes')}>
              <List size={16} /> Tâches
            </button>
            <button className={`tab-btn ${activeTab === 'hardware' ? 'active' : ''}`} onClick={() => setActiveTab('hardware')}>
              <CpuIcon size={16} /> Matériel
            </button>
            <button className={`tab-btn ${activeTab === 'storage' ? 'active' : ''}`} onClick={() => setActiveTab('storage')}>
              <Database size={16} /> Stockage
            </button>
            <button className={`tab-btn ${activeTab === 'optimization' ? 'active' : ''}`} onClick={() => setActiveTab('optimization')}>
              <Zap size={16} /> Optimisation
            </button>
          </div>
        </header>

        {activeTab === 'dashboard' && (
          <div className="grid-dashboard fade-in">
            <div className="card glass-panel">
              <div className="card-header"><Cpu size={20} /> Processeur (CPU)</div>
              <div className="card-body">
                <div className="value">{sysInfo.cpuUsage}%</div>
                <div className="sub-value">Utilisation globale</div>
              </div>
              <div className="progress-bar-bg">
                <div className={`progress-bar-fill ${getProgressColor(cpuNum)}`} style={{ width: `${cpuNum}%` }}></div>
              </div>
            </div>

            <div className="card glass-panel">
              <div className="card-header"><HardDrive size={20} /> Mémoire (RAM)</div>
              <div className="card-body">
                <div className="value">{sysInfo.usedMem} GB</div>
                <div className="sub-value">sur {sysInfo.totalMem} GB ({memPercent.toFixed(1)}%)</div>
              </div>
              <div className="progress-bar-bg">
                <div className={`progress-bar-fill ${getProgressColor(memPercent)}`} style={{ width: `${memPercent}%` }}></div>
              </div>
            </div>

            <div className="card glass-panel">
              <div className="card-header"><Wifi size={20} /> Débit Internet (En direct)</div>
              <div className="card-body" style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%' }}>
                <div style={{ textAlign: 'center' }}>
                  <div className="sub-value" style={{ color: '#4facfe', marginBottom: '5px' }}>Téléchargement</div>
                  <div className="value" style={{ fontSize: '1.4rem' }}>{networkStats.rx_sec}</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div className="sub-value" style={{ color: '#f093fb', marginBottom: '5px' }}>Envoi</div>
                  <div className="value" style={{ fontSize: '1.4rem' }}>{networkStats.tx_sec}</div>
                </div>
              </div>
            </div>

            <div className="card glass-panel">
              <div className="card-header"><Clock size={20} /> Temps d'activité</div>
              <div className="card-body" style={{ alignItems: 'center' }}>
                <div className="value" style={{ fontSize: '1.5rem' }}>{formatUptime(sysInfo.uptime)}</div>
                <div className="sub-value">Depuis le dernier redémarrage</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'hardware' && (
          <div className="grid-dashboard fade-in" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {!hardware ? (
              <div style={{ gridColumn: 'span 2', textAlign: 'center', color: '#808090', padding: '40px' }}>
                Analyse des composants physiques en cours...
              </div>
            ) : (
              <>
                <div className="card glass-panel">
                  <div className="card-header"><Cpu size={20} /> Processeur (CPU)</div>
                  <div className="card-body" style={{ alignItems: 'flex-start', paddingLeft: '20px' }}>
                    <div className="value" style={{ fontSize: '1.2rem' }}>{hardware.cpu.manufacturer} {hardware.cpu.brand}</div>
                    <div className="sub-value">Fréquence: {hardware.cpu.speed}</div>
                    <div className="sub-value">Coeurs Physiques: {hardware.cpu.cores} | Threads: {hardware.cpu.threads}</div>
                  </div>
                </div>

                <div className="card glass-panel">
                  <div className="card-header"><MonitorSpeaker size={20} /> Carte(s) Graphique(s) (GPU)</div>
                  <div className="card-body" style={{ alignItems: 'flex-start', paddingLeft: '20px' }}>
                    {hardware.gpu.map((g, i) => (
                      <div key={i} style={{ marginBottom: '10px' }}>
                        <div className="value" style={{ fontSize: '1.2rem' }}>{g.vendor} {g.model}</div>
                        <div className="sub-value">VRAM: {g.vram}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card glass-panel">
                  <div className="card-header"><HardDrive size={20} /> Mémoire (RAM)</div>
                  <div className="card-body" style={{ alignItems: 'flex-start', paddingLeft: '20px' }}>
                    {hardware.ram.map((m, i) => (
                      <div key={i} style={{ marginBottom: '10px' }}>
                        <div className="value" style={{ fontSize: '1.2rem' }}>Barrette {i+1}: {m.capacity}</div>
                        <div className="sub-value">Marque: {m.manufacturer} | {m.type} @ {m.clockSpeed}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card glass-panel">
                  <div className="card-header"><Activity size={20} /> Carte Mère</div>
                  <div className="card-body" style={{ alignItems: 'flex-start', paddingLeft: '20px' }}>
                    <div className="value" style={{ fontSize: '1.2rem' }}>{hardware.motherboard.manufacturer}</div>
                    <div className="sub-value">Modèle: {hardware.motherboard.model}</div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'storage' && (
          <div className="grid-dashboard fade-in" style={{ gridTemplateColumns: '1fr' }}>
            {!storage ? (
              <div style={{ textAlign: 'center', color: '#808090', padding: '40px' }}>
                Analyse des disques de stockage en cours...
              </div>
            ) : (
              <>
                <h3 style={{ margin: 0, color: '#fff', fontSize: '1.2rem', padding: '10px' }}>Partitions de Stockage</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                  {storage.disks.map((d, i) => (
                    <div key={i} className="card glass-panel">
                      <div className="card-header"><Database size={20} /> Disque {d.mount} ({d.type})</div>
                      <div className="card-body" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                          <span style={{ color: '#a0a0b0' }}>Libre: {d.free} GB</span>
                          <span style={{ color: '#fff' }}>Total: {d.size} GB</span>
                        </div>
                        <div className="progress-bar-bg" style={{ position: 'relative', height: '12px', marginBottom: '10px' }}>
                          <div className={`progress-bar-fill ${getProgressColor(parseFloat(d.usePercent))}`} style={{ width: `${d.usePercent}%`, height: '100%' }}></div>
                        </div>
                        <div className="sub-value" style={{ textAlign: 'right' }}>Utilisé à {d.usePercent}%</div>
                      </div>
                    </div>
                  ))}
                </div>

                <h3 style={{ margin: '20px 0 0 0', color: '#fff', fontSize: '1.2rem', padding: '10px' }}>Disques Physiques (Matériel)</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
                  {storage.layout.map((l, i) => (
                    <div key={i} className="card glass-panel">
                      <div className="card-header"><HardDrive size={20} /> {l.name}</div>
                      <div className="card-body" style={{ alignItems: 'flex-start', paddingLeft: '20px' }}>
                        <div className="value" style={{ fontSize: '1.1rem' }}>{l.vendor || 'Disque Générique'}</div>
                        <div className="sub-value">Type: {l.type}</div>
                        <div className="sub-value">Capacité Brute: {l.size} GB</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'optimization' && (
          <div className="fade-in no-drag" style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
            <div className="card glass-panel" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '20px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#fff', fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Trash2 size={24} color="#f093fb" /> Nettoyage Express
                </h3>
                <p style={{ margin: '5px 0 0 0', color: '#a0a0b0', fontSize: '0.9rem' }}>
                  Vide instantanément le cache Windows, les fichiers temporaires et la corbeille pour libérer de l'espace.
                </p>
              </div>
              <button 
                className="tab-btn active" 
                style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)', border: 'none', color: '#fff', fontWeight: 'bold', padding: '10px 20px' }}
                onClick={cleanSystem}
                disabled={cleaning}
              >
                {cleaning ? "Nettoyage..." : "BOOST MAINTENANT"}
              </button>
            </div>

            <div className="processes-container glass-panel" style={{ flex: 1 }}>
              <div className="search-bar-container" style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', padding: '16px 24px' }}>
                <h3 style={{ margin: 0, color: '#fff', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <PowerOff size={20} color="#00f2fe" /> Applications au Démarrage ({startupApps.length})
                </h3>
              </div>
              <div className="processes-header advanced" style={{ gridTemplateColumns: '1fr 3fr 100px' }}>
                <div>Nom</div>
                <div>Chemin d'accès</div>
                <div>Action</div>
              </div>
              <div className="processes-list">
                {startupApps.map((app, index) => (
                  <div key={index} className="process-row advanced" style={{ gridTemplateColumns: '1fr 3fr 100px' }}>
                    <div className="proc-name">{app.name}</div>
                    <div className="proc-user" style={{ fontSize: '11px' }}>{app.path}</div>
                    <div className="proc-action">
                      <button className="kill-btn" onClick={() => removeStartup(app.name)} title="Désactiver">
                        Désactiver
                      </button>
                    </div>
                  </div>
                ))}
                {startupApps.length === 0 && (
                  <div style={{ padding: '20px', textAlign: 'center', color: '#808090' }}>
                    Aucune application superflue détectée au démarrage.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'processes' && (
          <div className="processes-container glass-panel fade-in no-drag">
            <div className="search-bar-container">
              <Search size={18} color="#a0a0b0" />
              <input type="text" className="search-input" placeholder="Rechercher un processus..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
              <div className="process-count">{filteredProcesses.length} processus trouvés</div>
            </div>
            
            <div className="processes-header advanced">
              <div>Nom du processus</div><div>PID</div><div>Utilisateur</div><div>Statut</div><div>Mémoire (MB)</div><div>Action</div>
            </div>
            <div className="processes-list">
              {filteredProcesses.map((proc, index) => (
                <div key={`${proc.pid}-${index}`} className="process-row advanced">
                  <div className="proc-name">{proc.name}</div>
                  <div className="proc-pid">{proc.pid}</div>
                  <div className="proc-user" title={proc.user}>{proc.user && proc.user.split('\\').pop() || '-'}</div>
                  <div className="proc-status">{proc.status === 'Running' ? 'En cours' : proc.status || '-'}</div>
                  <div className="proc-mem">{proc.mem}</div>
                  <div className="proc-action">
                    <button className="kill-btn" onClick={() => killProcess(proc.pid)}><XCircle size={18} /></button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default App;
