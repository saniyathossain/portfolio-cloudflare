/** Shapes shared between the browser bundles. */

/** The word-split / blur crossfade helpers blur-reveal exposes on `window.blurReveal` for late-rendered elements. */
export interface BlurRevealApi {
  split(element: HTMLElement): void;
  reveal(element: HTMLElement): void;
  reduced: boolean;
}
