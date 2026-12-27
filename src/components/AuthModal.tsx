import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cloud, LogOut, X } from 'lucide-react';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { user, signIn, signUp, signOut, isSupabaseConfigured } = usePuchitoStore();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await signIn(email.trim(), password);
        if (res.error) setError(res.error);
        else onClose();
      } else {
        const res = await signUp(email.trim(), password, displayName.trim());
        if (res.error) setError(res.error);
        else if (res.needsConfirmation) {
          setNotice(
            'Cuenta creada. Abre el enlace de verificación en tu correo desde el celular para volver directo a Puchito.'
          );
        } else {
          onClose();
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171622]/55 p-4 backdrop-blur-xs"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="paper-card relative w-full max-w-sm rounded-[30px] p-5"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar cuenta"
              className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F1B18] hover:bg-black/5 dark:text-[#F5F2EB] dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-3 flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#D4C4B0] bg-[#FCE3A6]/70 dark:border-[#7C65E8] dark:bg-[#2C244A]">
                <PokemonAvatar id={25} mode="artwork" size={56} />
              </div>
              <h3 className="font-display mt-2 text-[22px] font-semibold leading-none text-[#1F1B18] dark:text-[#F5F2EB]">
                {user ? 'Nube conectada' : 'Sincronizar en la nube'}
              </h3>
              <p className="mt-1 text-xs font-semibold text-[#524940] dark:text-[#BEB8CE]">
                {user ? user.email : 'Supabase'}
              </p>
            </div>

            {user ? (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#36A271] bg-[#BBEAD2] py-2.5 text-xs font-bold text-[#0A472C] dark:bg-[#193A2F] dark:text-[#D8FBE9]">
                  <Cloud className="h-4 w-4" />
                  Sincronización activa
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    onClose();
                  }}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#D4C4B0] bg-[#FAF5EC] text-sm font-bold text-[#3A322D] hover:bg-[#FBCFC3] hover:text-[#661910] dark:border-[#4B4470] dark:bg-[#232036] dark:text-[#F5F2EB]"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </div>
            ) : !isSupabaseConfigured ? (
              <p className="rounded-2xl bg-[#FCE3A6] p-3 text-center text-xs font-bold text-[#6B3F00]">
                Faltan las claves de Supabase. Estás en modo demo local.
              </p>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EFE5D6] p-1 dark:bg-[#171524]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold ${
                      mode === 'login'
                        ? 'bg-white text-[#1F1B18] shadow-xs dark:bg-[#352E56] dark:text-[#F5F2EB]'
                        : 'text-[#524940] dark:text-[#BEB8CE]'
                    }`}
                  >
                    Iniciar sesión
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold ${
                      mode === 'signup'
                        ? 'bg-white text-[#1F1B18] shadow-xs dark:bg-[#352E56] dark:text-[#F5F2EB]'
                        : 'text-[#524940] dark:text-[#BEB8CE]'
                    }`}
                  >
                    Crear cuenta
                  </button>
                </div>

                {mode === 'signup' && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                      Nombre
                    </span>
                    <input
                      type="text"
                      placeholder="Ej: Mi libreta"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Correo
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="tu@correo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#524940] dark:text-[#BEB8CE]">
                    Contraseña
                  </span>
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1F1B18] dark:text-[#F5F2EB]"
                  />
                </label>

                {error && (
                  <p className="rounded-xl border border-[#E3755E] bg-[#FBCFC3] px-3 py-2 text-xs font-bold text-[#661910] dark:bg-[#432229] dark:text-[#FFE8E3]">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="rounded-xl border border-[#36A271] bg-[#BBEAD2] px-3 py-2 text-xs font-bold text-[#0A472C] dark:bg-[#193A2F] dark:text-[#D8FBE9]">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[46px] w-full cursor-pointer rounded-2xl bg-[#7B5CE0] text-sm font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                >
                  {loading
                    ? 'Conectando...'
                    : mode === 'login'
                      ? 'Entrar'
                      : 'Crear cuenta'}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[36px] w-full cursor-pointer text-xs font-bold text-[#524940] hover:underline dark:text-[#BEB8CE]"
                >
                  Seguir en modo demo
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
