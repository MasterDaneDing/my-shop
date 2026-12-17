export const TEACHER_PASSWORD = 'patpat';
export const SCRIPT_URL_KEY = 'my-shop-script-url';

/** Same Google Apps Script Web App URL used in my-park */
export const DEFAULT_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwPAjlLXwYmBD27v3W96oZEAH6vkzFd6ncHqCgEgTuEYWqPG76N31Urnd5_KmwwRLqn/exec';

export type SaveResult =
  | { ok: true; detail: string }
  | { ok: false; message: string };

export function readScriptUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_SCRIPT_URL;
  const stored = localStorage.getItem(SCRIPT_URL_KEY)?.trim();
  return stored || DEFAULT_SCRIPT_URL;
}

export function writeScriptUrl(url: string): void {
  const trimmed = url.trim();
  if (trimmed) localStorage.setItem(SCRIPT_URL_KEY, trimmed);
  else localStorage.removeItem(SCRIPT_URL_KEY);
}

export async function postToDrive(input: {
  scriptUrl: string;
  filename: string;
  pdfBase64?: string;
  mimeType?: string;
  ping?: boolean;
  password: string;
}): Promise<SaveResult> {
  let url: URL;
  try {
    url = new URL(input.scriptUrl);
  } catch {
    return { ok: false, message: 'That Drive link is not a proper web address.' };
  }
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') {
    return { ok: false, message: 'Use the web app link from script.google.com.' };
  }
  if (!input.ping && !input.pdfBase64) {
    return { ok: false, message: 'The worksheet file was empty.' };
  }
  try {
    const response = await fetch(url.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        password: input.password,
        filename: input.filename,
        pdfBase64: input.pdfBase64 ?? '',
        mimeType: input.mimeType ?? 'application/pdf',
        ping: Boolean(input.ping),
      }),
    });
    const text = await response.text();
    let parsed: { ok?: boolean; error?: string; name?: string } | null = null;
    try {
      parsed = JSON.parse(text) as { ok?: boolean; error?: string; name?: string };
    } catch {
      parsed = null;
    }
    if (!response.ok || !parsed) {
      return {
        ok: false,
        message:
          'Google Drive sent an unexpected reply. Deploy the script as a web app, execute as you, and allow anyone to open the link.',
      };
    }
    if (!parsed.ok) {
      return {
        ok: false,
        message: parsed.error || 'Google Drive did not accept the worksheet.',
      };
    }
    if (input.ping) return { ok: true, detail: 'The Drive link is working.' };
    return {
      ok: true,
      detail: parsed.name
        ? `Sent to Google Drive as ${parsed.name}.`
        : 'Sent to Google Drive.',
    };
  } catch {
    return { ok: false, message: 'Could not reach Google Drive.' };
  }
}

export function appsScriptSource(): string {
  return `var FOLDER_NAME = 'My Shop Worksheets';
var PASSWORD = '${TEACHER_PASSWORD}';

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return json({ ok: true, message: 'My Shop script is ready.' });
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    if (!data || data.password !== PASSWORD) {
      return json({ ok: false, error: 'Teacher password was rejected.' });
    }
    if (data.ping) return json({ ok: true, ping: true });
    if (!data.pdfBase64 || !data.filename) {
      return json({ ok: false, error: 'Missing worksheet file.' });
    }
    var folder = getFolder_();
    var name = String(data.filename).replace(/[\\\\/]/g, '').slice(0, 180);
    var oldFiles = folder.getFilesByName(name);
    while (oldFiles.hasNext()) oldFiles.next().setTrashed(true);
    var mime = data.mimeType ? String(data.mimeType) : 'application/pdf';
    var blob = Utilities.newBlob(
      Utilities.base64Decode(data.pdfBase64),
      mime,
      name
    );
    var file = folder.createFile(blob);
    return json({ ok: true, id: file.getId(), name: file.getName() });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function getFolder_() {
  var matches = DriveApp.getFoldersByName(FOLDER_NAME);
  return matches.hasNext() ? matches.next() : DriveApp.createFolder(FOLDER_NAME);
}
`;
}
