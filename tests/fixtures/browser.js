// Just enough of a browser for modules that ask about motion while they load.
globalThis.window ??= { matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, dispatchEvent() {} };
