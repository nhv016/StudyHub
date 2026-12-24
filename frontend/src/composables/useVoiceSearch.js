import { ref, computed, onMounted, onBeforeUnmount } from "vue";

export function useVoiceSearch({
  onResult,
  onAutoClose,
  autoStart = false,
} = {}) {
  const isListening = ref(false);
  const transcript = ref("");
  const message = ref("");

  const isError = computed(() =>
    /không|chưa|cấp quyền|thử lại/i.test(message.value),
  );

  let recognition = null;
  let silenceTimer = null;
  let maxTimer = null;

  function stopAndSubmit(text) {
    clearTimeout(silenceTimer);
    clearTimeout(maxTimer);
    recognition?.stop();
    isListening.value = false;

    const query = (text || transcript.value).trim();
    if (query && onResult) {
      onResult(query);
    }
    if (onAutoClose) onAutoClose();
  }

  function resetSilenceTimer(delayMs = 2000) {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      if (!isListening.value) return;
      if (transcript.value.trim()) {
        stopAndSubmit(transcript.value.trim());
      } else {
        recognition?.stop();
        isListening.value = false;
        message.value = "Chưa nhận được giọng nói. Nhấn micro để thử lại.";
      }
    }, delayMs);
  }

  function startListening() {
    transcript.value = "";
    message.value = "";
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      message.value =
        "Trình duyệt này chưa hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome hoặc Edge.";
      return;
    }

    try {
      recognition = new SpeechRecognition();
      recognition.lang = "vi-VN";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        isListening.value = true;
        message.value = "";
        resetSilenceTimer(5000);
        clearTimeout(maxTimer);
        maxTimer = setTimeout(() => {
          if (!isListening.value) return;
          if (transcript.value.trim()) stopAndSubmit(transcript.value.trim());
          else if (onAutoClose) onAutoClose();
        }, 10000);
      };

      recognition.onend = () => {
        clearTimeout(silenceTimer);
        isListening.value = false;
        if (!message.value && !transcript.value) {
          message.value = "Chưa nhận được giọng nói. Nhấn micro để thử lại.";
        }
      };

      recognition.onerror = (event) => {
        clearTimeout(silenceTimer);
        isListening.value = false;
        const errorMap = {
          "not-allowed": "Bạn cần cấp quyền microphone cho trình duyệt.",
          "service-not-allowed": "Dịch vụ nhận dạng giọng nói bị chặn.",
          "no-speech": "Chưa nghe thấy giọng nói. Hãy thử lại.",
          network: "Không thể kết nối mạng nhận dạng giọng nói.",
        };
        if (event.error !== "aborted") {
          message.value = errorMap[event.error] || "Lỗi nhận dạng giọng nói.";
        }
      };

      recognition.onresult = (event) => {
        resetSilenceTimer(1000);
        let full = "";
        for (let i = 0; i < event.results.length; i++) {
          full += event.results[i][0].transcript + " ";
        }
        const text = full.trim();
        if (!text) return;

        transcript.value = text;
        if (text.split(/\s+/).length >= 15 || text.length >= 100) {
          stopAndSubmit(text);
        }
      };

      recognition.start();
    } catch {
      clearTimeout(silenceTimer);
      isListening.value = false;
      message.value = "Không thể bật microphone.";
    }
  }

  onMounted(() => {
    if (autoStart) startListening(); // 👈 Chỉ tự động nghe nếu autoStart = true
  });

  onBeforeUnmount(() => {
    clearTimeout(silenceTimer);
    clearTimeout(maxTimer);
    recognition?.abort();
  });

  return {
    isListening,
    transcript,
    message,
    isError,
    startListening,
    stopAndSubmit,
  };
}
