(function () {
  // Fill runs only when the user clicks Fill in the popup (message "fill"). Never on page load.
  const STORAGE_KEYS = { username: 'jobapp_username', password: 'jobapp_password' };
  const OBSERVER_WINDOW_MS = 8000;
  const PASSWORD_ATTRS = ['name', 'id', 'placeholder', 'aria-label', 'autocomplete'];
  const USERNAME_ATTRS = ['name', 'id', 'placeholder', 'aria-label', 'autocomplete'];
  const USERNAME_KEYWORDS = ['user', 'email', 'login', 'account'];

  function hasPasswordHint(el) {
    if (!el) return false;
    if (el.type === 'password') return true;
    if (el.nodeName && el.nodeName.toLowerCase() === 'input' && (el.type === 'hidden' || el.disabled || el.readOnly)) return false;
    const v = (s) => (s || '').toLowerCase();
    for (const attr of PASSWORD_ATTRS) {
      const val = el.getAttribute(attr);
      if (val && v(val).includes('password')) return true;
    }
    return false;
  }

  function hasUsernameHint(el) {
    if (!el) return false;
    if (el.nodeName && el.nodeName.toLowerCase() === 'input') {
      if (el.type === 'hidden' || el.disabled || el.readOnly) return false;
      const type = (el.type || 'text').toLowerCase();
      if (type !== 'text' && type !== 'email' && type !== '') return false;
    }
    const v = (s) => (s || '').toLowerCase();
    const ac = v(el.getAttribute('autocomplete') || '');
    if (ac === 'username' || ac === 'email') return true;
    for (const attr of USERNAME_ATTRS) {
      const val = el.getAttribute(attr);
      if (!val) continue;
      const lower = v(val);
      for (const kw of USERNAME_KEYWORDS) {
        if (lower.includes(kw)) return true;
      }
    }
    return false;
  }

  function hasHiddenAncestor(el) {
    let node = el && el.parentElement;
    while (node) {
      if (node.hasAttribute && (node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true')) return true;
      node = node.parentElement;
    }
    return false;
  }

  function isVisibleFocusable(el) {
    if (!el || !el.getBoundingClientRect) return false;
    if (el.hasAttribute && el.hasAttribute('hidden')) return false;
    if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
    if (hasHiddenAncestor(el)) return false;
    if (el.nodeName && el.nodeName.toLowerCase() === 'input' && (el.type || '').toLowerCase() === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (rect.right <= 0 || rect.left >= vw || rect.bottom <= 0 || rect.top >= vh) return false;
    const style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none') return false;
    const opacity = parseFloat(style.opacity);
    if (isNaN(opacity) || opacity < 0.1) return false;
    return true;
  }

  function collectElements(root, selector) {
    const list = [];
    try {
      list.push(...root.querySelectorAll(selector));
    } catch (_) {}
    return list;
  }

  function findPasswordInRoot(root) {
    const all = findAllPasswordInRoot(root);
    return all.length ? all[0] : null;
  }

  function findAllPasswordInRoot(root) {
    const out = [];
    let candidates = collectElements(root, 'input[type="password"]');
    if (candidates.length) {
      const visible = candidates.filter(isVisibleFocusable);
      (visible.length ? visible : candidates).forEach((el) => out.push(el));
      return out;
    }
    const allInputs = collectElements(root, 'input');
    for (const el of allInputs) {
      if (hasPasswordHint(el) && isVisibleFocusable(el)) out.push(el);
    }
    const contentEditable = collectElements(root, '[contenteditable="true"]');
    for (const el of contentEditable) {
      if (hasPasswordHint(el) && isVisibleFocusable(el)) out.push(el);
    }
    return out;
  }

  function findAllPasswordFieldsInContainer(container) {
    const collected = [];
    walkShadowRoots(container, function (root) {
      collected.push(...findAllPasswordInRoot(root));
    });
    return collected;
  }

  function findUsernameInRoot(root) {
    let candidates = collectElements(root, 'input[autocomplete="username"], input[autocomplete="email"]');
    candidates = candidates.filter(el => (el.type || 'text').toLowerCase() !== 'password' && isVisibleFocusable(el));
    if (candidates.length) return candidates[0];

    const textLike = collectElements(root, 'input[type="text"], input[type="email"], input:not([type])');
    for (const el of textLike) {
      if (el.type === 'password') continue;
      if (hasUsernameHint(el) && isVisibleFocusable(el)) return el;
    }
    const contentEditable = collectElements(root, '[contenteditable="true"]');
    for (const el of contentEditable) {
      if (hasUsernameHint(el) && isVisibleFocusable(el)) return el;
    }
    return null;
  }

  function walkShadowRoots(root, fn) {
    fn(root);
    const walk = (node) => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.shadowRoot) {
        fn(node.shadowRoot);
        walk(node.shadowRoot);
      }
      for (const child of node.children || []) walk(child);
    };
    walk(root);
  }

  function findPasswordField(doc) {
    let found = null;
    walkShadowRoots(doc.body || doc.documentElement, function (root) {
      if (found) return;
      found = findPasswordInRoot(root);
    });
    return found;
  }

  function findUsernameField(doc, restrictToForm) {
    const candidates = [];
    walkShadowRoots(doc.body || doc.documentElement, function (root) {
      const user = findUsernameInRoot(root);
      if (!user) return;
      if (restrictToForm && restrictToForm !== user.closest('form')) return;
      candidates.push(user);
    });
    if (!candidates.length) return null;
    return candidates[0];
  }

  function fillInput(el, value) {
    if (!el || value == null) return;
    const tag = (el.tagName || '').toLowerCase();
    const isContentEditable = el.isContentEditable || el.getAttribute('contenteditable') === 'true';
    if (tag === 'input' || tag === 'textarea') {
      el.focus();
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.blur();
    } else if (isContentEditable) {
      el.focus();
      el.textContent = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.blur();
    }
  }

  function tryFill(username, password) {
    const doc = document;
    const firstPasswordField = findPasswordField(doc);
    if (!firstPasswordField) return false;
    const form = firstPasswordField.closest('form');
    const container = form || doc.body || doc.documentElement;
    const allPasswordFields = findAllPasswordFieldsInContainer(container);
    const usernameField = findUsernameField(doc, form);
    let filled = false;
    if (username && usernameField) {
      fillInput(usernameField, username);
      filled = true;
    }
    if (password && allPasswordFields.length) {
      allPasswordFields.forEach(function (field) {
        fillInput(field, password);
      });
      filled = true;
    }
    return filled;
  }

  function runAutofill(done) {
    if (!chrome.storage || !chrome.storage.session) {
      if (done) done(false);
      return;
    }
    chrome.storage.session.get([STORAGE_KEYS.username, STORAGE_KEYS.password], function (result) {
      const username = result[STORAGE_KEYS.username];
      const password = result[STORAGE_KEYS.password];
      if (!username && !password) {
        if (done) done(false);
        return;
      }
      const filled = tryFill(username || '', password || '');
      if (filled) {
        if (done) done(true);
        return;
      }
      let responded = false;
      function respond(value) {
        if (done && !responded) {
          responded = true;
          done(value);
        }
      }
      let attempts = 0;
      const maxAttempts = 50;
      const observer = new MutationObserver(function () {
        attempts++;
        if (tryFill(username || '', password || '')) {
          observer.disconnect();
          respond(true);
        }
        if (attempts >= maxAttempts) observer.disconnect();
      });
      observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
      setTimeout(function () {
        observer.disconnect();
        respond(false);
      }, OBSERVER_WINDOW_MS);
    });
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (msg.action !== 'fill') return;
    runAutofill(function (filled) {
      sendResponse({ filled: filled });
    });
    return true;
  });
})();
