import typescript from '@rollup/plugin-typescript';
import terser from '@rollup/plugin-terser';

export default {
  input: 'src/index.ts',
  output: [
    {
      file: 'dist/dom-grab.js',
      format: 'umd',
      name: 'DomGrab',
      sourcemap: true,
      exports: 'named'
    },
    {
      file: 'dist/dom-grab.esm.js',
      format: 'esm',
      sourcemap: true
    },
    {
      file: 'dist/dom-grab.global.js',
      format: 'iife',
      name: 'DomGrab',
      sourcemap: true,
      plugins: [terser()]
    }
  ],
  plugins: [
    typescript({ tsconfig: './tsconfig.json' })
  ]
};
