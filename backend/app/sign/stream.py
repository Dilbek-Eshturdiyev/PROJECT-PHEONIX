"""Per-connection frame resampling, buffering, sliding windows, smoothing and dedup.

Accuracy helpers that need no new training data:
- Temporal smoothing: windows overlap (a new one every `stride` frames), so the same sign is seen
  by several windows in a row. Their probabilities are averaged (newest weighs most) before a
  decision, which removes most one-window flickers and wrong words.
- Two thresholds: above `min_confidence` a sign is accepted; between `suggest_confidence` and
  `min_confidence` the top candidates are offered to the person to tap instead of guessing.
- Motion gate: when nothing moves in front of the camera (frozen or covered camera, hands down)
  the window is not sent to the model at all. Saves CPU and stops "signs" made of noise.
"""

from collections import deque
from dataclasses import dataclass, field

import cv2
import numpy as np

from app.sign.classes import NO_SIGN
from app.sign.recognizer import Prediction, top_k

MOTION_GRID = 16  # frames are shrunk to 16x16 (area average) before measuring change


@dataclass
class SignEvent:
    text: str
    confidence: float
    alternatives: list[tuple[str, float]] = field(default_factory=list)
    phrase: str = ""
    index: int = 0
    source: str = "model"  # model | picked (tapped from suggestions) | speech (matched from the mic)


@dataclass
class SuggestEvent:
    """The model is unsure: these are its best guesses for the next word, for the person to pick."""
    candidates: list[tuple[str, float]]
    index: int = 0


def motion_signature(frame: np.ndarray) -> np.ndarray | None:
    """Tiny grey thumbnail of a [3,H,W] model frame, used to tell a still picture from movement."""
    if frame.ndim != 3:
        return None
    grey = np.ascontiguousarray(frame.mean(axis=0), dtype=np.float32)
    return cv2.resize(grey, (MOTION_GRID, MOTION_GRID), interpolation=cv2.INTER_AREA)


