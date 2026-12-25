// Generated from codemure-official/ink-bleed-theme-changer (MIT, see ../LICENSE).
                                         

/**
 * Full-document snapshots of the page in a given theme.
 *
 * We capture the whole document (not just the viewport) so a snapshot stays valid
 * while the user scrolls; the shader picks the visible window using the live scroll
 * offset. The theme is applied to html2canvas' *cloned* document via `onclone`, so the
 * live page never flickers during pre-capture.
 */

                           
               
                            
                                      
                
                                                                  
              
             
 

const BACKGROUND                        = {
  light: '#f5f7fc',
  dark: '#0d1220',
};

const isCoarsePointer = ()          => window.matchMedia('(pointer: coarse)').matches;

/** Device-pixel ratio used for both the snapshots and the overlay canvas. */
export function renderScale()         {
  const cap = isCoarsePointer() ? 1.5 : 2;
  return Math.min(window.devicePixelRatio || 1, cap);
}

export function documentSize()                                    {
  const el = document.documentElement;
  return { width: el.clientWidth, height: Math.max(el.scrollHeight, el.clientHeight) };
}

/**
 * Identifies the layout a snapshot depends on. Viewport height is deliberately
 * excluded (mobile URL-bar show/hide changes it without reflowing the document).
 */
export function layoutKey(scale        )         {
  const { width, height } = documentSize();
  return `${width}x${height}@${scale}#${document.documentElement.dataset.rev}`;
}

export async function capturePage(theme       , scale        , maxTextureSize        )                    {
  const t0 = performance.now();
  const key = layoutKey(scale);
  const { width, height } = documentSize();

  // Never exceed what the GPU can hold; the shader handles scale != canvas DPR.
  const safeScale = Math.min(scale, maxTextureSize / width, maxTextureSize / height);

  // Lazy-loaded: html2canvas is ~200 KB and only needed after first paint.
  const { default: html2canvas } = await import('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/+esm');
  const canvas = await html2canvas(document.body, {
    scale: safeScale,
    backgroundColor: BACKGROUND[theme],
    x: 0,
    y: 0,
    width,
    height,
    scrollX: 0,
    scrollY: 0,
    // The clone iframe renders without a scrollbar, so give it the live page's
    // scrollbar-less width; otherwise centred content shifts by half a scrollbar.
    windowWidth: width,
    windowHeight: document.documentElement.clientHeight,
    logging: false,
    useCORS: true,
    // Local change: the drawings are hidden below, so their hundreds of shapes need not be copied (it took seconds).
    // The <svg> itself stays, to keep its box in the layout.
    ignoreElements: (el) => !!el.parentElement?.closest('svg[data-ink-live]'),
    onclone: (doc) => {
      doc.documentElement.dataset.theme = theme;
      // Local change: the copy would start every animation and transition again (a verdict's colours from grey).
      // Zero-length, so each shows its end: a forwards-filled one keeps its last frame, others the plain style.
      const still = doc.createElement('style');
      still.textContent = '*, *::before, *::after { animation-duration: 0s !important; animation-delay: 0s !important;'
        + ' animation-iteration-count: 1 !important; transition: none !important; }';
      doc.head.appendChild(still);
      // Its text would be drawn at the top left.
      doc.querySelectorAll('noscript').forEach((el) => el.remove());
      // Local change: a canvas is copied in the colours it has now, so the main page (skills-page.js) draws its picture again in this theme.
      document.dispatchEvent(new CustomEvent('ink-copy', { detail: { doc, theme } }));
      // The live toggle is drawn above the overlay, so leave a hole for it. `visibility`
      // (not data-html2canvas-ignore) keeps its box in the layout so the nav doesn't shift.
      doc.querySelectorAll             ('[data-ink-live]').forEach((el) => {
        el.style.visibility = 'hidden';
      });
    },
  });

  return { theme, canvas, scale: safeScale, key, ms: performance.now() - t0 };
}
