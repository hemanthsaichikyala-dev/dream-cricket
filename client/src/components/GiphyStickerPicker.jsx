import React, { useEffect, useState } from 'react';
import { Search, Loader2, X } from 'lucide-react';

const GIPHY_KEY = import.meta.env.VITE_GIPHY_API_KEY || '';

const QUICK_CATEGORIES = [
  { label: 'Trending', query: '' },
  { label: 'Cat Dance', query: 'cat dancing' },
  { label: 'Dog Party', query: 'dog dancing party' },
  { label: 'Party', query: 'party celebration' },
  { label: 'Cricket', query: 'cricket' },
  { label: 'Money', query: 'throwing money' },
  { label: 'Shocked', query: 'shocked funny' },
];

export const CRICKET_STICKERS = [
  { id: 'sold', label: 'SOLD!', style: 'bg-emerald-600 text-white' },
  { id: 'steal', label: 'STEAL!', style: 'bg-blue-600 text-white' },
  { id: 'overpaid', label: 'OVERPAID', style: 'bg-red-600 text-white' },
  { id: 'goat', label: 'GOAT', style: 'bg-amber-500 text-white' },
  { id: 'noway', label: 'NO WAY', style: 'bg-purple-600 text-white' },
  { id: 'clutch', label: 'CLUTCH', style: 'bg-zinc-800 text-amber-300' },
];

export function GiphyStickerPicker({ onSelectSticker, onClose }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchStickers = async (searchTerm) => {
    if (!GIPHY_KEY) {
      setError('GIPHY API key not configured. Use the built-in stickers below.');
      setItems([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const q = String(searchTerm || '').trim();
      const url = q
        ? `https://api.giphy.com/v1/stickers/search?api_key=${encodeURIComponent(GIPHY_KEY)}&q=${encodeURIComponent(q)}&limit=18&rating=pg`
        : `https://api.giphy.com/v1/stickers/trending?api_key=${encodeURIComponent(GIPHY_KEY)}&limit=18&rating=pg`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Could not load stickers right now.');
      const json = await res.json();
      setItems(json.data || []);
    } catch (err) {
      setError(err.message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStickers(activeCategory);
  }, [activeCategory]);

  const handleSearch = (e) => {
    e.preventDefault();
    setActiveCategory(query);
    fetchStickers(query);
  };

  return (
    <div className="border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2.5 space-y-2 max-h-64 flex flex-col">
      <div className="flex items-center gap-1.5">
        <form onSubmit={handleSearch} className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
          <input
            className="input py-1 pl-7 pr-2 text-xs"
            placeholder="Search stickers (cat dance, dog party...)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500"
          aria-label="Close stickers"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Category Chips */}
      <div className="flex gap-1 overflow-x-auto pb-0.5">
        {QUICK_CATEGORIES.map((cat) => (
          <button
            key={cat.label}
            type="button"
            onClick={() => {
              setQuery(cat.query);
              setActiveCategory(cat.query);
            }}
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap border transition-colors ${
              activeCategory === cat.query
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 dark:bg-zinc-950 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-800'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Built-in Cricket Stickers */}
      <div className="flex gap-1 overflow-x-auto">
        {CRICKET_STICKERS.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => {
              onSelectSticker({ kind: 'sticker', content: st.label, stickerId: st.id });
              onClose();
            }}
            className={`px-2 py-0.5 rounded text-[9px] font-black tracking-wider uppercase whitespace-nowrap shrink-0 hover:opacity-90 ${st.style}`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* GIPHY Sticker Grid */}
      <div className="flex-1 overflow-y-auto min-h-[110px]">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
          </div>
        ) : error ? (
          <p className="text-[11px] text-slate-400 text-center py-4">{error}</p>
        ) : items.length === 0 ? (
          <p className="text-[11px] text-slate-400 text-center py-4">No stickers found. Try another search.</p>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {items.map((item) => {
              const previewUrl =
                item.images?.fixed_height_small?.webp ||
                item.images?.fixed_height_small?.url ||
                item.images?.fixed_height?.url;
              const sendUrl =
                item.images?.fixed_height?.webp ||
                item.images?.fixed_height?.url ||
                previewUrl;
              if (!previewUrl) return null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSticker({ kind: 'sticker', content: sendUrl, stickerId: `giphy:${item.id}` });
                    onClose();
                  }}
                  className="aspect-square rounded-lg border border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 hover:border-emerald-500 p-1 flex items-center justify-center overflow-hidden transition-transform hover:scale-105"
                  title={item.title || 'Send sticker'}
                >
                  <img
                    src={previewUrl}
                    alt={item.title || 'Sticker'}
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="text-[9px] text-right text-slate-400">Powered by GIPHY</div>
    </div>
  );
}

