import { useState } from 'react';
import { Cloud, LogOut } from 'lucide-react';
import { usePuchitoStore } from '../store/usePuchitoStore';
import { PokemonAvatar } from './PokemonAvatar';
import { BottomSheetModal } from './BottomSheetModal';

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
    <BottomSheetModal
      open={open}
      onClose={onClose}
      title={user ? 'Nube conectada' : 'Sincronizar en la nube'}
      subtitle={user ? user.email ?? '' : 'Supabase (opcional)'}
      maxWidthClass="max-w-sm"
      onSubmit={!user && isSupabaseConfigured ? (e) => void handleSubmit(e) : undefined}
      footer={
        !user && isSupabaseConfigured ? (
          <div className="space-y-2">
            <button
              type="submit"
              disabled={loading}
              className="min-h-[46px] w-full cursor-pointer rounded-2xl bg-[#6874C4] text-sm font-bold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? 'Conectando...' : mode === 'login' ? 'Entrar' : 'Crear cuenta'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] w-full cursor-pointer text-xs font-bold text-[#5C5C62] hover:underline dark:text-[#ABA4BF]"
            >
              Seguir en modo local
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-3 pb-1">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#DFDDD5] bg-[#F5E8C8]/80 dark:border-[#484163] dark:bg-[#2B273A]">
            <PokemonAvatar id={25} mode="artwork" size={48} />
          </div>
        </div>

        {user ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-[#4CA37A] bg-[#D5EFE3] py-2.5 text-xs font-bold text-[#144D33] dark:border-[#46A378] dark:bg-[#1C2E26] dark:text-[#DCF5E8]">
              <Cloud className="h-4 w-4" />
              Sincronización activa
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOut();
                onClose();
              }}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border-2 border-[#DFDDD5] bg-[#F6F5F0] text-sm font-bold text-[#3A3A3E] hover:bg-[#F6DDD7] hover:text-[#6B2416] dark:border-[#484163] dark:bg-[#2B273A] dark:text-[#F3F1F8]"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        ) : !isSupabaseConfigured ? (
          <p className="rounded-2xl bg-[#F5E8C8] p-3 text-center text-xs font-bold text-[#5E400C]">
            Faltan las claves de Supabase. Estás en modo local.
          </p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#EFEDE7] p-1 dark:bg-[#13111A]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setNotice(null);
                }}
                className={`min-h-[38px] cursor-pointer rounded-xl text-xs font-bold ${
                  mode === 'login'
                    ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                    : 'text-[#5C5C62] dark:text-[#ABA4BF]'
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
                    ? 'bg-white text-[#1C1C1E] shadow-xs dark:bg-[#312C45] dark:text-[#F3F1F8]'
                    : 'text-[#5C5C62] dark:text-[#ABA4BF]'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            {mode === 'signup' && (
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                  Nombre
                </span>
                <input
                  type="text"
                  placeholder="Ej: Mi libreta"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
                />
              </label>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
                Correo
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="tu@correo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#5C5C62] dark:text-[#ABA4BF]">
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
                className="debossed-input w-full rounded-xl px-3 py-2.5 text-sm font-bold text-[#1C1C1E] dark:text-[#F3F1F8]"
              />
            </label>

            {error && (
              <p className="rounded-xl border border-[#D97B66] bg-[#F8E0DA] px-3 py-2 text-xs font-bold text-[#6B2416] dark:bg-[#332120] dark:text-[#FAE3DF]">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-xl border border-[#4CA37A] bg-[#D5EFE3] px-3 py-2 text-xs font-bold text-[#144D33] dark:bg-[#1C2E26] dark:text-[#DCF5E8]">
                {notice}
              </p>
            )}
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
}
