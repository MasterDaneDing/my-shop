import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, LockOpen, RotateCcw, Send, X } from 'lucide-react';
import {
  appsScriptSource,
  postToDrive,
  readScriptUrl,
  TEACHER_PASSWORD,
  writeScriptUrl,
} from '../utils/driveClient';

interface TeacherModalProps {
  isOpen: boolean;
  locked: boolean;
  onClose: () => void;
  onUnlock: () => void;
  onResetAll: () => void;
}

export const TeacherModal: React.FC<TeacherModalProps> = ({
  isOpen,
  locked,
  onClose,
  onUnlock,
  onResetAll,
}) => {
  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState('');
  const [scriptUrl, setScriptUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScriptUrl(readScriptUrl());
      setNotice('');
      setError('');
    } else {
      setPassword('');
      setAuthed(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setNotice('');
    writeScriptUrl(scriptUrl);
    const res = await postToDrive({
      scriptUrl: readScriptUrl(),
      filename: 'ping.pdf',
      ping: true,
      password: TEACHER_PASSWORD,
    });
    setTesting(false);
    setNotice(res.ok ? res.detail : res.message);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(appsScriptSource());
      setCopied(true);
      setNotice('Apps Script copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice('Could not copy automatically. Please copy from the box below.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-3xl border-4 border-[#2b211c] bg-[#fff7e6] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#2b211c]" />
            <h2 className="text-xl font-extrabold text-[#2b211c]">Teacher Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn rounded-xl bg-white px-3 py-1.5 text-sm font-bold flex items-center gap-1"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        {!authed ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (password === TEACHER_PASSWORD) {
                setAuthed(true);
                setError('');
              } else {
                setError('Incorrect teacher password.');
              }
            }}
          >
            <label className="text-sm font-bold text-[#2b211c]">
              Enter Teacher Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="rounded-xl border-3 border-[#2b211c] bg-white px-3 py-2 text-base font-bold focus:outline-none"
              autoFocus
            />
            {error && <p className="text-sm font-bold text-[#e11d48]">{error}</p>}
            <button
              type="submit"
              className="retro-btn rounded-xl bg-[#d7263d] px-4 py-2.5 text-base font-extrabold text-white"
            >
              Unlock
            </button>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-2xl border-2 border-[#2b211c]/25 bg-white p-3.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#6b5a4e] mb-2">
                Student Controls
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!locked}
                  onClick={() => {
                    onUnlock();
                    setNotice('Unlocked! Student can edit and save again.');
                  }}
                  className="retro-btn rounded-xl bg-[#ffd93d] px-3.5 py-2 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
                >
                  <LockOpen className="h-4 w-4" />
                  Unlock for Re-save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAll();
                    setNotice('Reset for a new student.');
                    onClose();
                  }}
                  className="retro-btn rounded-xl bg-[#ffe4e6] px-3.5 py-2 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset All
                </button>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#2b211c]/25 bg-white p-3.5">
              <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#6b5a4e] mb-2">
                Google Drive Web App URL
              </h3>
              <input
                type="url"
                value={scriptUrl}
                onChange={(e) => setScriptUrl(e.target.value)}
                className="w-full rounded-xl border-2 border-[#2b211c] bg-[#fffaf0] px-3 py-2 text-xs font-mono mb-2"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    writeScriptUrl(scriptUrl);
                    setNotice('Drive link saved!');
                  }}
                  className="retro-btn rounded-xl bg-[#4ade80] px-3 py-1.5 text-sm font-extrabold text-[#2b211c]"
                >
                  Save Link
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTest}
                  className="retro-btn rounded-xl bg-[#38bdf8] px-3 py-1.5 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
                >
                  <Send className="h-4 w-4" />
                  {testing ? 'Testing...' : 'Test Drive Link'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="retro-btn rounded-xl bg-[#fff5d6] px-3 py-1.5 text-sm font-extrabold text-[#2b211c] flex items-center gap-1.5"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  Copy Apps Script
                </button>
              </div>
            </div>

            {notice && (
              <p className="rounded-xl bg-[#fff5d6] border-2 border-[#2b211c]/30 px-3 py-2 text-sm font-bold text-[#2b211c]">
                {notice}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
