# app/core/rate_limit.py
"""
Limitador de tentativas por janela deslizante, copiado do ChamadosHS.

Conta em memória, por processo: zera quando a API reinicia e não é dividido
entre processos. O `CMD` do Dockerfile sobe um só, então a conta é exata; com
N processos, o limite na prática vira N vezes o configurado.
"""

import math
import threading
import time
from collections import OrderedDict, deque
from typing import Deque, Hashable, Optional

# Sem teto, quem varia o usuário a cada tentativa encheria a memória.
MAX_CHAVES = 10_000


class JanelaDeslizante:
    """
    Conta eventos por chave numa janela que anda com o relógio: não há a virada
    em que quem ataca recupera todas as tentativas de uma vez.
    """

    def __init__(self, max_eventos: int, janela_segundos: int, max_chaves: int = MAX_CHAVES):
        self.max_eventos = max_eventos
        self.janela_segundos = janela_segundos
        self.max_chaves = max_chaves
        # Em ordem de uso, para descartar a mais antiga ao chegar no teto.
        self._eventos: "OrderedDict[Hashable, Deque[float]]" = OrderedDict()
        # O /login é `def`: o FastAPI o roda em várias threads.
        self._lock = threading.Lock()

    def _expirar(self, marcas: Deque[float], agora: float) -> None:
        while marcas and marcas[0] <= agora - self.janela_segundos:
            marcas.popleft()

    def segundos_ate_liberar(self, chave: Hashable, agora: Optional[float] = None) -> int:
        """Zero se a chave ainda pode tentar; senão, quanto falta para poder."""
        agora = time.monotonic() if agora is None else agora
        with self._lock:
            marcas = self._eventos.get(chave)
            if marcas is None:
                return 0
            self._expirar(marcas, agora)
            if not marcas:
                del self._eventos[chave]
            if len(marcas) < self.max_eventos:
                return 0
            return max(1, math.ceil(self.janela_segundos - (agora - marcas[0])))

    def registrar(self, chave: Hashable, agora: Optional[float] = None) -> None:
        """Conta uma tentativa que falhou."""
        agora = time.monotonic() if agora is None else agora
        with self._lock:
            marcas = self._eventos.setdefault(chave, deque())
            self._expirar(marcas, agora)
            marcas.append(agora)
            self._eventos.move_to_end(chave)
            while len(self._eventos) > self.max_chaves:
                self._eventos.popitem(last=False)

    def limpar(self, chave: Hashable) -> None:
        """Zera a conta da chave."""
        with self._lock:
            self._eventos.pop(chave, None)

    def reset(self) -> None:
        """Descarta tudo. Existe para os testes."""
        with self._lock:
            self._eventos.clear()
