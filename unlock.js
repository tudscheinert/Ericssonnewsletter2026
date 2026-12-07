function editionPanel(tab) {
  return document.getElementById(tab.getAttribute('aria-controls'));
}

async function loadEdition(tab, key) {
  const panel = editionPanel(tab);
  if (panel.querySelector('iframe') || panel.getAttribute('aria-busy') === 'true') return;

  panel.setAttribute('aria-busy', 'true');
  panel.querySelector('[role="status"]').textContent = 'Opening ' + tab.textContent + '…';
  try {
    const response = await fetch(tab.dataset.source, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('Newsletter data could not be loaded');

    const encrypted = new Uint8Array(await response.arrayBuffer());
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: encrypted.subarray(0, 12) },
      key,
      encrypted.subarray(12)
    );
    const reader = document.createElement('iframe');
    reader.title = tab.textContent;
    reader.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    reader.setAttribute('referrerpolicy', 'no-referrer');
    // Keep section links inside the decrypted document and the key in the parent URL.
    reader.src = URL.createObjectURL(new Blob([plaintext], { type: 'text/html;charset=utf-8' }));
    panel.replaceChildren(reader);
  } finally {
    panel.removeAttribute('aria-busy');
  }
}

function selectEdition(tabs, selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    editionPanel(tab).hidden = !active;
  }
}

async function unlockNewsletter() {
  const keyFragment = window.location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{43}$/.test(keyFragment)) return;

  const status = document.querySelector('#status');
  status.textContent = 'Opening newsletter…';
  try {
    const keyBytes = Uint8Array.from(
      atob(keyFragment.replaceAll('-', '+').replaceAll('_', '/') + '='),
      character => character.charCodeAt(0)
    );
    const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
    const tabList = document.querySelector('[role="tablist"]');
    const tabs = [...tabList.querySelectorAll('[role="tab"]')];
    const initial = new URLSearchParams(location.search).get('edition') === 'collaboration'
      ? document.getElementById('collaboration-tab')
      : document.getElementById('research-tab');

    selectEdition(tabs, initial);
    await loadEdition(initial, key);
    status.remove();
    document.getElementById('editions').hidden = false;

    for (const tab of tabs) {
      tab.addEventListener('click', async () => {
        selectEdition(tabs, tab);
        const url = new URL(location.href);
        if (tab.id === 'collaboration-tab') {
          url.searchParams.set('edition', 'collaboration');
        } else {
          url.searchParams.delete('edition');
        }
        history.replaceState(null, '', url);

        try {
          await loadEdition(tab, key);
        } catch {
          editionPanel(tab).querySelector('[role="status"]').textContent =
            'Could not open this section. Select its tab again to retry.';
        }
      });
    }

    tabList.addEventListener('keydown', event => {
      const current = tabs.indexOf(event.target);
      if (current === -1) return;
      const next = {
        ArrowLeft: tabs[(current - 1 + tabs.length) % tabs.length],
        ArrowRight: tabs[(current + 1) % tabs.length],
        Home: tabs[0],
        End: tabs.at(-1),
      }[event.key];
      if (!next) return;

      event.preventDefault();
      next.focus();
      next.click();
    });
  } catch {
    status.textContent = 'Could not open the newsletter. Check that you have the full invitation link.';
  }
}

window.addEventListener('hashchange', () => window.location.reload());
unlockNewsletter();
