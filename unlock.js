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
    const response = await fetch('newsletter.bin?v=4', { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) throw new Error('Newsletter data could not be loaded');

    const encrypted = new Uint8Array(await response.arrayBuffer());
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: encrypted.subarray(0, 12) },
      key,
      encrypted.subarray(12)
    );
    const reader = document.createElement('iframe');
    reader.title = 'Ericsson–ComNets Newsletter 2026';
    reader.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox');
    reader.setAttribute('referrerpolicy', 'no-referrer');
    // Give the newsletter its own URL so section links stay inside the frame.
    reader.src = URL.createObjectURL(new Blob([plaintext], { type: 'text/html;charset=utf-8' }));
    status.replaceWith(reader);
  } catch {
    status.textContent = 'Could not open the newsletter. Check that you have the full invitation link.';
  }
}

unlockNewsletter();
