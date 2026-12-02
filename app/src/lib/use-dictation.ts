import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { Alert } from 'react-native';
import { useCallback, useRef, useState } from 'react';

export type DictationLang = 'en-IN' | 'hi-IN';

export type Dictation = {
  /** Words confirmed so far, including what was typed or said before this session. */
  text: string;
  setText: (t: string) => void;
  /** Words still being heard, shown greyed after `text`. */
  interim: string;
  listening: boolean;
  /** Short reason the mic can't be used, for the user. */
  error: string | null;
  available: boolean;
  start: (lang: DictationLang) => Promise<void>;
  stop: () => void;
};

const ERRORS: Record<string, string> = {
  'not-allowed': 'Kairo needs the microphone to hear you. You can allow it in Settings, or type instead.',
  'service-not-allowed': 'Speech recognition is off on this phone. You can type instead.',
  'language-not-supported': 'This language is not installed for voice on your phone. Try English or type instead.',
  network: 'Voice needs a connection on this phone. You can type instead.',
  'audio-capture': 'The microphone is busy. Close other apps using it and try again.',
};

/**
 * On-device speech to text through Android's own recogniser: free, private, live words on screen.
 * Recognised text is appended to whatever is already in the box, so the user can pause, edit and continue.
 */
export function useDictation(initial = ''): Dictation {
  const [text, setText] = useState(initial);
  const [interim, setInterim] = useState('');
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textRef = useRef(initial);
  const [available] = useState(safeAvailable);

  const update = useCallback((t: string) => {
    textRef.current = t;
    setText(t);
  }, []);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    setInterim('');
  });
  useSpeechRecognitionEvent('result', (e) => {
    const said = e.results[0]?.transcript?.trim() ?? '';
    if (!said) return;
    if (e.isFinal) {
      const base = textRef.current.trimEnd();
      update(base ? `${base} ${said}` : said);
      setInterim('');
    } else {
      setInterim(said);
    }
  });
  useSpeechRecognitionEvent('error', (e) => {
    // "no-speech" and "aborted" are normal ends, not problems.
    if (e.error !== 'no-speech' && e.error !== 'aborted') setError(ERRORS[e.error] ?? "Couldn't hear that. Try again or type instead.");
    setListening(false);
    setInterim('');
  });

  const start = useCallback(async (lang: DictationLang) => {
    setError(null);
    // Say why before Android's own prompt, the first time only: a denied prompt is hard to undo.
    const before = await ExpoSpeechRecognitionModule.getPermissionsAsync();
    if (!before.granted && before.canAskAgain && before.status === 'undetermined' && process.env.EXPO_OS !== 'web') {
      const ok = await new Promise<boolean>((resolve) =>
        Alert.alert('Talk instead of typing?', "Kairo turns what you say into text using your phone's speech service. Audio is not saved. Next, Android asks to use the microphone.", [
          { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Continue', onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) }),
      );
      if (!ok) return;
    }
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!perm.granted) {
      setError(ERRORS['not-allowed']!);
      return;
    }
    ExpoSpeechRecognitionModule.start({
      lang,
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      // Prefer on-device when the phone has the language pack; it falls back to the phone's own service otherwise.
      requiresOnDeviceRecognition: false,
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 4000 },
    });
  }, []);

  const stop = useCallback(() => ExpoSpeechRecognitionModule.stop(), []);

  return { text, setText: update, interim, listening, error, available, start, stop };
}

function safeAvailable(): boolean {
  try {
    return ExpoSpeechRecognitionModule.isRecognitionAvailable();
  } catch {
    return false;
  }
}
