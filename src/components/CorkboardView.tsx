import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Plus, Trash2, X } from 'lucide-react';
import { POSTIT_COLORS, type CorkNote, type PostitColor } from '../types/finance';
import { formatEUR } from '../lib/format';
import { DARK_POKEMON_COMPANIONS, POKEMON_COMPANIONS } from '../lib/pokemon';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

export function CorkboardView() {
  const { state, addCorkNote, updateCorkNote, contributeToGoal, deleteCorkNote, theme } =
    usePuchitoStore();
  const isDark = theme === 'dark';
  const companionList = isDark ? DARK_POKEMON_COMPANIONS : POKEMON_COMPANIONS;

  const [filter, setFilter] = useState<'all' | 'goal' | 'reminder'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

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

  const openCreate = () => {
    setEditingId(null);
    setKind('goal');
    setTitle('');
    setBody('');
    setColor('butter');
    setTargetAmount('500');
    setCurrentAmount('0');
    setPokemonId(isDark ? 197 : 133);
    setShowModal(true);
  };

  const openEdit = (note: CorkNote) => {
    setEditingId(note.id);
    setKind(note.kind);
    setTitle(note.title);
    setBody(note.body);
    setColor(note.color);
    setTargetAmount(String(note.target_amount));
    setCurrentAmount(String(note.current_amount));
    setPokemonId(note.pokemon_id);
    setShowModal(true);
  };

  const handleContribute = async (note: CorkNote, delta: number) => {
    const res = await contributeToGoal(note.id, delta);
    if (res.reachedGoal) {
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#FCE3A6', '#7B5CE0', '#1F9D68', '#E85D4A', '#3B6BE8'],
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingId) {
      const prev = state.corkNotes.find((n) => n.id === editingId);
      if (prev) {
        await updateCorkNote({
          ...prev,
          kind,
          title: title.trim(),
          body: body.trim(),
          color,
          target_amount: kind === 'goal' ? Math.max(0, Number(targetAmount) || 0) : 0,
          current_amount: kind === 'goal' ? Math.max(0, Number(currentAmount) || 0) : 0,
          pokemon_id: pokemonId,
        });
      }
    } else {
      const rot = Number(((Math.random() - 0.5) * 4.5).toFixed(1));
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
    }
    setShowModal(false);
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
              className={`min-h-[36px] cursor-pointer rounded-full border-2 px-3.5 text-xs font-bold transition active:scale-95 ${
                filter === f.id
                  ? 'border-[#36A271] bg-[#BBEAD2] text-[#0A472C] dark:border-[#34BE86] dark:bg-[#193A2F] dark:text-[#D8FBE9]'
                  : 'border-[#D4C4B0] bg-[#FAF5EC] text-[#524940] dark:border-[#3D3856] dark:bg-[#232036] dark:text-[#BEB8CE]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="flex min-h-[36px] cursor-pointer items-center gap-1 rounded-full bg-[#1F9D68] px-3.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Nuevo post-it
        </button>
      </div>

      {/* Framed Corkboard */}
      <section className="corkboard-surface min-h-[420px] rounded-[28px] p-4 sm:p-6">
        {notes.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl bg-[#FFFDF9]/90 p-6 text-center dark:bg-[#211F33]/92">
            <PokemonAvatar id={133} mode="artwork" size={76} />
            <p className="font-display mt-2 text-2xl font-semibold text-[#1F1B18] dark:text-[#F5F2EB]">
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
                const isDone =
                  note.kind === 'goal' &&
                  note.target_amount > 0 &&
                  note.current_amount >= note.target_amount;

                return (
                  <motion.article
                    key={note.id}
                    initial={{ opacity: 0, scale: 0.94, rotate: note.pinned_rotation }}
                    animate={{ opacity: 1, scale: 1, rotate: note.pinned_rotation }}
                    exit={{ opacity: 0, scale: 0.88 }}
                    whileHover={{ rotate: 0, scale: 1.015 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                    className="postit-card relative rounded-xl border-2 p-4 pt-6 text-[#1F1B18]"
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
                      className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#524940] transition hover:bg-black/10 hover:text-[#9E2B1E]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {/* Clickable body to edit any post-it */}
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      className="block w-full cursor-pointer text-left"
                    >
                      <div className="flex items-start gap-2.5 pr-6">
                        <PokemonAvatar id={note.pokemon_id} mode="artwork" size={50} />
                        <div className="min-w-0 flex-1">
                          <span className="inline-block rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#3A322D]">
                            {note.kind === 'goal' ? (isDone ? 'Lograda' : 'Meta') : 'Nota'}
                          </span>
                          <h3 className="font-display mt-0.5 text-[20px] font-semibold leading-tight text-[#1F1B18]">
                            {note.title}
                          </h3>
                        </div>
                      </div>

                      {note.body && (
                        <p className="mt-2 text-xs font-semibold leading-relaxed text-[#3A322D]">
                          {note.body}
                        </p>
                      )}
                    </button>

                    {note.kind === 'goal' && (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-baseline justify-between text-xs font-bold text-[#1F1B18] tabular-nums">
                          <span>{formatEUR(note.current_amount)}</span>
                          <span className="text-[#524940]">
                            de {formatEUR(note.target_amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ type: 'spring', stiffness: 180, damping: 24 }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: isDone ? '#1F9D68' : palette.pin }}
                          />
                        </div>
                        <div className="flex gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void handleContribute(note, 10)}
                            className="min-h-[36px] flex-1 cursor-pointer rounded-xl border border-black/10 bg-white/85 text-xs font-bold text-[#1F1B18] shadow-xs transition hover:bg-white active:scale-95 tabular-nums"
                          >
                            +10 €
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleContribute(note, 50)}
                            className="min-h-[36px] flex-1 cursor-pointer rounded-xl bg-[#1F1B18] text-xs font-bold text-[#FFFDF9] shadow-xs transition active:scale-95 tabular-nums"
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

      {/* Create / Edit Post-it Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#171622]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
            onClick={() => setShowModal(false)}
          >
            <motion.form
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => void handleSubmit(e)}
              className="paper-card w-full max-w-md space-y-3 rounded-t-3xl p-5 sm:rounded-3xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[22px] font-semibold text-[#1F1B18] dark:text-[#F5F2EB]">
                  {editingId ? 'Editar post-it' : 'Nuevo post-it'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  aria-label="Cerrar"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#EFE5D6] p-1 dark:bg-[#171524]">
                <button
                  type="button"
                  onClick={() => setKind('goal')}
                  className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                    kind === 'goal'
                      ? 'bg-white text-[#1F1B18] shadow-xs dark:bg-[#352E56] dark:text-[#F5F2EB]'
                      : 'text-[#524940] dark:text-[#BEB8CE]'
                  }`}
                >
                  Meta
                </button>
                <button
                  type="button"
                  onClick={() => setKind('reminder')}
                  className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold transition ${
                    kind === 'reminder'
                      ? 'bg-white text-[#1F1B18] shadow-xs dark:bg-[#352E56] dark:text-[#F5F2EB]'
                      : 'text-[#524940] dark:text-[#BEB8CE]'
                  }`}
                >
                  Nota
                </button>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Título
                </span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Detalle
                </span>
                <input
                  type="text"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-semibold text-[#1F1B18] dark:text-[#F5F2EB]"
                />
              </label>

              {kind === 'goal' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                      Actual (€)
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={currentAmount}
                      onChange={(e) => setCurrentAmount(e.target.value)}
                      className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                      Objetivo (€)
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={targetAmount}
                      onChange={(e) => setTargetAmount(e.target.value)}
                      className="debossed-input w-full rounded-xl px-3 py-2.5 text-right text-sm font-bold text-[#1F1B18] tabular-nums dark:text-[#F5F2EB]"
                    />
                  </label>
                </div>
              )}

              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Color
                </span>
                <div className="flex gap-2">
                  {(Object.keys(POSTIT_COLORS) as PostitColor[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={POSTIT_COLORS[c].label}
                      style={{ backgroundColor: POSTIT_COLORS[c].bg }}
                      className={`h-9 flex-1 cursor-pointer rounded-xl border-2 transition active:scale-95 ${
                        color === c ? 'border-[#1F1B18] shadow-xs dark:border-white' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                  Pokémon
                </span>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {companionList.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPokemonId(p.id)}
                      aria-label={p.name}
                      style={{ backgroundColor: isDark ? p.darkTint : p.tint }}
                      className={`flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 transition active:scale-95 ${
                        pokemonId === p.id
                          ? isDark
                            ? 'border-[#9B85E8]'
                            : 'border-[#1F1B18]'
                          : 'border-transparent opacity-80'
                      }`}
                    >
                      <PokemonAvatar id={p.id} mode="artwork" size={38} respectTheme={false} />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="min-h-[46px] w-full cursor-pointer rounded-2xl bg-[#1F9D68] text-sm font-bold text-white shadow-xs transition hover:brightness-105 active:scale-[0.99]"
              >
                {editingId ? 'Guardar cambios' : 'Clavar en el corcho'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
