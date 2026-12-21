import React, { useState } from 'react';
import { Check, Copy, Share2, MessageCircle } from 'lucide-react';

export function ShareRoomBar({ roomCode, tournamentName = 'Dream Cricket Tournament' }) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [igNotice, setIgNotice] = useState(false);

  const joinUrl = `${window.location.origin}/join?code=${encodeURIComponent(roomCode)}`;
  const shareMessage = `Join my "${tournamentName}" room on Dream Cricket! Room Code: ${roomCode}`;
  const fullText = `${shareMessage}\n${joinUrl}`;

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
  };

  const handleCopyLink = async () => {
    await copyText(joinUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(fullText)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleX = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareMessage)}&url=${encodeURIComponent(joinUrl)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleInstagram = async () => {
    await copyText(fullText);
    if (navigator.share) {
      try {
        await navigator.share({ title: tournamentName, text: shareMessage, url: joinUrl });
        return;
      } catch {
        // Fallback to opening Instagram with copied notice
      }
    }
    setIgNotice(true);
    setTimeout(() => setIgNotice(false), 3000);
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="card p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Share2 className="w-3.5 h-3.5 text-emerald-600" />
          Share Room Invite Link
        </div>
        {igNotice && (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            Invite copied! Paste it in Instagram DM or Story.
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          readOnly
          value={joinUrl}
          onFocus={(e) => e.target.select()}
          className="input font-mono text-xs bg-slate-50 dark:bg-zinc-950 flex-1"
          aria-label="Room invite link"
        />
        <button
          type="button"
          onClick={handleCopyLink}
          className="btn-secondary text-xs shrink-0"
        >
          {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copiedLink ? 'Copied!' : 'Copy Link'}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleWhatsApp}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5d] text-white font-semibold px-3 py-2 text-xs transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </button>

        <button
          type="button"
          onClick={handleInstagram}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E1306C] hover:bg-[#c9265d] text-white font-semibold px-3 py-2 text-xs transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6Zm9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25ZM12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
          </svg>
          <span>Instagram</span>
        </button>

        <button
          type="button"
          onClick={handleX}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold px-3 py-2 text-xs transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
          <span>X</span>
        </button>
      </div>
    </div>
  );
}

