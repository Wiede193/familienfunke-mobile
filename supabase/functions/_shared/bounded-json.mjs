// The deadline covers the entire stream, including a stalled first chunk.
export async function boundedBytes(message, maxBytes, timeoutMs = 10_000) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw Error('invalid limit');
  const length = message.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBytes)) {
    message.body?.cancel().catch(() => {});
    throw Error('oversize');
  }
  const reader = message.body?.getReader();
  if (!reader) return new Uint8Array();
  let expired = false;
  const timer = setTimeout(() => {
    expired = true;
    reader.cancel().catch(() => {});
  }, timeoutMs);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (expired) throw Error('body_timeout');
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        reader.cancel().catch(() => {});
        throw Error('oversize');
      }
      if (value.byteLength) chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function boundedJson(message, maxBytes, timeoutMs) {
  const bytes = await boundedBytes(message, maxBytes, timeoutMs);
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}
