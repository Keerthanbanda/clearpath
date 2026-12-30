// Measures drills in the background so the page stays smooth.
import { measureDrill } from './drill.js';

self.onmessage = ({ data }) => self.postMessage(data.map((setup) => measureDrill(setup)));
