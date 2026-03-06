import { useState, useEffect } from 'react';
import { Search, Settings, Sparkles, X, ChevronRight, ChevronDown, Layers } from 'lucide-react';

interface TabGroupData {
  id: number;
  title: string;
  color: string;
  tabs: chrome.tabs.Tab[];
}

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Record<number, boolean>>({});
  const [chatMessage, setChatMessage] = useState('');

  const [groupedTabs, setGroupedTabs] = useState<TabGroupData[]>([]);
  const [ungroupedTabs, setUngroupedTabs] = useState<chrome.tabs.Tab[]>([]);

  // Convert Chrome color string to CSS color
  const getChromeColor = (color: string) => {
    const map: Record<string, string> = {
      grey: 'var(--text-muted)', blue: 'var(--group-blue)',
      red: 'var(--group-red)', yellow: 'var(--group-yellow)',
      green: 'var(--group-green)', pink: 'var(--accent-primary)',
      purple: 'var(--accent-secondary)', cyan: 'hsl(190, 80%, 50%)',
      orange: 'hsl(30, 90%, 55%)'
    };
    return map[color] || map.grey;
  };

  const loadTabs = async () => {
    if (typeof chrome === 'undefined' || !chrome.tabs) return;

    const tabs = await chrome.tabs.query({ currentWindow: true });
    const groups = await chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT });

    const grouped: Record<number, TabGroupData> = {};
    const ungrouped: chrome.tabs.Tab[] = [];

    // Initialize groups
    groups.forEach(g => {
      grouped[g.id] = {
        id: g.id,
        title: g.title || 'Unknown Group',
        color: getChromeColor(g.color),
        tabs: []
      };
      // Auto-expand new groups
      if (expandedGroups[g.id] === undefined) {
        setExpandedGroups(prev => ({ ...prev, [g.id]: true }));
      }
    });

    // Assign tabs
    tabs.forEach(tab => {
      if (tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE && grouped[tab.groupId]) {
        grouped[tab.groupId].tabs.push(tab);
      } else {
        ungrouped.push(tab);
      }
    });

    setGroupedTabs(Object.values(grouped));
    setUngroupedTabs(ungrouped);
  };

  useEffect(() => {
    loadTabs();

    if (typeof chrome !== 'undefined' && chrome.tabs) {
      const handleTabEvt = () => loadTabs();
      chrome.tabs.onUpdated.addListener(handleTabEvt);
      chrome.tabs.onCreated.addListener(handleTabEvt);
      chrome.tabs.onRemoved.addListener(handleTabEvt);
      chrome.tabs.onMoved.addListener(handleTabEvt);
      chrome.tabGroups.onUpdated.addListener(handleTabEvt);
      chrome.tabGroups.onCreated.addListener(handleTabEvt);
      chrome.tabGroups.onRemoved.addListener(handleTabEvt);

      return () => {
        chrome.tabs.onUpdated.removeListener(handleTabEvt);
        chrome.tabs.onCreated.removeListener(handleTabEvt);
        chrome.tabs.onRemoved.removeListener(handleTabEvt);
        chrome.tabs.onMoved.removeListener(handleTabEvt);
        chrome.tabGroups.onUpdated.removeListener(handleTabEvt);
        chrome.tabGroups.onCreated.removeListener(handleTabEvt);
        chrome.tabGroups.onRemoved.removeListener(handleTabEvt);
      };
    }
  }, []);

  const toggleGroup = (id: number) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const closeTab = (tabId?: number) => {
    if (tabId && chrome?.tabs) chrome.tabs.remove(tabId);
  };

  const focusTab = (tabId?: number) => {
    if (tabId && chrome?.tabs) chrome.tabs.update(tabId, { active: true });
  };

  const handleAutoGroup = async () => {
    if (!chrome?.runtime) return;
    try {
      // Just visually indicate loading by maybe a console log for now
      console.log('Requesting auto group...');
      await chrome.runtime.sendMessage({ type: 'AUTO_GROUP', tabs: ungroupedTabs });
    } catch (err) {
      console.error(err);
    }
  };

  const submitChat = async () => {
    if (!chatMessage || !chrome?.runtime) return;
    const allTabs = [...ungroupedTabs, ...groupedTabs.flatMap(g => g.tabs)];
    try {
      await chrome.runtime.sendMessage({ type: 'CHAT_COMMAND', command: chatMessage, allTabs });
      setChatMessage('');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="app-container">
      {/* Header */}
      <header className="panel-header glass-panel" style={{ borderRadius: 0, borderTop: 'none', borderLeft: 'none', borderRight: 'none' }}>
        <div className="flex-row" style={{ display: 'flex', gap: '12px', width: '100%', alignItems: 'center' }}>
          <div className="search-wrapper" style={{ flex: 1, position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="glass-input"
              placeholder="Search tabs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '32px' }}
            />
          </div>
          <button className="glass-button" aria-label="Settings" onClick={() => chrome?.runtime?.openOptionsPage()}>
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="panel-content">
        <div className="actions-bar" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Layers size={16} /> Open Tabs
          </h2>
          <button className="glass-button primary" onClick={handleAutoGroup} style={{ padding: '4px 12px', fontSize: '13px' }}>
            <Sparkles size={14} /> Auto Group
          </button>
        </div>

        <div className="tab-tree-container">
          {groupedTabs.map(group => (
            <div key={group.id} className="tab-group" style={{ marginBottom: '12px' }}>
              <div
                className="group-header"
                onClick={() => toggleGroup(group.id)}
                style={{
                  display: 'flex', alignItems: 'center', padding: '8px',
                  borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                  transition: 'background 0.2s',
                  background: 'rgba(255, 255, 255, 0.03)'
                }}
              >
                {expandedGroups[group.id] ? <ChevronDown size={14} color="var(--text-muted)" /> : <ChevronRight size={14} color="var(--text-muted)" />}
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: group.color, margin: '0 8px' }}></div>
                <span style={{ fontWeight: 500, fontSize: '14px', flex: 1 }}>{group.title}</span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)', background: 'rgba(0,0,0,0.3)', padding: '2px 6px', borderRadius: '10px' }}>
                  {group.tabs.length}
                </span>
              </div>

              {expandedGroups[group.id] && (
                <div className="group-children" style={{ paddingLeft: '24px', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {group.tabs.map(tab => (
                    <div key={tab.id} className="tab-item" onClick={() => focusTab(tab.id)} style={{
                      padding: '8px', borderRadius: 'var(--radius-sm)',
                      display: 'flex', alignItems: 'center', gap: '8px',
                      cursor: 'pointer', background: tab.active ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)',
                      border: tab.active ? `1px solid ${group.color}` : '1px solid transparent'
                    }}>
                      <img src={tab.favIconUrl || `https://www.google.com/s2/favicons?domain=${new URL(tab.url || 'http://localhost').hostname}&sz=32`} style={{ width: '16px', height: '16px' }} alt="" />
                      <span style={{ fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                        {tab.title}
                      </span>
                      <X size={14} color="var(--text-muted)" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          <div className="ungrouped-divider" style={{ height: '1px', background: 'var(--glass-border)', margin: '16px 0' }}></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {ungroupedTabs.map(tab => (
              <div key={tab.id} className="tab-item" onClick={() => focusTab(tab.id)} style={{
                padding: '8px', borderRadius: 'var(--radius-sm)',
                display: 'flex', alignItems: 'center', gap: '8px',
                cursor: 'pointer', background: tab.active ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)',
                border: tab.active ? '1px solid var(--glass-border)' : '1px solid transparent'
              }}>
                <img src={tab.favIconUrl || `https://www.google.com/s2/favicons?domain=${new URL(tab.url || 'http://localhost').hostname}&sz=32`} style={{ width: '16px', height: '16px' }} alt="" />
                <span style={{ fontSize: '13px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                  {tab.title}
                </span>
                <X size={14} color="var(--text-muted)" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }} />
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Chat Footer */}
      <footer className="panel-footer">
        <div className="chat-container">
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              type="text"
              className="glass-input"
              placeholder="Ask AI to reorganize..."
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitChat();
              }}
              style={{ flex: 1 }}
            />
            <button className="glass-button primary" onClick={submitChat} style={{ padding: '8px 12px' }} aria-label="Send">
              <Sparkles size={16} />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
