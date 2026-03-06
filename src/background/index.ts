// Initialize side panel behavior
chrome.runtime.onInstalled.addListener(() => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

// Mock LLM Settings for now - will be replaced by user options
const getLlmSettings = async () => {
    const data = await chrome.storage.local.get(['llmProvider', 'apiKey', 'localEndpoint']);
    return {
        provider: data.llmProvider || 'local', // 'openai', 'anthropic', 'gemini', 'local'
        apiKey: data.apiKey || '',
        localEndpoint: data.localEndpoint || 'http://localhost:11434/api/chat' // Default Ollama
    };
};

// Auto Grouping Logic using LLM
const handleAutoGroup = async (tabs: chrome.tabs.Tab[]) => {
    const settings = await getLlmSettings();

    const tabData = tabs.map(t => ({ id: t.id, title: t.title, url: t.url }));
    const prompt = `
    You are a helpful assistant that organizes browser tabs into logical groups.
    Here is a list of tabs (JSON):
    ${JSON.stringify(tabData)}

    Please group these tabs into logical categories (e.g., "Work", "Research", "Reading").
    Keep categories broad but accurate. Return ONLY a valid JSON object in this format:
    {
      "groups": [
        { "name": "Work", "color": "blue", "tabIds": [123, 456] }, ...
      ]
    }
    Valid colors are: "grey", "blue", "red", "yellow", "green", "pink", "purple", "cyan", "orange".
  `;

    let responseJson;

    try {
        if (settings.provider === 'local') {
            // Example implementation for Local LLM (e.g. Ollama)
            const url = settings.localEndpoint as string;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'llama3', // or whatever is configured
                    messages: [{ role: 'user', content: prompt }],
                    stream: false,
                    format: 'json'
                })
            });
            const data = await res.json();
            responseJson = JSON.parse(data.message.content);
        } else {
            // Provide placeholders for OpenAI/Anthropic/Gemini APIs which need keys
            responseJson = { groups: [{ name: "AI Organized", color: "blue", tabIds: tabs.map(t => t.id) }] };
        }

        // Apply groups in Chrome
        if (responseJson && responseJson.groups) {
            for (const group of responseJson.groups) {
                if (group.tabIds && group.tabIds.length > 0) {
                    const groupId = await chrome.tabs.group({ tabIds: group.tabIds });
                    await chrome.tabGroups.update(groupId, {
                        title: group.name,
                        color: group.color as chrome.tabGroups.Color
                    });
                }
            }
        }
        return { success: true };
    } catch (err: any) {
        console.error("LLM Grouping failed", err);
        return { success: false, error: err.message };
    }
};

const handleChatCommand = async (_command: string, _allTabs: chrome.tabs.Tab[]) => {
    // Similar logic to above: send tabs + command context to LLM, expect JSON actions
    return { success: true, message: "Chat command processed (mocked)" };
};

chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    if (request.type === 'AUTO_GROUP') {
        handleAutoGroup(request.tabs).then(sendResponse);
        return true; // async response
    }
    if (request.type === 'CHAT_COMMAND') {
        handleChatCommand(request.command, request.allTabs).then(sendResponse);
        return true; // async response
    }
});
