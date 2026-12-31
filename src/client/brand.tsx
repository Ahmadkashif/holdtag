/** A manila hold tag with an eyelet, and the two bars that mean pause. */
export const Mark = () => <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path fill="#1b2f6b" d="M9.500 1h13L28 7.500V28c0 1.700-1.300 3-3 3H7c-1.700 0-3-1.300-3-3V7.500z" /><path fill="#f3c261" d="M10.500 3.500h11L25.500 8.300V27.500c0 .6-.4 1-1 1h-17c-.6 0-1-.4-1-1V8.300z" /><circle cx="16" cy="8.500" r="2.300" fill="#1b2f6b" /><path fill="#1b2f6b" d="M10.500 14h4v11h-4zM17.500 14h4v11h-4z" /></svg>;
export const Brand = () => <span className="brand"><Mark /><span>Holdtag</span></span>;
