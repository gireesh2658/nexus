import logging
import torch
import numpy as np

logger = logging.getLogger(__name__)

_SILERO_MODEL = None
_SILERO_FAILED = False


def _get_silero_model():
    """Load Silero VAD once at module level; fall back safely if offline."""
    global _SILERO_MODEL, _SILERO_FAILED
    if _SILERO_MODEL is not None:
        return _SILERO_MODEL
    if _SILERO_FAILED:
        return None
    try:
        model, _utils = torch.hub.load(
            repo_or_dir='snakers4/silero-vad',
            model='silero_vad',
            force_reload=False,
            trust_repo=True
        )
        _SILERO_MODEL = model
        return _SILERO_MODEL
    except Exception as e:
        logger.warning("Silero VAD unavailable (%s); falling back to RMS energy VAD.", e)
        _SILERO_FAILED = True
        return None


class VADBuffer:
    def __init__(self, sample_rate=16000, silence_threshold_ms=500, energy_threshold=0.015):
        self.model = _get_silero_model()
        self.sample_rate = sample_rate
        self.silence_threshold_ms = silence_threshold_ms
        self.silence_threshold_samples = int((silence_threshold_ms / 1000) * sample_rate)
        self.energy_threshold = energy_threshold

        self.window_buffer = bytearray()
        self.buffer = []
        self.silence_samples = 0
        self.is_speaking = False

    def _is_speech(self, audio_np: np.ndarray) -> bool:
        if self.model is not None:
            audio_tensor = torch.from_numpy(audio_np)
            speech_prob = self.model(audio_tensor, self.sample_rate).item()
            return speech_prob > 0.5
        rms = float(np.sqrt(np.mean(np.square(audio_np))))
        return rms > self.energy_threshold

    def process_frame(self, audio_chunk_bytes: bytes) -> bytes | None:
        """
        Process incoming PCM s16le audio chunk (any frame size, e.g. 10ms/160 samples from WebRTC).
        Accumulates into exact 512-sample (1024 bytes) windows.
        Returns buffered speech bytes if silence threshold is reached, else None.
        """
        self.window_buffer.extend(audio_chunk_bytes)
        flushed_speech = None

        while len(self.window_buffer) >= 1024:
            window_bytes = bytes(self.window_buffer[:1024])
            del self.window_buffer[:1024]

            audio_np = np.frombuffer(window_bytes, dtype=np.int16).astype(np.float32) / 32768.0
            chunk_is_speech = self._is_speech(audio_np)

            if chunk_is_speech:
                self.is_speaking = True
                self.silence_samples = 0
                self.buffer.append(window_bytes)
            else:
                if self.is_speaking:
                    self.buffer.append(window_bytes)
                    self.silence_samples += 512

                    if self.silence_samples >= self.silence_threshold_samples:
                        flushed_speech = b"".join(self.buffer)
                        self.reset()
                        break

        return flushed_speech

    def flush(self) -> bytes | None:
        """Flush any remaining speech buffer on track end."""
        if self.buffer and self.is_speaking:
            flushed = b"".join(self.buffer)
            self.reset()
            return flushed
        return None

    def reset(self):
        self.buffer = []
        self.silence_samples = 0
        self.is_speaking = False
