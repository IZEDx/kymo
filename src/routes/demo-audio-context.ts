import { createContext } from 'svelte';

export type DemoAudioGetter = () => HTMLAudioElement | null;

export const [getDemoAudio, setDemoAudio] = createContext<DemoAudioGetter>();
