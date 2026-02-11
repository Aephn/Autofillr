(function () {
  const form = document.getElementById('credForm');
  const usernameInput = document.getElementById('username');
  const passwordInput = document.getElementById('password');
  const loadBtn = document.getElementById('load');
  const saveBtn = document.getElementById('save');
  const fillBtn = document.getElementById('fill');
  const clearBtn = document.getElementById('clear');
  const fillStatus = document.getElementById('fillStatus');
  const passwordStatusTag = document.getElementById('passwordStatusTag');
  const passwordStatusLabel = passwordStatusTag.querySelector('.label');
  const themeToggle = document.getElementById('themeToggle');

  const STORAGE_KEYS = { username: 'jobapp_username', password: 'jobapp_password', theme: 'jobapp_theme' };

  function setFillStatus(text, isError) {
    fillStatus.textContent = text || '';
    fillStatus.classList.toggle('error', !!isError);
  }

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    themeToggle.setAttribute('aria-label', next === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }

  function initTheme() {
    chrome.storage.local.get([STORAGE_KEYS.theme], function (result) {
      applyTheme(result[STORAGE_KEYS.theme] || 'light');
    });
  }

  themeToggle.addEventListener('click', function () {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    chrome.storage.local.set({ [STORAGE_KEYS.theme]: next });
  });

  function updatePasswordStatusTag(hasPassword) {
    if (hasPassword) {
      passwordStatusTag.classList.remove('not-saved');
      passwordStatusTag.classList.add('saved');
      passwordStatusLabel.textContent = 'Password saved';
    } else {
      passwordStatusTag.classList.remove('saved');
      passwordStatusTag.classList.add('not-saved');
      passwordStatusLabel.textContent = 'No password';
    }
  }

  function updateFillButtonState() {
    chrome.storage.session.get([STORAGE_KEYS.username, STORAGE_KEYS.password], function (result) {
      const hasStored = !!(result[STORAGE_KEYS.username] || result[STORAGE_KEYS.password]);
      fillBtn.disabled = !hasStored;
      updatePasswordStatusTag(hasStored);
    });
  }

  function loadStored() {
    chrome.storage.session.get([STORAGE_KEYS.username, STORAGE_KEYS.password], function (result) {
      if (result[STORAGE_KEYS.username]) usernameInput.value = result[STORAGE_KEYS.username];
      if (result[STORAGE_KEYS.password]) passwordInput.value = result[STORAGE_KEYS.password];
      const hasStored = !!(result[STORAGE_KEYS.username] || result[STORAGE_KEYS.password]);
      fillBtn.disabled = !hasStored;
      updatePasswordStatusTag(hasStored);
    });
  }

  loadBtn.addEventListener('click', function () {
    setFillStatus('');
    loadStored();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    chrome.storage.session.set(
      { [STORAGE_KEYS.username]: username, [STORAGE_KEYS.password]: password },
      function () {
        saveBtn.textContent = 'Saved';
        saveBtn.disabled = false;
        updatePasswordStatusTag(!!(username || password));
        setTimeout(function () {
          saveBtn.textContent = 'Save';
        }, 1500);
      }
    );
  });

  fillBtn.addEventListener('click', function () {
    setFillStatus('');
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      if (!tabs[0]) {
        setFillStatus('No tab found.', true);
        return;
      }
      if (!tabs[0].url || !tabs[0].url.startsWith('https://')) {
        setFillStatus('Open an HTTPS page first.', true);
        return;
      }
      fillBtn.disabled = true;
      fillBtn.textContent = 'Filling…';
      chrome.tabs.sendMessage(tabs[0].id, { action: 'fill' }, function (response) {
        fillBtn.disabled = false;
        fillBtn.textContent = 'Fill';
        if (chrome.runtime.lastError) {
          setFillStatus('Reload the page and try again.', true);
          return;
        }
        if (response && response.filled) {
          setFillStatus('Filled.');
        } else {
          setFillStatus('No login fields found on this page.', true);
        }
      });
    });
  });

  clearBtn.addEventListener('click', function () {
    chrome.storage.session.clear(function () {
      usernameInput.value = '';
      passwordInput.value = '';
      setFillStatus('');
      fillBtn.disabled = true;
      updatePasswordStatusTag(false);
    });
  });

  initTheme();
  updateFillButtonState();
})();
