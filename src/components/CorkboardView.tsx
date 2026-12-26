import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Plus, Trash2, X } from 'lucide-react';
import { POSTIT_COLORS, type CorkNote, type PostitColor } from '../types/finance';
import { formatEUR } from '../lib/format';
import { POKEMON_COMPANIONS } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

export function CorkboardView() {
  const { state, addCorkNote, contributeToGoal, deleteCorkNote } = usePuchitoStore();
  const [filter, setFilter] = useState<'all' | 'goal' | 'reminder'>('all');
  const [showCreate, setShowCreate] = useState(false);

  const [kind, setKind] = useState<'goal' | 'reminder'>('goal');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [color, setColor] = useState<PostitColor>('butter');
  const [targetAmount, setTargetAmount] = useState('500');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [pokemonId, setPokemonId] = useState(133);

  const notes = useMemo(() => {
    return state.corkNotes.filter((n) => (filter === 'all' ? true : n.kind === filter));
  }, [state.corkNotes, filter]);

  const handleContribute = async (note: CorkNote, delta: number) => {
    const res = await contributeToGoal(note.id, delta);
    if (res.reachedGoal) {
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#FFF3B8', '#B794F4', '#68D391', '#F687B3', '#F6AD55'],
      });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const rot = Number(((Math.random() - 0.5) * 5).toFixed(1));
    await addCorkNote({
      kind,
      title: title.trim(),
      body: body.trim(),
      color,
      target_amount: kind === 'goal' ? Math.max(0, Number(targetAmount) || 0) : 0,
      current_amount: kind === 'goal' ? Math.max(0, Number(currentAmount) || 0) : 0,
      pokemon_id: pokemonId,
      pinned_rotation: rot,
      sort_order: state.corkNotes.length,
    });
    setTitle('');
    setBody('');
    setTargetAmount('500');
    setCurrentAmount('0');
    setShowCreate(false);
  };

  return (
    <div className="space-y-4">
      {/* Header & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'goal', label: 'Metas' },
              { id: 'reminder', label: 'Notas' },
            ] as const
          ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`min-h-[36px] cursor-pointer rounded-full border px-3.5 text-xs font-bold transition active:scale-95 ${
              filter === f.id
                ? 'border-[#B3DAC3] bg-[#D7ECDF] text-[#184431] shadow-xs'
                : 'liquid-pill text-[#585147]'
            }`}
          >
            {f.label}
          </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="flex min-h-[38px] cursor-pointer items-center gap-1 rounded-full bg-[#3A322D] px-3.5 text-xs font-bold text-[#FFFDF9] shadow-xs transition hover:bg-[#52463E] active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Nuevo post-it
        </button>
      </div>

      {/* Framed Corkboard */}
      <section className="corkboard-surface min-h-[420px] rounded-[28px] p-4 sm:p-6">
        {notes.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl bg-[#FFFDF9]/80 p-6 text-center backdrop-blur-xs">
            <PokemonAvatar id={133} mode="artwork" size={76} />
            <p className="font-display mt-2 text-2xl font-semibold text-[#231F1B]">
              Corcho vacío
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <AnimatePresence>
              {notes.map((note) => {
                const palette = POSTIT_COLORS[note.color];
                const pct =
                  note.kind === 'goal' && note.target_amount > 0
                    ? Math.min(100, Math.round((note.current_amount / note.target_amount) * 100))
                    : 0;
                const isDone = note.kind === 'goal' && note.target_amount > 0 && note.current_amount >= note.target_amount;

                return (
                  <motion.article
                    key={note.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, rotate: note.pinned_rotation }}
                    animate={{ opacity: 1, scale: 1, rotate: note.pinned_rotation }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    whileHover={{ rotate: 0, scale: 1.02 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    className="postit-card relative rounded-xl border p-4 pt-6"
                  >
                    {/* Pushpin */}
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: palette.pin }}
                      className="pushpin absolute -top-2 left-1/2 -translate-x-1/2"
                    />

                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={() => void deleteCorkNote(note.id)}
                      aria-label={`Eliminar ${note.title}`}
                      className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6E625A]/75 transition hover:bg-black/5 hover:text-[#A32948]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <div className="flex items-start gap-2.5 pr-6">
                      <PokemonAvatar id={note.pokemon_id} mode="artwork" size={50} />
                      <div className="min-w-0 flex-1">
                        <span className="inline-block rounded-full bg-white/65 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#5A4E46]">
                          {note.kind === 'goal' ? (isDone ? '¡Meta lograda!' : 'Meta') : 'Nota'}
                        </span>
                        <h3 className="font-display mt-0.5 text-[20px] font-semibold leading-tight text-[#231F1B]">
                          {note.title}
                        </h3>
                      </div>
                    </div>

                    {note.body && (
                      <p className="mt-2 text-xs font-semibold leading-relaxed text-[#4E4239]">
                        {note.body}
                      </p>
                    )}

                    {note.kind === 'goal' && (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-baseline justify-between text-xs font-bold text-[#3A322D] tabular-nums">
                          <span>{formatEUR(note.current_amount)}</span>
                          <span className="text-[#6E625A]">
                            de {formatEUR(note.target_amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/75">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: isDone ? '#3D9970' : palette.pin }}
                          />
                        </div>
                        <div className="flex gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleContribute(note, 10)}
                            className="min-h-[36px] flex-1 cursor-pointer rounded-xl bg-white/80 text-xs font-bold text-[#3A322D] shadow-xs transition hover:bg-white active:scale-95 tabular-nums"
                          >
                            +10 €
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleContribute(note, 50)}
                            className="min-h-[36px] flex-1 cursor-pointer rounded-xl bg-[#3A322D] text-xs font-bold text-[#FFFDF9] shadow-xs transition hover:bg-[#52463E] active:scale-95 tabular-nums"
                          >
                            +50 €
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* New Post-it Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#3A322D]/40 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setShowCreate(false)}
          >
            <motion.form
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleCreate(e)}
              className="paper-card w-full max-w-md space-y-3 rounded-t-3xl p-5 sm:rounded-3xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-hand text-[30px] font-bold text-[#3A322D]">
                  Nuevo post-it
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full hover:bg-[#F2E9DB]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F2E9DB] p-1">
                <button
                  type="button"
                  onClick={() => setKind('goal')}
                  className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                    kind === 'goal' ? 'bg-[#FFFDF9] text-[#3A322D] shadow-xs' : 'text-[#6E625A]'
                  }`}
                >
                  Meta de ahorro
                </button>
                <button
                  type="button"
                  onClick={() => setKind('reminder')}
                  className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                    kind === 'reminder' ? 'bg-[#FFFDF9] text-[#3A322D] shadow-xs' : 'text-[#6E625A]'
                  }`}
                >
                  Recordatorio
                </button>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5A4E46]">Título</span>
                <input
                  type="text"
                  required
                  placeholder={kind === 'goal' ? 'Ej: Escapada de verano' : 'Ej: Revisar seguro'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DACB] bg-[#FAF5EC] px-3 py-2.5 text-sm font-semibold text-[#3A322D]"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5A4E46]">Detalle</span>
                <input
                  type="text"
                  placeholder="Una nota breve..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DACB] bg-[#FAF5EC] px-3 py-2.5 text-sm font-medium text-[#3A322D]"
                />
              </label>

              {kind === 'goal' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#5A4E46]">Ya ahorrado (€)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={currentAmount}
                      onChange={(e) => setCurrentAmount(e.target.value)}
                      className="w-full rounded-xl border border-[#E6DACB] bg-[#FAF5EC] px-3 py-2.5 text-right text-sm font-bold text-[#3A322D] tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#5A4E46]">Objetivo (€)</span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={targetAmount}
                      onChange={(e) => setTargetAmount(e.target.value)}
                      className="w-full rounded-xl border border-[#E6DACB] bg-[#FAF5EC] px-3 py-2.5 text-right text-sm font-bold text-[#3A322D] tabular-nums"
                    />
                  </label>
                </div>
              )}

              {/* Post-it color picker */}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#5A4E46]">Color del papel</span>
                <div className="flex gap-2">
                  {(Object.keys(POSTIT_COLORS) as PostitColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={POSTIT_COLORS[c].label}
                      style={{ backgroundColor: POSTIT_COLORS[c].bg }}
                      className={`h-9 flex-1 cursor-pointer rounded-xl border-2 transition active:scale-95 ${
                        color === c ? 'border-[#3A322D] shadow-xs' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Pokémon guardian picker */}
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#5A4E46]">
                  Compañero Pokémon
                </span>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {POKEMON_COMPANIONS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPokemonId(p.id)}
                      aria-label={p.name}
                      style={{ backgroundColor: p.tint }}
                      className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 transition active:scale-95 ${
                        pokemonId === p.id ? 'border-[#3A322D] shadow-xs' : 'border-transparent opacity-75'
                      }`}
                    >
                      <PokemonAvatar id={p.id} mode="sprite" size={40} />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[46px] w-full cursor-pointer rounded-2xl bg-[#1B6B42] text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
              >
                Clavar en el corcho
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
