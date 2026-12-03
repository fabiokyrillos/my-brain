import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/**
 * Persiste a posição de scroll por rota (chave = pathname + key opcional).
 * - Em navegação POP (voltar) restaura o scroll salvo.
 * - Em navegação PUSH para a mesma rota mantém o topo (comportamento natural).
 *
 * @param key chave adicional para diferenciar listas na mesma rota (opcional)
 * @param target elemento de scroll. Se omitido, usa window.
 * @param enabled quando false, não restaura (útil enquanto a lista carrega)
 */
export function useScrollRestoration(
  key: string = 'default',
  target?: HTMLElement | null,
  enabled: boolean = true,
) {
  const location = useLocation();
  const navType = useNavigationType();
  const storageKey = `scroll:${location.pathname}:${key}`;
  const restoredRef = useRef(false);

  // Restaura posição ao montar / quando o conteúdo estiver pronto
  useEffect(() => {
    if (!enabled) return;
    if (restoredRef.current) return;

    const raw = sessionStorage.getItem(storageKey);
    if (raw == null) {
      restoredRef.current = true;
      return;
    }
    const y = parseInt(raw, 10);
    if (Number.isNaN(y)) {
      restoredRef.current = true;
      return;
    }

    // Só restaura ao voltar (POP). Em navegação nova mantém topo.
    if (navType !== 'POP') {
      restoredRef.current = true;
      return;
    }

    // Aguarda o próximo frame para garantir que o DOM foi renderizado
    const raf = requestAnimationFrame(() => {
      if (target) {
        target.scrollTo({ top: y, behavior: 'auto' });
      } else {
        window.scrollTo({ top: y, behavior: 'auto' });
      }
      restoredRef.current = true;
    });

    return () => cancelAnimationFrame(raf);
  }, [enabled, storageKey, navType, target]);

  // Salva continuamente a posição
  useEffect(() => {
    const el: HTMLElement | Window = target ?? window;
    const handler = () => {
      const y = target
        ? (target as HTMLElement).scrollTop
        : window.scrollY;
      sessionStorage.setItem(storageKey, String(y));
    };
    el.addEventListener('scroll', handler, { passive: true });
    return () => el.removeEventListener('scroll', handler);
  }, [storageKey, target]);
}
