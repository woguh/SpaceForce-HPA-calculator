import { render } from 'preact';
import { App } from './App';
import './index.css';

const start = () => render(<App />, document.getElementById('root')!);
// The font is preloaded, so it is only moments away. Waiting for it saves laying the page out twice, once in each font.
Promise.race([document.fonts.load('13px "Martian Mono"'), new Promise(next => setTimeout(next, 100))]).then(start, start);
