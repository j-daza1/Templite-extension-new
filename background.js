let winId = null;
 
chrome.action.onClicked.addListener(async () => {
  await openTempliteWindow();
});
 
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "jiraFetch") {
    (async () => {
      try {
        const r = await fetch(message.url, message.opts);
        const body = await r.text();
        sendResponse({ ok: r.ok, status: r.status, body });
      } catch (err) {
        sendResponse({ ok: false, status: 0, body: "", error: String((err && err.message) || err) });
      }
    })();
    return true;
  }
  if (message.action === "openTemplite") {
    openTempliteWindow(new URLSearchParams(message.payload || {}).toString());
  }
});
 
async function openTempliteWindow(params = "") {
  if (winId) {
    try {
      await chrome.windows.update(winId, { focused: true });
      if (params) {
        const [tab] = await chrome.tabs.query({ windowId: winId });
        chrome.tabs.update(tab.id, { url: `main.html?${params}` });
      }
      return;
    } catch {
      winId = null;
    }
  }
 
  const { templiteBounds } = await chrome.storage.local.get("templiteBounds");
  const createOpts = templiteBounds
    ? { url: `main.html${params ? "?" + params : ""}`, type: "popup", focused: true, ...templiteBounds }
    : { url: `main.html${params ? "?" + params : ""}`, type: "popup", focused: true, width: 750, height: 760, left: 1000, top: 100 };
 
  const win = await chrome.windows.create(createOpts);
  winId = win.id;
 
  const onRemoved = (id) => {
    if (id === winId) {
      winId = null;
      chrome.windows.onRemoved.removeListener(onRemoved);
    }
  };
  chrome.windows.onRemoved.addListener(onRemoved);
 
  const onBoundsChanged = async (id) => {
    if (id !== winId) return;
    const w = await chrome.windows.get(winId);
    if (w.state === "normal") {
      await chrome.storage.local.set({
        templiteBounds: {
          left: w.left,
          top: w.top,
          width: w.width,
          height: w.height
        }
      });
    }
  };
  chrome.windows.onBoundsChanged.addListener(onBoundsChanged);
}