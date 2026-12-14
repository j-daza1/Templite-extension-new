const tokenInput = document.getElementById('token');
 
chrome.storage.sync.get(['jiraToken'], ({ jiraToken }) => {
  if (jiraToken) tokenInput.value = jiraToken;
});
 
document.getElementById('save').onclick = () => {
chrome.storage.sync.set({ jiraToken: tokenInput.value || '' }, () => alert('Saved!'));
};