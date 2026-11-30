import "@testing-library/jest-dom/vitest";

// Existing native-speech tests exercise the fallback explicitly; recorded playback has its own test file.
Object.defineProperty(window, "__NANOLINGO_NATIVE_TTS_TEST__", { writable: true, value: true });

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});
