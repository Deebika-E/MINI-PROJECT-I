import {
  createVoiceAssistant,
  isSpeechRecognitionSupported,
  parseVoiceTranscript,
  sendVoicePrescription
} from "./voiceAssistant";

export const voiceService = {
  isSupported: () => isSpeechRecognitionSupported(),
  createRecorder: (handlers) => createVoiceAssistant(handlers),
  parseTranscript: (text) => parseVoiceTranscript(text),
  saveVoicePrescription: (payload) => sendVoicePrescription(payload)
};
