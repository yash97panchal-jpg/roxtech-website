const MAX_RESUME = 1024 * 1024;
const MAX_BODY = MAX_RESUME + 16 * 1024;
const FORMATS = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d],
  doc: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1],
  docx: [0x50, 0x4b, 0x03, 0x04],
};

export async function readApplicationForm(request) {
  if (!/^multipart\/form-data\s*;/i.test(request.headers.get('Content-Type') ?? '')) {
    return { status: 415, message: 'Choose a résumé file and submit the form again.' };
  }

  if (Number(request.headers.get('Content-Length')) > MAX_BODY) {
    return { status: 413, message: 'Your résumé must be 1 MB or smaller.' };
  }

  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return { status: 413, message: 'Your résumé must be 1 MB or smaller.' };
    }
    chunks.push(value);
  }

  try {
    const form = await new Response(new Blob(chunks), { headers: request.headers }).formData();
    return { form };
  } catch {
    return { status: 400, message: 'The application could not be read. Please submit it again.' };
  }
}

export async function readResume(file) {
  if (!(file instanceof File) || !file.size || file.size > MAX_RESUME) return null;
  const extension = /\.(pdf|docx?)$/i.exec(file.name)?.[1].toLowerCase();
  if (!extension) return null;

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!FORMATS[extension].every((value, index) => value === bytes[index])) return null;

  // Check for the main Word entry in the ZIP container before accepting DOCX.
  if (extension === 'docx' && !new TextDecoder().decode(bytes).includes('word/document.xml')) return null;

  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return { extension, data: btoa(binary) };
}
