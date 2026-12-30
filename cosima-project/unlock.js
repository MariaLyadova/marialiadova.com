const form = document.querySelector('form');
const status = document.querySelector('[role=status]');

async function unlock(password, bytes) {
  // File layout: 16-byte salt, 12-byte nonce, ciphertext with 128-bit tag.
  const material = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 1000000, salt: bytes.slice(0, 16)
  }, material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const html = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(16, 28) }, key, bytes.slice(28)
  );
  return new TextDecoder().decode(html);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (form.elements.password.disabled) return;
  const password = form.elements.password.value;
  form.reset();
  form.elements.password.disabled = true;
  form.querySelector('button').disabled = true;
  status.textContent = 'Opening…';
  try {
    const response = await fetch('./page.bin');
    if (!response.ok) throw new Error();
    const html = await unlock(password, new Uint8Array(await response.arrayBuffer()));
    // Parse the authenticated, self-contained document and run its original scripts.
    document.open();
    document.write(html);
    document.close();
  } catch (error) {
    status.textContent = error.name === 'OperationError'
      ? 'Incorrect password or damaged file.'
      : 'Unable to open this page. Check your connection and try again over HTTPS.';
    form.elements.password.disabled = false;
    form.querySelector('button').disabled = false;
    form.elements.password.focus();
  }
});
