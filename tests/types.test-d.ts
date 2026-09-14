import asciiam, { type asciiamCellApi, type asciiamOptions } from '../src/asciiam.js';

const target = document.createElement('div');
const animation = new asciiam(target, {
  renderer: 'canvas2d',
  customCell(api: asciiamCellApi) {
    return api.set('X', 1, 0.5, false, '#ff0000');
  },
});

animation.setOption('targetFPS', 30);
animation.setOptions({ quality: 'performance', density: 1.2, mode: 'custom' });
asciiam.registerMode('typed-mode', (api) => ({ char: api.col % 2 ? '1' : '0', color: '#00ff00' }));
animation.setData(new Float32Array([0.1, 0.5, 0.9]));

const options: asciiamOptions = { layers: [{ mode: 'wave', options: { speed: 2 } }] };
animation.setOptions(options);

// @ts-expect-error data snapshots are read-only by contract
animation.setOptions({ customCell: (cell) => { if (cell.data) cell.data[0] = 1; return null; } });

// @ts-expect-error targetFPS is numeric or null
animation.setOption('targetFPS', '30');
// @ts-expect-error renderer is a closed public enum
animation.setOption('renderer', 'gpu');
// @ts-expect-error known option keys are checked
animation.setOption('unknownOption', true);
// @ts-expect-error custom callbacks return a cell result
animation.setOption('customCell', () => 42);
