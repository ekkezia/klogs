'use client'

import { useEffect, useState } from 'react';

export function useScrollPosition() {
  const [scrollPosition, setScrollPosition] = useState(0);
  const [documentLength, setDocumentLength] = useState(0);

  useEffect(() => {
    // Start at the top, unless we arrived on an anchor (e.g. /#logs, where /logs now redirects)
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });

    const onScroll = () => setScrollPosition(window?.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    // The jump to an anchor can happen before this listener exists, so read the position once now
    // (and again next frame) — otherwise the landing cubes think we're at the top and cover the logs.
    onScroll();
    const raf = requestAnimationFrame(onScroll);
    setDocumentLength(document.documentElement.scrollHeight);

    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return { scrollPosition, documentLength };
}

export default useScrollPosition;

// export function useCustomScrollPosition(
//   axis: string,
//   scrollContainer: RefObject<HTMLDivElement>,
//   document: RefObject<HTMLDivElement>,
// ) {
//   // input scroll container parent (the div that has overflow)
//   const [scrollPosition, setScrollPosition] = useState<number | undefined>(0);
//   const [documentLength, setDocumentLength] = useState<number | undefined>(0);

//   useEffect(() => {
//     if (document) {
//       setDocumentLength(
//         axis === 'y'
//           ? document?.current?.scrollHeight
//           : document?.current?.scrollWidth,
//       );
//     }
//   }, []);

//   const onScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
//     const target = e.target as HTMLDivElement;
//     setScrollPosition(axis === 'y' ? target.scrollTop : target.scrollLeft);
//     }, []);

//   useEffect(() => {
//     scrollContainer?.current?.addEventListener('scroll', onScroll);
//     // return () => scrollContainer.current.removeEventListener('scroll', onScroll);
//   }, [onScroll]);

//   return { scrollPosition, documentLength };
// }