class SignStream:
    def __init__(
        self,
        recognizer,
        client_fps: float,
        target_fps: float = 15,
        stride: int = 8,
        min_confidence: float = 0.5,
        max_backlog: int = 64,
        *,
        smooth_windows: int = 1,
        suggest_confidence: float = 0.0,
        min_motion: float = 0.0,
    ):
        self.recognizer = recognizer
        self.window: int = recognizer.window
        self.no_sign_label = getattr(recognizer, "no_sign_label", NO_SIGN)
        self.classes: list[str] | None = getattr(recognizer, "classes", None)
        self.client_fps = client_fps
        self.target_fps = target_fps
        self.stride = stride
        self.min_confidence = min_confidence
        self.suggest_confidence = suggest_confidence if 0 < suggest_confidence < min_confidence else 0.0
        # Only average windows that still overlap the newest one; older ones show an earlier sign.
        # (e.g. 32-frame windows every 8 frames: up to 4 overlap; 16-frame windows every 16: none.)
        overlapping = max(1, -(-self.window // max(1, stride)))
        self.smooth_windows = max(1, min(int(smooth_windows), overlapping))
        self.min_motion = max(0.0, float(min_motion))
        self.max_backlog = max_backlog
        self._step = 1.0 if client_fps <= target_fps else target_fps / client_fps
        self.buffer: deque[np.ndarray] = deque(maxlen=self.window + max_backlog)
        self._motion: deque[float] = deque(maxlen=self.window)
        self._history: deque[np.ndarray] = deque(maxlen=self.smooth_windows)
        self._known = set(self.classes or ())
        self.reset()

    def reset(self) -> None:
        self.buffer.clear()
        self._motion.clear()
        self._history.clear()
        self._prev_sig: np.ndarray | None = None
        self._acc = 0.0
        self._new_since_window = 0
        self._consumed_once = False
        self._dropped = 0
        self._phrase: list[str] = []
        self._last_text: str | None = None
        self._last_suggest: str | None = None
        self.last_motion: float | None = None
        self.skipped_still = 0

    # ---- frames -------------------------------------------------------------
    def add_frame(self, frame: np.ndarray) -> None:
        self._acc += self._step
        if self._acc < 1.0 - 1e-9:
            return
        self._acc -= 1.0
        if len(self.buffer) == self.buffer.maxlen:
            self._dropped += 1
        self.buffer.append(frame)
        self._new_since_window += 1
        if self.min_motion > 0:
            sig = motion_signature(frame)
            if sig is not None:
                if self._prev_sig is not None and sig.shape == self._prev_sig.shape:
                    self._motion.append(float(np.abs(sig - self._prev_sig).mean()))
                self._prev_sig = sig

    def ready(self) -> bool:
        if len(self.buffer) < self.window:
            return False
        return not self._consumed_once or self._new_since_window >= self.stride

    def next_window(self) -> list[np.ndarray]:
        frames = list(self.buffer)[-self.window:]
        # Keep only what the next sliding window can still use; the rest of the
        # deque capacity is backlog headroom for frames arriving during inference.
        while len(self.buffer) > self.window:
            self.buffer.popleft()
        self._new_since_window = 0
        self._consumed_once = True
        self.last_motion = float(np.mean(self._motion)) if self._motion else None
        return frames

    def is_still(self) -> bool:
        """True when the window just taken shows (almost) no movement and is not worth a model run."""
        return self.min_motion > 0 and self.last_motion is not None and self.last_motion < self.min_motion

    def mark_still(self) -> None:
        """A still window counts as a pause: the same word may be signed again after it."""
        self.skipped_still += 1
        self._pause()

    def _pause(self) -> None:
        self._last_text = None
        self._last_suggest = None
        self._history.clear()

    # ---- decisions ----------------------------------------------------------
    def _smoothed(self, pred: Prediction) -> Prediction:
        if pred.probs is None or self.classes is None or self.smooth_windows <= 1:
            return pred
        if self._history and self._history[-1].shape != pred.probs.shape:
            self._history.clear()
        self._history.append(np.asarray(pred.probs, dtype=np.float64))
        if len(self._history) == 1:
            return pred
        weights = np.arange(1, len(self._history) + 1, dtype=np.float64)  # newest counts most
        avg = np.average(np.stack(self._history), axis=0, weights=weights)
        return top_k(avg, self.classes[:len(avg)], self.no_sign_label)

    def accept(self, pred: Prediction) -> SignEvent | SuggestEvent | None:
        if self.no_sign_label is not None and pred.text == self.no_sign_label:
            # A pause between signs: the same word may legitimately be signed again.
            self._pause()
            return None
        pred = self._smoothed(pred)
        if self.no_sign_label is not None and pred.text == self.no_sign_label:
            return None  # earlier windows still say "no sign": wait for the next one
        if pred.text == self._last_text:
            return None
        if pred.confidence >= self.min_confidence:
            return self._commit(pred.text, pred.confidence, pred.alternatives, "model")
        if self.suggest_confidence and pred.confidence >= self.suggest_confidence and pred.text != self._last_suggest:
            self._last_suggest = pred.text
            # Guesses far below the best one only add noise to the buttons.
            floor = max(self.suggest_confidence / 3, pred.confidence / 5)
            cands = [(pred.text, pred.confidence)] + [
                (t, c) for t, c in pred.alternatives if t != self._last_text and c >= floor
            ]
            return SuggestEvent(candidates=cands[:4], index=len(self._phrase))
        return None

    def pick(self, text: str, source: str = "picked") -> SignEvent | None:
        """The person chose the word themselves (tapped a suggestion or said it into the mic)."""
        if self._known and text not in self._known:
            return None
        if self.no_sign_label is not None and text == self.no_sign_label:
            return None
        return self._commit(text, 1.0, [], source)

    def _commit(self, text: str, confidence: float, alternatives, source: str) -> SignEvent:
        self._last_text = text
        self._last_suggest = None
        self._phrase.append(text)
        return SignEvent(
            text=text,
            confidence=confidence,
            alternatives=list(alternatives),
            phrase=" ".join(self._phrase),
            index=len(self._phrase) - 1,
            source=source,
        )

    def dropped_since_last_check(self) -> int:
        n, self._dropped = self._dropped, 0
        return n

    @property
    def phrase(self) -> list[str]:
        return list(self._phrase)
